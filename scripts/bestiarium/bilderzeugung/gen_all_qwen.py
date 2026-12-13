"""Qwen-Image 2512 batch for all Bestiarium cards (resumable, one job in flight at a time).
Reads all_prompts.json (build_prompts_all.py). Writes the full PNG to D:\\outputs\\comfy\\bestiarium_qwen\\all\\<id>.png and a 512 px WebP to
TeachingTools/frontend/public/bestiarium/wesen/<id>.webp (like wesen_bilder.py). Does NOT touch bilder.json: images go live only after review.
Skips ids whose PNG already exists. Log: D:\\outputs\\comfy\\bestiarium_qwen\\all\\_log.txt"""
import json, os, sys, time, urllib.request, shutil, traceback

COMFY = "http://127.0.0.1:8188"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = r"D:\outputs\comfy\bestiarium_qwen\all"
COMFY_OUT = r"D:\outputs\comfy"
WEBP_DIR = r"C:\Users\micha\Documents\GitHub\TeachingTools\frontend\public\bestiarium\wesen"
NEG = "低分辨率，低画质，肢体畸形，手指畸形，画面过饱和，蜡像感，人脸无细节，过度光滑，画面具有AI感。构图混乱。文字模糊，扭曲"
TEST = len(sys.argv) > 2 and sys.argv[2] == "test"  # test mode: own folder, no WebP into the game folder
if TEST:
    OUT_DIR = os.environ.get("TEST_DIR") or r"D:\outputs\comfy\bestiarium_qwen\test"
os.makedirs(OUT_DIR, exist_ok=True)
if not TEST:
    os.makedirs(WEBP_DIR, exist_ok=True)
LOG = open(os.path.join(OUT_DIR, "_log.txt"), "a", encoding="utf-8", buffering=1)


def log(*a):
    line = time.strftime("%H:%M:%S ") + " ".join(str(x) for x in a)
    print(line, flush=True)
    LOG.write(line + "\n")


def http(path, data=None):
    req = urllib.request.Request(COMFY + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def graph(prompt, neg, seed, prefix):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2512_fp8_e4m3fn.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_2.5_vl_7b_fp8_scaled.safetensors", "type": "qwen_image", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_vae.safetensors"}},
        "4": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 3.1}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["2", 0]}},
        "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0], "latent_image": ["7", 0],
                                                    "seed": seed, "steps": 50, "cfg": 4.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
        "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": prefix}},
    }


COMFY_CWD = r"E:\Comfy-Desktop\ComfyUI-Installs\ComfyUI"
COMFY_LOG = r"D:\outputs\comfy\bestiarium_qwen\comfy_server.log"
COMFY_CMD = (r'cmd /c ""C:\Users\micha\Documents\ComfyUI\.venv\Scripts\python.exe" -s ComfyUI\main.py --feature-flag show_signin_button=true '
             r'--feature-flag enable_telemetry=true --enable-assets --enable-agent --base-directory C:\Users\micha\Documents\ComfyUI '
             r'--user-directory C:\Users\micha\Documents\ComfyUI\user --database-url sqlite:///C:\Users\micha\Documents\ComfyUI\user\comfyui.db '
             r'--port 8188 --enable-manager --extra-model-paths-config "C:\Users\micha\AppData\Roaming\Comfy Desktop\instance-model-paths\inst-1783659918389.yaml" '
             r'--input-directory D:\models --output-directory D:\outputs\comfy --reserve-vram 2.5 >> "' + COMFY_LOG + '" 2>&1"')


def restart_comfy():
    """Hard-restart ComfyUI (after a CUDA OOM or a hung job it never recovers by itself) and wait until it answers again."""
    import subprocess
    log("restarting ComfyUI")
    ps = (r"Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'ComfyUI.main\.py' -and $_.ProcessId -ne $PID } | "
          "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Seconds 6; "
          "$cmd = '" + COMFY_CMD.replace("'", "''") + "'; "
          "Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd; CurrentDirectory = '" + COMFY_CWD + "' } | Out-Null")
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, timeout=120)
    for _ in range(60):
        time.sleep(5)
        try:
            http("/system_stats")
            log("ComfyUI is back")
            return
        except Exception:
            pass
    log("ComfyUI did not come back within 5 min")


def one(e):
    from PIL import Image
    i = e["id"]
    seed = sum(map(ord, i)) + 7 + int(os.environ.get("SEED_OFFSET", "0"))  # redo rounds use another seed so the composition changes
    pid = http("/prompt", {"prompt": graph(e["prompt"], NEG + "," + e["negative"], seed, f"bestiarium_qwen_tmp/{i}")})["prompt_id"]
    started = time.time()
    while True:
        if time.time() - started > 480:  # a normal render takes 75-90 s (140 s with model load): anything longer is a hung job
            try:
                http("/interrupt", {})
            except Exception:
                pass
            raise TimeoutError("render timeout, job hung")
        h = http("/history/" + pid)
        if pid in h:
            if h[pid].get("outputs"):
                img = next(iter(h[pid]["outputs"].values()))["images"][0]
                src = os.path.join(COMFY_OUT, img.get("subfolder", ""), img["filename"])
                png = os.path.join(OUT_DIR, i + ".png")
                shutil.copyfile(src, png)  # ComfyUI/Windows may still hold the source for a moment: copy, then try to delete
                for _ in range(15):
                    try:
                        os.remove(src)
                        break
                    except OSError:
                        time.sleep(2)
                if not TEST:
                    Image.open(png).convert("RGB").resize((512, 512), Image.LANCZOS).save(os.path.join(WEBP_DIR, i + ".webp"), "WEBP", quality=88)
                return
            if h[pid].get("status", {}).get("status_str") == "error":
                raise RuntimeError(json.dumps(h[pid]["status"])[:300])
        time.sleep(3)


def main():
    todo = json.load(open(os.environ.get("PROMPTS_FILE") or os.path.join(HERE, "all_prompts.json"), encoding="utf-8"))
    only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else None
    todo = [e for e in todo if (not only or e["id"] in only)]
    t0 = time.time(); done = 0
    log(f"start: {len(todo)} cards")
    for n, e in enumerate(todo, 1):
        if os.path.exists(os.path.join(OUT_DIR, e["id"] + ".png")):
            continue
        for attempt in range(5):
            try:
                t = time.time(); one(e); done += 1
                log(f"[{n}/{len(todo)}] {e['region']}/{e['id']} {time.time() - t:.0f}s")
                break
            except Exception as ex:  # server hiccup: wait and retry
                log(f"ERROR {e['id']} attempt {attempt + 1}: {str(ex)[:200]}")
                msg = str(ex).lower()
                if isinstance(ex, (TimeoutError, OSError)) or "out of memory" in msg or "cuda" in msg or "timed out" in msg or "urlopen" in msg:
                    restart_comfy()  # CUDA OOM / hung job / dead server: only a restart helps
                else:
                    try:  # e.g. text encoder file read failure: unload everything, wait, retry
                        http("/free", {"unload_models": True, "free_memory": True})
                    except Exception:
                        pass
                    time.sleep(30 + 30 * attempt)
        else:
            log(f"GAVE UP {e['id']}")
    log(f"finished, {done} new images in {(time.time() - t0) / 60:.0f} min")


main()
