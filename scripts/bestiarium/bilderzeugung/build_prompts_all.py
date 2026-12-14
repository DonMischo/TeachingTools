"""Build Qwen prompts for all Bestiarium cards that still need an image -> all_prompts.json (ordered: playable regions first)."""
import json, os, sys

ROOT = r"C:\Users\micha\Documents\GitHub\TeachingTools"
HERE = os.path.dirname(os.path.abspath(__file__))
sys.stdout.reconfigure(encoding="utf-8")

style = json.load(open(os.path.join(HERE, "qwen_prompts.json"), encoding="utf-8"))
karten = json.load(open(os.path.join(ROOT, "frontend/src/lib/bestiarium/wesen.json"), encoding="utf-8"))["karten"]
roh = json.load(open(os.path.join(ROOT, "data/bestiarium/world_creatures_unified_v2.json"), encoding="utf-8"))["creatures"]
wesen = {e["creature_sim_id"]: c for c in roh for e in c.get("game_entries", [])}

SPIELBAR = ["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters"]
BG = {
    "village": "a picturesque old village edge with timber houses, a stone well and a meadow at golden hour",
    "forest": "a sunlit old forest with tall trees, ferns and shafts of light",
    "mythic_forest": "an ancient mythic forest with giant mossy trees, glowing flowers and drifting light motes",
    "dark_forest": "a deep dark forest at dusk with twisted trees, blue mist and a few glowing mushrooms",
    "castle": "a weathered castle courtyard with stone towers, banners and warm torchlight at dusk",
    "graveyard": "a moonlit old village graveyard with mossy stone crosses, drifting fog and soft silver light",
    "waters": "a calm lake shore with reeds, lily pads and mirror-like water at dawn",
    "mountains": "a high mountain landscape with jagged peaks, pines and drifting clouds",
    "sea": "a rocky sea coast with turquoise waves, sea foam and a golden sunset sky",
    "caves": "a glowing crystal cave with stone arches, luminous minerals and a still underground pool",
    "moor": "a misty moor with heather, bog pools and twisted birches at dusk",
    "ice": "a frozen glacier landscape with blue ice formations, snow and a pale aurora sky",
    "sky": "a high sky of towering sunlit clouds with floating islands and golden light",
    "desert": "a warm desert of rolling dunes, ancient stone ruins and a vivid red-orange sunset",
    "rainforest": "a lush rainforest with huge leaves, hanging vines, waterfalls and misty light",
}
MENSCHLICH = ("humanoid", "caster", "giant", "folk", "shapeshifter", "ghost", "undead", "fae", "spirit", "witch", "deity")
SAFE_NEG = "blood, gore, wounds, corpses, graphic violence, scary horror, nudity, bare skin"


def text(karte, w):
    name = karte["name"].get("en") or karte["id"]
    kat = w.get("category") or karte["klasse"]
    desc = (w.get("description") or "").strip().rstrip(".")
    dressed = " It is fully clothed or covered." if any(m in kat for m in MENSCHLICH) or karte["klasse"] in ("folk", "divine") else ""
    if any(m in kat for m in ("ghost", "spirit", "undead", "shade", "wraith")) or karte["klasse"] in ("spirit", "shadow"):
        dressed += " A faint translucent ghostly glow surrounds it, and its form is partly see-through mist."
    kultur = karte.get("kultur")
    herkunft = f"{kultur} folklore" if kultur else "folklore"
    return (f"{name}, a {kat} from {herkunft}: {desc}.{dressed} "
            f"Show the creature as described, centred. Behind it: {BG.get(karte['region'], BG['forest'])}.")


out = []
for k in karten:
    if k["begegnung"] == "talk" or k.get("sprite") or k["id"] not in wesen:
        continue
    out.append({"id": k["id"], "region": k["region"], "prompt": style["style"] + " " + text(k, wesen[k["id"]]),
                "negative": style["negative_extra"] + ", " + SAFE_NEG})
out.sort(key=lambda e: (SPIELBAR.index(e["region"]) if e["region"] in SPIELBAR else 99))
json.dump(out, open(os.path.join(HERE, "all_prompts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "prompts;", sum(1 for e in out if e["region"] in SPIELBAR), "in playable regions")
