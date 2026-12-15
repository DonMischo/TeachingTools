"""Die Zettelbombe als Zustandsautomat — ohne WebSocket, ohne Datenbank.

Die Lehrkraft wickelt alle Fragen zu einem Ball zusammen, die Lernenden haben
die Antworten. Eine Frage wird ausgewickelt und vorgelesen, wer die passende
Antwort hat, meldet sich und liest sie vor. Alle anderen können »Falsch«
flaggen, die Lehrkraft bestätigt »Richtig«. Wer vorgelesen hat, wickelt die
nächste Frage aus.

Phasen:

    lobby    – noch nicht gestartet
    wickeln  – die nächste Frage ist noch zugewickelt (Lehrkraft oder die
               Person, die zuletzt richtig war, wickelt aus)
    frage    – eine Frage ist offen, alle dürfen sich melden
    vorlesen – eine Person hat das Wort und liest ihre Antwort vor
    ende     – alle Fragen gelöst oder übersprungen (oder von Hand beendet)

Der Server kennt die Wahrheit (``passt``): wer fälschlich meldet, muss
trotzdem vorlesen — die Klasse flaggt, die Lehrkraft sieht den Hinweis. Eine
Antwort, die nicht zur Frage gehört, kann die Lehrkraft nicht als richtig
bestätigen (sie kann überspringen oder als falsch markieren).

Alles hier ist rein: Schlüssel sind Zeichenketten (Personen), Zeit und
Zufall kommen von außen, damit Tests deterministisch sind.
"""
import random

from .zettelbombe_satz import normal


