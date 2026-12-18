/**
 * Bühnen der Höllenpost (Präfix hoe-): glühende Hölle, Himmel mit Wolken, Handy mit Sprechblasen, Flammen und Heiligenscheine.
 * Hölle und Himmel setzen ihre Farben selbst (Ausnahme wie bei den gezeichneten Sims). Wer weniger Bewegung wünscht, bekommt alles still.
 */
export const HOE_CSS = `
.hoe-buehne{position:relative;overflow:hidden;border-radius:18px;padding:16px}
.hoe-buehne>*{position:relative;z-index:1}
.hoe-hoelle{color:#f8e8e0;background:radial-gradient(ellipse at 50% 130%,#8a1409 0,#3a0a08 48%,#12040a 100%);box-shadow:inset 0 0 0 2px #7f1d1d,0 0 26px 3px rgba(239,68,68,.4);animation:hoe-glimmen 3.2s ease-in-out infinite alternate}
@keyframes hoe-glimmen{from{box-shadow:inset 0 0 0 2px #7f1d1d,0 0 14px 1px rgba(239,68,68,.25)}to{box-shadow:inset 0 0 0 2px #b91c1c,0 0 34px 6px rgba(249,115,22,.5)}}
.hoe-glut{position:absolute!important;bottom:-8px;width:5px;height:5px;border-radius:50%;background:#ffb04a;box-shadow:0 0 8px 3px #ff6a00;opacity:0;animation:hoe-steigen 6s linear infinite;z-index:0!important}
@keyframes hoe-steigen{0%{transform:translate(0,0) scale(1);opacity:0}12%{opacity:.95}100%{transform:translate(var(--dx),-440px) scale(.2);opacity:0}}
.hoe-himmel{color:#1d3557;background:linear-gradient(180deg,#bfe0ff 0,#e9f5ff 55%,#fff7dc 100%);box-shadow:inset 0 0 0 2px #f2c94c,0 0 30px 6px rgba(255,236,150,.55);animation:hoe-leuchten 4s ease-in-out infinite alternate}
@keyframes hoe-leuchten{from{box-shadow:inset 0 0 0 2px #f2c94c,0 0 18px 2px rgba(255,236,150,.35)}to{box-shadow:inset 0 0 0 2px #fbd45c,0 0 38px 10px rgba(255,236,150,.7)}}
.hoe-wolke{position:absolute!important;height:30px;border-radius:999px;background:#fff;opacity:.8;filter:blur(1px);z-index:0!important;animation:hoe-treiben 40s linear infinite}
.hoe-wolke::before,.hoe-wolke::after{content:"";position:absolute;background:#fff;border-radius:50%}
.hoe-wolke::before{width:46%;height:150%;left:14%;top:-70%}
.hoe-wolke::after{width:34%;height:120%;left:52%;top:-45%}
@keyframes hoe-treiben{from{transform:translateX(-140px)}to{transform:translateX(calc(100vw + 40px))}}
.hoe-tor{color:#f4f0ff;background:linear-gradient(90deg,#5a120c 0,#241a2e 38%,#2b3556 62%,#c9e4ff 100%);box-shadow:inset 0 0 0 2px #e8c85a,0 0 22px 2px rgba(232,200,90,.35)}
.hoe-waage{display:inline-block;font-size:2.4rem;transform-origin:50% 12%;animation:hoe-wiegen 3.6s ease-in-out infinite alternate}
@keyframes hoe-wiegen{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}
.hoe-karte{border-radius:14px;padding:12px;background:rgba(0,0,0,.38);border:1px solid rgba(255,160,120,.35)}
.hoe-himmel .hoe-karte{background:rgba(255,255,255,.72);border-color:rgba(100,150,210,.4)}
.hoe-tor .hoe-karte{background:rgba(10,10,30,.45);border-color:rgba(232,200,90,.4)}
.hoe-knopf{display:block;width:100%;text-align:left;cursor:pointer;color:inherit;border-radius:12px;padding:8px 12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,170,130,.45);transition:transform .15s,box-shadow .15s,background .15s}
.hoe-knopf:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 0 14px 2px rgba(255,120,60,.5)}
.hoe-knopf[aria-pressed="true"]{background:rgba(255,120,60,.3);border-color:#ff8a4c}
.hoe-knopf:focus-visible{outline:3px solid #ffd27a;outline-offset:2px}
.hoe-himmel .hoe-knopf{background:rgba(255,255,255,.8);border-color:rgba(70,120,190,.5)}
.hoe-himmel .hoe-knopf:hover:not(:disabled){box-shadow:0 0 14px 3px rgba(255,214,90,.8)}
.hoe-himmel .hoe-knopf[aria-pressed="true"]{background:#fff3c4;border-color:#d9a800}
.hoe-tor .hoe-knopf{background:rgba(255,255,255,.1);border-color:rgba(232,200,90,.55)}
.hoe-tor .hoe-knopf:hover:not(:disabled){box-shadow:0 0 14px 3px rgba(232,200,90,.7)}
.hoe-tor .hoe-knopf[aria-pressed="true"]{background:rgba(232,200,90,.28);border-color:#e8c85a}
.hoe-knopf:disabled{opacity:.5;cursor:default}
.hoe-leise{opacity:.78;font-size:.8rem}
.hoe-hinweis{margin:6px 0 0;font-weight:700;font-size:.85rem;color:#ffd27a}
.hoe-himmel .hoe-hinweis{color:#8a5a00}
.hoe-raster{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:16px;align-items:start}
@media (max-width:720px){.hoe-raster{grid-template-columns:minmax(0,1fr)}}
.hoe-wahl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.hoe-handy{border-radius:30px;background:#0a0a0f;border:3px solid #3b3b4a;padding:10px 8px 14px;max-width:300px;box-shadow:0 8px 22px rgba(0,0,0,.45);color:#f0f0f5}
.hoe-handy::before{content:"";display:block;width:46px;height:5px;border-radius:3px;background:#3b3b4a;margin:0 auto 8px}
.hoe-schirm{border-radius:20px;background:#1b1d27;padding:8px;min-height:240px;display:flex;flex-direction:column;gap:6px}
.hoe-kopfzeile{font-size:.75rem;opacity:.85;border-bottom:1px solid #353850;padding-bottom:5px;margin-bottom:2px}
.hoe-blase{max-width:86%;padding:6px 10px;border-radius:14px 14px 14px 4px;font-size:.82rem;line-height:1.3;background:#323649;align-self:flex-start;overflow-wrap:anywhere}
.hoe-blase.hoe-eigen{align-self:flex-end;border-radius:14px 14px 4px 14px;background:#2c6fd1}
.hoe-blase.hoe-kaputt{background:#6d1b13;box-shadow:0 0 12px 2px rgba(255,90,40,.7);outline:1px dashed #ffb04a;animation:hoe-morphen .9s ease both,hoe-flackern 1.4s ease-in-out .9s infinite alternate}
.hoe-blase.hoe-heil{background:#1f7a57;box-shadow:0 0 12px 2px rgba(120,255,190,.6);animation:hoe-morphen .9s ease both}
@keyframes hoe-morphen{0%{transform:scale(1.1) skewX(-10deg);filter:blur(5px);opacity:.2}40%{transform:translateX(-6px) skewX(8deg);filter:blur(1px)}70%{transform:translateX(5px)}100%{transform:none;filter:none;opacity:1}}
@keyframes hoe-flackern{from{box-shadow:0 0 6px 1px rgba(255,90,40,.5)}to{box-shadow:0 0 16px 4px rgba(255,150,40,.9)}}
.hoe-gedanke{position:relative;border-radius:14px;padding:8px 12px;font-style:italic;background:rgba(255,255,255,.1);border:1px dashed rgba(255,190,150,.6);animation:hoe-auf .5s ease both}
.hoe-himmel .hoe-gedanke{background:rgba(255,255,255,.7);border-color:rgba(70,120,190,.6)}
@keyframes hoe-auf{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.hoe-meter{display:inline-flex;gap:6px;align-items:center}
.hoe-flamme{font-size:1.6rem;filter:grayscale(1) brightness(.6);opacity:.4;transition:filter .3s,opacity .3s}
.hoe-flamme[data-an="1"]{filter:none;opacity:1;animation:hoe-zuengeln .8s ease-in-out infinite alternate}
@keyframes hoe-zuengeln{from{transform:scale(1) rotate(-4deg)}to{transform:scale(1.18) rotate(4deg)}}
.hoe-schein{width:30px;height:11px;border-radius:50%;border:4px solid #b7a45e;opacity:.35}
.hoe-schein[data-an="1"]{border-color:#f2b705;opacity:1;box-shadow:0 0 10px 2px rgba(255,214,90,.9);animation:hoe-schweben 2s ease-in-out infinite alternate}
@keyframes hoe-schweben{from{transform:translateY(0)}to{transform:translateY(-4px)}}
.hoe-stempel{display:inline-block;border:3px solid currentColor;border-radius:8px;padding:0 8px;font-weight:900;transform:rotate(-8deg);letter-spacing:.04em}
.hoe-plakat{display:none}
@media print{body *{visibility:hidden}.hoe-plakat,.hoe-plakat *{visibility:visible}.hoe-plakat{display:block;position:absolute;left:0;top:0;width:100%;color:#000;background:#fff;padding:24px}.hoe-plakat ol{list-style:decimal;padding-left:1.6em}.hoe-plakat h1{font-size:2.2rem;font-weight:900;margin-bottom:16px}.hoe-plakat li{font-size:1.4rem;margin:12px 0}}
@media (prefers-reduced-motion: reduce){
  .hoe-hoelle,.hoe-himmel,.hoe-glut,.hoe-wolke,.hoe-waage,.hoe-blase.hoe-kaputt,.hoe-blase.hoe-heil,.hoe-gedanke,.hoe-flamme[data-an="1"],.hoe-schein[data-an="1"]{animation:none}
  .hoe-glut{opacity:0}
  .hoe-knopf,.hoe-flamme{transition:none}
}
`;

export const HoeStil = () => <style>{HOE_CSS}</style>;
