"""Wan 2.2 5B image-to-video clips for sprite animation (idle / walk / special) from a creature's side-view image.

ComfyUI must run on 127.0.0.1:8188. Usage:  python wan_clips.py <id> [<id> ...] [--clips walk,idle,special] [--size 704] [--frames 49]
Side views: D:\\outputs\\comfy\\sprites\\poses\\<id>\\side.png (made by sprite_poses.py; missing ones are made here with FLUX 3 Klein from ..\\all\\<id>.png).
Frames land in D:\\outputs\\comfy\\sprites\\wan\\<id>\\<clip>_NNNNN_.png and an mp4 preview next to them.
"""
import json, os, shutil, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CARDS = os.path.join(os.path.dirname(HERE), "all")
POSES = r"D:\outputs\comfy\sprites\poses"
IN = r"D:\models\sprites_in"
OUT = r"D:\outputs\comfy\sprites\wan"
COMFY = "http://127.0.0.1:8188"
SIDE_PROMPT = ("Redraw this exact same creature on a plain flat light grey background, in strict side view facing right, with identical design, colours, clothing, "
               "proportions, size and illustration style, the whole creature fully inside the frame. Pose: standing still in a relaxed neutral pose.")
NEG = ("facing the camera, front view, back view, moving camera, zoom, pan, camera shake, changing background, text, subtitles, blurry, low quality, extra limbs, extra legs, deformed, distorted, "
       "different character, morphing, cartoon style change, multiple characters, shadow on the ground, dark background")
STATIC = "plain flat light grey background, static camera, no camera movement, the character stays in the centre of the frame, side view facing right, same character design throughout. "
CLIPS = {
    "walk": "walks briskly to the right with big exaggerated strides like a 2D platformer game walk cycle: the knees lift high, each foot swings far forward and far back, the arms swing widely opposite to the legs, the body bobs up and down with every step, the camera follows so the character stays in the centre of the frame while the background stays plain",
    "idle": "stands in place breathing calmly and gently shifting its weight, small natural idle movement of the body, hair or clothes, no walking",
    "special": "performs its signature action in place, a clear dramatic movement of the whole body, then returns to the starting pose",
}


def api(path, data=None):
    req = urllib.request.Request(COMFY + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def wait(pid, timeout=1800):
    t = time.time()
    while time.time() - t < timeout:
        h = api("/history/" + pid)
        if pid in h:
            if h[pid]["status"]["status_str"] != "success":
                raise RuntimeError(json.dumps(h[pid]["status"])[:500])
            return
        time.sleep(3)
    raise TimeoutError(pid)


def side_view(i):
    d = os.path.join(POSES, i); os.makedirs(d, exist_ok=True)
    f = os.path.join(d, "side.png")
    if not os.path.exists(f):
        shutil.copyfile(os.path.join(CARDS, i + ".png"), os.path.join(IN, i + ".png"))
        g = {
            "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux3-image-klein-bf16.safetensors", "weight_dtype": "default"}},
            "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "flux3", "device": "default"}},
            "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
            "4": {"class_type": "CLIPTextEncode", "inputs": {"text": SIDE_PROMPT, "clip": ["2", 0]}},
            "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
            "11": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/{i}.png"}},
            "17": {"class_type": "ReferenceMultiLatent", "inputs": {"positive": ["4", 0], "negative": ["5", 0], "vae": ["3", 0], "resolution": "resize",
                                                                    "resolution.megapixels": 1.0, "images.image0": ["11", 0]}},
            "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["17", 0], "negative": ["17", 1], "latent_image": ["17", 2], "seed": 1,
                                                        "steps": 16, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
            "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
            "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": f"sprites/poses/{i}/side"}},
        }
        wait(api("/prompt", {"prompt": g})["prompt_id"])
        fs = sorted([x for x in os.listdir(d) if x.startswith("side_") and x.endswith(".png")], key=lambda x: os.path.getmtime(os.path.join(d, x)))
        shutil.copyfile(os.path.join(d, fs[-1]), f)
    shutil.copyfile(f, os.path.join(IN, f"{i}_side.png"))
    return f


