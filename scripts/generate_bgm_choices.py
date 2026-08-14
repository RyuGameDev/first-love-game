"""Compose and render five original full-length BGM candidates for First Love.

No samples, downloads, copyrighted melodies, short-loop duplication, SoundFonts,
or General MIDI playback are used. Each track is independently arranged across
64 bars using additive/acoustic-style instruments and a layered drum kit.
"""

from __future__ import annotations

import argparse
import gc
import math
import subprocess
import wave
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt


SR = 44_100
SEED = 20_260_813
MAJOR = (0, 2, 4, 5, 7, 9, 11)
OLD_FILES = (
    "01_bright_morning.mp3",
    "02_easy_classroom.mp3",
    "03_playful_corridor.mp3",
    "04_shy_heartbeats.mp3",
    "05_after_school.mp3",
)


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
    Section("intro", 0, 4, 0.42),
    Section("A", 4, 12, 0.66),
    Section("lift", 16, 8, 0.80),
    Section("chorus", 24, 12, 1.00),
    Section("bridge", 36, 8, 0.58),
    Section("final_chorus", 44, 16, 1.08),
    Section("loop_return", 60, 4, 0.76),
)


@dataclass(frozen=True)
class Track:
    filename: str
    title: str
    bpm: int
    tonic: int
    style: str
    mood: str
    instruments: str
    progression: tuple[int, ...]

    @property
    def beat(self) -> float:
        return 60.0 / self.bpm

    @property
    def seconds(self) -> float:
        return 64 * 4 * self.beat


def progression(*sections: tuple[int, ...]) -> tuple[int, ...]:
    result = tuple(value for section in sections for value in section)
    if len(result) != 64:
        raise ValueError(f"Progression must contain 64 bars, got {len(result)}")
    return result


TRACKS = (
    Track(
        "01_sunlit_first_bell_v2.mp3",
        "Sunlit First Bell",
        112,
        48,
        "piano_pop",
        "Pagi sekolah yang langsung terasa cerah dan penuh kemungkinan.",
        "grand piano, acoustic guitar, electric bass, strings, violin, full pop drums",
        progression(
            (0, 4, 5, 3),
            (0, 4, 5, 3, 0, 2, 3, 4, 5, 2, 3, 4),
            (1, 3, 0, 4, 1, 3, 4, 4),
            (0, 4, 5, 3, 0, 4, 3, 4, 5, 2, 3, 4),
            (5, 3, 0, 4, 1, 5, 3, 4),
            (0, 4, 5, 3, 0, 4, 3, 4, 5, 2, 3, 4, 0, 4, 3, 4),
            (5, 3, 1, 4),
        ),
    ),
    Track(
        "02_blue_sky_classroom_v2.mp3",
        "Blue Sky Classroom",
        116,
        45,
        "acoustic_classroom",
        "Pop akustik ringan, sibuk, dan nyaman seperti kelas sebelum guru datang.",
        "electric piano, nylon guitar, picked bass, flute, strings, brush-pop percussion",
        progression(
            (0, 2, 3, 4),
            (0, 2, 5, 4, 3, 0, 1, 4, 5, 3, 1, 4),
            (1, 2, 3, 4, 1, 3, 4, 4),
            (0, 5, 3, 4, 0, 2, 3, 4, 5, 1, 3, 4),
            (2, 5, 1, 4, 2, 3, 1, 4),
            (0, 5, 3, 4, 0, 2, 3, 4, 5, 1, 3, 4, 0, 2, 3, 4),
            (5, 3, 1, 4),
        ),
    ),
    Track(
        "03_racing_down_hallway_v2.mp3",
        "Racing Down the Hallway",
        128,
        50,
        "pop_rock",
        "Energi pop-rock untuk candaan, telat masuk, dan berlari di koridor.",
        "clean power guitar, piano octaves, picked bass, strings, guitar lead, rock drums",
        progression(
            (0, 0, 3, 4),
            (0, 4, 5, 3, 0, 4, 3, 4, 5, 3, 1, 4),
            (5, 3, 0, 4, 5, 3, 4, 4),
            (0, 3, 5, 4, 0, 3, 1, 4, 5, 3, 0, 4),
            (1, 5, 3, 0, 1, 5, 3, 4),
            (0, 3, 5, 4, 0, 3, 1, 4, 5, 3, 0, 4, 0, 3, 1, 4),
            (5, 3, 1, 4),
        ),
    ),
    Track(
        "04_lunch_break_laughter_v2.mp3",
        "Lunch Break Laughter",
        108,
        55,
        "funky_lunch",
        "Groove ceria dan jahil untuk obrolan serta tawa saat jam istirahat.",
        "electric piano, muted guitar, round bass, clarinet, pizzicato strings, funky drums",
        progression(
            (0, 5, 1, 4),
            (0, 5, 1, 4, 2, 5, 1, 4, 0, 2, 3, 4),
            (1, 2, 3, 4, 1, 2, 4, 4),
            (0, 5, 3, 4, 0, 2, 3, 4, 5, 1, 3, 4),
            (5, 2, 1, 4, 5, 3, 1, 4),
            (0, 5, 3, 4, 0, 2, 3, 4, 5, 1, 3, 4, 0, 2, 3, 4),
            (5, 3, 1, 4),
        ),
    ),
    Track(
        "05_after_class_adventure_v2.mp3",
        "After-Class Adventure",
        120,
        52,
        "orchestral_pop",
        "Uplifting dan sedikit sinematik, seperti petualangan kecil setelah bel pulang.",
        "acoustic guitar, grand piano, electric bass, violin, ensemble strings, cinematic pop drums",
        progression(
            (0, 3, 5, 4),
            (0, 4, 5, 3, 0, 2, 3, 4, 5, 3, 1, 4),
            (1, 3, 0, 4, 1, 3, 4, 4),
            (0, 4, 5, 3, 0, 4, 3, 4, 5, 2, 3, 4),
            (5, 3, 0, 4, 1, 5, 3, 4),
            (0, 4, 5, 3, 0, 4, 3, 4, 5, 2, 3, 4, 0, 4, 3, 4),
            (5, 3, 1, 4),
        ),
    ),
)


