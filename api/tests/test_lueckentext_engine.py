"""Unit tests for api/lueckentext_engine.py."""
from types import SimpleNamespace

from api.lueckentext_engine import validate_set_payload, fuzzy_match, normalize_de, sanitized_board


def sample_payload(**over):
    payload = {
        "title": "Wasserkreislauf",
        "text": "Es entsteht {{a}} und {{b}} und {{c}}.",
        "gaps": [
            {"id": "a", "answer": "Verdunstung", "type": "word_bank", "difficulty": "easy"},
            {"id": "b", "answer": "Wolke", "type": "free_type"},
            {"id": "c", "answer": "Regen", "type": "multiple_choice", "choices": ["Regen", "Schnee"]},
        ],
        "distractors": ["Gezeiten"],
    }
    payload.update(over)
    return payload


class TestValidateSetPayload:
    def test_valid_payload_passes(self):
        assert validate_set_payload(sample_payload()) == []

    def test_missing_title(self):
        data = sample_payload()
        del data["title"]
        errors = validate_set_payload(data)
        assert any("title" in e for e in errors)

    def test_missing_text(self):
        data = sample_payload()
        del data["text"]
        errors = validate_set_payload(data)
        assert any("text" in e for e in errors)

    def test_missing_gaps(self):
        data = sample_payload(gaps=[])
        errors = validate_set_payload(data)
        assert any("gaps" in e for e in errors)

    def test_duplicate_gap_ids(self):
        data = sample_payload()
        data["gaps"][1]["id"] = "a"
        data["text"] = "Es entsteht {{a}} und {{c}}."
        errors = validate_set_payload(data)
        assert any("doppelte id" in e for e in errors)

    def test_unknown_placeholder(self):
        data = sample_payload(text="Es entsteht {{a}} und {{b}} und {{c}} und {{zzz}}.")
        errors = validate_set_payload(data)
        assert any("unbekannte gap-id" in e for e in errors)

    def test_missing_placeholder(self):
        data = sample_payload(text="Es entsteht {{a}} und {{b}}.")
        errors = validate_set_payload(data)
        assert any("Platzhalter" in e and "c" in e for e in errors)

    def test_multiple_choice_without_choices(self):
        data = sample_payload()
        del data["gaps"][2]["choices"]
        errors = validate_set_payload(data)
        assert any("choices" in e for e in errors)

    def test_multiple_choice_choices_missing_answer(self):
        data = sample_payload()
        data["gaps"][2]["choices"] = ["Schnee", "Hagel"]
        errors = validate_set_payload(data)
        assert any("choices" in e for e in errors)


class TestGapSim:
    """Eine Simulation als Hilfsmittel neben der Lücke — wie an TaskCrawler-Aufgaben."""

    def test_sim_with_known_tool_passes(self):
        data = sample_payload()
        data["gaps"][1]["sim"] = {"tool": "abacus", "config": {}}
        data["gaps"][2]["sim"] = None
        assert validate_set_payload(data) == []

    def test_unknown_tool_is_named(self):
        data = sample_payload()
        data["gaps"][1]["sim"] = {"tool": "toaster"}
        errors = validate_set_payload(data)
        assert any(e.startswith("gaps[1]") and "toaster" in e for e in errors)

    def test_config_must_be_an_object(self):
        data = sample_payload()
        data["gaps"][0]["sim"] = {"tool": "abacus", "config": "3"}
        errors = validate_set_payload(data)
        assert any("sim.config" in e for e in errors)

    def test_board_carries_sim_but_never_the_answer(self):
        data = sample_payload()
        data["gaps"][1]["sim"] = {"tool": "abacus", "config": {"zahl": 3}}
        s = SimpleNamespace(text=data["text"], gaps=data["gaps"], distractors=data["distractors"])
        board = sanitized_board(s)
        by_id = {g["id"]: g for g in board["gaps"]}
        assert by_id["b"]["sim"] == {"tool": "abacus", "config": {"zahl": 3}}
        assert by_id["a"]["sim"] is None
        assert all("answer" not in g for g in board["gaps"])


class TestFuzzyMatch:
    def test_exact_match_case_insensitive(self):
        assert fuzzy_match("Wolke", "wolke") == "exact"

    def test_umlaut_variant(self):
        assert normalize_de("gruen") == normalize_de("grün")
        assert fuzzy_match("gruen", "grün") == "exact"

    def test_typo_is_near(self):
        assert fuzzy_match("Wolce", "Wolke") == "near"

    def test_different_word_is_wrong(self):
        assert fuzzy_match("Baum", "Wolke") == "wrong"
