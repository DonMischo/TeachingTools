import sys,json,io
S=sys.argv[1]
def lies(f):
    g=None;out=[]
    for z in io.open(f"{S}/saat/{f}.txt",encoding="utf8"):
        z=z.rstrip("\n").rstrip("\r")
        if z.startswith("@"): g=z[1:]
        elif z and not z.startswith("#"): out.append((g,z.split("|")))
    return out
ins,sti,epo=lies("instrumente"),lies("stile"),lies("epochen")
w=lambda l,t:f"https://{l}.wikipedia.org/wiki/"+t.replace(" ","_")
def teile(l,n):
    k,m=divmod(len(l),n);o=[];i=0
    for j in range(n): o.append(l[i:i+k+(j<m)]);i+=k+(j<m)
    return o
def pack(name,art,eintr):
    io.open(f"{S}/auftrag/{name}.json","w",encoding="utf8").write(json.dumps({"art":art,"ausgabe":f"{S}/texte/{name}.json".replace("\\","/"),"eintraege":eintr},ensure_ascii=False,indent=1))
    print(name,len(eintr))
gr={}
for g,z in ins: gr.setdefault(g,[]).append(z)
for g,n in dict(eu1=1,eu2=2,na=1,af=1,oa=1,so=1,am=2,**{"as":1}).items():
    for i,t in enumerate(teile(gr[g],n)):
        pack(f"i-{g}{i+1}","instrument",[dict(id=z[0],name=z[1],klasse=z[2],art=z[3],ort=z[5],lies=[w("en",z[8]),w("de",z[9])]) for z in t])
gr={}
for g,z in sti: gr.setdefault(g,[]).append(z)
for g in gr: pack(f"s-{g}","stil",[dict(id=z[0],name=z[1],ort=z[3],von=int(z[4]) if z[4] else None,bis=int(z[5]) if z[5] else None,instrumente=z[8].split(",") if z[8] else [],lies=[w("en",z[6]),w("de",z[7])]) for z in gr[g]])
gr={}
for g,z in epo: gr.setdefault(g,[]).append(z)
for g in gr: pack(f"e-{g}","epoche",[dict(id=z[0],name=z[1],region=z[2],von=int(z[3]),bis=int(z[4]) if z[4] else None,lies=[w("en",t) for t in z[5].split(";")],instrumente=[x for x in z[6].split(",") if x],stile=[x for x in z[7].split(",") if x]) for z in gr[g]])
io.open(f"{S}/auftrag/ids.txt","w",encoding="utf8").write("\n".join(f"{z[0]} = {z[1]}" for _,z in ins+sti+epo)+"\n"+"""begriff-ton = Ton
schwebung = Schwebung
oberton = Oberton
klangfarbe = Klangfarbe
intervall = Intervall
konsonanz = Konsonanz
dissonanz = Dissonanz
akkord = Akkord
kadenz = Kadenz
tonleiter = Tonleiter
pentatonik = Pentatonik
maqam = Maqam
raga = Raga
tala = Tala
slendro-pelog = Slendro und Pelog
stimmung = Stimmung
bordun = Bordun
polyphonie = Mehrstimmigkeit
heterophonie = Heterophonie
polyrhythmik = Polyrhythmik
ruf-antwort = Ruf und Antwort
synkope = Synkope
improvisation = Improvisation
stimme = Stimme
instrumentenklassen = Instrumentenklassen
""")
