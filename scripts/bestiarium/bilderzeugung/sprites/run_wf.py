import json,sys,time,urllib.request
wf=json.load(open(sys.argv[1]))
for v in wf.values(): v.pop('_meta',None)
if len(sys.argv)>2:
    wf["1"]["inputs"]["image"]="sprites_in/%s.png"%sys.argv[2]
    for k,v in wf.items():
        if "filename_prefix" in v["inputs"]: v["inputs"]["filename_prefix"]=v["inputs"]["filename_prefix"].rsplit("/",1)[0]+"/"+sys.argv[2]
for _ in range(60):
    try: urllib.request.urlopen('http://127.0.0.1:8188/system_stats',timeout=3); break
    except Exception: time.sleep(3)
r=json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8188/prompt',json.dumps({'prompt':wf}).encode(),{'Content-Type':'application/json'})).read())
pid=r['prompt_id'];t=time.time()
while time.time()-t<600:
    h=json.loads(urllib.request.urlopen('http://127.0.0.1:8188/history/'+pid).read())
    if pid in h: print(h[pid]['status']['status_str'], round(time.time()-t), json.dumps(h[pid]['status'])[:400] if h[pid]['status']['status_str']!='success' else ''); break
    time.sleep(3)