def section_for_bar(bar: int) -> tuple[Section, int]:
    for section in SECTIONS:
        if section.start <= bar < section.end:
            return section, bar - section.start
    raise ValueError(bar)


def midi_hz(note: int) -> float:
    return 440.0 * 2.0 ** ((note - 69) / 12.0)


def scale_note(tonic: int, degree: int) -> int:
    octave, index = divmod(degree, 7)
    return tonic + 12 * octave + MAJOR[index]


def chord_notes(track: Track, degree: int, add_seventh: bool = False) -> tuple[int, ...]:
    notes = [scale_note(track.tonic, degree + offset) for offset in (0, 2, 4)]
    if add_seventh:
        notes.append(scale_note(track.tonic, degree + 6))
    while np.mean(notes) < 57:
        notes = [note + 12 for note in notes]
    while np.mean(notes) > 68:
        notes = [note - 12 for note in notes]
    return tuple(notes)


def envelope(
    t: np.ndarray,
    gate: float,
    attack: float,
    decay: float,
    sustain: float,
    release: float,
) -> np.ndarray:
    env = np.zeros_like(t, dtype=np.float32)
    attack = max(attack, 0.001)
    decay = max(decay, 0.001)
    release = max(release, 0.001)
    a = t < attack
    env[a] = np.sin(t[a] / attack * math.pi / 2.0) ** 2
    d_end = min(gate, attack + decay)
    d = (t >= attack) & (t < d_end)
    if d_end > attack:
        env[d] = 1.0 + (sustain - 1.0) * (t[d] - attack) / (d_end - attack)
    s = (t >= d_end) & (t < gate)
    env[s] = sustain
    r = (t >= gate) & (t < gate + release)
    env[r] = sustain * 0.5 * (1.0 + np.cos(math.pi * (t[r] - gate) / release))
    return env


def filtered_noise(rng: np.random.Generator, count: int, cutoff: float, highpass: bool) -> np.ndarray:
    raw = rng.uniform(-1.0, 1.0, count).astype(np.float32)
    kind = "highpass" if highpass else "lowpass"
    sos = butter(2, cutoff, btype=kind, fs=SR, output="sos")
    return sosfilt(sos, raw).astype(np.float32)


