"""Musik des Bestiariums in REAPER setzen: drei kurze Stücke, die sich wiederholen lassen.

    aldermark   Hauptstadt und Innenräume: dorisch auf D, Laute, Flöte, Bordun, leise Handtrommel
    wiesen      Dorf, Wald, Gewässer, Burg, Mythischer Wald: mixolydisch auf G im Dreiertakt, Harfe und Flöte
    nachtwege   Finsterwald und Friedhof: äolisch auf A, langsame Fläche, einzelne Glockentöne

Es klingen nur REAPERs eigene Instrumente (ReaSynth mit Hall) — warm und schlicht, kein Orchester.
Das Skript baut das Stück im offenen REAPER (leeres Projekt) über reapy; gerendert wird danach in REAPER
(Datei → Rendern, OGG) bzw. über den MCP-Befehl render_project nach frontend/public/bestiarium/musik/<stück>.ogg.

Aufruf (REAPER läuft, reapy ist eingerichtet):  uv run --with python-reapy python scripts/bestiarium/musik/komponiere.py aldermark
"""
import sys

import reapy
from reapy import reascript_api as RPR

TON = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hoehe(name):
    """»A4«, »Bb3«, »F#5« → MIDI-Nummer"""
    n, rest = TON[name[0]], name[1:]
    if rest[0] in "#b":
        n += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + n


AKKORD = {"Dm": ["D", "F", "A"], "C": ["C", "E", "G"], "G": ["G", "B", "D"], "Am": ["A", "C", "E"], "F": ["F", "A", "C"],
          "Em": ["E", "G", "B"], "E": ["E", "G#", "B"], "D": ["D", "F#", "A"]}
# Klang je Instrument: ReaSynth (Attack, Release, Rechteck, Sägezahn, Dreieck, Lautstärke, Decay, Sinus dazu, Sinus-Stimmung, Sustain), Hall (nass, Raum)
KLANG = {
    "floete": ((0.10, 0.16, 0.0, 0.03, 0.75, 0.20, 0.45, 0.45, 0.50, 0.80), (0.38, 0.62)),
    "laute": ((0.0, 0.14, 0.0, 0.22, 0.55, 0.22, 0.13, 0.25, 0.75, 0.04), (0.24, 0.45)),
    "harfe": ((0.0, 0.22, 0.0, 0.06, 0.80, 0.22, 0.20, 0.35, 0.75, 0.02), (0.36, 0.60)),
    "glocke": ((0.0, 0.40, 0.0, 0.0, 0.50, 0.18, 0.30, 0.90, 0.92, 0.0), (0.50, 0.85)),
    "bordun": ((0.22, 0.30, 0.0, 0.05, 0.80, 0.16, 0.50, 0.20, 0.50, 0.85), (0.25, 0.50)),
    "flaeche": ((0.55, 0.55, 0.0, 0.10, 0.55, 0.12, 0.60, 0.30, 0.50, 0.80), (0.55, 0.90)),
    "trommel": ((0.0, 0.06, 0.0, 0.0, 0.90, 0.30, 0.05, 0.60, 0.25, 0.0), (0.12, 0.30)),
}
REIHE = (0, 1, 2, 3, 4, 5, 6, 7, 8, 9)   # ReaSynth-Parameter in der Reihenfolge von KLANG


def spur(nr, name, klang, db=0.0):
    RPR.InsertTrackAtIndex(nr, True)
    tr = RPR.GetTrack(0, nr)
    RPR.GetSetMediaTrackInfo_String(tr, "P_NAME", name, True)
    synth, hall = KLANG[klang]
    fx = RPR.TrackFX_AddByName(tr, "ReaSynth", False, -1)
    for i, wert in zip(REIHE, synth):
        RPR.TrackFX_SetParamNormalized(tr, fx, i, wert)
    v = RPR.TrackFX_AddByName(tr, "ReaVerbate", False, -1)
    RPR.TrackFX_SetParamNormalized(tr, v, 0, hall[0]); RPR.TrackFX_SetParamNormalized(tr, v, 2, hall[1]); RPR.TrackFX_SetParamNormalized(tr, v, 3, 0.65)
    RPR.SetMediaTrackInfo_Value(tr, "D_VOL", 10 ** (db / 20))
    return tr


