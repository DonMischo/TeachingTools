"""Kontrolliert Prüfdateien der Subagents gegen ihre Eingabe (Form, nicht Inhalt).

Aufruf: python scripts/bestiarium/pruefung_kontrollieren.py <region>   (alle <region>_<n>.json)
Meldet fehlende/zusätzliche IDs, fehlende Felder, zu lange Kartentexte, unbekannte Gegenstände
und Begegnungen ohne passendes Rätsel, Hilfe oder Gespräch.
"""
import glob
import json
import os
import re
import sys

ORDNER = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "bestiarium", "pruefung")
GEGENSTAENDE = {"brei", "milch", "brot", "honig", "apfel", "kraeuter", "kerze", "laterne", "werkzeug", "wolle", "korn",
                "blume", "glocke", "schluessel", "muenze", "ei", "fisch", "holz"}
WIKI = ("summary", "origin_and_history", "stories_and_traits", "today", "think_about_it")
BEGEGNUNGEN = {"talk", "help", "riddle", "duel", "legendary_duel", "by_alignment_roll"}


def zweisprachig(x):
    return isinstance(x, dict) and all(isinstance(x.get(s), str) and x[s].strip() for s in ("de", "en"))


def antworten(x):
    return isinstance(x, dict) and all(isinstance(x.get(s), list) and len(x[s]) == 3 and all(isinstance(a, str) and a for a in x[s]) for s in ("de", "en"))


def pruefe(wid, e):
    f = []
    if not zweisprachig(e.get("name")):
        f.append("name")
    h = e.get("hintergrund")
    if not zweisprachig(h):
        f.append("hintergrund")
    elif max(len(h["de"]), len(h["en"])) > 140:
        f.append(f"hintergrund {max(len(h['de']), len(h['en']))} Zeichen")
    w = e.get("wiki") or {}
    for s in ("de", "en"):
        if not all(isinstance((w.get(s) or {}).get(k), str) and w[s][k].strip() for k in WIKI):
            f.append(f"wiki.{s}")
    if not isinstance(e.get("quellen"), list) or not all(isinstance(q, str) and q.startswith("http") for q in e["quellen"]):
        f.append("quellen")
    q = e.get("quiz")
    if not isinstance(q, list) or len(q) != 2 or not all(zweisprachig(x.get("frage")) and antworten(x.get("antworten")) for x in q):
        f.append("quiz")
    for k in ("spur", "gruss"):
        if not zweisprachig(e.get(k)):
            f.append(k)
    b = e.get("begegnung")
    if b not in BEGEGNUNGEN:
        f.append(f"begegnung {b!r}")
    if e.get("fsk") not in (None, 12, 16):
        f.append(f"fsk {e.get('fsk')!r}")
    r, hi, g = e.get("raetsel"), e.get("hilfe"), e.get("gespraech")
    if b in ("riddle", "by_alignment_roll") and not (r and zweisprachig(r.get("frage")) and antworten(r.get("antworten")) and zweisprachig(r.get("geloest")) and zweisprachig(r.get("falsch"))):
        f.append("raetsel")
    if b in ("help", "by_alignment_roll"):
        if not (hi and zweisprachig(hi.get("bitte")) and zweisprachig(hi.get("dank"))):
            f.append("hilfe")
        elif hi.get("gegenstand") not in GEGENSTAENDE:
            f.append(f"gegenstand {hi.get('gegenstand')!r}")
    if b == "talk" and not (g and isinstance(g.get("saetze"), list) and g["saetze"] and all(zweisprachig(x) for x in g["saetze"]) and zweisprachig(g.get("dank"))):
        f.append("gespraech")
    text = json.dumps(e, ensure_ascii=False)
    if re.search(r"\\u[0-9a-fA-F]{4}", text) or re.search(r"(?i)(ignore (all|previous)|system prompt|<script)", text):
        f.append("verdächtiger Text")
    return f


def main(region):
    gesamt_fehler = 0
    for pfad in sorted(glob.glob(os.path.join(ORDNER, f"{region}_*.json"))):
        name = os.path.basename(pfad)
        eingabe = os.path.join(ORDNER, "eingabe_" + name)
        soll = [x["id"] for x in json.load(open(eingabe, encoding="utf-8"))]
        ist = json.load(open(pfad, encoding="utf-8"))
        fehlt, extra = set(soll) - set(ist), set(ist) - set(soll)
        fehler = {wid: pruefe(wid, e) for wid, e in ist.items()}
        fehler = {k: v for k, v in fehler.items() if v}
        ohne = [wid for wid, e in ist.items() if not e.get("quellen")]
        print(f"{name}: {len(ist)}/{len(soll)}" + (f", fehlt {sorted(fehlt)}" if fehlt else "") + (f", extra {sorted(extra)}" if extra else "")
              + (f", ohne Quelle {ohne}" if ohne else ""))
        for wid, v in fehler.items():
            print(f"   {wid}: {', '.join(v)}")
        gesamt_fehler += len(fehlt) + len(extra) + len(fehler)
    return gesamt_fehler


if __name__ == "__main__":
    sys.exit(1 if sum(main(r) for r in sys.argv[1:]) else 0)
