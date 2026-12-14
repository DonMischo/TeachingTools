"""Kartenbilder der Wesen mit dem eigenen ComfyUI erzeugen (Flux dev + Stil-LoRA), ohne Chat und ohne Cloud.

Schickt je Wesen einen Auftrag an http://127.0.0.1:8188, wartet und legt das Bild als WebP (512 px) nach
frontend/public/bestiarium/wesen/<id>.webp. Vorhandene Bilder bleiben. Heilige Wesen (Begegnung »talk«) werden
ausgelassen: für sie sind echte, frei lizenzierte Darstellungen besser (cc_bilder_suchen.py).

Im Spiel erscheint ein Bild erst, wenn seine Kennung in frontend/src/lib/bestiarium/bilder.json steht —
also nach der Durchsicht (Kontaktbögen: --bogen).

Aufruf: python scripts/bestiarium/wesen_bilder.py [--region village] [--anzahl 20] [--lora comic|academy|print] [--nur id,id]
        python scripts/bestiarium/wesen_bilder.py --bogen      (Kontaktbögen nach data/bestiarium/bilder_durchsicht/)
        python scripts/bestiarium/wesen_bilder.py --freigeben  (durchgesehene Bilder ins Spiel: alles außer bilder_zurueckgehalten.json)
"""
import argparse
import io
import json
import os
import time
import urllib.parse
import urllib.request

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ZIEL = os.path.join(WURZEL, "frontend", "public", "bestiarium", "wesen")
COMFY = "http://127.0.0.1:8188"
LORAS = {
    "comic": ("FLux\\DonM - Comic Magic [Flux]_epoch_9.safetensors", "donmc0m1cm4g1cfx magic"),
    "academy": ("FLux\\DonMM4g1c4c4d3myFlux.safetensors", "donmm4g1c4c4d3my"),
    "print": ("FLux\\donm5by55pr1n7fx.safetensors", "donm5by55pr1n7fx"),
    # freundlichere Stile für die Altersgruppe
    "toons": ("FLux\\DonM_-_Cute_Toons_Flux-000012.safetensors", "a digital drawing in a vibrant cartoonish style"),
    "kinderbuch": ("FLux\\DonMF10r41P45t31FX.safetensors", "donmf10r41p45t31fx"),
    "pastell": ("FLux\\DonMP4ste11F41ryT4l3FX.safetensors", "donmp4ste11f41ryt4l3fx"),
}
SPIELBAR = ["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters"]
MENSCHLICH = ("humanoid", "caster", "giant", "folk", "shapeshifter", "ghost", "undead", "fae", "spirit", "witch", "deity")


