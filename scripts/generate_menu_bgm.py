"""Render the original menu theme for First Love.

The track is synthesized locally from deterministic oscillators and filtered
noise. It uses no samples, SoundFonts, downloaded material, piano, bells, or
short-loop duplication. Its complete 52-bar form evolves for a little over two
minutes before the player loops the finished composition.
"""

from __future__ import annotations

import argparse
import math
import subprocess
import wave
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt


SR = 32_000
BPM = 96
BEAT_SECONDS = 60.0 / BPM
BAR_SECONDS = BEAT_SECONDS * 4.0
TOTAL_BARS = 52
SEED = 20_260_813 + 41
TITLE = "Sky Before Homeroom"
FILENAME = "menu_sky_before_homeroom_v1.mp3"
MAJOR = (0, 2, 4, 5, 7, 9, 11)


@dataclass(frozen=True)
class Section:
    name: str
    start: int
    bars: int
    energy: float

    @property
    def end(self) -> int:
        return self.start + self.bars


SECTIONS = (
    Section("opening", 0, 4, 0.38),
    Section("quiet_theme", 4, 12, 0.54),
    Section("window_light", 16, 8, 0.64),
    Section("main_theme", 24, 12, 0.72),
    Section("empty_hall", 36, 8, 0.46),
    Section("reprise", 44, 4, 0.62),
    Section("loop_return", 48, 4, 0.38),
)


def form(*parts: tuple[int, ...]) -> tuple[int, ...]:
    result = tuple(value for part in parts for value in part)
    if len(result) != TOTAL_BARS:
        raise ValueError(f"Expected {TOTAL_BARS} harmony bars, got {len(result)}")
    return result


HARMONY = form(
    (0, 4, 5, 3),
    (0, 4, 5, 3, 0, 2, 3, 4, 5, 3, 1, 4),
    (1, 3, 0, 4, 1, 5, 3, 4),
    (0, 3, 5, 4, 0, 3, 1, 4, 5, 3, 0, 4),
    (1, 5, 3, 0, 2, 5, 3, 4),
    (0, 3, 1, 4),
    (0, 4, 5, 3),
)


def section_at(bar: int) -> tuple[Section, int]:
    for section in SECTIONS:
        if section.start <= bar < section.end:
            return section, bar - section.start
    raise ValueError(bar)


def midi_hz(note: float) -> float:
    return 440.0 * 2.0 ** ((note - 69.0) / 12.0)


def scale_note(base: int, degree: int) -> int:
    octave, index = divmod(degree, 7)
    return base + 12 * octave + MAJOR[index]


def chord(degree: int) -> tuple[int, ...]:
    return tuple(scale_note(55, degree + offset) for offset in (0, 2, 4, 7))


def envelope(length: int, attack: float, release: float, sustain: float = 0.9) -> np.ndarray:
    result = np.full(length, sustain, dtype=np.float32)
    attack_samples = min(length, max(1, int(attack * SR)))
    release_samples = min(length, max(1, int(release * SR)))
    result[:attack_samples] = np.sin(
        np.linspace(0.0, math.pi / 2.0, attack_samples, dtype=np.float32)
    ) ** 2
    result[-release_samples:] *= np.cos(
        np.linspace(0.0, math.pi / 2.0, release_samples, dtype=np.float32)
    ) ** 2
    return result


def place(master: np.ndarray, sound: np.ndarray, when: float, gain: float, pan: float = 0.0) -> None:
    start = max(0, int(round(when * SR)))
    if start >= master.shape[1]:
        return
    usable = min(len(sound), master.shape[1] - start)
    if usable <= 0:
        return
    angle = (max(-1.0, min(1.0, pan)) + 1.0) * math.pi / 4.0
    master[0, start : start + usable] += sound[:usable] * gain * math.cos(angle)
    master[1, start : start + usable] += sound[:usable] * gain * math.sin(angle)


