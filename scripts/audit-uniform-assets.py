from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageStat


ROOT = Path(__file__).resolve().parents[1]
CHARACTER_ROOT = ROOT / "assets" / "generated" / "characters"
NAVY_BACKUP_ROOT = ROOT / "tmp" / "uniform-navy-backup-20260814"

EXPECTED_ORIGINAL_TOTAL = 32
HOME_ASSETS = {
    Path("home/lala_full.png"),
    Path("home/wahyu_full.png"),
}
ORIGINAL_GAMEPLAY_TOTAL = EXPECTED_ORIGINAL_TOTAL - len(HOME_ASSETS)

# These variants were authored after the recoverable navy snapshot was made, so
# they deliberately have no byte-for-byte backup counterpart. Keep the list
# explicit: it prevents an unregistered PNG from silently entering the runtime
# folder and gives every new sprite a character-specific canvas contract.
NEW_GAMEPLAY_ASSETS = {
    Path("wahyu/warm_01.png"): (1024, 1536),
    Path("rehan/sleepy_01.png"): (1024, 1536),
    Path("febri/cheerful_01.png"): (1122, 1402),
    Path("febri/teasing_01.png"): (1122, 1402),
    Path("febri/surprised_01.png"): (1122, 1402),
    Path("lala/annoyed_01.png"): (1122, 1402),
    Path("lala/warm_01.png"): (1122, 1402),
    Path("sera/friendly_01.png"): (1023, 1537),
    Path("sera/teasing_01.png"): (1023, 1537),
}
NEW_GAMEPLAY_TOTAL = len(NEW_GAMEPLAY_ASSETS)
GAMEPLAY_TOTAL = ORIGINAL_GAMEPLAY_TOTAL + NEW_GAMEPLAY_TOTAL
EXPECTED_TOTAL = EXPECTED_ORIGINAL_TOTAL + NEW_GAMEPLAY_TOTAL

# Gameplay sprites were recolored below the torso with a deterministic mask.
# Keeping the top 44% byte-identical protects faces, hair, shirts, and ties.
UNCHANGED_UPPER_FRACTION = 0.44
MIN_CHANGED_OPAQUE_FRACTION = 0.15
MIN_CHANGED_BOTTOM_FRACTION = 0.90

# Folds and lighting make each garment lighter or darker than the base swatch.
# These broad bounds reject the old saturated navy while allowing shaded neutral
# gray centered around the Indonesian SMA target of roughly #70757C.
MIN_GRAY_MEAN = 70.0
MAX_GRAY_MEAN = 170.0
MAX_GRAY_CHANNEL_SPREAD = 20.0

# Backup-free generated variants are checked in the lower 42% of their canvas.
# A substantial neutral-gray region must be present and saturated navy must stay
# a small minority. This is intentionally broader than a fixed color swatch so
# antialiasing, folds, highlights, and scene-neutral shading remain valid.
NEW_LOWER_START_FRACTION = 0.58
MIN_NEW_GRAY_PIXEL_FRACTION = 0.30
MAX_NEW_NAVY_PIXEL_FRACTION = 0.08
NEW_GRAY_MIN_LEVEL = 45.0
NEW_GRAY_MAX_LEVEL = 190.0
NEW_GRAY_MAX_CHANNEL_SPREAD = 30


def relative_pngs(root: Path) -> dict[Path, Path]:
    return {
        path.relative_to(root): path
        for path in sorted(root.rglob("*.png"))
    }


def binary_mask(image: Image.Image) -> Image.Image:
    return image.point(lambda value: 255 if value else 0)


def opaque_pixel_count(alpha: Image.Image) -> int:
    histogram = binary_mask(alpha).histogram()
    return sum(histogram[1:])


def validate_runtime_image(path: Path, failures: list[str]) -> Image.Image:
    relative = path.relative_to(ROOT)
    with Image.open(path) as source:
        if source.mode != "RGBA":
            failures.append(f"{relative} must be stored as RGBA, found {source.mode}")
        image = source.convert("RGBA")

    if image.width <= 0 or image.height <= 0:
        failures.append(f"{relative} has invalid dimensions {image.size}")

    alpha = image.getchannel("A")
    if alpha.getbbox() is None:
        failures.append(f"{relative} is fully transparent")

    corners = [
        image.getpixel((0, 0))[3],
        image.getpixel((image.width - 1, 0))[3],
        image.getpixel((0, image.height - 1))[3],
        image.getpixel((image.width - 1, image.height - 1))[3],
    ]
    if any(corners):
        failures.append(f"{relative} has non-transparent corner alpha {corners}")

    return image


