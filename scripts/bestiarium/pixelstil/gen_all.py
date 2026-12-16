"""Bestiarium pixel sprites for all creatures: briefs -> prompt -> FLUX 3 Klein (raw) -> BiRefNet cut-out -> 128 px pixel sprite.
Resumable (skips existing files). ComfyUI must run on 127.0.0.1:8188.
  uv run --no-project --with pillow --with numpy python gen_all.py [--ids a,b] [--sample N] [--stage gen|pixel|all] [--tag t] [--seed 7]
Output: D:\\outputs\\comfy\\bestiarium_pixelstil\\<tag>\\{raw,cut,px}\\<id>.png ; prompts in prompts.json next to this script."""
import argparse, glob, json, os, random, shutil, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import test_flux_lib as tf
import pixeln

QWEN = r"D:\outputs\comfy\bestiarium_qwen"
HERE = os.path.dirname(os.path.abspath(__file__))
STYLE = tf.STYLE + " If the subject is humanoid it is fully clothed. Exactly one subject, never a group."
# Lichter und Schemen haben keinen Körper: Der Figuren-Stil macht daraus Kinder mit Mänteln, deshalb ein eigener Auftrag
ORB = ("Pixel art game sprite, 16-bit dark fantasy RPG style, clean 1 pixel dark outline, hand-placed pixels with visible dithering, limited palette, "
       "centred on a plain flat dark blue-grey background, no text, no ground shadow. There is no person, no character, no body, no clothes. Subject: ")
EIGEN = {
    "ma-tr-i": ORB + "three small bluish-green ghost flames floating close together, thin wispy trails, no faces",
    "luz-mala": ORB + "a single softly glowing white-gold ball of light with a faint halo and drifting sparks",
    "mabui": ORB + "a small glowing pale blue soul orb with a soft ripple halo and two thin trailing wisps",
    "wisp": ORB + "a small floating ball of blue-green fire with a gentle flame tail and faint halo",
    "min-min-light": ORB + "a single pale yellow-white glowing ball of light with a wide soft halo",
    "will-o-the-wisp": ORB + "a dancing violet-blue ghost flame with a long curling flame tail and tiny sparks",
    "bang-fai-phaya-nak": ORB + "three glowing pink-red fireballs rising above a curling seven-headed naga serpent silhouette made of faint light",
    "skoll-hati": STYLE + " Subject: one huge grey Norse wolf running with a small glowing sun disc held in its jaws",
}
# Nachtrag (FSK-Liste und Wesen ohne Kartenbrief): genau eine Figur je Bild, Kleidung ausdrücklich, zahm
S = STYLE + " Subject: "
PAAR = tf.STYLE.replace("single character", "two characters side by side") + " Both are calm and fully clothed. Subject: "
EIGEN.update({
    "aswang": S + "a mysterious shape-shifter as a large shaggy black dog with glowing amber eyes and pointed ears, sitting, a little cute rather than scary",
    "yara-me-yha-who": S + "a small round red-skinned man-like creature with a very big head, a very wide closed toothless mouth, large eyes, long fingers and toes ending in big round suction cups like an octopus, wearing a leaf skirt and leaf vest",
    "aisha-qandisha": S + "a woman with long black hair and a headscarf in a green Moroccan dress that stops at the knees, below the dress two goat legs with brown fur ending in black split goat hooves",   # --seed 83
    "wandjina": ORB + "a single dark blue-grey monsoon rain cloud with one small yellow lightning fork and a few falling raindrops, no face",
    "lares": S + "one young Roman household spirit boy in a short belted white tunic with a wreath on his head, dancing and holding a drinking horn",
    "shedim": S + "one spirit being in a long dark robe with feathery wings and calm eyes, softly glowing pale blue",
    "namahage": S + "one Japanese Namahage in a big red oni mask with horns and wild straw hair, a thick straw cape over dark clothes and straw boots, holding a wooden pail",
    "gorgon": S + "one gorgon woman in a long flowing Greek robe with curly green serpents as hair, small bronze wings and calm half-closed eyes",
    "mimi": S + "one very tall and extremely thin stick-like spirit figure in white and red ochre rock art style with a small head and calm eyes, not a human body",
    "taotaomona": S + "one calm softly glowing ancestral spirit woman with long dark hair in a simple plain wrap dress and a flower garland, standing among tree roots",
    "phi-pob": S + "a shy glowing pale spirit in a long ragged hooded cloth with softly shining eyes",
    "baba-yaga": S + "an old witch with a long hooked nose, wild grey hair under a headscarf and a patched dress, sitting in a big wooden mortar and holding a pestle",
    "ankou": S + "a solemn skeleton figure in a long black hooded cloak and wide-brimmed hat, holding a long scythe, calm rather than frightening",
    "typhon-and-echidna": PAAR + "on the left Typhon, a storm giant in a dark cloud robe with wings and many small snake heads around his shoulders; on the right Echidna, a woman in a green dress who has no legs, her body below the waist is one thick coiled green snake",
    "mermaid": S + "a mermaid with long flowing hair, wearing a modest sea-green top with sleeves that covers her chest and belly, a silver fish tail and a pearl necklace, holding a shell comb",
    "njuzu": S + "a kind water spirit mermaid with long dark hair, wearing a modest green dress top with sleeves that covers her chest and belly, a silver-green fish tail and a shell necklace",
    "iara": S + "a river mermaid with long dark green-black hair and a lily-leaf garland, wearing a long-sleeved high-necked green woven tunic down to her hips, no bare skin on the body, and a green fish tail",
    "merman": S + "a merman with a long beard and a crown of shells, wearing a blue-green tunic with sleeves that covers his chest, a fish tail, blowing a conch shell",
    "ningyo": S + "a ningyo, a fish with a human face: the whole body is a silver-blue carp with fins and tail, only the head is a calm human face with long black hair, no arms, no legs, no clothes",
    "kapre": S + "a tall friendly dark-furred tree giant with a beard and glowing eyes, wearing brown trousers and a leaf vest, smoking a large pipe with a ring of smoke",
    "quinametzin": S + "a huge ancient giant with long black hair and a feathered headband, wearing a long woven cotton tunic and cape and a stone necklace, calm strong face",
    "qalupalik": S + "a green-skinned sea woman with long dark hair, wearing a long thick fur parka coat with a big hood that reaches her knees, fur boots, calm mysterious face",
    "golem": S + "a big heavy golem of grey-brown clay, an adult giant with broad square shoulders, huge clay hands, a long rough clay-coloured smock, a broad stern calm face and a small glowing Hebrew letter on the forehead",
    "tsuchigumo": S + "a tsuchigumo, a huge dark brown spider with eight long striped legs, a round hairy body and a calm stylised face with sharp eyes on its head, a few web threads, a spider only, no human body",
    "saci": S + "Saci, a dark-skinned Black Brazilian boy with deep brown skin, a one-legged folklore hero: below his red shorts there is exactly ONE leg with one foot, in the middle under his body, no second leg; pointed red cap, pipe in his mouth, white shirt",   # --seed 57
    "viy": S + "Viy, a squat heavy earth spirit with a rough iron-grey face, enormously long eyelids like two heavy curtains hanging from his eyes down to his feet, shaggy dark hair and long thick arms",
    "karakondzhul": S + "a black shaggy goblin with goat ears, glowing red eyes, a cheeky grin and long arms, holding up a small wooden bow saw with a thin metal blade, comic style",   # --seed 83
})

