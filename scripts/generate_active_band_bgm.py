"""Render the original full-band school-day theme used by First Love.

The composition is synthesized locally without samples or downloaded material.
Its 68-bar form develops through eight sections before returning to bar one.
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


SR = 44_100
BPM = 124
BEAT_SECONDS = 60.0 / BPM
BAR_SECONDS = BEAT_SECONDS * 4.0
TOTAL_BARS = 68
SEED = 20_260_813
TITLE = "Open Sky Rush"
FILENAME = "school_day_full_band_v3.mp3"

ACTIVE_INSTRUMENTS = (
    "stereo acoustic rhythm guitars",
    "sustained clean electric guitar",
    "round electric bass",
    "full acoustic drum kit and cymbals",
    "warm ensemble strings",
    "smooth alto sax lead",
)


@dataclass(frozen=True)
class Section:
    name: str
    start_bar: int
    bars: int
    energy: float

    @property
    def end_bar(self) -> int:
        return self.start_bar + self.bars


SECTIONS = (
    Section("intro", 0, 4, 0.46),
    Section("verse_a", 4, 12, 0.70),
    Section("lift", 16, 8, 0.84),
    Section("chorus", 24, 12, 1.00),
    Section("turnaround", 36, 4, 0.76),
    Section("bridge", 40, 8, 0.64),
    Section("final_chorus", 48, 16, 1.08),
    Section("loop_return", 64, 4, 0.72),
)


def flatten(*parts: tuple[int, ...]) -> tuple[int, ...]:
    result = tuple(value for part in parts for value in part)
    if len(result) != TOTAL_BARS:
        raise ValueError(f"Expected {TOTAL_BARS} harmony bars, got {len(result)}")
    return result


HARMONY = flatten(
    (0, 3, 5, 4),
    (0, 4, 5, 3, 0, 2, 3, 4, 5, 3, 1, 4),
    (1, 2, 3, 4, 1, 3, 4, 4),
    (0, 3, 5, 4, 0, 3, 1, 4, 5, 3, 0, 4),
    (5, 3, 1, 4),
    (1, 5, 3, 0, 2, 5, 3, 4),
    (0, 3, 5, 4, 0, 3, 1, 4, 5, 3, 0, 4, 0, 2, 3, 4),
    (5, 3, 1, 4),
)

MAJOR_SCALE = (0, 2, 4, 5, 7, 9, 11)


def section_at(bar: int) -> tuple[Section, int]:
    for section in SECTIONS:
        if section.start_bar <= bar < section.end_bar:
            return section, bar - section.start_bar
    raise ValueError(bar)


def midi_hz(note: float) -> float:
    return 440.0 * 2.0 ** ((note - 69.0) / 12.0)


def scale_midi(base: int, degree: int) -> int:
    octave, index = divmod(degree, 7)
    return base + 12 * octave + MAJOR_SCALE[index]


def chord_voicing(degree: int) -> tuple[int, ...]:
    notes = [scale_midi(60, degree + offset) for offset in (0, 2, 4, 7)]
    while notes[-1] > 79:
        notes[-1] -= 12
    return tuple(sorted(notes))


def smooth_envelope(
    length: int,
    attack_seconds: float,
    release_seconds: float,
    sustain: float = 0.88,
) -> np.ndarray:
    env = np.full(length, sustain, dtype=np.float32)
    attack = min(length, max(1, int(attack_seconds * SR)))
    release = min(length, max(1, int(release_seconds * SR)))
    env[:attack] = np.sin(np.linspace(0.0, math.pi / 2.0, attack, dtype=np.float32)) ** 2
    env[-release:] *= np.cos(
        np.linspace(0.0, math.pi / 2.0, release, dtype=np.float32)
    ) ** 2
    return env


def place(
    master: np.ndarray,
    signal: np.ndarray,
    start_seconds: float,
    gain: float,
    pan: float = 0.0,
) -> None:
    start = max(0, int(round(start_seconds * SR)))
    if start >= master.shape[1]:
        return
    usable = min(len(signal), master.shape[1] - start)
    if usable <= 0:
        return
    angle = (max(-1.0, min(1.0, pan)) + 1.0) * math.pi / 4.0
    master[0, start : start + usable] += signal[:usable] * gain * math.cos(angle)
    master[1, start : start + usable] += signal[:usable] * gain * math.sin(angle)


def acoustic_guitar(note: int, seconds: float, brightness: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    phase_wander = 0.0018 * np.sin(2.0 * math.pi * 0.47 * t)
    wave_data = np.zeros(length, dtype=np.float32)
    harmonics = (1.0, 0.44, 0.25, 0.14, 0.075, 0.035)
    for harmonic, level in enumerate(harmonics, start=1):
        wave_data += level * np.sin(
            2.0 * math.pi * frequency * harmonic * t + phase_wander * harmonic
        )
    body = 0.12 * np.sin(2.0 * math.pi * frequency * 0.5 * t)
    env = smooth_envelope(length, 0.022, 0.24, 0.70)
    slow_decay = np.exp(-t * (0.32 + 0.22 * brightness)).astype(np.float32)
    return np.tanh((wave_data * (0.24 + 0.08 * brightness) + body) * env * slow_decay)


def clean_guitar(note: int, seconds: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    chorus = 0.0022 * np.sin(2.0 * math.pi * 0.31 * t + note)
    wave_data = (
        0.58 * np.sin(2.0 * math.pi * frequency * (1.0 + chorus) * t)
        + 0.22 * np.sin(2.0 * math.pi * frequency * 2.0 * t + 0.3)
        + 0.10 * np.sin(2.0 * math.pi * frequency * 3.0 * t + 0.8)
    )
    return np.tanh(wave_data * 0.85) * smooth_envelope(length, 0.045, 0.34, 0.92)


def string_voice(note: int, seconds: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    wave_data = np.zeros(length, dtype=np.float32)
    for cents, level in ((-7.0, 0.20), (-2.0, 0.25), (2.0, 0.25), (7.0, 0.20)):
        detuned = frequency * 2.0 ** (cents / 1200.0)
        wave_data += level * (
            np.sin(2.0 * math.pi * detuned * t)
            + 0.20 * np.sin(2.0 * math.pi * detuned * 2.0 * t + 0.4)
            + 0.08 * np.sin(2.0 * math.pi * detuned * 3.0 * t + 0.9)
        )
    return np.tanh(wave_data * 0.75) * smooth_envelope(length, 0.24, 0.46, 0.86)


def bass_voice(note: int, seconds: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    frequency = midi_hz(note)
    wave_data = (
        0.78 * np.sin(2.0 * math.pi * frequency * t)
        + 0.18 * np.sin(2.0 * math.pi * frequency * 2.0 * t + 0.12)
        + 0.07 * np.sin(2.0 * math.pi * frequency * 3.0 * t + 0.35)
    )
    env = smooth_envelope(length, 0.014, 0.11, 0.80)
    return np.tanh(wave_data * 1.2) * env


def sax_voice(note: int, seconds: float, phrase_position: float) -> np.ndarray:
    length = max(2, int(seconds * SR))
    t = np.arange(length, dtype=np.float32) / SR
    base_frequency = midi_hz(note)
    vibrato_depth = np.minimum(1.0, t / 0.28) * (0.0018 + phrase_position * 0.0006)
    vibrato = vibrato_depth * np.sin(2.0 * math.pi * 5.1 * t + 0.4)
    phase = 2.0 * math.pi * base_frequency * t * (1.0 + vibrato)
    wave_data = (
        0.68 * np.sin(phase)
        + 0.24 * np.sin(phase * 2.0 + 0.34)
        + 0.12 * np.sin(phase * 3.0 + 0.80)
        + 0.055 * np.sin(phase * 4.0 + 1.10)
    )
    breath = np.random.default_rng(note * 997 + length).normal(0.0, 1.0, length).astype(np.float32)
    breath = sosfilt(butter(2, (900, 5200), btype="bandpass", fs=SR, output="sos"), breath)
    env = smooth_envelope(length, 0.075, 0.16, 0.94)
    return np.tanh((wave_data * 0.62 + breath * 0.018) * env)


def make_drums(rng: np.random.Generator) -> dict[str, np.ndarray]:
    kick_length = int(0.48 * SR)
    kick_t = np.arange(kick_length, dtype=np.float32) / SR
    kick_phase = 2.0 * math.pi * (
        48.0 * kick_t + (102.0 - 48.0) * (1.0 - np.exp(-kick_t * 28.0)) / 28.0
    )
    kick = np.sin(kick_phase) * np.exp(-kick_t * 10.0)
    kick += 0.12 * np.sin(2.0 * math.pi * 92.0 * kick_t) * np.exp(-kick_t * 28.0)

    snare_length = int(0.34 * SR)
    snare_t = np.arange(snare_length, dtype=np.float32) / SR
    snare_noise = rng.normal(0.0, 1.0, snare_length).astype(np.float32)
    snare_noise = sosfilt(
        butter(2, (700, 9200), btype="bandpass", fs=SR, output="sos"), snare_noise
    )
    snare = 0.70 * snare_noise * np.exp(-snare_t * 17.0)
    snare += 0.25 * np.sin(2.0 * math.pi * 188.0 * snare_t) * np.exp(-snare_t * 19.0)

    hat_length = int(0.095 * SR)
    hat_t = np.arange(hat_length, dtype=np.float32) / SR
    hat_noise = rng.normal(0.0, 1.0, hat_length).astype(np.float32)
    hat_noise = sosfilt(butter(2, 6400, btype="highpass", fs=SR, output="sos"), hat_noise)
    hat = hat_noise * np.exp(-hat_t * 46.0)

    open_length = int(0.40 * SR)
    open_t = np.arange(open_length, dtype=np.float32) / SR
    open_noise = rng.normal(0.0, 1.0, open_length).astype(np.float32)
    open_noise = sosfilt(butter(2, 5600, btype="highpass", fs=SR, output="sos"), open_noise)
    open_hat = open_noise * np.exp(-open_t * 9.0)

    crash_length = int(1.45 * SR)
    crash_t = np.arange(crash_length, dtype=np.float32) / SR
    crash_noise = rng.normal(0.0, 1.0, crash_length).astype(np.float32)
    crash_noise = sosfilt(
        butter(2, (2600, 15000), btype="bandpass", fs=SR, output="sos"), crash_noise
    )
    shimmer = 0.72 + 0.28 * np.sin(2.0 * math.pi * 11.3 * crash_t)
    crash = crash_noise * shimmer * np.exp(-crash_t * 2.5)

    tom_length = int(0.36 * SR)
    tom_t = np.arange(tom_length, dtype=np.float32) / SR
    tom = np.sin(2.0 * math.pi * (132.0 - 36.0 * tom_t) * tom_t) * np.exp(-tom_t * 11.0)

    return {
        "kick": kick.astype(np.float32),
        "snare": snare.astype(np.float32),
        "hat": hat.astype(np.float32),
        "open_hat": open_hat.astype(np.float32),
        "crash": crash.astype(np.float32),
        "tom": tom.astype(np.float32),
    }


LEAD_PATTERNS: tuple[tuple[tuple[float, int, float], ...], ...] = (
    ((0.0, 7, 0.88), (1.0, 9, 0.88), (2.0, 11, 1.72)),
    ((0.0, 12, 0.70), (0.75, 11, 0.70), (1.5, 9, 0.92), (2.5, 8, 1.25)),
    ((0.0, 9, 1.35), (1.5, 8, 0.72), (2.25, 7, 1.55)),
    ((0.0, 8, 0.70), (0.75, 10, 0.70), (1.5, 12, 0.70), (2.25, 11, 1.48)),
    ((0.0, 7, 1.80), (2.0, 9, 0.80), (3.0, 10, 0.78)),
    ((0.0, 11, 0.82), (1.0, 12, 0.82), (2.0, 9, 0.82), (3.0, 8, 0.78)),
    ((0.0, 10, 0.62), (0.75, 9, 0.62), (1.5, 8, 0.62), (2.25, 7, 1.48)),
    ((0.0, 9, 1.30), (1.5, 11, 0.68), (2.25, 12, 1.45)),
    ((0.0, 12, 0.88), (1.0, 10, 0.88), (2.0, 9, 0.88), (3.0, 7, 0.78)),
    ((0.0, 8, 0.72), (0.75, 9, 0.72), (1.5, 11, 1.02), (2.75, 10, 1.00)),
    ((0.0, 7, 1.30), (1.5, 8, 0.70), (2.25, 10, 0.70), (3.0, 12, 0.76)),
    ((0.0, 11, 1.72), (2.0, 9, 0.80), (3.0, 8, 0.76)),
    ((0.0, 9, 1.78), (2.0, 12, 1.68)),
    ((0.0, 8, 0.90), (1.0, 7, 0.90), (2.0, 9, 1.70)),
    ((0.0, 10, 1.35), (1.5, 12, 0.70), (2.25, 11, 1.48)),
    ((0.0, 9, 0.78), (1.0, 8, 0.78), (2.0, 7, 1.78)),
)


def render() -> tuple[np.ndarray, dict[str, float | int | str]]:
    rng = np.random.default_rng(SEED)
    total_seconds = TOTAL_BARS * BAR_SECONDS
    total_samples = int(round(total_seconds * SR))
    master = np.zeros((2, total_samples), dtype=np.float32)
    drums = make_drums(rng)

    for bar, degree in enumerate(HARMONY):
        section, local_bar = section_at(bar)
        bar_start = bar * BAR_SECONDS
        notes = chord_voicing(degree)

        if section.name == "intro":
            strums = ((0.0, 3.62, 0.82),) if local_bar < 2 else ((0.0, 1.72, 0.78), (2.0, 1.72, 0.74))
        elif section.name == "bridge":
            strums = ((0.0, 3.55, 0.68),)
        elif section.energy >= 0.95:
            strums = ((0.0, 0.88, 0.92), (1.0, 0.82, 0.76), (2.0, 0.88, 0.90), (3.0, 0.82, 0.79))
        else:
            strums = ((0.0, 1.72, 0.82), (2.0, 1.72, 0.77))

        for beat_offset, beat_length, strength in strums:
            for string_index, note in enumerate(notes):
                delay = string_index * 0.011
                duration = beat_length * BEAT_SECONDS
                guitar = acoustic_guitar(note, duration, section.energy)
                pan = -0.48 if (bar + string_index) % 2 == 0 else 0.48
                place(
                    master,
                    guitar,
                    bar_start + beat_offset * BEAT_SECONDS + delay,
                    0.115 * section.energy * strength,
                    pan,
                )

        use_clean_layer = section.name in {"intro", "lift", "chorus", "bridge", "final_chorus"}
        if use_clean_layer:
            clean_duration = (3.72 if section.name in {"intro", "bridge"} else 1.78) * BEAT_SECONDS
            clean_beats = (0.0,) if section.name in {"intro", "bridge"} else (0.0, 2.0)
            for clean_beat in clean_beats:
                for note_index, note in enumerate(notes[:3]):
                    signal = clean_guitar(note + (12 if note_index == 2 and section.energy > 0.9 else 0), clean_duration)
                    place(
                        master,
                        signal,
                        bar_start + clean_beat * BEAT_SECONDS,
                        0.052 * section.energy,
                        -0.18 + note_index * 0.18,
                    )

        strings_active = section.name not in {"verse_a", "loop_return"} or local_bar >= max(0, section.bars - 4)
        if strings_active:
            for note_index, note in enumerate(notes[:3]):
                strings = string_voice(note + 12, 3.96 * BEAT_SECONDS)
                place(
                    master,
                    strings,
                    bar_start,
                    0.050 * section.energy,
                    -0.38 + note_index * 0.38,
                )

        root_note = scale_midi(36, degree)
        next_root = scale_midi(36, HARMONY[(bar + 1) % TOTAL_BARS])
        if section.name == "bridge":
            bass_events = ((0.0, root_note, 1.80), (2.0, root_note + 12, 1.78))
        else:
            passing = root_note + (2 if next_root >= root_note else -2)
            bass_events = (
                (0.0, root_note, 0.84),
                (1.0, root_note + 12, 0.72),
                (2.0, scale_midi(36, degree + 4), 0.80),
                (3.0, passing, 0.76),
            )
        for beat_offset, note, duration_beats in bass_events:
            place(
                master,
                bass_voice(note, duration_beats * BEAT_SECONDS),
                bar_start + beat_offset * BEAT_SECONDS,
                0.165 * section.energy,
                0.0,
            )

        drums_enabled = not (section.name == "intro" and local_bar < 2)
        if drums_enabled:
            if section.name == "bridge":
                kicks = (0.0, 2.75) if local_bar % 2 == 0 else (0.0, 2.5)
                snares = (2.0,)
                hats = (0.0, 1.0, 2.0, 3.0)
            else:
                kicks = (0.0, 2.0, 2.75) if bar % 4 in (1, 3) else (0.0, 2.0)
                if section.energy >= 0.95 and bar % 4 == 3:
                    kicks = (0.0, 1.5, 2.5, 3.25)
                snares = (1.0, 3.0)
                hats = tuple(step * 0.5 for step in range(8))

            for beat_offset in kicks:
                place(master, drums["kick"], bar_start + beat_offset * BEAT_SECONDS, 0.33 * section.energy, 0.0)
            for beat_offset in snares:
                place(master, drums["snare"], bar_start + beat_offset * BEAT_SECONDS, 0.20 * section.energy, 0.04)
            for index, beat_offset in enumerate(hats):
                hat_gain = 0.052 * section.energy * (1.0 if index % 2 == 0 else 0.72)
                place(master, drums["hat"], bar_start + beat_offset * BEAT_SECONDS, hat_gain, 0.28)

            if section.name in {"lift", "chorus", "final_chorus"} and local_bar % 4 == 3:
                place(master, drums["open_hat"], bar_start + 3.5 * BEAT_SECONDS, 0.075, 0.38)
            if local_bar == 0 and section.name in {"chorus", "final_chorus"}:
                place(master, drums["crash"], bar_start, 0.11, -0.12)
            if local_bar == section.bars - 1 and section.name not in {"intro", "loop_return"}:
                for fill_index, beat_offset in enumerate((3.0, 3.32, 3.64)):
                    place(
                        master,
                        drums["tom"],
                        bar_start + beat_offset * BEAT_SECONDS,
                        0.11 + fill_index * 0.012,
                        -0.35 + fill_index * 0.35,
                    )

        lead_active = (
            (section.name == "verse_a" and local_bar in {5, 7, 10, 11})
            or (section.name == "lift" and local_bar >= 3)
            or section.name in {"chorus", "bridge", "final_chorus"}
            or (section.name == "turnaround" and local_bar >= 2)
        )
        if lead_active:
            pattern_index = (bar * 5 + local_bar * 3 + degree) % len(LEAD_PATTERNS)
            pattern = LEAD_PATTERNS[pattern_index]
            if section.name == "bridge":
                pattern = LEAD_PATTERNS[12 + local_bar % 4]
            transpose = 0 if section.name != "final_chorus" or local_bar < 8 else 1
            for phrase_index, (beat_offset, melody_degree, duration_beats) in enumerate(pattern):
                lead_note = scale_midi(60, melody_degree + transpose)
                lead = sax_voice(
                    lead_note,
                    duration_beats * BEAT_SECONDS,
                    phrase_index / max(1, len(pattern) - 1),
                )
                lead_start = bar_start + beat_offset * BEAT_SECONDS
                lead_gain = 0.105 if section.name == "bridge" else 0.118 * section.energy
                place(master, lead, lead_start, lead_gain, 0.12)
                place(master, lead, lead_start + 0.145, lead_gain * 0.16, -0.18)

    highpass = butter(2, 28, btype="highpass", fs=SR, output="sos")
    for channel in range(2):
        master[channel] = sosfilt(highpass, master[channel]).astype(np.float32)

    master = np.tanh(master * 1.12).astype(np.float32)
    peak = float(np.max(np.abs(master)))
    if peak > 0:
        master *= np.float32(0.93 / peak)

    metadata: dict[str, float | int | str] = {
        "title": TITLE,
        "bpm": BPM,
        "bars": TOTAL_BARS,
        "duration_seconds": total_seconds,
        "sample_rate": SR,
        "peak": float(np.max(np.abs(master))),
    }
    return master, metadata


def write_wav(path: Path, stereo: np.ndarray) -> None:
    pcm = np.clip(stereo.T, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2")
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
            "192k",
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

    stereo, metadata = render()
    wav_path = args.output_dir / f"{Path(FILENAME).stem}.render.wav"
    mp3_path = args.output_dir / FILENAME
    write_wav(wav_path, stereo)
    try:
        encode_mp3(wav_path, mp3_path)
    finally:
        wav_path.unlink(missing_ok=True)

    print(f"Rendered: {mp3_path}")
    print(
        f"{metadata['title']} | {metadata['bars']} bars | {metadata['bpm']} BPM | "
        f"{metadata['duration_seconds']:.3f}s | peak {metadata['peak']:.4f}"
    )
    print("Arrangement: " + ", ".join(ACTIVE_INSTRUMENTS))


if __name__ == "__main__":
    main()
