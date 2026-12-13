import json
D=r"D:\outputs\comfy\bestiarium_qwen"
r=json.load(open(D+r"\review_flux\flux_all.json",encoding="utf-8"))
q=json.load(open(D+r"\review_redo3\redo3_all.json",encoding="utf-8"))
o=json.load(open(D+r"\redo_overrides_34.json",encoding="utf-8"))
b=json.load(open(D+r"\bildprompts.json",encoding="utf-8"))["creatures"]
ids=[k for k,v in r.items() if v["verdict"]=="fail"]
STYLE=("Square 1:1 fantasy picture-book illustration for children aged 8 to 12, in a smooth, polished digital painting style with rich saturated jewel colours, "
       "soft clean rendering and luminous light. No swirling brushstrokes, no text, no watermark, no frame. The creature is awe-inspiring and mysterious, not cute, "
       "and the picture is suitable for ages 6 and up: no gore, no nudity, all human figures fully clothed, nothing frightening in detail.")
out=["# Prompts für GPT Image (von Hand)\n","Jeweils ein Bild, quadratisch (1024x1024). Stil-Absatz steht in jedem Prompt, damit die Serie einheitlich bleibt. Unter jedem Prompt: was bei den bisherigen Versuchen (Qwen, FLUX) schiefging.\n"]
for k in ids:
    c=b[k]; br=dict(c["brief"]); ov=o.get(k,{})
    for kk in ("visual","scale","scale_cue","habitat","time","light","pose","group"):
        if kk in ov: br[kk]=ov[kk]
    parts=[STYLE, f"Subject: {c['name']} ({c['category']}, {c['culture']}). {br.get('visual','')}"]
    if ov.get("extra"): parts.append("Important: "+ov["extra"])
    if br.get("pose"): parts.append("Pose: "+br["pose"])
    parts.append(f"Setting: {br.get('habitat','')} Time of day: {br.get('time','')}. Light: {br.get('light','')}")
    parts.append(f"Scale: {br.get('scale_cue') or br.get('scale','')}")
    parts.append("Show the whole group together." if br.get("group") else "Only this one figure appears in the picture, no other creatures or people besides those named above.")
    parts.append("The whole subject is fully inside the frame with scenery all around.")
    if ov.get("negative"): parts.append("Do not show: "+ov["negative"]+".")
    out.append(f"## {c['name']} (`{k}`)\n\n"+" ".join(p.strip() for p in parts if p.strip())+f"\n\n*Probleme bisher:* Qwen: {q.get(k,{}).get('note','–')} FLUX: {r[k]['note']}\n")
open(D+r"\gpt_prompts_rest.md","w",encoding="utf-8").write("\n".join(out))
print(len(ids))