def noten(tr, liste, ende):
    """liste: (Beginn in Schlägen, Dauer in Schlägen, Ton, Anschlag)"""
    item = RPR.CreateNewMIDIItemInProj(tr, 0.0, ende, False)[0]
    take = RPR.GetActiveTake(item)
    sek = 60.0 / BPM
    for beginn, dauer, ton, anschlag in liste:
        a = RPR.MIDI_GetPPQPosFromProjTime(take, beginn * sek)
        b = RPR.MIDI_GetPPQPosFromProjTime(take, (beginn + dauer) * sek)
        RPR.MIDI_InsertNote(take, False, False, a, b, 0, hoehe(ton) if isinstance(ton, str) else ton, anschlag, True)
    RPR.MIDI_Sort(take)


def melodie(takte, je_takt, ab_takt, anschlag=92):
    """takte: Liste von Takten, jeder eine Liste (Ton oder None, Schläge)"""
    out = []
    for i, takt in enumerate(takte):
        t = (ab_takt + i) * je_takt
        for ton, dauer in takt:
            if ton:
                out.append((t, dauer * 0.94, ton, anschlag + (6 if t % je_takt == 0 else 0)))
            t += dauer
    return out


def zupfen(akkorde, je_takt, muster, oktave=3, anschlag=78, dauer=0.9):
    """Akkord je Takt gebrochen spielen; muster: (Schlag, Stufe 0–3 [3 = Grundton eine Oktave höher])"""
    out = []
    for i, a in enumerate(akkorde):
        toene = [hoehe(f"{n}{oktave}") for n in AKKORD[a]]
        toene = [toene[0]] + [x if x > toene[0] else x + 12 for x in toene[1:]] + [toene[0] + 12]
        for schlag, stufe in muster:
            out.append((i * je_takt + schlag, dauer, toene[stufe], anschlag - (0 if schlag == 0 else 10)))
    return out


def grundton(akkorde, je_takt, oktave=2, anschlag=70):
    return [(i * je_takt, je_takt * 0.98, hoehe(f"{AKKORD[a][0]}{oktave}"), anschlag) for i, a in enumerate(akkorde)]


def aldermark():
    global BPM
    BPM = 100
    RPR.SetCurrentBPM(0, BPM, True)   # vor den Noten: Sie werden in Sekunden gesetzt
    ak = ["Dm", "Dm", "C", "Dm", "Dm", "G", "Am", "Dm", "F", "C", "Dm", "Am", "G", "G", "Am", "Dm"]
    m = [[("A4", 1), ("D5", 1), ("E5", .5), ("F5", .5), ("E5", 1)], [("D5", 1), ("B4", .5), ("G4", .5), ("B4", 1), ("D5", 1)],
         [("C5", 1.5), ("B4", .5), ("A4", 1), ("E4", 1)], [("D4", 2), ("F4", 1), ("A4", 1)],
         [("F5", 1), ("E5", .5), ("F5", .5), ("A5", 1), ("F5", 1)], [("E5", 1.5), ("D5", .5), ("C5", 1), ("G4", 1)],
         [("A4", 1), ("D5", 1), ("F5", 1), ("E5", .5), ("D5", .5)], [("E5", 2), ("C5", 1), ("A4", 1)],
         [("B4", 1), ("D5", 1), ("G5", 1.5), ("F5", .5)], [("E5", 1), ("D5", 1), ("B4", 1), ("G4", 1)],
         [("A4", 1), ("C5", 1), ("E5", 1), ("C5", .5), ("E5", .5)], [("D5", 3), (None, 1)]]
    ende = len(ak) * 4 * 60 / BPM
    noten(spur(0, "Laute", "laute", -3), zupfen(ak, 4, [(0, 0), (.5, 2), (1, 3), (1.5, 1), (2, 0), (2.5, 2), (3, 3), (3.5, 2)]), ende)
    noten(spur(1, "Flöte", "floete", -2), melodie(m, 4, 4), ende)
    noten(spur(2, "Bordun", "bordun", -9), grundton(ak, 4), ende)
    noten(spur(3, "Handtrommel", "trommel", -10), [(t + s, 0.2, 45 if s == 0 else 52, 84 if s == 0 else 60) for t in range(8, len(ak) * 4, 4) for s in (0, 1.5, 2, 3)], ende)