def synth_note(instrument: str, note: int, gate: float, velocity: float, seed: int) -> np.ndarray:
    settings = {
        "piano": (0.008, 0.40),
        "upright": (0.010, 0.34),
        "rhodes": (0.025, 0.42),
        "acoustic_guitar": (0.004, 0.28),
        "nylon_guitar": (0.006, 0.32),
        "muted_guitar": (0.003, 0.12),
        "clean_guitar": (0.006, 0.38),
        "strings": (0.18, 0.62),
        "violin": (0.07, 0.42),
        "pizzicato": (0.004, 0.22),
        "flute": (0.045, 0.34),
        "clarinet": (0.035, 0.30),
        "bass": (0.008, 0.22),
        "picked_bass": (0.004, 0.18),
    }
    attack, release = settings[instrument]
    count = max(2, int(math.ceil((gate + release) * SR)))
    t = np.arange(count, dtype=np.float32) / SR
    freq = midi_hz(note)
    phase = 2.0 * math.pi * freq * t
    rng = np.random.default_rng(seed)

    if instrument in ("piano", "upright"):
        brightness = 0.92 if instrument == "piano" else 0.70
        signal = np.zeros(count, dtype=np.float32)
        cents = (-2.1, 0.0, 2.4)
        for string_index, detune in enumerate(cents):
            detuned = phase * 2.0 ** (detune / 1200.0)
            for harmonic, level in enumerate((1.0, 0.48, 0.25, 0.14, 0.075, 0.04), start=1):
                decay = np.exp(-(0.48 + harmonic * 0.24) * t / max(gate, 0.35))
                signal += (
                    level
                    * brightness
                    * decay
                    * np.sin(detuned * harmonic + 0.03 * harmonic * string_index)
                )
        hammer = filtered_noise(rng, count, 4800.0, True) * np.exp(-38.0 * t)
        signal = signal / 5.8 + 0.035 * hammer
        env = envelope(t, gate, attack, 0.32, 0.43, release)
    elif instrument == "rhodes":
        trem = 0.90 + 0.10 * np.sin(2.0 * math.pi * 4.6 * t)
        mod = 1.15 * np.sin(phase * 2.0) * np.exp(-2.4 * t)
        signal = trem * (0.78 * np.sin(phase + mod) + 0.18 * np.sin(phase * 3.0))
        env = envelope(t, gate, attack, 0.30, 0.56, release)
    elif instrument in ("acoustic_guitar", "nylon_guitar", "clean_guitar", "muted_guitar"):
        warmth = {"acoustic_guitar": 1.0, "nylon_guitar": 0.72, "clean_guitar": 1.15, "muted_guitar": 0.82}[instrument]
        signal = np.zeros(count, dtype=np.float32)
        for harmonic, level in enumerate((1.0, 0.48, 0.26, 0.14, 0.08, 0.045), start=1):
            string_decay = np.exp(-(1.15 + harmonic * 0.55) * t / max(gate, 0.18))
            signal += level * string_decay * np.sin(phase * harmonic * (1.0 + 0.00011 * harmonic))
        pick = filtered_noise(rng, count, 3100.0 if warmth < 1 else 4400.0, True)
        signal = warmth * signal / 2.15 + 0.045 * pick * np.exp(-42.0 * t)
        sustain = 0.08 if instrument == "muted_guitar" else 0.26
        env = envelope(t, gate, attack, 0.18, sustain, release)
    elif instrument in ("strings", "violin"):
        vibrato_rate = 5.1 if instrument == "violin" else 4.2
        vibrato_depth = 0.012 if instrument == "violin" else 0.005
        mod_phase = phase + vibrato_depth * np.sin(2.0 * math.pi * vibrato_rate * t)
        signal = np.zeros(count, dtype=np.float32)
        for cents, width in ((-5.0, 0.29), (0.0, 0.42), (4.0, 0.29)):
            voice = mod_phase * 2.0 ** (cents / 1200.0)
            for harmonic, level in enumerate((1.0, 0.48, 0.27, 0.17, 0.10, 0.06), start=1):
                signal += width * level * np.sin(voice * harmonic + harmonic * 0.04)
        bow = filtered_noise(rng, count, 2600.0, False) * 0.018
        signal = signal / 2.6 + bow
        if instrument == "strings":
            env = envelope(t, gate, attack, 0.38, 0.74, release)
        else:
            env = envelope(t, gate, attack, 0.24, 0.68, release)
    elif instrument == "pizzicato":
        signal = (
            np.sin(phase)
            + 0.40 * np.sin(phase * 2.0)
            + 0.20 * np.sin(phase * 3.0)
            + 0.08 * np.sin(phase * 5.0)
        )
        signal *= np.exp(-4.0 * t / max(gate, 0.1)) / 1.68
        env = envelope(t, gate, attack, 0.12, 0.05, release)
    elif instrument == "flute":
        vibrato = 0.010 * np.sin(2.0 * math.pi * 5.2 * t)
        breath = filtered_noise(rng, count, 3000.0, False)
        signal = (
            0.88 * np.sin(phase + vibrato)
            + 0.11 * np.sin(phase * 2.0)
            + 0.035 * breath
        )
        env = envelope(t, gate, attack, 0.22, 0.78, release)
    elif instrument == "clarinet":
        vibrato = 0.007 * np.sin(2.0 * math.pi * 4.8 * t)
        breath = filtered_noise(rng, count, 2500.0, False)
        signal = (
            0.78 * np.sin(phase + vibrato)
            + 0.25 * np.sin(phase * 3.0)
            + 0.10 * np.sin(phase * 5.0)
            + 0.025 * breath
        ) / 1.13
        env = envelope(t, gate, attack, 0.24, 0.72, release)
    elif instrument in ("bass", "picked_bass"):
        signal = 0.80 * np.sin(phase) + 0.23 * np.sin(phase * 2.0) + 0.10 * np.sin(phase * 3.0)
        if instrument == "picked_bass":
            signal += 0.035 * filtered_noise(rng, count, 2500.0, True) * np.exp(-45.0 * t)
        signal *= 0.91 + 0.09 * np.exp(-7.0 * t)
        env = envelope(t, gate, attack, 0.16, 0.58, release)
    else:
        raise ValueError(instrument)

    return (signal * env * velocity).astype(np.float32)