def validate_gameplay_recolor(
    relative: Path,
    runtime: Image.Image,
    backup_path: Path,
    failures: list[str],
) -> None:
    label = CHARACTER_ROOT.joinpath(relative).relative_to(ROOT)
    if not backup_path.exists():
        failures.append(f"Missing navy comparison source: {backup_path.relative_to(ROOT)}")
        return

    with Image.open(backup_path) as source:
        backup = source.convert("RGBA")

    if runtime.size != backup.size:
        failures.append(
            f"{label} changed canvas from {backup.size} to {runtime.size}"
        )
        return

    runtime_alpha = runtime.getchannel("A")
    backup_alpha = backup.getchannel("A")
    if runtime_alpha.tobytes() != backup_alpha.tobytes():
        failures.append(f"{label} changed its alpha silhouette")

    upper_height = max(1, int(runtime.height * UNCHANGED_UPPER_FRACTION))
    upper_box = (0, 0, runtime.width, upper_height)
    upper_difference = ImageChops.difference(
        runtime.crop(upper_box), backup.crop(upper_box)
    )
    if upper_difference.getbbox() is not None:
        failures.append(
            f"{label} changed pixels in the protected upper {UNCHANGED_UPPER_FRACTION:.0%}"
        )

    rgb_difference = ImageChops.difference(runtime.convert("RGB"), backup.convert("RGB"))
    any_channel_difference = ImageChops.lighter(
        ImageChops.lighter(*rgb_difference.split()[:2]),
        rgb_difference.split()[2],
    )
    changed_mask = binary_mask(any_channel_difference)
    changed_opaque_mask = ImageChops.multiply(
        changed_mask, binary_mask(runtime_alpha)
    )
    changed_box = changed_opaque_mask.getbbox()
    if changed_box is None:
        failures.append(f"{label} is still identical to the navy source")
        return

    changed_pixels = opaque_pixel_count(changed_opaque_mask)
    opaque_pixels = opaque_pixel_count(runtime_alpha)
    changed_fraction = changed_pixels / max(1, opaque_pixels)
    if changed_fraction < MIN_CHANGED_OPAQUE_FRACTION:
        failures.append(
            f"{label} recolored only {changed_fraction:.1%} of opaque pixels; "
            f"expected at least {MIN_CHANGED_OPAQUE_FRACTION:.0%}"
        )

    _, changed_top, _, changed_bottom = changed_box
    if changed_top < upper_height:
        failures.append(f"{label} recolor reaches above the protected torso boundary")
    if changed_bottom < int(runtime.height * MIN_CHANGED_BOTTOM_FRACTION):
        failures.append(f"{label} recolor does not extend through the lower garment")

    mean_rgb = ImageStat.Stat(
        runtime.convert("RGB"), mask=changed_opaque_mask
    ).mean
    mean_level = sum(mean_rgb) / 3
    channel_spread = max(mean_rgb) - min(mean_rgb)
    if not MIN_GRAY_MEAN <= mean_level <= MAX_GRAY_MEAN:
        failures.append(
            f"{label} recolor mean RGB {tuple(round(v, 1) for v in mean_rgb)} "
            "is outside the expected shaded SMA-gray range"
        )
    if channel_spread > MAX_GRAY_CHANNEL_SPREAD:
        failures.append(
            f"{label} recolor remains too chromatic: mean RGB "
            f"{tuple(round(v, 1) for v in mean_rgb)}"
        )