class Spiel:
    def __init__(self, paare: list[dict], rng: random.Random | None = None):
        self.paare = {p["id"]: p for p in paare}
        self.reihenfolge = [p["id"] for p in paare]
        self.rng = rng or random.Random()
        self.phase = "lobby"
        self.karten: dict[str, str] = {}       # Person → Paar-ID ihrer Antwort
        self.dabei: list[str] = []             # Paare, die in dieser Runde gefragt werden (in Fragenreihenfolge)
        self.status: dict[str, str] = {}       # Paar-ID → offen | geloest | uebersprungen
        self.aktuell: str | None = None
        self.sprecher: str | None = None
        self.meldungen: list[str] = []
        self.gesperrt: dict[str, set[str]] = {}  # Paar-ID → Personen, deren Antwort schon falsch war
        self.wickler: str | None = None        # Person, die auswickelt; None = Lehrkraft
        self.letzte_flag: dict | None = None
        self.ereignisse: list[dict] = []       # {"key", "text", "ok"?} fürs Log der Personen
        self.zaehler: dict[str, dict] = {}

    # ── Hilfen ──────────────────────────────────────────────────────────

    def _z(self, key: str) -> dict:
        return self.zaehler.setdefault(key, {"gemeldet": 0, "richtig": 0, "falsch": 0, "flags": 0, "fehlflags": 0})

    def _ereignis(self, key: str, text: str, ok: bool | None = None):
        e = {"key": key, "text": text}
        if ok is not None:
            e["ok"] = ok
        self.ereignisse.append(e)

    def _kurz(self, pid: str | None) -> str:
        return f"»{self.paare[pid]['frage']}«" if pid in self.paare else "?"

    def offene(self) -> list[str]:
        return [p for p in self.dabei if self.status.get(p) == "offen"]

    def passt(self, key: str | None, pid: str | None = None) -> bool:
        """Gehört die Antwort von ``key`` zur Frage ``pid`` (Standard: die aktuelle)?"""
        pid = pid or self.aktuell
        karte = self.karten.get(key) if key else None
        if not karte or pid not in self.paare:
            return False
        return karte == pid or normal(self.paare[karte]["antwort"]) == normal(self.paare[pid]["antwort"])

    def antwort_von(self, key: str | None) -> str | None:
        karte = self.karten.get(key) if key else None
        return self.paare[karte]["antwort"] if karte in self.paare else None

    def laeuft(self) -> bool:
        return self.phase in ("wickeln", "frage", "vorlesen")

    def _weiter(self, wickler: str | None):
        """Nach einer gelösten oder übersprungenen Frage: weiter oder fertig."""
        self.sprecher = None
        self.meldungen = []
        self.aktuell = None
        self.letzte_flag = None
        if self.offene():
            self.phase, self.wickler = "wickeln", wickler
        else:
            self.phase, self.wickler = "ende", None

    # ── Start und Ende ──────────────────────────────────────────────────

    def start(self, personen: list[str]) -> str | None:
        """Antworten zufällig verteilen und die erste Frage zuwickeln. Fehlertext oder None."""
        if not personen:
            return "Es ist noch niemand in der Sitzung."
        ids = list(self.reihenfolge)
        n = min(len(ids), len(personen))
        gewaehlt = sorted(self.rng.sample(range(len(ids)), n))
        wer = list(personen)
        self.rng.shuffle(wer)
        self.dabei = [ids[i] for i in gewaehlt]
        self.karten = {k: pid for k, pid in zip(wer, self.dabei)}
        self.status = {pid: "offen" for pid in self.dabei}
        self.gesperrt = {pid: set() for pid in self.dabei}
        self.zaehler = {k: {"gemeldet": 0, "richtig": 0, "falsch": 0, "flags": 0, "fehlflags": 0} for k in personen}
        self.aktuell = self.sprecher = self.letzte_flag = None
        self.meldungen = []
        self.phase, self.wickler = "wickeln", None
        for k in personen:
            self._ereignis(k, "💣 Die Zettelbombe wurde gestartet")
        return None

    def dazu(self, key: str):
        """Spät eingestiegen: eine noch unverteilte Antwort bekommen, falls eine übrig ist."""
        if not self.laeuft() or key in self.karten:
            return
        self._z(key)
        frei = [pid for pid in self.reihenfolge if pid not in self.dabei]
        if not frei:
            return
        pid = self.rng.choice(frei)
        self.dabei = [p for p in self.reihenfolge if p in self.dabei or p == pid]
        self.karten[key] = pid
        self.status[pid] = "offen"
        self.gesperrt[pid] = set()

    def beenden(self):
        self.phase, self.sprecher, self.wickler, self.aktuell = "ende", None, None, None
        self.meldungen = []

    # ── Ablauf ──────────────────────────────────────────────────────────

    def auswickeln(self, key: str, leiter: bool) -> str | None:
        if self.phase != "wickeln":
            return "Gerade ist nichts zugewickelt."
        if not leiter and key != self.wickler:
            return "Das Auswickeln ist gerade nicht dran."
        offen = self.offene()
        if not offen:
            self.beenden()
            return None
        self.aktuell = offen[0]
        self.phase, self.wickler, self.sprecher, self.meldungen, self.letzte_flag = "frage", None, None, [], None
        return None

    def melden(self, key: str) -> str | None:
        if self.phase not in ("frage", "vorlesen"):
            return "Es ist keine Frage offen."
        if key in self.gesperrt.get(self.aktuell, set()):
            return "Deine Antwort war schon falsch — jemand anderes ist dran."
        if key == self.sprecher or key in self.meldungen:
            return None
        self.meldungen.append(key)
        self._z(key)["gemeldet"] += 1
        if self.sprecher is None:
            self.aufrufen(self.meldungen[0])
        return None

    def zurueckziehen(self, key: str):
        if key in self.meldungen:
            self.meldungen.remove(key)

    def aufrufen(self, key: str):
        """Wer das Wort hat, liest die eigene Antwort vor (auch bei falscher Meldung)."""
        if self.phase not in ("frage", "vorlesen") or key == self.sprecher:
            return
        if self.sprecher is not None:
            self.meldungen.insert(0, self.sprecher)   # bleibt in der Reihe, wenn die Lehrkraft wechselt
        if key in self.meldungen:
            self.meldungen.remove(key)
        self.sprecher, self.phase = key, "vorlesen"
        self._ereignis(key, f"🙋 Antwort vorgelesen zu {self._kurz(self.aktuell)}")

    def _falsch(self, durch: str | None):
        sp, pid = self.sprecher, self.aktuell
        passt = self.passt(sp)
        self._z(sp)["falsch"] += 1
        if durch:
            self._z(durch)["flags"] += 1
            self._ereignis(durch, "🚩 Eine Antwort geflaggt")
        self._ereignis(sp, "🚩 Antwort als falsch markiert", False)
        self.gesperrt.setdefault(pid, set()).add(sp)
        self.letzte_flag = {"key": sp, "durch": durch, "pid": pid, "passt": passt}
        self.sprecher, self.meldungen, self.phase = None, [], "frage"

    def flaggen(self, key: str) -> str | None:
        if self.phase != "vorlesen" or self.sprecher is None:
            return "Gerade liest niemand vor."
        if key == self.sprecher:
            return "Die eigene Antwort kannst du nicht flaggen."
        self._falsch(key)
        return None

    def falsch(self) -> str | None:
        """Lehrkraft: die gerade vorgelesene Antwort als falsch markieren."""
        if self.phase != "vorlesen" or self.sprecher is None:
            return "Gerade liest niemand vor."
        self._falsch(None)
        return None

    def richtig(self) -> str | None:
        """Lehrkraft: die vorgelesene Antwort stimmt. Die Frage ist gelöst."""
        if self.phase != "vorlesen" or self.sprecher is None:
            return "Gerade liest niemand vor."
        if not self.passt(self.sprecher):
            return "Diese Antwort gehört zu einer anderen Frage — als falsch markieren oder überspringen."
        sp, pid = self.sprecher, self.aktuell
        self._z(sp)["richtig"] += 1
        self._ereignis(sp, f"✅ Richtig: {self._kurz(pid)}", True)
        self.status[pid] = "geloest"
        self._weiter(sp)
        return None

    def aufheben(self) -> str | None:
        """Lehrkraft: das letzte Flag war zu Unrecht — die Antwort gilt als richtig."""
        f = self.letzte_flag
        if self.phase != "frage" or not f or f["pid"] != self.aktuell:
            return "Es gibt kein Flag zum Aufheben."
        if not f["passt"]:
            return "Diese Antwort gehört wirklich zu einer anderen Frage."
        sp, pid = f["key"], f["pid"]
        z = self._z(sp)
        z["falsch"] = max(0, z["falsch"] - 1)
        z["richtig"] += 1
        if f["durch"]:
            self._z(f["durch"])["fehlflags"] += 1
        self.gesperrt[pid].discard(sp)
        self._ereignis(sp, f"✅ Flag aufgehoben, richtig: {self._kurz(pid)}", True)
        self.status[pid] = "geloest"
        self._weiter(sp)
        return None

    def ueberspringen(self) -> str | None:
        if self.phase not in ("frage", "vorlesen") or self.aktuell is None:
            return "Es ist keine Frage offen."
        self.status[self.aktuell] = "uebersprungen"
        self._weiter(None)
        return None

    # ── Sicht ───────────────────────────────────────────────────────────

    def zahlen(self) -> dict:
        s = list(self.status.values())
        return {"gesamt": len(self.dabei), "geloest": s.count("geloest"), "uebersprungen": s.count("uebersprungen")}

    def stats(self, key: str) -> dict:
        z = dict(self._z(key))
        karte = self.karten.get(key)
        z["karte"] = bool(karte)
        z["geloest"] = bool(karte and self.status.get(karte) == "geloest")
        return z

    def ansicht(self, key: str, leiter: bool, namen: dict[str, str]) -> dict:
        def ich(k: str | None):
            return {"key": k, "name": namen.get(k, "?")} if k else None

        karte = self.karten.get(key)
        in_runde = self.laeuft()
        v = {
            "phase": self.phase,
            **self.zahlen(),
            "nr": (self.dabei.index(self.aktuell) + 1) if self.aktuell in self.dabei else None,
            "frage": self.paare[self.aktuell]["frage"] if self.aktuell in self.paare and self.phase in ("frage", "vorlesen") else None,
            "sprecher": ich(self.sprecher),
            "antwort": self.antwort_von(self.sprecher) if self.phase == "vorlesen" else None,
            "wickler": ich(self.wickler),
            "meldungen": [ich(k) for k in self.meldungen],
            "ich": {
                "karte": self.paare[karte]["antwort"] if karte in self.paare else None,
                "kartenStatus": self.status.get(karte) if karte else None,
                "gemeldet": key in self.meldungen,
                "gesperrt": key in self.gesperrt.get(self.aktuell, set()),
                "sprecher": key == self.sprecher,
                "darfWickeln": self.phase == "wickeln" and key == self.wickler,
                "darfFlaggen": self.phase == "vorlesen" and key != self.sprecher,
                "darfMelden": self.phase in ("frage", "vorlesen") and key != self.sprecher
                and key not in self.meldungen and key not in self.gesperrt.get(self.aktuell, set()),
                "dabei": in_runde,
            },
        }
        if leiter:
            v["leiter"] = {
                "passt": self.passt(self.sprecher) if self.sprecher else None,
                "loesung": self.paare[self.aktuell]["antwort"] if self.aktuell in self.paare else None,
                "flagAufheben": bool(self.letzte_flag and self.phase == "frage" and self.letzte_flag["passt"]
                                     and self.letzte_flag["pid"] == self.aktuell),
                "fragen": [{"id": p, "frage": self.paare[p]["frage"], "antwort": self.paare[p]["antwort"],
                            "status": self.status.get(p), "von": ich(next((k for k, c in self.karten.items() if c == p), None))}
                           for p in self.dabei],
            }
        return v
