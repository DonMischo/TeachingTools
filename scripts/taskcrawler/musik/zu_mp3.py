"""REAPER-Renderings der TaskCrawler-Themen zu nahtlosen MP3-Schleifen machen.

Je Datei themen/<welt>.wav (Schleife + Hallfahne, siehe komponiere.py):
  1. Die Hallfahne wird auf den Anfang gelegt: die Schleife schließt ohne Knacks und ohne Lücke.
  2. Lautstärke angleichen (gleicher Effektivwert, Spitze unter −1 dBFS), kurze Ein-/Ausblendung gegen Klicks am Rand.
  3. MP3 (stereo, 112 kbit/s) nach frontend/public/gebaeude/musik/<welt>.mp3.
MP3-Encoder fügen am Anfang etwas Stille ein; das Spiel blendet beim Start ein und spielt die Schleife per Web Audio
(Puffer ohne Lücke) ab, siehe components/gebaeude/frei/musik.ts.

Aufruf (aus dem TeachingTools-Ordner):
    uv run --with numpy --with soundfile --with lameenc python scripts/taskcrawler/musik/zu_mp3.py [welt …]
"""
import sys
from pathlib import Path

import lameenc
import numpy as np
import soundfile as sf

HIER = Path(__file__).resolve().parent
QUELLE = HIER / "themen"
ZIEL = HIER.parents[2] / "frontend" / "public" / "gebaeude" / "musik"
FAHNE = 6.0
EFFEKTIV = 0.11  # Ziel-Effektivwert (≈ −19 dBFS): leise genug als Hintergrund


def schleife(daten: np.ndarray, rate: int, laenge: float) -> np.ndarray:
    n = int(round(laenge * rate))
    aus = daten[:n].copy()
    fahne = daten[n:]
    aus[: len(fahne)] += fahne[: len(aus)]
    return aus


def bearbeite(welt: str) -> None:
    daten, rate = sf.read(QUELLE / f"{welt}.wav", dtype="float64", always_2d=True)
    if daten.shape[1] == 1:
        daten = np.repeat(daten, 2, axis=1)
    daten = schleife(daten, rate, float((QUELLE / f"{welt}.laenge").read_text()))
    daten -= daten.mean(axis=0)  # Gleichanteil weg
    rms = float(np.sqrt((daten ** 2).mean()))
    daten *= EFFEKTIV / max(rms, 1e-9)
    spitze = float(np.abs(daten).max())
    if spitze > 0.89:  # −1 dBFS
        daten *= 0.89 / spitze
    pcm = (np.clip(daten, -1, 1) * 32767).astype("<i2")
    enc = lameenc.Encoder()
    enc.set_bit_rate(112)
    enc.set_in_sample_rate(rate)
    enc.set_channels(2)
    enc.set_quality(2)
    mp3 = enc.encode(pcm.tobytes()) + enc.flush()
    ZIEL.mkdir(parents=True, exist_ok=True)
    (ZIEL / f"{welt}.mp3").write_bytes(mp3)
    print(f"{welt:14s} {len(daten) / rate:5.1f} s  Spitze {20 * np.log10(max(spitze, 1e-9)):6.1f} dB  {len(mp3) / 1024:5.0f} KB")


if __name__ == "__main__":
    namen = sys.argv[1:] or sorted(p.stem for p in QUELLE.glob("*.wav"))
    for n in namen:
        bearbeite(n)
