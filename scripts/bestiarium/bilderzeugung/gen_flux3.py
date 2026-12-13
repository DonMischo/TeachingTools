"""Generate Bestiarium samples with FLUX 3 Image Klein (distilled) on the local ComfyUI.
Usage: python gen_flux3.py [--ids a,b] [--tag t1] [--seed 42] [--steps 15] [--prompts file]
Prints one line per image: id<TAB>output path (D:\\outputs\\comfy\\...)."""
import argparse, json, os, time, urllib.request

COMFY = "http://127.0.0.1:8188"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_ROOT = r"D:\outputs\comfy"


def http(path, data=None):
    req = urllib.request.Request(COMFY + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def graph(prompt, seed, steps, prefix):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux3-image-klein-bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "flux3", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0],
                                                    "seed": seed, "steps": steps, "cfg": 1.0, "sampler_name": "er_sde", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": prefix}},
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default="")
    ap.add_argument("--tag", default="v1")
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--steps", type=int, default=15)
    ap.add_argument("--prompts", default=os.path.join(HERE, "flux3_prompts.json"))
    a = ap.parse_args()
    cfg = json.load(open(a.prompts, encoding="utf-8"))
    ids = a.ids.split(",") if a.ids else list(cfg["prompts"])
    jobs = []
    for i in ids:
        text = cfg["style"] + " " + cfg["prompts"][i]
        res = http("/prompt", {"prompt": graph(text, a.seed, a.steps, f"bestiarium_flux3/{i}_{a.tag}")})
        jobs.append((i, res["prompt_id"]))
    for i, pid in jobs:
        while True:
            h = http("/history/" + pid)
            if pid in h and h[pid].get("outputs"):
                img = next(iter(h[pid]["outputs"].values()))["images"][0]
                print(i + "\t" + os.path.join(OUT_ROOT, img.get("subfolder", ""), img["filename"]), flush=True)
                break
            if pid in h and h[pid].get("status", {}).get("status_str") == "error":
                print(i + "\tERROR", json.dumps(h[pid]["status"])[:400], flush=True)
                break
            time.sleep(2)


main()