def warm_pad(note: int, seconds: float, phase_seed: float) -> np.ndarray:
    """Slow analog-like pad; deliberately no percussive/plucked transient."""
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    voice = np.zeros(length, dtype=np.float32)
    for cents, level in ((-9.0, 0.20), (-3.0, 0.27), (3.0, 0.27), (9.0, 0.20)):
        detuned = frequency * 2.0 ** (cents / 1200.0)
        phase = phase_seed + cents * 0.013
        voice += level * (
            np.sin(2.0 * math.pi * detuned * t + phase)
            + 0.16 * np.sin(2.0 * math.pi * detuned * 2.0 * t + phase + 0.44)
            + 0.055 * np.sin(2.0 * math.pi * detuned * 3.0 * t + phase + 0.91)
        )
    movement = 0.88 + 0.12 * np.sin(2.0 * math.pi * 0.09 * t + phase_seed)
    return np.tanh(voice * 0.62) * movement * envelope(length, 0.58, 0.78, 0.92)


def high_strings(note: int, seconds: float, phase_seed: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    vibrato = 0.0010 * np.sin(2.0 * math.pi * 4.2 * t + phase_seed)
    phase = 2.0 * math.pi * frequency * t * (1.0 + vibrato)
    voice = (
        0.60 * np.sin(phase)
        + 0.18 * np.sin(phase * 2.0 + 0.32)
        + 0.07 * np.sin(phase * 3.0 + 0.82)
    )
    return np.tanh(voice * 0.68) * envelope(length, 0.82, 0.82, 0.86)


def soft_bass(note: int, seconds: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    voice = (
        0.84 * np.sin(2.0 * math.pi * frequency * t)
        + 0.13 * np.sin(2.0 * math.pi * frequency * 2.0 * t + 0.24)
        + 0.04 * np.sin(2.0 * math.pi * frequency * 3.0 * t + 0.67)
    )
    return np.tanh(voice * 1.05) * envelope(length, 0.075, 0.28, 0.82)


def airy_lead(note: int, seconds: float, phrase_seed: int) -> np.ndarray:
    """Sustained breathy synth voice, not a bell, key, or pluck."""
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    vibrato_depth = np.minimum(1.0, t / 0.45) * 0.0013
    vibrato = vibrato_depth * np.sin(2.0 * math.pi * 4.7 * t + 0.35)
    phase = 2.0 * math.pi * frequency * t * (1.0 + vibrato)
    tone = (
        0.73 * np.sin(phase)
        + 0.17 * np.sin(phase * 2.0 + 0.55)
        + 0.055 * np.sin(phase * 3.0 + 1.08)
    )
    rng = np.random.default_rng(SEED + phrase_seed * 7919 + note * 71)
    breath = rng.normal(0.0, 1.0, length).astype(np.float32)
    breath = sosfilt(
        butter(2, (1100, 5200), btype="bandpass", fs=SR, output="sos"), breath
    ).astype(np.float32)
    return np.tanh(tone * 0.58 + breath * 0.014) * envelope(length, 0.16, 0.31, 0.91)


def make_percussion(rng: np.random.Generator) -> dict[str, np.ndarray]:
    kick_length = int(0.42 * SR)
    kick_t = np.arange(kick_length, dtype=np.float32) / SR
    kick_phase = 2.0 * math.pi * (
        43.0 * kick_t + (78.0 - 43.0) * (1.0 - np.exp(-kick_t * 20.0)) / 20.0
    )
    kick = np.sin(kick_phase) * np.exp(-kick_t * 10.5)

    brush_length = int(0.48 * SR)
    brush_t = np.arange(brush_length, dtype=np.float32) / SR
    brush_noise = rng.normal(0.0, 1.0, brush_length).astype(np.float32)
    brush_noise = sosfilt(
        butter(2, (700, 6800), btype="bandpass", fs=SR, output="sos"), brush_noise
    )
    brush = brush_noise * np.exp(-brush_t * 8.0)
    brush *= 0.68 + 0.32 * np.sin(2.0 * math.pi * 23.0 * brush_t)

    shaker_length = int(0.11 * SR)
    shaker_t = np.arange(shaker_length, dtype=np.float32) / SR
    shaker_noise = rng.normal(0.0, 1.0, shaker_length).astype(np.float32)
    shaker_noise = sosfilt(
        butter(2, 5200, btype="highpass", fs=SR, output="sos"), shaker_noise
    )
    shaker = shaker_noise * np.exp(-shaker_t * 34.0)

    swell_length = int(1.6 * SR)
    swell_t = np.arange(swell_length, dtype=np.float32) / SR
    swell_noise = rng.normal(0.0, 1.0, swell_length).astype(np.float32)
    swell_noise = sosfilt(
        butter(2, (1800, 9000), btype="bandpass", fs=SR, output="sos"), swell_noise
    )
    swell_env = np.sin(np.linspace(0.0, math.pi, swell_length, dtype=np.float32)) ** 2
    swell = swell_noise * swell_env

    return {
        "kick": kick.astype(np.float32),
        "brush": brush.astype(np.float32),
        "shaker": shaker.astype(np.float32),
        "swell": swell.astype(np.float32),
    }


LEAD_PHRASES: tuple[tuple[tuple[float, int, float], ...], ...] = (
    ((0.0, 7, 1.85), (2.0, 9, 1.82)),
    ((0.0, 9, 1.32), (1.5, 8, 0.82), (2.5, 7, 1.30)),
    ((0.0, 11, 1.86), (2.0, 9, 0.82), (3.0, 8, 0.78)),
    ((0.0, 8, 1.30), (1.5, 10, 0.82), (2.5, 9, 1.28)),
    ((0.0, 7, 2.32), (2.5, 8, 1.30)),
    ((0.0, 9, 0.82), (1.0, 11, 1.84), (3.0, 10, 0.78)),
    ((0.0, 12, 1.34), (1.5, 11, 0.82), (2.5, 9, 1.28)),
    ((0.0, 8, 1.86), (2.0, 7, 1.80)),
    ((0.0, 10, 1.32), (1.5, 9, 0.82), (2.5, 7, 1.30)),
    ((0.0, 11, 2.34), (2.5, 9, 1.28)),
    ((0.0, 7, 1.34), (1.5, 8, 1.34), (3.0, 10, 0.78)),
    ((0.0, 9, 1.86), (2.0, 12, 1.80)),
)


def render() -> tuple[np.ndarray, dict[str, float | int | str]]:
    rng = np.random.default_rng(SEED)
    total_seconds = TOTAL_BARS * BAR_SECONDS
    total_samples = int(round(total_seconds * SR))
    master = np.zeros((2, total_samples), dtype=np.float32)
    percussion = make_percussion(rng)

    for bar, degree in enumerate(HARMONY):
        section, local_bar = section_at(bar)
        start = bar * BAR_SECONDS
        notes = chord(degree)

        for index, note in enumerate(notes):
            pad = warm_pad(note, 4.18 * BEAT_SECONDS, bar * 0.31 + index * 0.83)
            place(master, pad, start, 0.054 * section.energy, -0.58 + index * 0.38)

        strings_active = section.name in {"window_light", "main_theme", "reprise"}
        if strings_active or (section.name == "quiet_theme" and local_bar >= 8):
            for index, note in enumerate(notes[:3]):
                strings = high_strings(note + 12, 4.12 * BEAT_SECONDS, bar + index * 0.4)
                place(master, strings, start, 0.029 * section.energy, -0.38 + index * 0.38)

        root = scale_note(36, degree)
        fifth = scale_note(36, degree + 4)
        if section.name not in {"opening", "loop_return"} or local_bar >= 2:
            bass_events = ((0.0, root, 1.88), (2.0, fifth, 1.84))
            if section.name == "empty_hall":
                bass_events = ((0.0, root, 3.78),)
            for beat, note, duration in bass_events:
                place(
                    master,
                    soft_bass(note, duration * BEAT_SECONDS),
                    start + beat * BEAT_SECONDS,
                    0.105 * section.energy,
                    0.0,
                )

        percussion_active = section.name in {"quiet_theme", "window_light", "main_theme", "reprise"}
        if percussion_active:
            kicks = (0.0, 2.0) if bar % 2 == 0 else (0.0, 2.5)
            brushes = (1.0, 3.0)
            shaker_steps = (0.0, 1.0, 2.0, 3.0) if section.energy < 0.6 else tuple(i * 0.5 for i in range(8))
            for beat in kicks:
                place(master, percussion["kick"], start + beat * BEAT_SECONDS, 0.19 * section.energy)
            for beat in brushes:
                place(master, percussion["brush"], start + beat * BEAT_SECONDS, 0.071 * section.energy, 0.12)
            for step_index, beat in enumerate(shaker_steps):
                gain = 0.020 * section.energy * (1.0 if step_index % 2 == 0 else 0.72)
                place(master, percussion["shaker"], start + beat * BEAT_SECONDS, gain, 0.36)

        if local_bar == 0 and section.name in {"window_light", "main_theme", "empty_hall", "reprise"}:
            place(master, percussion["swell"], max(0.0, start - 0.9), 0.027, -0.25)

        lead_active = (
            (section.name == "quiet_theme" and local_bar in {4, 6, 9, 10})
            or (section.name == "window_light" and local_bar not in {0, 4})
            or (section.name == "main_theme" and local_bar not in {0, 6})
            or (section.name == "empty_hall" and local_bar in {2, 5, 7})
            or section.name == "reprise"
        )
        if lead_active:
            phrase = LEAD_PHRASES[(bar * 7 + degree * 3 + local_bar) % len(LEAD_PHRASES)]
            for phrase_index, (beat, melody_degree, duration) in enumerate(phrase):
                note = scale_note(60, melody_degree)
                lead = airy_lead(note, duration * BEAT_SECONDS, bar * 5 + phrase_index)
                when = start + beat * BEAT_SECONDS
                gain = 0.071 * section.energy
                place(master, lead, when, gain, 0.10)
                place(master, lead, when + 0.19, gain * 0.14, -0.20)

    highpass = butter(2, 29, btype="highpass", fs=SR, output="sos")
    lowpass = butter(2, 13_800, btype="lowpass", fs=SR, output="sos")
    for channel in range(2):
        master[channel] = sosfilt(highpass, master[channel]).astype(np.float32)
        master[channel] = sosfilt(lowpass, master[channel]).astype(np.float32)

    # A tiny boundary fade prevents codec clicks. The final four bars use the
    # same sparse palette as the opening, so the loop cadence remains natural.
    boundary = int(0.12 * SR)
    master[:, :boundary] *= np.linspace(0.0, 1.0, boundary, dtype=np.float32)
    master[:, -boundary:] *= np.linspace(1.0, 0.0, boundary, dtype=np.float32)
    master = np.tanh(master * 1.16).astype(np.float32)
    peak = float(np.max(np.abs(master)))
    if peak > 0:
        master *= np.float32(0.91 / peak)

    return master, {
        "title": TITLE,
        "bpm": BPM,
        "bars": TOTAL_BARS,
        "duration_seconds": total_seconds,
        "sample_rate": SR,
        "peak": float(np.max(np.abs(master))),
    }


def write_wav(path: Path, stereo: np.ndarray) -> None:
    pcm = (np.clip(stereo.T, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(SR)
        output.writeframes(pcm.tobytes())


def encode_mp3(wav_path: Path, mp3_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "160k",
            "-ar",
            str(SR),
            "-ac",
            "2",
            "-metadata",
            f"title={TITLE}",
            "-metadata",
            "artist=First Love Original Soundtrack",
            str(mp3_path),
        ],
        check=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "assets" / "generated" / "audio" / "active",
    )
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    wav_path = args.output_dir / f".{FILENAME}.wav"
    mp3_path = args.output_dir / FILENAME

    audio, metadata = render()
    write_wav(wav_path, audio)
    encode_mp3(wav_path, mp3_path)
    wav_path.unlink(missing_ok=True)
    print(
        f"Rendered {metadata['title']} -> {mp3_path} | "
        f"{metadata['bars']} bars, {metadata['duration_seconds']:.2f}s, "
        f"{metadata['bpm']} BPM, peak {metadata['peak']:.3f}"
    )


if __name__ == "__main__":
    main()