def wiesen():
    global BPM
    BPM = 92
    RPR.SetCurrentBPM(0, BPM, True)   # vor den Noten: Sie werden in Sekunden gesetzt
    ak = ["G", "G", "F", "G", "G", "G", "F", "G", "C", "G", "F", "G", "C", "G", "F", "C", "G", "C", "F", "G", "G", "C", "F", "G"]
    m = [[("D5", 2), ("B4", 1)], [("G4", 1), ("A4", 1), ("B4", 1)], [("C5", 2), ("A4", 1)], [("B4", 3)],
         [("E5", 2), ("D5", 1)], [("B4", 1), ("D5", 1), ("G5", 1)], [("F5", 2), ("E5", 1)], [("D5", 3)],
         [("G5", 1.5), ("F5", .5), ("E5", 1)], [("D5", 1), ("B4", 1), ("G4", 1)], [("A4", 1), ("C5", 1), ("F5", 1)], [("E5", 2), ("D5", 1)],
         [("B4", 1), ("D5", 1), ("G5", 1)], [("E5", 2), ("C5", 1)], [("A4", 1), ("C5", 1), ("A4", 1)], [("B4", 2), ("D5", 1)],
         [("G4", 1), ("B4", 1), ("D5", 1)], [("C5", 2), ("E5", 1)], [("D5", 1), ("C5", 1), ("A4", 1)], [("G4", 3)]]
    ende = len(ak) * 3 * 60 / BPM
    noten(spur(0, "Harfe", "harfe", -3), zupfen(ak, 3, [(0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 2), (2.5, 1)], dauer=1.4), ende)
    noten(spur(1, "Flöte", "floete", -2), melodie(m, 3, 4), ende)
    noten(spur(2, "Bordun", "bordun", -10), grundton(ak, 3), ende)


def nachtwege():
    global BPM
    BPM = 66
    RPR.SetCurrentBPM(0, BPM, True)   # vor den Noten: Sie werden in Sekunden gesetzt
    ak = ["Am", "Am", "F", "Em", "Am", "Dm", "F", "Em", "Dm", "Am", "Em", "Am"]
    m = [[(None, 4)], [("E5", 2), ("A5", 2)], [("C6", 2), ("A5", 2)], [("B5", 3), (None, 1)], [("E5", 2), ("C5", 2)], [("D5", 2), ("F5", 2)],
         [("A5", 3), ("F5", 1)], [("G5", 2), ("E5", 2)], [("F5", 2), ("D5", 2)], [("E5", 3), ("C5", 1)], [("B4", 2), ("E5", 2)], [("A4", 4)]]
    ende = len(ak) * 4 * 60 / BPM
    fl = []
    for i, a in enumerate(ak):
        for n in AKKORD[a]:
            fl.append((i * 4, 3.96, hoehe(f"{n}3") + (12 if n in "CDE" and a != "Em" else 0), 62))
    noten(spur(0, "Fläche", "flaeche", -6), fl, ende)
    noten(spur(1, "Glocke", "glocke", -4), melodie(m, 4, 0, anschlag=80), ende)
    noten(spur(2, "Laute", "laute", -8), zupfen(ak, 4, [(0, 0), (1, 2), (2, 1), (3, 2)], oktave=3, anschlag=64, dauer=1.6), ende)
    noten(spur(3, "Bordun", "bordun", -9), grundton(ak, 4, oktave=2), ende)


if __name__ == "__main__":
    stueck = sys.argv[1] if len(sys.argv) > 1 else "aldermark"
    with reapy.inside_reaper():
        while RPR.CountTracks(0):
            RPR.DeleteTrack(RPR.GetTrack(0, 0))
        {"aldermark": aldermark, "wiesen": wiesen, "nachtwege": nachtwege}[stueck]()
        RPR.UpdateArrange()
    print(stueck, "gesetzt:", RPR.CountTracks(0), "Spuren,", round(RPR.GetProjectLength(0), 1), "s")
