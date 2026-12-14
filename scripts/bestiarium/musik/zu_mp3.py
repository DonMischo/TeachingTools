"""WAV-Themen aus themen.py in MP3 umwandeln (Browser spielen MP3 überall; WAV wäre zu groß).

Aufruf (aus dem TeachingTools-Ordner):
    uv run --with lameenc python scripts/bestiarium/musik/zu_mp3.py
Liest scripts/bestiarium/musik/themen/*.wav, schreibt daneben *.mp3 (128 kbit/s, mono).
"""
import sys
import wave
from pathlib import Path

import lameenc
import numpy as np


def umwandeln(wav: Path) -> Path:
    with wave.open(str(wav), "rb") as w:
        rate = w.getframerate()
        daten = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
    enc = lameenc.Encoder()
    enc.set_bit_rate(128)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    mp3 = enc.encode(daten.tobytes()) + enc.flush()
    ziel = wav.with_suffix(".mp3")
    ziel.write_bytes(mp3)
    return ziel


if __name__ == "__main__":
    ordner = Path(__file__).resolve().parent / "themen"
    for wav in sorted(ordner.glob("*.wav")):
        ziel = umwandeln(wav)
        print(f"{ziel.name:26s} {ziel.stat().st_size / 1024:7.0f} KB")
    sys.exit(0)
