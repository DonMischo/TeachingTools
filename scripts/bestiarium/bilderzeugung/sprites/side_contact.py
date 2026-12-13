import os,sys
from PIL import Image,ImageDraw
P=r"D:\outputs\comfy\sprites\poses"; O=r"D:\outputs\comfy\sprites\review_side"
ids=sorted(d for d in os.listdir(P) if os.path.exists(os.path.join(P,d,"side.png")))
N=int(sys.argv[1]) if len(sys.argv)>1 else 20; C=300
for k in range(0,len(ids),N):
    part=ids[k:k+N]; cols=5; rows=(len(part)+cols-1)//cols
    S=Image.new("RGB",(cols*C,rows*(C+22)),"white"); d=ImageDraw.Draw(S)
    for j,i in enumerate(part):
        im=Image.open(os.path.join(P,i,"side.png")).convert("RGB"); im.thumbnail((C,C))
        x,y=(j%cols)*C,(j//cols)*(C+22); S.paste(im,(x,y+22)); d.text((x+4,y+4),i,fill="black")
    S.save(os.path.join(O,f"side_{k//N+1:02d}.png"))
print(len(ids))