def add_wrapped(mix: np.ndarray, mono: np.ndarray, start: float, amplitude: float, pan: float) -> None:
    frames = len(mix)
    cursor = 0
    destination = int(round(start * SR)) % frames
    angle = (float(np.clip(pan, -1.0, 1.0)) + 1.0) * math.pi / 4.0
    gains = (math.cos(angle) * amplitude, math.sin(angle) * amplitude)
    while cursor < len(mono):
        take = min(len(mono) - cursor, frames - destination)
        segment = mono[cursor : cursor + take]
        mix[destination : destination + take, 0] += segment * gains[0]
        mix[destination : destination + take, 1] += segment * gains[1]
        cursor += take
        destination = 0


def put_note(
    mix: np.ndarray,
    track: Track,
    beat_at: float,
    beats: float,
    note: int,
    instrument: str,
    level: float,
    pan: float,
    seed: int,
) -> None:
    mono = synth_note(instrument, note, beats * track.beat, level, seed)
    add_wrapped(mix, mono, beat_at * track.beat, 1.0, pan)


def put_chord(
    mix: np.ndarray,
    track: Track,
    beat_at: float,
    beats: float,
    notes: tuple[int, ...],
    instrument: str,
    level: float,
    seed: int,
    spread: float = 0.64,
) -> None:
    for index, note in enumerate(notes):
        pan = 0.0 if len(notes) == 1 else -spread + 2.0 * spread * index / (len(notes) - 1)
        put_note(mix, track, beat_at, beats, note, instrument, level / math.sqrt(len(notes)), pan, seed + index)


DRUM_CACHE: dict[tuple[str, int], np.ndarray] = {}