def validate_new_gameplay_variant(
    relative: Path,
    runtime: Image.Image,
    expected_size: tuple[int, int],
    failures: list[str],
) -> None:
    """Validate a new gray-uniform sprite that predates no navy backup."""

    label = CHARACTER_ROOT.joinpath(relative).relative_to(ROOT)
    if runtime.size != expected_size:
        failures.append(
            f"{label} must keep the {relative.parts[0]} canvas {expected_size}, "
            f"found {runtime.size}"
        )

    lower_top = max(1, int(runtime.height * NEW_LOWER_START_FRACTION))
    lower = runtime.crop((0, lower_top, runtime.width, runtime.height))

    opaque_pixels = 0
    gray_pixels: list[tuple[int, int, int]] = []
    navy_pixels = 0
    for red, green, blue, alpha in lower.getdata():
        if alpha < 128:
            continue
        opaque_pixels += 1
        mean_level = (red + green + blue) / 3
        channel_spread = max(red, green, blue) - min(red, green, blue)
        if (
            NEW_GRAY_MIN_LEVEL <= mean_level <= NEW_GRAY_MAX_LEVEL
            and channel_spread <= NEW_GRAY_MAX_CHANNEL_SPREAD
        ):
            gray_pixels.append((red, green, blue))
        if blue > red + 25 and blue > green + 12 and blue < 190:
            navy_pixels += 1

    if opaque_pixels == 0:
        failures.append(f"{label} has no opaque lower-body pixels to audit")
        return

    gray_fraction = len(gray_pixels) / opaque_pixels
    if gray_fraction < MIN_NEW_GRAY_PIXEL_FRACTION:
        failures.append(
            f"{label} has only {gray_fraction:.1%} neutral-gray pixels in its "
            f"lower-body crop; expected at least {MIN_NEW_GRAY_PIXEL_FRACTION:.0%}"
        )

    navy_fraction = navy_pixels / opaque_pixels
    if navy_fraction > MAX_NEW_NAVY_PIXEL_FRACTION:
        failures.append(
            f"{label} still has {navy_fraction:.1%} navy-like lower-body pixels; "
            f"expected at most {MAX_NEW_NAVY_PIXEL_FRACTION:.0%}"
        )

    if gray_pixels:
        mean_rgb = tuple(
            sum(pixel[channel] for pixel in gray_pixels) / len(gray_pixels)
            for channel in range(3)
        )
        if max(mean_rgb) - min(mean_rgb) > MAX_GRAY_CHANNEL_SPREAD:
            failures.append(
                f"{label} lower-garment gray is too chromatic: mean RGB "
                f"{tuple(round(value, 1) for value in mean_rgb)}"
            )


def main() -> None:
    runtime_files = relative_pngs(CHARACTER_ROOT)
    backup_files = relative_pngs(NAVY_BACKUP_ROOT)
    failures: list[str] = []

    if len(runtime_files) != EXPECTED_TOTAL:
        failures.append(
            f"Expected {EXPECTED_TOTAL} runtime character PNGs, found {len(runtime_files)}"
        )
    if len(backup_files) != EXPECTED_ORIGINAL_TOTAL:
        failures.append(
            f"Expected {EXPECTED_ORIGINAL_TOTAL} navy backup PNGs, found {len(backup_files)}"
        )

    runtime_set = set(runtime_files)
    backup_set = set(backup_files)
    expected_runtime_set = backup_set | set(NEW_GAMEPLAY_ASSETS)
    if runtime_set != expected_runtime_set:
        missing = sorted(str(path) for path in expected_runtime_set - runtime_set)
        unexpected = sorted(str(path) for path in runtime_set - expected_runtime_set)
        if missing:
            failures.append(f"Missing runtime files: {', '.join(missing)}")
        if unexpected:
            failures.append(f"Unexpected runtime files: {', '.join(unexpected)}")

    if not HOME_ASSETS.issubset(runtime_set):
        failures.append("The two required Home key-art assets are not both present")

    original_gameplay_checked = 0
    new_gameplay_checked = 0
    for relative, path in runtime_files.items():
        image = validate_runtime_image(path, failures)
        if relative in NEW_GAMEPLAY_ASSETS:
            new_gameplay_checked += 1
            validate_new_gameplay_variant(
                relative,
                image,
                NEW_GAMEPLAY_ASSETS[relative],
                failures,
            )
        elif relative not in HOME_ASSETS:
            original_gameplay_checked += 1
            validate_gameplay_recolor(
                relative,
                image,
                NAVY_BACKUP_ROOT / relative,
                failures,
            )

    if original_gameplay_checked != ORIGINAL_GAMEPLAY_TOTAL:
        failures.append(
            f"Expected {ORIGINAL_GAMEPLAY_TOTAL} original gameplay sprites, "
            f"checked {original_gameplay_checked}"
        )
    if new_gameplay_checked != NEW_GAMEPLAY_TOTAL:
        failures.append(
            f"Expected {NEW_GAMEPLAY_TOTAL} new gameplay variants, "
            f"checked {new_gameplay_checked}"
        )

    if failures:
        raise SystemExit("\n".join(failures))

    print(
        f"Uniform assets valid: {len(runtime_files)}/{EXPECTED_TOTAL} RGBA files; "
        f"{original_gameplay_checked}/{ORIGINAL_GAMEPLAY_TOTAL} original gameplay "
        "sprites preserve alpha/upper pixels, and "
        f"{new_gameplay_checked}/{NEW_GAMEPLAY_TOTAL} new variants preserve their "
        "canvas/transparency and contain a neutral-gray lower garment."
    )


if __name__ == "__main__":
    main()
