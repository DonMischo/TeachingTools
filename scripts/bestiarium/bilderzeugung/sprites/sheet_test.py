import json,time,urllib.request,sys
def api(p,d=None):
    r=urllib.request.Request('http://127.0.0.1:8188'+p,json.dumps(d).encode() if d is not None else None,{'Content-Type':'application/json'});return json.loads(urllib.request.urlopen(r,timeout=60).read())
for _ in range(80):
    try: api('/system_stats'); break
    except Exception: time.sleep(3)
BASE=("Create a pixel-art style game sprite sheet of this exact same creature: the identical character design, face, hair, clothing, colours and proportions as the reference, "
      "drawn as clean 2D side-view sprites facing right on a plain pure white background, every frame the same size and scale, feet on the same baseline, with thin dark outlines. ")
P={
 "g8":(BASE+"The sheet is a strict grid of 8 columns by 8 rows of equally sized cells, 64 frames in total, no text, no borders. Rows 1-2: idle breathing and looking around. Rows 3-4: walk cycle of 8 frames, then a run cycle of 8 frames. Rows 5-6: jump, crouch and land. Rows 7-8: attack with the sickle and a pick-up-a-flower action.",2048),
 "g4":(BASE+"The sheet is a strict grid of 4 columns by 4 rows of equally sized cells, 16 frames in total, no text, no borders. Row 1: idle breathing, 4 frames. Row 2: walk cycle, 4 frames. Row 3: run cycle, 4 frames. Row 4: swinging a small sickle, 4 frames.",1024),
}
jobs=[]
for k,(txt,size) in P.items():
  for seed in (1,2):
    g={"1":{"class_type":"UNETLoader","inputs":{"unet_name":"flux3-image-klein-bf16.safetensors","weight_dtype":"default"}},
     "2":{"class_type":"CLIPLoader","inputs":{"clip_name":"qwen3vl_4b_int8_convrot.safetensors","type":"flux3","device":"default"}},
     "3":{"class_type":"VAELoader","inputs":{"vae_name":"flux2-vae.safetensors"}},
     "4":{"class_type":"CLIPTextEncode","inputs":{"text":txt,"clip":["2",0]}},
     "5":{"class_type":"ConditioningZeroOut","inputs":{"conditioning":["4",0]}},
     "11":{"class_type":"LoadImage","inputs":{"image":"sprites_in/bilwis_ref.png"}},
     "17":{"class_type":"ReferenceMultiLatent","inputs":{"positive":["4",0],"negative":["5",0],"vae":["3",0],"resolution":"resize","resolution.megapixels":1.0,"images.image0":["11",0]}},
     "6":{"class_type":"EmptyFlux2LatentImage","inputs":{"width":size,"height":size,"batch_size":1}},
     "7":{"class_type":"KSampler","inputs":{"model":["1",0],"positive":["17",0],"negative":["17",1],"latent_image":["6",0],"seed":seed,"steps":16,"cfg":1.0,"sampler_name":"euler","scheduler":"simple","denoise":1.0}},
     "8":{"class_type":"VAEDecode","inputs":{"samples":["7",0],"vae":["3",0]}},
     "9":{"class_type":"SaveImage","inputs":{"images":["8",0],"filename_prefix":f"sprites/sheettest/{k}_s{seed}"}}}
    jobs.append((k,seed,api('/prompt',{'prompt':g})['prompt_id']))
for k,s,pid in jobs:
    t=time.time()
    while time.time()-t<600:
        h=api('/history/'+pid)
        if pid in h: print(k,s,h[pid]['status']['status_str'],round(time.time()-t)); break
        time.sleep(3)