def drum_sample(kind: str, variant: int) -> np.ndarray:
    key = (kind, variant % 5)
    if key in DRUM_CACHE:
        return DRUM_CACHE[key]
    rng = np.random.default_rng(SEED + 90_000 + hash(kind) % 10_000 + key[1] * 97)
    lengths = {
        "kick": 0.34, "snare": 0.30, "hat": 0.10, "open_hat": 0.38,
        "shaker": 0.14, "clap": 0.32, "tom_low": 0.42, "tom_high": 0.34,
        "crash": 1.45, "ride": 0.50, "rim": 0.18,
    }
    count = int(lengths[kind] * SR)
    t = np.arange(count, dtype=np.float32) / SR
    noise = rng.uniform(-1.0, 1.0, count).astype(np.float32)
    if kind == "kick":
        frequency = 49.0 + 76.0 * np.exp(-24.0 * t)
        phase = 2.0 * math.pi * np.cumsum(frequency) / SR
        sample = np.sin(phase) * np.exp(-13.5 * t)
        sample += 0.10 * filtered_noise(rng, count, 4200.0, True) * np.exp(-52.0 * t)
    elif kind == "snare":
        high = filtered_noise(rng, count, 1100.0, True)
        body = np.sin(2.0 * math.pi * 186.0 * t) + 0.45 * np.sin(2.0 * math.pi * 325.0 * t)
        sample = 0.72 * high * np.exp(-15.0 * t) + 0.22 * body * np.exp(-24.0 * t)
    elif kind == "clap":
        high = filtered_noise(rng, count, 1350.0, True)
        bursts = sum(np.exp(-95.0 * np.maximum(t - delay, 0.0)) * (t >= delay) for delay in (0.0, 0.026, 0.052))
        sample = 0.62 * high * bursts
    elif kind in ("hat", "open_hat", "crash", "ride", "shaker"):
        cutoff = 5200.0 if kind in ("hat", "open_hat") else 3100.0
        high = filtered_noise(rng, count, cutoff, True)
        metallic = sum(
            np.sin(2.0 * math.pi * freq * t + key[1] * 0.31) for freq in (3471.0, 4633.0, 5987.0, 7381.0)
        ) / 4.0
        decay = {"hat": 48.0, "open_hat": 9.0, "crash": 2.7, "ride": 7.0, "shaker": 31.0}[kind]
        level = {"hat": 0.72, "open_hat": 0.62, "crash": 0.72, "ride": 0.42, "shaker": 0.56}[kind]
        sample = level * (0.78 * high + 0.22 * metallic) * np.exp(-decay * t)
    elif kind in ("tom_low", "tom_high"):
        base = 112.0 if kind == "tom_low" else 168.0
        frequency = base + 46.0 * np.exp(-17.0 * t)
        phase = 2.0 * math.pi * np.cumsum(frequency) / SR
        sample = (np.sin(phase) + 0.22 * np.sin(phase * 2.0)) * np.exp(-10.0 * t)
        sample += 0.055 * noise * np.exp(-27.0 * t)
    elif kind == "rim":
        sample = (np.sin(2.0 * math.pi * 1580.0 * t) + 0.45 * np.sin(2.0 * math.pi * 2320.0 * t)) * np.exp(-49.0 * t)
    else:
        raise ValueError(kind)
    peak = float(np.max(np.abs(sample))) or 1.0
    result = (sample / peak).astype(np.float32)
    DRUM_CACHE[key] = result
    return result


def put_drum(
    mix: np.ndarray,
    track: Track,
    beat_at: float,
    kind: str,
    level: float,
    pan: float,
    variant: int,
) -> None:
    add_wrapped(mix, drum_sample(kind, variant), beat_at * track.beat, level, pan)


def melody_events(track_index: int, section: str, bar: int, degree: int) -> list[tuple[float, float, int]]:
    contours = (
        (0, 2, 4, 2, 1, 3, 5, 4, 2, 0, 1, 4, 6, 5, 3, 1),
        (0, 1, 3, 4, 2, 1, 5, 4, 3, 5, 6, 4, 2, 3, 1, 0),
        (0, 4, 3, 1, 2, 5, 4, 2, 6, 4, 3, 5, 2, 1, 3, 0),
        (0, 2, 1, 4, 3, 1, 5, 3, 2, 4, 6, 5, 2, 3, 1, 0),
        (0, 3, 4, 6, 5, 3, 1, 2, 4, 5, 7, 6, 4, 2, 1, 0),
    )[track_index]
    rhythms = {
        "intro": ((0.5, 0.8), (2.0, 0.65), (3.0, 0.75)),
        "A": ((0.0, 0.42), (0.75, 0.42), (1.5, 0.68), (2.5, 0.42), (3.25, 0.58)),
        "lift": ((0.0, 0.52), (0.5, 0.42), (1.25, 0.60), (2.0, 0.52), (2.75, 0.42), (3.25, 0.65)),
        "chorus": ((0.0, 0.44), (0.5, 0.44), (1.0, 0.72), (2.0, 0.44), (2.5, 0.44), (3.0, 0.82)),
        "bridge": ((0.5, 0.80), (1.75, 0.62), (2.75, 0.92)),
        "final_chorus": ((0.0, 0.42), (0.5, 0.42), (1.0, 0.42), (1.5, 0.68), (2.5, 0.42), (3.0, 0.72)),
        "loop_return": ((0.0, 0.65), (1.0, 0.52), (2.0, 0.65), (3.0, 0.80)),
    }[section]
    if section == "intro" and bar < 2:
        return []
    result: list[tuple[float, float, int]] = []
    phrase = bar // 4
    rotation = (bar * (track_index + 3) + phrase * 2) % len(contours)
    inversion = -1 if (phrase + track_index) % 5 == 3 else 1
    for event_index, (offset, length) in enumerate(rhythms):
        contour = contours[(rotation + event_index) % len(contours)]
        if event_index == len(rhythms) - 1 and bar % 4 == 3:
            contour = 0 if section not in ("lift", "chorus", "final_chorus") else 4
            length = min(0.95, 4.0 - offset)
        pitch_degree = degree + 7 + inversion * contour
        while pitch_degree < 7:
            pitch_degree += 7
        while pitch_degree > 16:
            pitch_degree -= 7
        result.append((offset, length, pitch_degree))
    return result


