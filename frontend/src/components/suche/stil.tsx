/** Bewegungen der Suchwerkstatt (Präfix su-). Wer weniger Bewegung wünscht, bekommt alles ohne Animation. */
export const SUCHE_CSS = `
.su-blase{opacity:0;transition:opacity .25s}
.su-blase[data-da="1"]{opacity:1}
.su-liste{perspective:900px}
.su-karte{transform-origin:50% 0}
[data-neu] .su-karte{animation:su-herein .55s cubic-bezier(.2,.8,.2,1) both}
@keyframes su-herein{from{opacity:0;transform:translateY(-16px) rotateX(-55deg) scale(.96)}to{opacity:1;transform:none}}
.su-wort{animation:su-lesen .7s ease both}
@keyframes su-lesen{0%{background:transparent}35%{background:var(--accent);color:var(--accent-text)}100%{}}
.su-blatt{animation:su-blaettern .4s ease both;transform-origin:50% 0}
@keyframes su-blaettern{from{opacity:0;transform:perspective(500px) rotateX(-70deg)}to{opacity:1;transform:none}}
.su-gefunden{animation:su-blink .5s ease 3;outline:2px solid var(--accent);outline-offset:-2px;border-radius:6px}
@keyframes su-blink{50%{background:color-mix(in srgb,var(--accent) 35%,transparent)}}
.su-schritt{animation:su-auf .4s ease both}
@keyframes su-auf{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
.su-saeule{position:relative;transition:height .55s cubic-bezier(.2,.8,.2,1);transform-origin:50% 100%}
[data-neu] .su-saeule{animation:su-steigen .6s cubic-bezier(.2,.8,.2,1) both}
.su-saeule::before{content:"";position:absolute;left:0;right:0;top:-10px;height:10px;background:color-mix(in srgb,var(--oben) 70%,white);transform:skewX(-45deg);transform-origin:0 100%}
.su-saeule::after{content:"";position:absolute;top:0;bottom:0;right:-10px;width:10px;background:color-mix(in srgb,var(--oben) 55%,black);transform:skewY(-45deg);transform-origin:0 0}
@keyframes su-steigen{from{transform:scaleY(0)}to{transform:none}}
.su-muenze{animation:su-drehen 2.4s linear infinite}
@keyframes su-drehen{to{transform:rotateY(360deg)}}
.su-paket{offset-rotate:0deg;offset-distance:100%;animation:su-reise 1.5s cubic-bezier(.45,0,.3,1) both}
@keyframes su-reise{from{offset-distance:0%}to{offset-distance:100%}}
.su-paket.su-stopp{offset-distance:52%;animation:su-reise-stopp 1.5s cubic-bezier(.3,0,.4,1) both}
@keyframes su-reise-stopp{0%{offset-distance:0%}70%{offset-distance:56%}85%{offset-distance:50%}100%{offset-distance:52%}}
.su-strich{stroke-dasharray:6 6;animation:su-fliessen .9s linear infinite}
@keyframes su-fliessen{to{stroke-dashoffset:-12}}
@media (prefers-reduced-motion: reduce){
  [data-neu] .su-karte,[data-neu] .su-saeule,.su-wort,.su-blatt,.su-gefunden,.su-schritt,.su-saeule,.su-muenze,.su-paket,.su-paket.su-stopp,.su-strich{animation:none}
  .su-saeule,.su-blase{transition:none}
}
`;

export const SucheStil = () => <style>{SUCHE_CSS}</style>;
