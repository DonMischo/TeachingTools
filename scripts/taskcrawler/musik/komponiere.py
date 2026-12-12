"""Musik der TaskCrawler-Welten in REAPER setzen und rendern: sechs moderne Schleifen, je eine pro Baukasten-Welt.

    antike         Tempel:         D dorisch, weite Chorfläche, Harfenfiguren, Pauken, Subbass (filmisch, 72 BPM)
    burg           Burg:           c-Moll, Blechfläche, marschierende Pauken, Streicher-Ostinato (84 BPM)
    hoehle         Kristallhöhle:  E phrygisch/lydisch, Drohnen, Glasglocken mit Echo, Tropfen (Ambient, 58 BPM)
    neon           Neon:           a-Moll Synthwave, Pump-Bass, Arpeggio mit Echo, Kick und Clap (108 BPM)
    pilzwald       Pilzwald:       G lydisch, Marimba-Figuren, Funkeln, warme Fläche (verspielt, 84 BPM)
    viktorianisch  Viktorianisch:  a-Moll harmonisch im Walzertakt, Cembalo, Spieluhr, Streicher (100 BPM)

Es klingen nur REAPERs eigene Instrumente (ReaSynth mit ReaVerbate); die Echos der Arpeggios sind als Noten gesetzt.
Gerendert wird in REAPER nach scripts/taskcrawler/musik/themen/<welt>.wav (Länge der Schleife plus Hallfahne);
`zu_mp3.py` legt die Hallfahne über den Anfang (nahtlose Schleife), gleicht die Lautstärke an und schreibt
frontend/public/gebaeude/musik/<welt>.mp3.

Aufruf (REAPER läuft, leeres Projekt):
    uv run --with python-reapy python scripts/taskcrawler/musik/komponiere.py            # alle sechs nacheinander
    uv run --with python-reapy python scripts/taskcrawler/musik/komponiere.py neon       # eine Welt
"""
import random
import sys
import time
from pathlib import Path

import reapy
from reapy import reascript_api as RPR

AUS = Path(__file__).resolve().parent / "themen"
FAHNE = 6.0  # Sekunden Hallfahne hinter der Schleife

# ── Klänge: ReaSynth (Attack, Release, Rechteck, Sägezahn, Dreieck, Lautstärke, Decay, Sinus dazu, Sinus-Stimmung, Sustain),
#    ReaVerbate (nass, Raum) ──
KLANG = {
    "chor":    ((0.45, 0.55, 0.0, 0.10, 0.60, 0.14, 0.60, 0.45, 0.50, 0.85), (0.50, 0.90)),
    "pad":     ((0.55, 0.60, 0.0, 0.25, 0.50, 0.13, 0.60, 0.30, 0.50, 0.85), (0.45, 0.85)),
    "harfe":   ((0.00, 0.22, 0.0, 0.06, 0.80, 0.22, 0.20, 0.35, 0.75, 0.02), (0.36, 0.65)),
    "pauke":   ((0.00, 0.12, 0.0, 0.00, 0.90, 0.38, 0.10, 0.70, 0.25, 0.00), (0.30, 0.70)),
    "sub":     ((0.10, 0.30, 0.0, 0.00, 0.30, 0.25, 0.50, 0.90, 0.50, 0.90), (0.15, 0.40)),
    "bass":    ((0.02, 0.18, 0.0, 0.30, 0.50, 0.22, 0.30, 0.50, 0.50, 0.65), (0.12, 0.35)),
    "blech":   ((0.14, 0.18, 0.2, 0.80, 0.10, 0.13, 0.40, 0.00, 0.50, 0.70), (0.30, 0.65)),
    "streicher": ((0.05, 0.12, 0.0, 0.55, 0.35, 0.15, 0.25, 0.10, 0.50, 0.30), (0.28, 0.55)),
    "glocke":  ((0.00, 0.45, 0.0, 0.00, 0.50, 0.18, 0.30, 0.90, 0.92, 0.00), (0.55, 0.92)),
    "tropfen": ((0.00, 0.30, 0.0, 0.00, 0.20, 0.16, 0.12, 1.00, 0.97, 0.00), (0.60, 0.95)),
    "arp":     ((0.00, 0.10, 0.0, 0.70, 0.20, 0.15, 0.15, 0.00, 0.50, 0.10), (0.30, 0.60)),
    "lead":    ((0.02, 0.20, 0.6, 0.10, 0.00, 0.13, 0.30, 0.00, 0.50, 0.60), (0.35, 0.70)),
    "kick":    ((0.00, 0.10, 0.0, 0.00, 0.90, 0.45, 0.04, 0.70, 0.20, 0.00), (0.04, 0.15)),
    "clap":    ((0.00, 0.06, 0.8, 0.30, 0.00, 0.15, 0.05, 0.00, 0.50, 0.00), (0.25, 0.55)),
    "marimba": ((0.00, 0.16, 0.0, 0.00, 0.85, 0.22, 0.14, 0.45, 0.62, 0.02), (0.30, 0.55)),
    "cembalo": ((0.00, 0.10, 0.1, 0.60, 0.20, 0.14, 0.16, 0.00, 0.50, 0.04), (0.28, 0.55)),
    "spieluhr": ((0.00, 0.35, 0.0, 0.00, 0.30, 0.17, 0.22, 0.95, 0.95, 0.00), (0.45, 0.80)),
}