def arrange_harmony(mix: np.ndarray, track: Track, bar: int, section: Section, local: int, seed: int) -> None:
    degree = track.progression[bar]
    chord = chord_notes(track, degree, add_seventh=(bar + local) % 5 == 2)
    start = bar * 4.0
    energy = section.energy
    style = track.style

    sustained = "strings"
    sustained_level = 0.060 + 0.030 * energy
    if section.name == "intro":
        sustained_level *= 0.75
    put_chord(mix, track, start, 3.85, chord, sustained, sustained_level, seed + 100)

    if style in ("piano_pop", "orchestral_pop"):
        pattern = (0.0, 0.5, 1.5, 2.0, 2.5, 3.5)
        order = (0, 2, 1, 0, 2, 1)
        for i, offset in enumerate(pattern):
            note = chord[order[i] % len(chord)] + (12 if i % 3 else 0)
            put_note(mix, track, start + offset, 0.38, note, "piano", 0.095 * energy, -0.20 + 0.08 * (i % 2), seed + 200 + i)
        strum_offsets = (0.0, 1.0, 2.0, 3.0) if section.name in ("intro", "bridge") else (0.0, 0.75, 1.5, 2.0, 2.75, 3.5)
        for hit, offset in enumerate(strum_offsets):
            for index, note in enumerate(chord[:3]):
                put_note(mix, track, start + offset + index * 0.018, 0.36, note + 12, "acoustic_guitar", 0.045 * energy, 0.18 + index * 0.10, seed + 300 + hit * 7 + index)
    elif style == "acoustic_classroom":
        for pulse in (0.0, 1.0, 2.0, 3.0):
            put_chord(mix, track, start + pulse, 0.72, chord, "rhodes", 0.075 * energy, seed + 400 + int(pulse * 5), spread=0.70)
        order = (0, 2, 1, 2, 0, 1, 2, 1)
        for i, offset in enumerate(np.arange(0.0, 4.0, 0.5)):
            put_note(mix, track, start + float(offset), 0.36, chord[order[i] % len(chord)] + 12, "nylon_guitar", 0.075 * energy, -0.34, seed + 500 + i)
    elif style == "pop_rock":
        for pulse in np.arange(0.0, 4.0, 0.5):
            root = chord[0] - 12
            fifth = chord[2] - 12
            put_note(mix, track, start + float(pulse), 0.34, root if int(pulse * 2) % 3 else fifth, "clean_guitar", 0.105 * energy, -0.34, seed + 600 + int(pulse * 10))
            put_note(mix, track, start + float(pulse), 0.34, chord[0], "clean_guitar", 0.065 * energy, 0.30, seed + 700 + int(pulse * 10))
        if section.name in ("chorus", "final_chorus"):
            for pulse in (0.0, 1.0, 2.0, 3.0):
                put_chord(mix, track, start + pulse, 0.58, chord, "piano", 0.060, seed + 800 + int(pulse))
    elif style == "funky_lunch":
        for pulse in (0.0, 0.75, 1.5, 2.5, 3.25):
            put_chord(mix, track, start + pulse, 0.24, chord, "rhodes", 0.075 * energy, seed + 900 + int(pulse * 8), spread=0.72)
        for pulse in (0.5, 1.25, 2.0, 2.75, 3.5):
            put_chord(mix, track, start + pulse, 0.14, chord[:3], "muted_guitar", 0.058 * energy, seed + 1000 + int(pulse * 8), spread=0.58)
        if section.name in ("chorus", "final_chorus"):
            for pulse in (0.0, 1.0, 2.0, 3.0):
                put_note(mix, track, start + pulse, 0.38, chord[pulse.__int__() % 3] + 12, "pizzicato", 0.055, 0.34, seed + 1100 + int(pulse))


