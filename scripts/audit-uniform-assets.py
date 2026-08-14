from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageStat


ROOT = Path(__file__).resolve().parents[1]
CHARACTER_ROOT = ROOT / "assets" / "generated" / "characters"
NAVY_BACKUP_ROOT = ROOT / "tmp" / "uniform-navy-backup-20260814"

EXPECTED_TOTAL = 32
HOME_ASSETS = {
    Path("home/lala_full.png"),
    Path("home/wahyu_full.png"),
}
GAMEPLAY_TOTAL = EXPECTED_TOTAL - len(HOME_ASSETS)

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


def main() -> None:
    runtime_files = relative_pngs(CHARACTER_ROOT)
    backup_files = relative_pngs(NAVY_BACKUP_ROOT)
    failures: list[str] = []

    if len(runtime_files) != EXPECTED_TOTAL:
        failures.append(
            f"Expected {EXPECTED_TOTAL} runtime character PNGs, found {len(runtime_files)}"
        )
    if len(backup_files) != EXPECTED_TOTAL:
        failures.append(
            f"Expected {EXPECTED_TOTAL} navy backup PNGs, found {len(backup_files)}"
        )

    runtime_set = set(runtime_files)
    backup_set = set(backup_files)
    if runtime_set != backup_set:
        missing = sorted(str(path) for path in backup_set - runtime_set)
        unexpected = sorted(str(path) for path in runtime_set - backup_set)
        if missing:
            failures.append(f"Missing runtime files: {', '.join(missing)}")
        if unexpected:
            failures.append(f"Unexpected runtime files: {', '.join(unexpected)}")

    if not HOME_ASSETS.issubset(runtime_set):
        failures.append("The two required Home key-art assets are not both present")

    gameplay_checked = 0
    for relative, path in runtime_files.items():
        image = validate_runtime_image(path, failures)
        if relative not in HOME_ASSETS:
            gameplay_checked += 1
            validate_gameplay_recolor(
                relative,
                image,
                NAVY_BACKUP_ROOT / relative,
                failures,
            )

    if gameplay_checked != GAMEPLAY_TOTAL:
        failures.append(
            f"Expected {GAMEPLAY_TOTAL} gameplay sprites, checked {gameplay_checked}"
        )

    if failures:
        raise SystemExit("\n".join(failures))

    print(
        f"Uniform assets valid: {len(runtime_files)}/{EXPECTED_TOTAL} RGBA files; "
        f"{gameplay_checked}/{GAMEPLAY_TOTAL} gameplay sprites preserve alpha/upper pixels "
        "and use a meaningful neutral-gray lower-garment recolor."
    )


if __name__ == "__main__":
    main()
