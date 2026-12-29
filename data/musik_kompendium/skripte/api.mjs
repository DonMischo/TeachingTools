export const UA={"User-Agent":"OpenMediaFetch/1.0"};
export const warte=ms=>new Promise(r=>setTimeout(r,ms));
export async function api(host,p){const u=new URL(`https://${host}/w/api.php`);const b=new URLSearchParams({format:"json",redirects:"1",...p});
 for(let v=1;;v++){let r;try{r=await fetch(u,{method:"POST",body:b,headers:UA})}catch(e){if(v>8)throw e;await warte(3000*v);continue}
  if(r.ok)return await r.json();if(v>14)throw new Error(r.status+" "+b);await warte((+r.headers.get("retry-after")||3*v)*1000+400)}}
export const stapel=(l,n)=>Array.from({length:Math.ceil(l.length/n)},(_,i)=>l.slice(i*n,i*n+n));