def arrange_bass(mix: np.ndarray, track: Track, bar: int, section: Section, seed: int) -> None:
    degree = track.progression[bar]
    next_degree = track.progression[(bar + 1) % 64]
    root = scale_note(track.tonic, degree) - 12
    while root > 48:
        root -= 12
    fifth = scale_note(track.tonic, degree + 4) - 12
    while fifth > 53:
        fifth -= 12
    approach = scale_note(track.tonic, next_degree) - 12
    while approach > 50:
        approach -= 12
    start = bar * 4.0
    instrument = "picked_bass" if track.style in ("acoustic_classroom", "pop_rock") else "bass"
    patterns = {
        "piano_pop": ((0.0, 0.72, root), (1.0, 0.58, fifth), (2.0, 0.72, root + 12), (3.0, 0.55, approach)),
        "acoustic_classroom": ((0.0, 0.68, root), (1.5, 0.42, fifth), (2.0, 0.68, root + 12), (3.25, 0.40, approach)),
        "pop_rock": ((0.0, 0.42, root), (0.5, 0.38, root), (1.5, 0.38, fifth), (2.0, 0.42, root + 12), (2.5, 0.38, root), (3.5, 0.38, approach)),
        "funky_lunch": ((0.0, 0.38, root), (0.75, 0.32, root + 12), (1.5, 0.36, fifth), (2.25, 0.34, root), (3.0, 0.32, approach), (3.5, 0.28, fifth)),
        "orchestral_pop": ((0.0, 0.70, root), (1.0, 0.55, fifth), (2.0, 0.70, root + 12), (3.0, 0.52, approach)),
    }[track.style]
    level = 0.16 * section.energy
    if section.name == "intro":
        level *= 0.68
    for i, (offset, length, note) in enumerate(patterns):
        put_note(mix, track, start + offset, length, note, instrument, level, -0.02, seed + i)


def arrange_melody(mix: np.ndarray, track: Track, track_index: int, bar: int, section: Section, local: int, seed: int) -> None:
    degree = track.progression[bar]
    events = melody_events(track_index, section.name, local + section.start, degree)
    leads = {
        "piano_pop": "piano" if section.name in ("A", "bridge") else "violin",
        "acoustic_classroom": "flute",
        "pop_rock": "clean_guitar" if section.name in ("chorus", "final_chorus") else "piano",
        "funky_lunch": "clarinet",
        "orchestral_pop": "violin" if section.name not in ("A", "bridge") else "piano",
    }
    lead = leads[track.style]
    start = bar * 4.0
    base_level = 0.13 if lead in ("piano", "clean_guitar") else 0.105
    if section.name == "intro":
        base_level *= 0.72
    for i, (offset, length, pitch_degree) in enumerate(events):
        pitch = scale_note(track.tonic, pitch_degree)
        while pitch > 84:
            pitch -= 12
        put_note(mix, track, start + offset, length, pitch, lead, base_level, 0.20, seed + i)

    # A separate countermelody appears only in lifts/choruses and changes every bar.
    if section.name in ("lift", "chorus", "final_chorus"):
        counter_instrument = "flute" if track.style not in ("acoustic_classroom", "funky_lunch") else "violin"
        counter_degree = degree + 9 + ((local * 3 + track_index) % 5)
        for i, offset in enumerate((0.5, 2.5)):
            pitch = scale_note(track.tonic, counter_degree - i * 2)
            while pitch > 82:
                pitch -= 12
            put_note(mix, track, start + offset, 1.10, pitch, counter_instrument, 0.043 + 0.008 * (section.name == "final_chorus"), -0.28, seed + 100 + i)