ORDER = ["brief_1_a", "brief_1_b", "brief_1_c", "brief_2_a", "brief_2_b", "brief_2_c", "brief_3_a", "brief_3_b", "brief_3_c", "brief_4_a",
         "brief_4_b", "brief_4_c", "brief_5_extra", "brief_6_all", "brief_7_sacred", "brief_zz_researched"]


def load_briefs():
    out = {}
    for n in ORDER:
        p = os.path.join(QWEN, "briefs", n + ".json")
        if not os.path.exists(p): continue
        j = json.load(open(p, encoding="utf-8"))
        items = j.items() if isinstance(j, dict) else j
        for k, v in items:
            if isinstance(v, dict) and v.get("visual"): out[k] = v
    return out


def ids_all():
    held = json.load(open(os.path.join(QWEN, "release_flags.json"), encoding="utf-8"))
    skip = set(held.get("fsk", [])) | set(held.get("fail", []))
    return sorted(os.path.splitext(os.path.basename(f))[0] for f in glob.glob(os.path.join(QWEN, "all", "*.png"))
                  if os.path.splitext(os.path.basename(f))[0] not in skip)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default=""); ap.add_argument("--sample", type=int, default=0)
    ap.add_argument("--stage", default="all"); ap.add_argument("--tag", default="v1"); ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    briefs = load_briefs(); ids = a.ids.split(",") if a.ids else ids_all()
    if a.sample: random.Random(3).shuffle(ids); ids = ids[:a.sample]
    prompts = {i: EIGEN.get(i) or STYLE + " Subject: " + (briefs.get(i, {}).get("visual") or i.replace("-", " ")) for i in ids}
    merk = os.path.join(HERE, "prompts.json")   # nur ergänzen: Ein Nachlauf mit --ids darf die übrigen Aufträge nicht löschen
    alle = json.load(open(merk, encoding="utf-8")) if os.path.exists(merk) else {}
    alle.update(prompts)
    json.dump(alle, open(merk, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    root = os.path.join(r"D:\outputs\comfy\bestiarium_pixelstil", a.tag)
    for d in ("raw", "cut", "px"): os.makedirs(os.path.join(root, d), exist_ok=True)
    if a.stage in ("gen", "all"):
        todo = [i for i in ids if not os.path.exists(os.path.join(root, "raw", i + ".png"))]
        print(len(todo), "to generate", flush=True)
        for k in range(0, len(todo), 30):
            jobs = [(i, tf.http("/prompt", {"prompt": tf.graph(prompts[i], a.seed, f"bestiarium_pixelstil/tmp/{i}")})["prompt_id"]) for i in todo[k:k + 30]]
            for i, pid in jobs:
                while True:
                    h = tf.http("/history/" + pid)
                    if pid in h and h[pid].get("outputs"):
                        img = next(iter(h[pid]["outputs"].values()))["images"][0]
                        shutil.copyfile(os.path.join(r"D:\outputs\comfy", img.get("subfolder", ""), img["filename"]), os.path.join(root, "raw", i + ".png")); break
                    if pid in h and h[pid].get("status", {}).get("status_str") == "error": print("gen error", i, flush=True); break
                    time.sleep(1.5)
            print("generated", min(k + 30, len(todo)), "/", len(todo), flush=True)
    if a.stage in ("pixel", "all"):
        for n, i in enumerate(ids):
            raw = os.path.join(root, "raw", i + ".png"); cutf = os.path.join(root, "cut", i + ".png"); pxf = os.path.join(root, "px", i + ".png")
            if os.path.exists(pxf) or not os.path.exists(raw): continue
            try:
                if not os.path.exists(cutf): pixeln.cut(raw, cutf)
                pixeln.pixel(cutf).save(pxf)
            except Exception as e: print("pixel error", i, e, flush=True)
            if n % 25 == 0: print("pixel", n, "/", len(ids), flush=True)
    print("done", flush=True)

main()