# ── Töne und Akkorde (MIDI-Nummern) ──
GRUND = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "C#": 1, "D#": 3, "A#": 10, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
ART = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11), "m9": (0, 3, 7, 10, 14),
       "sus": (0, 5, 7), "sus2": (0, 2, 7), "dim": (0, 3, 6), "5": (0, 7, 12), "maj9": (0, 4, 7, 11, 14)}


def ton(name):
    """»D4«, »Bb3«, »F#5« → MIDI-Nummer"""
    n = GRUND[name[:-1]]
    return 12 * (int(name[-1]) + 1) + n


def akkord(name, oktave):
    """»Dm«, »Bb«, »Em9« → Töne mit dem Grundton in `oktave`"""
    i = 2 if len(name) > 1 and name[1] in "b#" else 1
    return [ton(f"{name[:i]}{oktave}") + s for s in ART[name[i:]]]


# ── REAPER ──
BPM = 100.0


def spur(nr, name, klang, db=0.0):
    RPR.InsertTrackAtIndex(nr, True)
    tr = RPR.GetTrack(0, nr)
    RPR.GetSetMediaTrackInfo_String(tr, "P_NAME", name, True)
    synth, hall = KLANG[klang]
    fx = RPR.TrackFX_AddByName(tr, "ReaSynth", False, -1)
    for i, wert in enumerate(synth):
        RPR.TrackFX_SetParamNormalized(tr, fx, i, wert)
    v = RPR.TrackFX_AddByName(tr, "ReaVerbate", False, -1)
    RPR.TrackFX_SetParamNormalized(tr, v, 0, hall[0]); RPR.TrackFX_SetParamNormalized(tr, v, 2, hall[1]); RPR.TrackFX_SetParamNormalized(tr, v, 3, 0.65)
    RPR.SetMediaTrackInfo_Value(tr, "D_VOL", 10 ** (db / 20))
    return tr


def noten(tr, liste, ende_schlaege):
    """liste: (Beginn in Schlägen, Dauer in Schlägen, Ton, Anschlag); Noten hinter dem Ende gibt es nicht"""
    sek = 60.0 / BPM
    item = RPR.CreateNewMIDIItemInProj(tr, 0.0, ende_schlaege * sek + FAHNE, False)[0]  # Item reicht über die Schleife: Hallfahne wird mitgerendert
    take = RPR.GetActiveTake(item)
    for beginn, dauer, hoehe, anschlag in liste:
        if beginn >= ende_schlaege - 1e-6:
            continue
        a = RPR.MIDI_GetPPQPosFromProjTime(take, beginn * sek)
        b = RPR.MIDI_GetPPQPosFromProjTime(take, min(beginn + dauer, ende_schlaege) * sek)
        RPR.MIDI_InsertNote(take, False, False, a, b, 0, int(hoehe), int(max(1, min(127, anschlag))), True)
    RPR.MIDI_Sort(take)


# ── Muster ──
def flaeche(akk, takt, oktave=3, anschlag=70, oben=True):
    """gehaltene Akkorde, einer je Takt-Gruppe; akk: Liste (Name, Takte)"""
    out, t = [], 0.0
    for name, takte in akk:
        for h in akkord(name, oktave) + ([akkord(name, oktave)[0] + 24] if oben else []):
            out.append((t, takte * takt - 0.05, h, anschlag))
        t += takte * takt
    return out


