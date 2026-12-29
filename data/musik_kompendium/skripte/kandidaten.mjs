import {readFileSync,writeFileSync} from "node:fs"; import {api,warte,stapel} from "./api.mjs";
const S=process.argv[2]; const lies=f=>readFileSync(`${S}/saat/${f}.txt`,"utf8").split(/\r?\n/).filter(z=>z&&!/^[#@]/.test(z)).map(z=>z.split("|"));
const w=[];for(const z of lies("instrumente"))w.push([z[0],"en",z[8]],[z[0],"de",z[9]]);for(const z of lies("stile"))w.push([z[0],"en",z[6]],[z[0],"de",z[7]]);for(const z of lies("epochen"))for(const t of z[5].split(";"))w.push([z[0],"en",t]);
const aus={};
for(const l of ["en","de"]){const titel=[...new Set(w.filter(x=>x[1]===l).map(x=>x[2]))];
 for(const g of stapel(titel,50)){let cont={};const seiten={};const map={};
  do{const j=await api(`${l}.wikipedia.org`,{action:"query",prop:"pageimages|images",piprop:"name",pilimit:"50",imlimit:"500",titles:g.join("|"),...cont});
   for(const n of [...(j.query.normalized??[]),...(j.query.redirects??[])])map[n.from]=n.to;
   for(const p of Object.values(j.query.pages)){const s=seiten[p.title]??={bild:null,ton:[],fehlt:p.missing!==undefined,alle:[]};if(p.pageimage)s.bild=p.pageimage;for(const i of p.images??[]){const n=i.title.replace(/^[^:]+:/,"");if(/\.(ogg|oga|mp3|wav|flac|opus)$/i.test(n))s.ton.push(n);else if(/\.(jpe?g|png|webp|tiff?)$/i.test(n))s.alle.push(n)}}
   cont=j.continue??null;await warte(300)}while(cont);
  for(const [id,ll,t] of w)if(ll===l&&g.includes(t)){let k=t;for(let i=0;i<4&&map[k];i++)k=map[k];(aus[id]??={})[`${l}:${t}`]=seiten[k]??{fehlt:true}}}}
writeFileSync(`${S}/roh/kandidaten.json`,JSON.stringify(aus,null,1));
for(const [id,o] of Object.entries(aus))for(const [t,s] of Object.entries(o))if(s.fehlt)console.log("FEHLT",id,t);
console.log("ohne Bild:",Object.entries(aus).filter(([,o])=>!Object.values(o).some(s=>s.bild)).map(x=>x[0]).join(" "));
console.log("mit Ton im Artikel:",Object.entries(aus).filter(([,o])=>Object.values(o).some(s=>s.ton?.length)).length);
