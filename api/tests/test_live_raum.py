"""Der gemeinsame Live-Raum-Baustein: Verbindungen je Person."""
import asyncio

from api.live_raum import Person, Verbindungen


class FalscherSocket:
    def __init__(self, kaputt: bool = False):
        self.gesendet: list[dict] = []
        self.kaputt = kaputt

    async def send_json(self, msg):
        if self.kaputt:
            raise RuntimeError("zu")
        self.gesendet.append(msg)


def test_mehrere_tabs_zaehlen_als_eine_person():
    v = Verbindungen()
    a1, a2, b = FalscherSocket(), FalscherSocket(), FalscherSocket()
    v.dazu("g1", a1)
    v.dazu("g1", a2)
    v.dazu("s2", b)
    assert v.keys() == ["g1", "s2"] and not v.leer()
    assert v.weg("g1", a1) is False
    assert v.keys() == ["g1", "s2"]
    assert v.weg("g1", a2) is True
    assert v.keys() == ["s2"]
    assert v.weg("g1", a2) is True  # schon weg: bleibt weg
    assert v.weg("s2", b) is True
    assert v.leer()


def test_nachrichten_gehen_an_alle_tabs_und_ein_toter_socket_stoert_nicht():
    async def lauf():
        v = Verbindungen()
        a1, a2, tot, b = FalscherSocket(), FalscherSocket(), FalscherSocket(kaputt=True), FalscherSocket()
        for ws in (a1, a2, tot):
            v.dazu("g1", ws)
        v.dazu("g2", b)
        await v.an("g1", {"x": 1})
        assert a1.gesendet == [{"x": 1}] and a2.gesendet == [{"x": 1}] and b.gesendet == []
        await v.an_alle({"y": 2})
        assert a1.gesendet[-1] == {"y": 2} and b.gesendet == [{"y": 2}]
        await v.an("niemand", {"z": 3})

    asyncio.run(lauf())


def test_person_ist_ein_einfacher_datensatz():
    p = Person("g7", "Bo", False)
    assert (p.key, p.name, p.lehrkraft) == ("g7", "Bo", False)
