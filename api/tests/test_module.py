"""Modul-Manifeste: Schema und Gleichstand mit den Registern."""
import json
import re

import pytest

from api import exitgame_katalog, tool_catalog
from api.module import MODUL_ORDNER, MODULE, lade

SCHEMA = json.loads((MODUL_ORDNER / "modul.schema.json").read_text(encoding="utf-8"))

TYPEN = {"object": dict, "array": list, "string": str, "boolean": bool,
         "integer": int, "number": (int, float)}


def pruefe(wert, schema, pfad="$"):
    """Kleiner Prüfer für die hier benutzten Teile von JSON Schema (keine neue Abhängigkeit)."""
    if "$ref" in schema:
        schema = SCHEMA["$defs"][schema["$ref"].rsplit("/", 1)[1]]
    fehler = []
    typ = schema.get("type")
    if typ and (not isinstance(wert, TYPEN[typ]) or (typ in ("integer", "number") and isinstance(wert, bool))):
        return [f"{pfad}: erwartet {typ}"]
    if "enum" in schema and wert not in schema["enum"]:
        fehler.append(f"{pfad}: nicht in {schema['enum']}")
    if "pattern" in schema and not re.search(schema["pattern"], wert):
        fehler.append(f"{pfad}: passt nicht zu {schema['pattern']}")
    if "minimum" in schema and wert < schema["minimum"]:
        fehler.append(f"{pfad}: kleiner als {schema['minimum']}")
    if "maximum" in schema and wert > schema["maximum"]:
        fehler.append(f"{pfad}: größer als {schema['maximum']}")
    if typ == "object":
        felder = schema.get("properties", {})
        fehler += [f"{pfad}.{k}: fehlt" for k in schema.get("required", []) if k not in wert]
        for k, v in wert.items():
            if k in felder:
                fehler += pruefe(v, felder[k], f"{pfad}.{k}")
            elif schema.get("additionalProperties") is False:
                fehler.append(f"{pfad}.{k}: unbekanntes Feld")
    if typ == "array" and "items" in schema:
        for i, v in enumerate(wert):
            fehler += pruefe(v, schema["items"], f"{pfad}[{i}]")
    return fehler


@pytest.mark.parametrize("slug", sorted(MODULE))
def test_manifest_passt_zum_schema(slug):
    assert pruefe(MODULE[slug], SCHEMA) == []


def test_der_pruefer_findet_fehler():
    kaputt = {**MODULE["dla"], "bereich": "garten", "neu": 1}
    del kaputt["titel"]
    assert len(pruefe(kaputt, SCHEMA)) == 3


def test_leerer_ordner_ist_ein_fehler(tmp_path):
    with pytest.raises(RuntimeError):
        lade(tmp_path)


def test_kein_werkzeug_steht_doppelt_im_katalog():
    slugs = [t.slug for t in tool_catalog.CATALOG]
    assert len(slugs) == len(set(slugs)), "doppelt (von Hand und als Modul)"


def test_jede_station_nennt_ein_objekt_das_es_gibt():
    for slug, modul in MODULE.items():
        objekt = modul.get("station", {}).get("objekt")
        assert objekt is None or objekt in exitgame_katalog.OBJEKTE, f"{slug}: {objekt}"