def wan_graph(i, clip, text, size, frames, seed):
    # clip = output name incl. variant, e.g. "walk-0"
    pos = f"A game character, {text}. {STATIC}"
    return {
        "37": {"class_type": "UNETLoader", "inputs": {"unet_name": "wan2.2_ti2v_5B_fp16.safetensors", "weight_dtype": "default"}},
        "38": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan", "device": "default"}},
        "39": {"class_type": "VAELoader", "inputs": {"vae_name": "wan2.2_vae.safetensors"}},
        "48": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["37", 0], "shift": 8.0}},
        "56": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/{i}_side.png"}},
        "60": {"class_type": "ImageScale", "inputs": {"image": ["56", 0], "upscale_method": "lanczos", "width": size, "height": size, "crop": "center"}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["38", 0]}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG, "clip": ["38", 0]}},
        "55": {"class_type": "Wan22ImageToVideoLatent", "inputs": {"vae": ["39", 0], "start_image": ["60", 0], "width": size, "height": size, "length": frames, "batch_size": 1}},
        "3": {"class_type": "KSampler", "inputs": {"model": ["48", 0], "positive": ["6", 0], "negative": ["7", 0], "latent_image": ["55", 0], "seed": seed,
                                                    "steps": 20, "cfg": 5.0, "sampler_name": "uni_pc", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["3", 0], "vae": ["39", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": f"sprites/wan/{i}/{clip}"}},
        "57": {"class_type": "CreateVideo", "inputs": {"images": ["8", 0], "fps": 24}},
        "58": {"class_type": "SaveVideo", "inputs": {"video": ["57", 0], "filename_prefix": f"sprites/wan/{i}/{clip}_preview", "format": "auto", "codec": "auto"}},
    }


def wan_graph14(i, clip, text, size, frames, seed):
    """Wan 2.2 14B image-to-video, two experts (high noise then low noise) with the 4-step lightx2v LoRAs."""
    pos = f"A game character, {text}. {STATIC}"
    return {
        "95": {"class_type": "UNETLoader", "inputs": {"unet_name": "wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors", "weight_dtype": "default"}},
        "96": {"class_type": "UNETLoader", "inputs": {"unet_name": "wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors", "weight_dtype": "default"}},
        "101": {"class_type": "LoraLoaderModelOnly", "inputs": {"model": ["95", 0], "lora_name": "wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors", "strength_model": 1.0}},
        "102": {"class_type": "LoraLoaderModelOnly", "inputs": {"model": ["96", 0], "lora_name": "wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors", "strength_model": 1.0}},
        "104": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["101", 0], "shift": 5.0}},
        "103": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["102", 0], "shift": 5.0}},
        "84": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan", "device": "default"}},
        "90": {"class_type": "VAELoader", "inputs": {"vae_name": "wan_2.1_vae.safetensors"}},
        "56": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/{i}_side.png"}},
        "60": {"class_type": "ImageScale", "inputs": {"image": ["56", 0], "upscale_method": "lanczos", "width": size, "height": size, "crop": "center"}},
        "93": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["84", 0]}},
        "89": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG, "clip": ["84", 0]}},
        "98": {"class_type": "WanImageToVideo", "inputs": {"positive": ["93", 0], "negative": ["89", 0], "vae": ["90", 0], "start_image": ["60", 0], "width": size, "height": size, "length": frames, "batch_size": 1}},
        "86": {"class_type": "KSamplerAdvanced", "inputs": {"model": ["104", 0], "add_noise": "enable", "noise_seed": seed, "steps": 4, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple",
                                                              "positive": ["98", 0], "negative": ["98", 1], "latent_image": ["98", 2], "start_at_step": 0, "end_at_step": 2, "return_with_leftover_noise": "enable"}},
        "85": {"class_type": "KSamplerAdvanced", "inputs": {"model": ["103", 0], "add_noise": "disable", "noise_seed": 0, "steps": 4, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple",
                                                              "positive": ["98", 0], "negative": ["98", 1], "latent_image": ["86", 0], "start_at_step": 2, "end_at_step": 4, "return_with_leftover_noise": "disable"}},
        "87": {"class_type": "VAEDecode", "inputs": {"samples": ["85", 0], "vae": ["90", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["87", 0], "filename_prefix": f"sprites/wan/{i}/{clip}"}},
        "94": {"class_type": "CreateVideo", "inputs": {"images": ["87", 0], "fps": 16.0}},
        "58": {"class_type": "SaveVideo", "inputs": {"video": ["94", 0], "filename_prefix": f"sprites/wan/{i}/{clip}_preview", "format": "auto", "codec": "auto"}},
    }


def main():
    args = sys.argv[1:]
    opt = lambda k, d: args[args.index(k) + 1] if k in args else d
    clips = opt("--clips", "walk,idle").split(","); size = int(opt("--size", "704")); frames = int(opt("--frames", "49"))
    skip = {a for a in args if a.startswith("--")} | {opt("--clips", ""), opt("--size", ""), opt("--frames", ""), opt("--seeds", "")}
    ids = [a for a in args if not a.startswith("--") and a not in skip]
    seeds = [int(x) for x in opt("--seeds", "7,11").split(",")]
    g = wan_graph14 if "--m14" in args else wan_graph
    for i in ids:
        side_view(i)
        for c in clips:
            t = time.time()
            text = CLIPS[c]
            pj = os.path.join(HERE, "wan_prompts.json")
            if os.path.exists(pj):
                text = (json.load(open(pj, encoding="utf-8")).get(i) or {}).get(c) or text
            n = 65 if c == "special" else frames   # specials need time to come back to the start pose
            for k, sd in enumerate(seeds):
                wait(api("/prompt", {"prompt": g(i, f"{c}-{k}", text, size, n, sd)})["prompt_id"])
            print(f"{i} {c}: {time.time() - t:.0f}s", flush=True)


if __name__ == "__main__":
    main()