def http(pfad, daten=None):
    anfrage = urllib.request.Request(COMFY + pfad, data=json.dumps(daten).encode() if daten is not None else None,
                                     headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(anfrage, timeout=60) as r:
        return r.read()


WORKFLOW = os.path.join(WURZEL, "data", "bestiarium", "wesen_workflow.json")


def auftrag(prompt, lora, staerke, saat):
    """Der Graph für ein Bild. Liegt data/bestiarium/wesen_workflow.json vor (in ComfyUI geöffnet, geändert und über
    »Speichern (API-Format)« zurückgeschrieben), gilt diese Datei: Das Skript setzt darin nur den Text im Knoten
    »Prompt«, die LoRA im Knoten »Stil-LoRA« (falls vorhanden) und alle seed-Felder."""
    if os.path.exists(WORKFLOW):
        g = json.load(open(WORKFLOW, encoding="utf-8"))
        for knoten in g.values():
            titel = knoten.get("_meta", {}).get("title", "")
            ein = knoten.get("inputs", {})
            if titel == "Prompt" and "text" in ein:
                ein["text"] = prompt
            if titel == "Stil-LoRA" and "lora_name" in ein and lora:
                ein["lora_name"] = lora
                ein["strength_model"] = staerke
            if "seed" in ein and not isinstance(ein["seed"], list):
                ein["seed"] = saat
            if "noise_seed" in ein and not isinstance(ein["noise_seed"], list):
                ein["noise_seed"] = saat
        return g
    return standard(prompt, lora, staerke, saat)


def standard(prompt, lora, staerke, saat):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux1Dev_v10.safetensors", "weight_dtype": "fp8_e4m3fn"}},
        "2": {"class_type": "DualCLIPLoader", "inputs": {"clip_name1": "t5xxl_fp16.safetensors", "clip_name2": "clip_l.safetensors", "type": "flux"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "ae.safetensors"}},
        "4": {"class_type": "LoraLoaderModelOnly", "inputs": {"model": ["1", 0], "lora_name": lora, "strength_model": staerke}},
        "5": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 768, "height": 768, "batch_size": 1}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["2", 0]}},
        "8": {"class_type": "FluxGuidance", "inputs": {"guidance": 3.5, "conditioning": ["6", 0]}},
        "9": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["8", 0], "negative": ["7", 0], "latent_image": ["5", 0],
                                                    "seed": saat, "steps": 22, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "10": {"class_type": "VAEDecode", "inputs": {"samples": ["9", 0], "vae": ["3", 0]}},
        "11": {"class_type": "SaveImage", "inputs": {"images": ["10", 0], "filename_prefix": "bestiarium_wesen/w"}},
    }


def beschreibung(karte, wesen):
    name = karte["name"].get("en") or karte["id"]
    kat = wesen.get("category") or karte["klasse"]
    text = (wesen.get("description") or "").strip()
    brav = " Fully clothed." if any(m in kat for m in MENSCHLICH) else ""
    # Flux kennt keinen Negativ-Prompt: Wörter wie »kein Blut« holen das Blut erst ins Bild. Also nur sagen, was zu sehen sein soll.
    return (f"Storybook bestiary illustration for schoolchildren: the {name}, a {kat} from folklore. {text}{brav} "
            "One single character, full body, centred, clear readable shape, expressive face, calm and dignified, "
            "ink and soft watercolour, bright harmonious colours, clean, with small plants and stars around. Simple light background.")


def erzeugen(args):
    from PIL import Image
    karten = json.load(open(os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "wesen.json"), encoding="utf-8"))["karten"]
    roh = json.load(open(os.path.join(WURZEL, "data", "bestiarium", "world_creatures_unified_v2.json"), encoding="utf-8"))["creatures"]
    wesen = {e["creature_sim_id"]: c for c in roh for e in c.get("game_entries", [])}
    lora, trigger = LORAS[args.lora]
    nur = set(args.nur.split(",")) if args.nur else None
    liste = [k for k in karten if (nur and k["id"] in nur) or (not nur and k["region"] in ([args.region] if args.region else SPIELBAR)
                                                                and k["begegnung"] != "talk" and not k.get("sprite"))]
    os.makedirs(ZIEL, exist_ok=True)
    fertig = 0
    for k in liste:
        ziel = os.path.join(ZIEL, f"{k['id']}{args.suffix}.webp")
        if os.path.exists(ziel) or k["id"] not in wesen:
            continue
        if args.anzahl and fertig >= args.anzahl:
            break
        prompt = f"{trigger}, " + beschreibung(k, wesen[k["id"]])
        graph = auftrag(prompt, lora, args.staerke, sum(map(ord, k["id"])) + 7)
        speicher = next(nr for nr, knoten in graph.items() if knoten["class_type"] == "SaveImage")
        pid = json.loads(http("/prompt", {"prompt": graph}))["prompt_id"]
        while True:
            time.sleep(1.5)
            h = json.loads(http(f"/history/{pid}"))
            if pid in h and h[pid].get("outputs"):
                break
            if pid in h and h[pid].get("status", {}).get("status_str") == "error":
                raise SystemExit(f"ComfyUI-Fehler bei {k['id']}")
        b = h[pid]["outputs"][speicher]["images"][0]
        daten = http("/view?" + urllib.parse.urlencode({"filename": b["filename"], "subfolder": b["subfolder"], "type": b["type"]}))
        Image.open(io.BytesIO(daten)).convert("RGB").resize((512, 512), Image.LANCZOS).save(ziel, "WEBP", quality=86)
        fertig += 1
        print(fertig, k["id"], flush=True)
    print("fertig:", fertig)