def grund(akk, takt, oktave=2, anschlag=80, muster=None):
    """Grundton je Akkord; muster: [(Schlag, Dauer)] je Takt, sonst ganzer Akkord"""
    out, t = [], 0.0
    for name, takte in akk:
        h = akkord(name, oktave)[0]
        if muster:
            for k in range(takte):
                for s, d in muster:
                    out.append((t + k * takt + s, d, h, anschlag - (8 if s % takt else 0)))
        else:
            out.append((t, takte * takt - 0.05, h, anschlag))
        t += takte * takt
    return out


def figur(akk, takt, schritt, stufen, oktave=4, anschlag=70, dauer=None, echo=0):
    """Arpeggio: `stufen` indexiert die Akkordtöne (mit Oktavsprung bei Index ≥ Länge); optional Echos (Schlag-Abstand, Anzahl)"""
    out, t = [], 0.0
    for name, takte in akk:
        ts = akkord(name, oktave)
        for k in range(int(takte * takt / schritt)):
            i = stufen[k % len(stufen)]
            if i is None:
                continue
            h = ts[i % len(ts)] + 12 * (i // len(ts))
            b = t + k * schritt
            out.append((b, dauer or schritt * 0.9, h, anschlag - (6 if k % len(stufen) else 0)))
            for e in range(1, echo + 1):
                out.append((b + e * 0.75, (dauer or schritt) * 0.7, h, anschlag * (0.55 ** e)))
        t += takte * takt
    return out


def melodie(zeilen, anschlag=88):
    """zeilen: Liste (Ton oder None, Dauer in Schlägen), fortlaufend"""
    out, t = [], 0.0
    for name, d in zeilen:
        if name:
            out.append((t, d * 0.94, ton(name) if isinstance(name, str) else name, anschlag))
        t += d
    return out


def funkeln(r, laenge, tonleiter, dichte, ab=0.0, anschlag=64):
    """verstreute Einzeltöne (Glocken, Tropfen) mit Zufall aus einer festen Reihe"""
    out, t = [], ab
    while t < laenge:
        out.append((t, 1.5, r.choice(tonleiter), anschlag + r.randint(-10, 10)))
        t += r.choice(dichte)
    return out


def schlag(muster, laenge_schlaege, schlaege_je_schritt=0.25):
    """Schrittfolge, z. B. »x...x...«: ein Ton je x; Wiederholung bis zur Länge"""
    out, n = [], len(muster)
    for k in range(int(laenge_schlaege / schlaege_je_schritt)):
        z = muster[k % n]
        if z != ".":
            out.append((k * schlaege_je_schritt, 0.2, 0, 100 if z == "X" else 78))
    return out


def mit_ton(liste, h):
    return [(b, d, h, v) for b, d, _, v in liste]


# ── Die sechs Welten ──
def antike(r):
    bpm, takt = 72, 4
    ak = [("Dm", 2), ("Bb", 2), ("C", 2), ("Dm", 2), ("Gm", 2), ("Bb", 2), ("A", 2), ("Dm", 2)]
    n = 16 * takt
    m = [("A4", 4), ("F5", 2), ("E5", 2), ("D5", 4), ("A4", 4), ("C5", 2), ("D5", 2), ("E5", 6), (None, 2),
         ("F5", 2), ("G5", 2), ("A5", 4), ("G5", 2), ("F5", 2), ("D5", 4), ("E5", 2), ("F5", 2), ("E5", 4), ("A4", 4),
         ("D5", 4), ("C#5", 4), ("D5", 8)]
    return bpm, n, [
        ("Chor", "chor", -4, flaeche(ak, takt, 3, 72)),
        ("Harfe", "harfe", -5, figur(ak, takt, 0.5, [0, 1, 2, 3, 2, 1, 1, 2], 4, 66, dauer=1.6)),
        ("Flöte-Lead", "lead", -10, melodie(m, 80)),
        ("Pauke", "pauke", -6, [(b, 0.5, ton("D2") if (b // 4) % 2 == 0 else ton("A1"), v) for b, v in
                                  [(t, 100 if t % 8 == 0 else 78) for t in range(0, n, 4)] + [(t + 2, 62) for t in range(0, n, 8)]]),
        ("Sub", "sub", -7, grund(ak, takt, 1, 90)),
    ]


def burg(r):
    bpm, takt = 84, 4
    ak = [("Cm", 2), ("Ab", 2), ("Eb", 2), ("Bb", 2), ("Cm", 2), ("Ab", 2), ("Fm", 2), ("G", 2)]
    n = 16 * takt
    marsch = [(t, 0.4, ton("C2"), 104) for t in range(0, n, 4)] + [(t + 2, 0.4, ton("G1"), 88) for t in range(0, n, 4)] + \
             [(t + 3.5, 0.25, ton("G1"), 60) for t in range(0, n, 8)]
    m = [("G4", 3), ("Bb4", 1), ("C5", 4), ("Eb5", 3), ("D5", 1), ("C5", 4), ("Bb4", 3), ("C5", 1), ("Eb5", 2), ("G5", 2),
         ("F5", 4), ("D5", 4), ("Eb5", 2), ("D5", 2), ("C5", 4), ("Ab4", 4), ("G4", 8)]
    return bpm, n, [
        ("Blech", "blech", -8, flaeche(ak, takt, 3, 74, oben=False)),
        ("Horn-Lead", "blech", -9, [(b, d, h + 12 * 0, v) for b, d, h, v in melodie(m, 86)]),
        ("Streicher", "streicher", -8, figur(ak, takt, 0.5, [0, 0, 1, 0, 0, 1, 2, 1], 3, 70, dauer=0.45)),
        ("Pauken", "pauke", -5, marsch),
        ("Sub", "sub", -7, grund(ak, takt, 1, 92)),
    ]


def hoehle(r):
    bpm, takt = 58, 4
    ak = [("Em9", 4), ("Cmaj7", 4), ("Am9", 4), ("Bsus", 2), ("B", 2)]
    n = 16 * takt
    pent = [ton(x) for x in ["E5", "G5", "B5", "D6", "E6", "F#5", "A5", "B6"]]
    tropf = [ton(x) for x in ["B6", "E6", "G6", "D6"]]
    return bpm, n, [
        ("Drohne", "sub", -5, grund(ak, takt, 1, 80)),
        ("Fläche", "pad", -6, flaeche(ak, takt, 3, 62)),
        ("Glasglocken", "glocke", -8, funkeln(r, n - 4, pent, [3, 4, 5, 2, 6], 2, 66)),
        ("Echo-Glocken", "glocke", -14, [(b + 1.5, d, h, v * 0.5) for b, d, h, v in funkeln(random.Random(9), n - 4, pent, [4, 5, 7], 3, 60)]),
        ("Tropfen", "tropfen", -12, funkeln(r, n - 2, tropf, [5, 7, 3, 9, 4], 1, 58)),
    ]


def neon(r):
    bpm, takt = 108, 4
    ak = [("Am", 2), ("F", 2), ("C", 2), ("G", 2), ("Am", 2), ("F", 2), ("Dm", 2), ("E", 2)]
    n = 16 * takt
    bass = grund(ak, takt, 3, 80, muster=[(0, 0.4), (0.5, 0.4), (1, 0.4), (1.5, 0.4), (2, 0.4), (2.5, 0.4), (3, 0.4), (3.5, 0.4)])
    m = [("E5", 1.5), ("A5", 1.5), ("G5", 1), ("E5", 4), ("D5", 1.5), ("F5", 1.5), ("E5", 1), ("C5", 4),
         ("E5", 1.5), ("G5", 1.5), ("A5", 1), ("B5", 4), ("C6", 1.5), ("B5", 1.5), ("G5", 1), ("E5", 4)]
    return bpm, n, [
        ("Kick", "kick", -8, [(t, 0.25, ton("C1") + 12, 112) for t in range(0, n)]),
        ("Clap", "clap", -11, [(t, 0.15, ton("D3"), 96) for t in range(1, n, 2)]),
        ("Bass", "bass", -10, bass),
        ("Arp", "arp", -7, figur(ak, takt, 0.25, [0, 2, 1, 2, 0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 4, 2], 4, 68, dauer=0.2, echo=2)),
        ("Pad", "pad", -10, flaeche(ak, takt, 3, 60)),
        ("Lead", "lead", -7, melodie(m * 2, 82)),
    ]


def pilzwald(r):
    bpm, takt = 84, 4
    ak = [("Gmaj7", 2), ("D", 2), ("Em", 2), ("Cmaj7", 2), ("Gmaj7", 2), ("Bm", 2), ("Cmaj7", 2), ("D", 2)]
    n = 16 * takt
    skala = [ton(x) for x in ["G5", "A5", "B5", "D6", "E6", "F#6", "G6"]]
    return bpm, n, [
        ("Marimba", "marimba", -5, figur(ak, takt, 0.5, [0, 2, 1, 3, 2, 1, 4, 2], 4, 74, dauer=0.5)),
        ("Marimba tief", "marimba", -9, grund(ak, takt, 3, 70, muster=[(0, 0.8), (2.5, 0.5)])),
        ("Fläche", "pad", -7, flaeche(ak, takt, 3, 58)),
        ("Funkeln", "glocke", -12, funkeln(r, n - 3, skala, [1.5, 2, 3, 2.5, 1], 1, 62)),
        ("Bass", "bass", -9, grund(ak, takt, 2, 76, muster=[(0, 1.2), (2, 0.8)])),
    ]


def viktorianisch(r):
    bpm, takt = 100, 3
    ak = [("Am", 2), ("E7", 2), ("Am", 2), ("Dm", 2), ("E", 2), ("Am", 2), ("F", 2), ("E7", 2)]
    n = 16 * takt
    wal = []
    t = 0.0
    for name, takte in ak:
        ts = akkord(name, 3)
        for k in range(takte):
            b = t + k * takt
            wal += [(b, 0.9, ts[0] - 12, 84), (b + 1, 0.8, ts[1] + 12, 62), (b + 1.5, 0.4, ts[2] + 12, 54), (b + 2, 0.8, ts[1] + 12, 60), (b + 2.5, 0.4, ts[2] + 12, 52)]
        t += takte * takt
    m = [("E5", 2), ("A5", 1), ("C6", 2), ("B5", 1), ("G#5", 3), ("E5", 3), ("A5", 1), ("B5", 1), ("C6", 1), ("D6", 3), ("A5", 3),
         ("F5", 2), ("E5", 1), ("F5", 2), ("D5", 1), ("E5", 3), ("D5", 3), ("C5", 2), ("D5", 1), ("E5", 3), ("A4", 3)]
    return bpm, n, [
        ("Cembalo", "cembalo", -7, wal),
        ("Spieluhr", "spieluhr", -9, melodie(m, 78)),
        ("Streicher", "pad", -9, flaeche(ak, takt, 3, 56)),
        ("Cello", "streicher", -8, grund(ak, takt, 2, 74, muster=[(0, 1.4)])),
    ]


WELTEN = {"antike": antike, "burg": burg, "hoehle": hoehle, "neon": neon, "pilzwald": pilzwald, "viktorianisch": viktorianisch}


def setze(welt):
    global BPM
    while RPR.CountTracks(0):
        RPR.DeleteTrack(RPR.GetTrack(0, 0))
    bpm, schlaege, spuren = WELTEN[welt](random.Random(sum(map(ord, welt))))
    BPM = bpm
    RPR.SetCurrentBPM(0, bpm, True)  # vor den Noten: sie werden in Sekunden gesetzt
    for i, (name, klang, db, liste) in enumerate(spuren):
        noten(spur(i, name, klang, db), liste, schlaege)
    RPR.UpdateArrange()
    return schlaege * 60.0 / bpm


def rendere(welt, laenge):
    AUS.mkdir(parents=True, exist_ok=True)
    ziel = AUS / f"{welt}.wav"
    ziel.unlink(missing_ok=True)
    (AUS / f"{welt}.laenge").write_text(f"{laenge:.6f}")
    RPR.GetSetProjectInfo_String(0, "RENDER_FILE", str(AUS), True)
    RPR.GetSetProjectInfo_String(0, "RENDER_PATTERN", welt, True)
    for schluessel, wert in (("RENDER_SETTINGS", 0), ("RENDER_BOUNDSFLAG", 0), ("RENDER_SRATE", 44100), ("RENDER_CHANNELS", 2)):
        RPR.GetSetProjectInfo(0, schluessel, wert, True)
    # ganzes Projekt: Länge der Schleife plus Hallfahne (Länge des letzten Items + Fahne über die Rendergrenzen)
    RPR.GetSetProjectInfo(0, "RENDER_BOUNDSFLAG", 1, True)       # ganzes Projekt (Items reichen bis Schleife + Fahne)
    RPR.Main_OnCommand(42230, 0)                                  # Rendern mit den letzten Einstellungen, Fenster schließt sich
    return ziel


if __name__ == "__main__":
    welten = sys.argv[1:] or list(WELTEN)
    with reapy.inside_reaper():
        for w in welten:
            laenge = setze(w)
            ziel = rendere(w, laenge)
            print(f"{w}: {laenge:.1f} s, Datei {ziel}", flush=True)
    for w in welten:
        f = AUS / f"{w}.wav"
        for _ in range(60):
            if f.exists() and f.stat().st_size > 1000:
                break
            time.sleep(1)
        print(w, "gerendert" if f.exists() else "FEHLT", f.stat().st_size // 1024 if f.exists() else 0, "KB")
