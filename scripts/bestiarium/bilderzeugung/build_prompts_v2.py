"""Build scene-aware Qwen prompts from the scene briefs (briefs/brief_N_{a,b,c}.json) -> all_prompts.json.
Order: playable regions first. Prompt = style + subject look + habitat + time/light + scale/view + pose + single-subject/framing."""
import glob, json, os, sys

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
BRIEFS = r"D:\outputs\comfy\bestiarium_qwen\briefs"
ROOT = r"C:\Users\micha\Documents\GitHub\TeachingTools"
SPIELBAR = ["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters"]

_DEFAULT_STYLE = ("A vibrant fantasy book illustration in rich saturated jewel colours with luminous painterly lighting, visible painterly "
         "brushwork like oil and gouache, bold clean shapes and fine detail, in the style of a modern fantasy picture book for readers "
         "aged eight to twelve. The subject is stern, majestic, mysterious and awe-inspiring, never cute, drawn with convincing anatomy.")
STYLE_FILE = os.environ.get("STYLE_FILE") or os.path.join(HERE, "style.json")
if os.path.exists(STYLE_FILE):
    _st = json.load(open(STYLE_FILE, encoding="utf-8"))
    STYLE, STYLE_TAIL = _st["head"], _st.get("tail", "")
else:
    STYLE, STYLE_TAIL = _DEFAULT_STYLE, ""
OUT_FILE = os.environ.get("ALL_OUT") or os.path.join(HERE, "all_prompts.json")
NEG_EXTRA = ("cute, chibi, kawaii, grinning teeth, extra creatures, several subjects, text, watermark, nudity, bare skin, glossy plastic look, "
             "blood, gore, wounds, corpses, graphic violence, scary horror")

briefs = {}
for f in sorted(glob.glob(os.path.join(BRIEFS, "brief_*.json"))):
    briefs.update(json.load(open(f, encoding="utf-8")))
inputs = []
for n in (1, 2, 3, 4, 5, 6, 7):
    inputs += json.load(open(os.path.join(BRIEFS, f"input_{n}.json"), encoding="utf-8"))
region = {r["id"]: r["game_region"] for r in inputs}

TIME = {"dawn": "at dawn", "morning": "in the morning", "noon": "at midday", "afternoon": "in the afternoon", "dusk": "at dusk",
        "night": "at night", "midnight": "at midnight", "any": ""}


SCALE_PHRASE = {
    "tiny": "The creature is miniature, hardly bigger than a thumb or a hand, so tiny that ordinary objects around it look enormous.",
    "small": "The creature is small, only about as big as a cat or a child.",
    "large": "The creature is large, as big as a horse or an ox.",
    "huge": "The creature is enormous, as big as a house, and dwarfs everything near it.",
    "giant": ("The creature is colossal, as tall as a church tower, so that the houses, trees and people around it look like toys at its feet; "
              "the camera is far away and looks up, and the figure fills the full height of the picture."),
}


OVERRIDES = {}
if os.environ.get("OVERRIDES_FILE"):  # redo mode: only the creatures named in the overrides file, with corrected brief fields
    OVERRIDES = json.load(open(os.environ["OVERRIDES_FILE"], encoding="utf-8"))
_ONLY = set(os.environ["ONLY_IDS"].split(",")) if os.environ.get("ONLY_IDS") else None


def build(r):
    b = dict(briefs[r["id"]])
    ov = OVERRIDES.get(r["id"], {})
    for k in ("visual", "scale", "scale_cue", "habitat", "time", "group", "pose", "light"):
        if k in ov:
            b[k] = ov[k]
    when = TIME.get(b["time"], "")
    parts = [STYLE,
             f"{r['name']}, a {r['category']}: {b['visual'].rstrip('.')}." + (" " + ov["extra"].strip() if ov.get("extra") else ""),
             f"It is {b['pose'].rstrip('.')}.",
             f"Setting: {b['habitat'].rstrip('.')}, {when}. Light: {b['light'].rstrip('.')}.".replace(", .", "."),
             SCALE_PHRASE.get(b["scale"], ""),
             f"Scale and view: {b['scale_cue'].rstrip('.')}.",
             "Show the whole group together." if b.get("group") else "Only this one figure is in the picture.",
             "The whole figure is fully inside the square frame with scenery all around it."]
    if STYLE_TAIL:
        parts.append(STYLE_TAIL)
    return " ".join(parts)


out, missing = [], []
for r in inputs:
    if r["id"] not in briefs:
        missing.append(r["id"])
        continue
    if (OVERRIDES and r["id"] not in OVERRIDES) or (_ONLY is not None and r["id"] not in _ONLY):
        continue
    ov = OVERRIDES.get(r["id"], {})
    out.append({"id": r["id"], "region": r["game_region"], "scale": ov.get("scale", briefs[r["id"]]["scale"]), "time": ov.get("time", briefs[r["id"]]["time"]),
                "prompt": build(r), "negative": NEG_EXTRA + (", " + ov["negative"] if ov.get("negative") else "")})
out.sort(key=lambda e: (SPIELBAR.index(e["region"]) if e["region"] in SPIELBAR else 99))
json.dump(out, open(OUT_FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "prompts;", len(missing), "missing briefs", missing[:10])