def bogen():
    """Kontaktbögen zur Durchsicht: 6×5 Bilder je Blatt, darunter die Kennung."""
    from PIL import Image, ImageDraw
    aus = os.path.join(WURZEL, "data", "bestiarium", "bilder_durchsicht")
    os.makedirs(aus, exist_ok=True)
    dateien = sorted(f for f in os.listdir(ZIEL) if f.endswith(".webp"))
    for n in range(0, len(dateien), 30):
        blatt = Image.new("RGB", (6 * 200, 5 * 216), (30, 30, 34))
        d = ImageDraw.Draw(blatt)
        for i, f in enumerate(dateien[n:n + 30]):
            x, y = (i % 6) * 200, (i // 6) * 216
            blatt.paste(Image.open(os.path.join(ZIEL, f)).resize((200, 200), Image.LANCZOS), (x, y))
            d.text((x + 4, y + 202), f[:-5][:30], fill=(240, 240, 240))
        blatt.save(os.path.join(aus, f"bogen_{n // 30 + 1:02d}.jpg"), quality=85)
    print(len(dateien), "Bilder auf", (len(dateien) + 29) // 30, "Bögen in", aus)


def vorlage():
    """Schreibt den Standard-Graphen als wesen_workflow.json (mit Knotentiteln), zum Öffnen und Ändern in ComfyUI."""
    titel = {"1": "Flux dev", "2": "Text-Encoder (T5 + CLIP-L)", "3": "VAE", "4": "Stil-LoRA", "5": "Bildgröße", "6": "Prompt", "7": "Negativ (leer)",
             "8": "Guidance", "9": "Sampler", "10": "Dekodieren", "11": "Speichern"}
    g = standard("donmm4g1c4c4d3my, a cute friendly kobold, picture-book character", LORAS["academy"][0], 0.9, 7)
    for nr, knoten in g.items():
        knoten["_meta"] = {"title": titel[nr]}
    json.dump(g, open(WORKFLOW, "w", encoding="utf-8"), indent=1)
    print("geschrieben:", WORKFLOW)


def freigeben():
    """Trägt alle vorhandenen Bilder ins Spiel ein, außer den zurückgehaltenen (data/bestiarium/bilder_zurueckgehalten.json)."""
    halt = json.load(open(os.path.join(WURZEL, "data", "bestiarium", "bilder_zurueckgehalten.json"), encoding="utf-8"))
    gesehen = set(halt.get("durchgesehen_bis", []))
    da = sorted(f[:-5] for f in os.listdir(ZIEL) if f.endswith(".webp"))
    frei = [k for k in da if k not in halt["zurueck"] and (not gesehen or k in gesehen)]
    json.dump(frei, open(os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "bilder.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(len(frei), "freigegeben,", len([k for k in da if k in halt["zurueck"]]), "zurückgehalten,", len(da) - len(frei) - len([k for k in da if k in halt["zurueck"]]), "noch nicht durchgesehen")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--region"); p.add_argument("--anzahl", type=int, default=0); p.add_argument("--lora", default="academy")
    p.add_argument("--staerke", type=float, default=0.8); p.add_argument("--nur"); p.add_argument("--suffix", default="")
    p.add_argument("--bogen", action="store_true"); p.add_argument("--freigeben", action="store_true"); p.add_argument("--vorlage", action="store_true")
    a = p.parse_args()
    bogen() if a.bogen else freigeben() if a.freigeben else vorlage() if a.vorlage else erzeugen(a)
