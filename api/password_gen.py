"""
Passwörter zum Abtippen: Eigenschaft + Tier + Zahl, z. B. KlugeOtter0421.

`neues_passwort` würfelt jedes neue Passwort. `generate_password` leitet das
Passwort alter Zeilen aus ihrem gespeicherten Seed ab; seine Wortlisten dürfen
sich darum nicht ändern.
"""
import random
import secrets

_ADJECTIVES = [
    "Blaue", "Rote", "Grüne", "Schnelle", "Starke", "Wilde", "Helle", "Dunkle",
    "Große", "Kleine", "Mutige", "Kluge", "Freche", "Bunte", "Leise", "Laute",
    "Kalte", "Warme", "Neue", "Alte", "Sanfte", "Rasche", "Treue", "Freie",
    "Edle", "Kühne", "Stolze", "Wache", "Zarte", "Flinke",
]

_NOUNS = [
    "Tiger", "Adler", "Drache", "Wolf", "Fuchs", "Bär", "Löwe", "Falke",
    "Luchs", "Otter", "Igel", "Dachs", "Rabe", "Storch", "Elch", "Puma",
    "Panther", "Gepard", "Zebra", "Bison", "Wal", "Delfin", "Hai", "Möwe",
    "Biber", "Fink", "Specht", "Marder", "Wisent", "Kormoran",
]


def generate_password(seed: int) -> str:
    """Deterministic password from an integer seed."""
    rng = random.Random(seed)
    adj  = rng.choice(_ADJECTIVES)
    noun = rng.choice(_NOUNS)
    num  = rng.randint(0, 999)
    return f"{adj}{noun}{num:03d}"


# Für neue Passwörter. Ohne Umlaute und ß (fremde Tastaturen), höchstens neun
# Buchstaben, und in jeder Paarung nett: das steht auf dem Kärtchen eines Kindes.
_EIGENSCHAFTEN = """
    Agile Antike Blaue Brave Bronzene Bunte Clevere Coole Digitale Drollige Echte Eckige Edle Ehrliche
    Eifrige Eisige Elegante Emsige Faire Feine Ferne Feste Flinke Flotte Freche Freie Frische Frohe
    Funkelnde Geduldige Gefleckte Geheime Gelbe Geniale Gerechte Glatte Goldene Gute Heitere Helle
    Hohe Karierte Kernige Klare Kleine Kluge Kreative Kupferne Kurze Kuschlige Lange Laute Leichte
    Leise Liebe Listige Lockige Lustige Magische Milde Moderne Muntere Mutige Neblige Nette Neue
    Perfekte Pfiffige Rasche Rege Rote Royale Ruhige Runde Samtige Sanfte Satte Scheue Schlaue
    Schnelle Seltene Silberne Sonnige Spontane Starke Stille Stolze Tapfere Tiefe Tolle Treue Ulkige
    Urige Violette Wache Wackere Warme Weiche Weite Wendige Wilde Windige Witzige Wolkige Zackige
    Zahme Zarte Zottige
""".split()

_TIERE = """
    Adler Alpaka Ameise Amsel Antilope Barsch Biber Biene Bison Bussard Dachs Delfin Dingo Drache
    Drossel Eisvogel Elch Elefant Emu Ente Erpel Eule Falke Falter Fink Flamingo Fohlen Forelle Frosch
    Fuchs Gazelle Gecko Gepard Giraffe Gnu Grille Habicht Hai Hamster Hase Hecht Hirsch Hummel Hummer
    Igel Iltis Jaguar Kakadu Kamel Karibu Karpfen Kauz Kiwi Koala Kojote Kolibri Koralle Kormoran
    Krabbe Krake Kranich Kuckuck Lachs Lama Lemur Leopard Lerche Libelle Luchs Marder Milan Molch
    Mustang Nerz Okapi Orca Otter Ozelot Panda Panther Papagei Pelikan Pfau Pinguin Pirol Pony Puma
    Qualle Rabe Reh Reiher Rentier Robbe Schakal Schwalbe Schwan Seehund Seestern Spatz Specht Sperber
    Steinbock Storch Tapir Tiger Uhu Wal Wiesel Wisent Wolf Wombat Yak Zebra Zeisig
""".split()


def neues_passwort() -> str:
    """Zufallspasswort mit über 100 Millionen Möglichkeiten."""
    return f"{secrets.choice(_EIGENSCHAFTEN)}{secrets.choice(_TIERE)}{secrets.randbelow(10_000):04d}"


# Kept for backwards compatibility with any code that referenced the list;
# the list itself is no longer stored in the repository.
WORDLIST_DE: list[str] = []