def arrange_drums(mix: np.ndarray, track: Track, bar: int, section: Section, local: int, seed: int) -> None:
    start = bar * 4.0
    energy = section.energy
    first = local == 0
    last = local == section.bars - 1
    if first and section.name in ("lift", "chorus", "final_chorus"):
        put_drum(mix, track, start, "crash", 0.16 * energy, -0.18, seed)

    if section.name == "intro":
        kicks = (0.0, 2.0) if local >= 2 else (0.0,)
        snares = (1.0, 3.0) if local >= 1 else (3.0,)
        hat_step = 1.0
    elif section.name == "bridge":
        kicks = (0.0, 2.5)
        snares = (2.0,)
        hat_step = 0.5
    elif track.style == "pop_rock":
        kicks = (0.0, 0.75, 2.0, 2.75, 3.5)
        snares = (1.0, 3.0)
        hat_step = 0.5
    elif track.style == "funky_lunch":
        kicks = (0.0, 1.5, 2.25, 3.5)
        snares = (1.0, 3.0)
        hat_step = 0.5
    elif track.style == "acoustic_classroom":
        kicks = (0.0, 2.0, 3.25)
        snares = (1.0, 3.0)
        hat_step = 0.5
    else:
        kicks = (0.0, 1.5, 2.0, 3.25) if section.energy >= 0.9 else (0.0, 2.0)
        snares = (1.0, 3.0)
        hat_step = 0.5

    for i, offset in enumerate(kicks):
        put_drum(mix, track, start + offset, "kick", 0.16 * energy, 0.0, seed + 10 + i)
    for i, offset in enumerate(snares):
        kind = "clap" if track.style == "acoustic_classroom" and section.energy >= 0.8 else "snare"
        put_drum(mix, track, start + offset, kind, 0.105 * energy, -0.06 if i % 2 == 0 else 0.07, seed + 20 + i)
    hat_kind = "shaker" if track.style == "acoustic_classroom" else "hat"
    offset = 0.0
    hit = 0
    while offset < 4.0:
        accent = 1.0 if hit % 2 == 0 else 0.72
        put_drum(mix, track, start + offset, hat_kind, 0.033 * energy * accent, 0.34, seed + 40 + hit)
        offset += hat_step
        hit += 1
    if section.name in ("chorus", "final_chorus") and local % 4 == 2:
        put_drum(mix, track, start + 3.5, "open_hat", 0.055, 0.30, seed + 70)
    if track.style == "funky_lunch" and local % 2 == 1:
        put_drum(mix, track, start + 2.75, "rim", 0.052, 0.24, seed + 72)
    if last or (section.name in ("chorus", "final_chorus") and local % 4 == 3):
        for i, (offset, kind) in enumerate(((2.5, "tom_high"), (3.0, "tom_high"), (3.5, "tom_low"), (3.75, "snare"))):
            put_drum(mix, track, start + offset, kind, 0.075 + 0.012 * i, -0.25 + i * 0.16, seed + 80 + i)


def add_room_and_master(mix: np.ndarray) -> np.ndarray:
    dry = mix.copy()
    # Wrapped stereo room taps preserve the loop boundary while adding depth.
    taps = ((0.031, 0.075, False), (0.047, 0.060, True), (0.083, 0.050, False), (0.131, 0.035, True), (0.211, 0.024, False))
    for seconds, gain, cross in taps:
        shifted = np.roll(dry, int(seconds * SR), axis=0)
        if cross:
            shifted = shifted[:, ::-1]
        mix += shifted * gain
    mix -= np.mean(mix, axis=0, keepdims=True)
    mix = np.tanh(mix * 1.10).astype(np.float32)
    peak = float(np.max(np.abs(mix))) or 1.0
    mix *= 0.90 / peak
    return mix


def compose(track: Track, track_index: int) -> np.ndarray:
    frames = int(round(track.seconds * SR))
    mix = np.zeros((frames, 2), dtype=np.float32)
    for bar in range(64):
        section, local = section_for_bar(bar)
        bar_seed = SEED + track_index * 100_000 + bar * 1_000
        arrange_harmony(mix, track, bar, section, local, bar_seed + 100)
        arrange_bass(mix, track, bar, section, bar_seed + 300)
        arrange_melody(mix, track, track_index, bar, section, local, bar_seed + 500)
        arrange_drums(mix, track, bar, section, local, bar_seed + 700)
    return add_room_and_master(mix)


def write_wav(path: Path, audio: np.ndarray) -> None:
    pcm = np.clip(audio * 32767.0, -32768, 32767).astype("<i2")
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(SR)
        wav.writeframes(pcm.tobytes())


def encode(wav_path: Path, mp3_path: Path, track: Track) -> None:
    subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-i", str(wav_path),
            "-codec:a", "libmp3lame", "-b:a", "192k", "-ar", str(SR), "-ac", "2",
            "-metadata", f"title={track.title}",
            "-metadata", "artist=First Love Original Score",
            "-metadata", "comment=Original 64-bar procedural composition; no downloaded samples",
            str(mp3_path),
        ],
        check=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=Path("assets/generated/audio/bgm_choices"))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for old_name in OLD_FILES:
        (args.out / old_name).unlink(missing_ok=True)
    for index, track in enumerate(TRACKS):
        target = args.out / track.filename
        temporary = args.out / f".{target.stem}.wav"
        print(f"[{index + 1}/5] Composing {track.title}: 64 bars, {track.seconds:.2f}s, {track.bpm} BPM", flush=True)
        try:
            audio = compose(track, index)
            write_wav(temporary, audio)
            encode(temporary, target, track)
        finally:
            temporary.unlink(missing_ok=True)
        del audio
        gc.collect()
        print(f"      wrote {target}", flush=True)


if __name__ == "__main__":
    main()
