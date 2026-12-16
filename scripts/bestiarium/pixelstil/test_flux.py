"""Pixel-style test: FLUX 3 Klein text-to-image, chibi game sprites in the dark-fantasy look of the style reference.
ComfyUI must run on 127.0.0.1:8188. Usage: python test_flux.py [--tag t1] [--seed 7] [--ids a,b]
Writes 1024 px PNGs to D:\\outputs\\comfy\\bestiarium_pixelstil\\raw\\<id>_<tag>.png"""
import argparse, json, os, shutil, time, urllib.request

COMFY = "http://127.0.0.1:8188"
OUT = r"D:\outputs\comfy\bestiarium_pixelstil\raw"
STYLE = ("Pixel art game sprite, 16-bit dark fantasy RPG style, chibi proportions with a big head and small body, "
         "three-quarter top-down view, full body, clean 1 pixel dark outline, hand-placed pixels with visible dithering, "
         "limited palette of about 16 colours, cool desaturated blue-grey shading with one warm accent colour, "
         "soft top-left light, single character centred on a plain flat dark blue-grey background, no text, no ground shadow.")
CREATURES = {
    "afanc": "a Welsh lake monster: a stocky beaver with a long scaly crocodile tail and sharp orange teeth, wet dark brown fur",
    "wolpertinger": "a Bavarian wolpertinger: a brown hare with small deer antlers, little feathered wings and two long fangs",
    "butzemann": "a Butzemann: a small straw scarecrow goblin with a patched green coat, a turnip head and glowing yellow eyes",
    "nachtkrapp": "a Nachtkrapp: a huge black raven with ragged feathers, a curved beak and pale glowing eyes",
    "wassermann": "a Wassermann: a pale green-skinned water spirit man with reed hair, a wet dark coat and webbed hands",
    "elwetritsche": "an Elwetritsche: a plump bird with a chicken body, small antlers on its head and a curly tail",
}

def http(path, data=None):
    req = urllib.request.Request(COMFY + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())

def graph(prompt, seed, prefix):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux3-image-klein-bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "flux3", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0],
              "seed": seed, "steps": 15, "cfg": 1.0, "sampler_name": "er_sde", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": prefix}},
    }

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="t1"); ap.add_argument("--seed", type=int, default=7); ap.add_argument("--ids", default="")
    a = ap.parse_args()
    ids = a.ids.split(",") if a.ids else list(CREATURES)
    os.makedirs(OUT, exist_ok=True)
    jobs = [(i, http("/prompt", {"prompt": graph(STYLE + " Subject: " + CREATURES[i], a.seed, f"bestiarium_pixelstil/tmp/{i}_{a.tag}")})["prompt_id"]) for i in ids]
    for i, pid in jobs:
        while True:
            h = http("/history/" + pid)
            if pid in h and h[pid].get("outputs"):
                img = next(iter(h[pid]["outputs"].values()))["images"][0]
                dst = os.path.join(OUT, f"{i}_{a.tag}.png")
                shutil.copyfile(os.path.join(r"D:\outputs\comfy", img.get("subfolder", ""), img["filename"]), dst)
                print(i, dst, flush=True); break
            if pid in h and h[pid].get("status", {}).get("status_str") == "error":
                print(i, "ERROR", json.dumps(h[pid]["status"])[:300], flush=True); break
            time.sleep(2)

main()
