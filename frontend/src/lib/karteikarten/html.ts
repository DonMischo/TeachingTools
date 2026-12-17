/**
 * Karteikarten zum Durchklicken als eine einzige HTML-Datei (ohne Server, ohne Netz):
 * Karten, Stil und Skript stecken in der Datei. Dieselbe Datei läuft im Reiter »Lernen«
 * (iframe) und als Download für Lernende zu Hause.
 *
 * Ablauf in der Datei: Vorderseite = Thema und Überschrift, Klick deckt die Fakten auf;
 * »Gewusst« / »Nochmal« sortiert, am Ende lassen sich die »Nochmal«-Karten wiederholen.
 * Das Skript baut alles mit textContent, Kartentexte werden nie als HTML gelesen. Ausnahme: Texte
 * mit Formeln werden hier schon als MathML gesetzt (alsHtml maskiert alles andere) und liegen in `mathe`.
 */
import { farbe, themenFarben, type Kartensatz } from "./satz";
import { alsHtml } from "./formel";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** JSON, das sich gefahrlos in ein <script> einbetten lässt. */
const jsonFuerScript = (v: unknown) =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const CSS = `
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f4f0ea;color:#1a3060;display:flex;flex-direction:column;min-height:100vh}
header{padding:12px 16px 4px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
h1{font-size:1.15rem;margin:0;font-weight:800}
.fach{font-size:.8rem;color:#5a6880}
.zaehler{margin-left:auto;font-size:.85rem;color:#5a6880;font-weight:700}
.leiste{padding:4px 16px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.chip{border:1px solid #ccc0a0;background:#fff;color:#1a3060;border-radius:999px;padding:4px 11px;font-size:.8rem;font-weight:700;cursor:pointer}
.chip[aria-pressed=true]{background:#1a3060;color:#fff;border-color:#1a3060}
.chip .punkt{display:inline-block;width:.6em;height:.6em;border-radius:50%;margin-right:5px}
.leiste label{font-size:.8rem;color:#5a6880;display:flex;gap:5px;align-items:center;cursor:pointer}
.balken{height:6px;margin:6px 16px;background:#e6dfd0;border-radius:3px;overflow:hidden;display:flex}
.balken i{display:block;height:100%}
main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 16px 16px;gap:14px}
.karte{width:min(560px,100%);min-height:min(380px,60vh);background:#fff;border:1px solid #ccc0a0;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;cursor:pointer;box-shadow:0 4px 14px rgba(60,50,20,.12);user-select:none;-webkit-tap-highlight-color:transparent}
.band{display:flex;align-items:center;gap:10px;padding:11px 16px;color:#fff;font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:.85rem}
.sym{background:#fff;border-radius:9px;width:30px;height:30px;display:grid;place-items:center;font-size:1.15rem;letter-spacing:0}
.inhalt{flex:1;padding:22px 24px;display:flex;flex-direction:column;justify-content:center}
.titel{font-size:1.7rem;font-weight:800;margin:0 0 8px;line-height:1.2}
.strich{width:44px;height:4px;border-radius:2px;margin:0 0 14px}
.hinweis{color:#5a6880;font-size:.9rem;margin-top:14px}
ul{margin:0;padding:0;list-style:none}
li>span{flex:1;min-width:0;overflow-x:auto;overflow-y:hidden;padding:.3em 0;margin:-.15em 0}
math{font-size:1.05em}
li{display:flex;gap:10px;font-size:1.15rem;line-height:1.4;margin:0 0 10px}
li::before{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:var(--c);margin-top:.5em}
.knoepfe{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
button.k{border:1px solid #ccc0a0;background:#fff;color:#1a3060;border-radius:12px;padding:10px 18px;font-size:1rem;font-weight:800;cursor:pointer}
button.k:disabled{opacity:.4;cursor:default}
button.gut{background:#6a921a;border-color:#6a921a;color:#fff}
button.nochmal{background:#e07820;border-color:#e07820;color:#fff}
.ende{width:min(560px,100%);background:#fff;border:1px solid #ccc0a0;border-radius:18px;padding:28px;text-align:center;box-shadow:0 4px 14px rgba(60,50,20,.12)}
.ende h2{margin:0 0 8px;font-size:1.5rem}
.ende p{margin:0 0 16px;color:#5a6880}
footer{padding:6px 16px 12px;text-align:center;font-size:.72rem;color:#5a6880}
@media (prefers-reduced-motion:no-preference){.karte{transition:transform .15s}.karte:active{transform:scale(.985)}}
`;

const SKRIPT = `
(function () {
  var D = JSON.parse(document.getElementById("daten").textContent);
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // Text mit Formeln steht fertig gesetzt in D.mathe, alles andere bleibt reiner Text.
  function setze(e, text) { if (Object.prototype.hasOwnProperty.call(D.mathe, text)) e.innerHTML = D.mathe[text]; else e.textContent = text; return e; }

  var themen = [];
  D.karten.forEach(function (k) { if (themen.indexOf(k.thema) < 0) themen.push(k.thema); });
  var aktiv = themen.slice();            // gewählte Themen
  var mischen = false, gleich = false;   // Optionen
  var deck = [], i = 0, offen = false;   // aktuelle Runde
  var gewusst = {}, nochmal = {};        // id -> true (diese Runde)
  var gelernt = {};                      // id -> true (gemerkt: Cookie, sonst localStorage)

  function hash(t) { var h = 5381; for (var j = 0; j < t.length; j++) h = ((h * 33) ^ t.charCodeAt(j)) >>> 0; return h.toString(36); }
  var KEY = "kk" + hash(D.titel + "|" + D.karten.map(function (k) { return k.id; }).join(","));
  function laden() {
    var roh = null;
    try { document.cookie.split("; ").forEach(function (c) { if (c.indexOf(KEY + "=") === 0) roh = decodeURIComponent(c.slice(KEY.length + 1)); }); } catch (e) {}
    if (roh == null) { try { roh = localStorage.getItem(KEY); } catch (e) {} }
    (roh ? roh.split(",") : []).forEach(function (id) { if (id) gelernt[id] = true; });
  }
  function sichern() {
    var roh = Object.keys(gelernt).join(",");
    // Cookies gibt es nicht überall (z. B. bei file:// in manchen Browsern), dann hilft localStorage.
    try { document.cookie = KEY + "=" + encodeURIComponent(roh) + "; max-age=31536000; path=/; SameSite=Lax"; } catch (e) {}
    try { localStorage.setItem(KEY, roh); } catch (e) {}
  }
  var ausblenden = true;

  function neueRunde(karten) {
    deck = karten.slice();
    if (mischen) for (var a = deck.length - 1; a > 0; a--) { var b = Math.floor(Math.random() * (a + 1)); var t = deck[a]; deck[a] = deck[b]; deck[b] = t; }
    i = 0; offen = false; gewusst = {}; nochmal = {};
    zeigen();
  }
  function gewaehlte() { return D.karten.filter(function (k) { return aktiv.indexOf(k.thema) >= 0 && !(ausblenden && gelernt[k.id]); }); }
  function anzahl(o) { return Object.keys(o).length; }

  function chips() {
    var box = $("chips"); box.textContent = "";
    if (themen.length < 2) return;
    themen.forEach(function (t) {
      var farbe = (D.karten.filter(function (k) { return k.thema === t; })[0] || {}).farbe;
      var c = el("button", "chip"); c.type = "button";
      c.setAttribute("aria-pressed", aktiv.indexOf(t) >= 0 ? "true" : "false");
      var p = el("span", "punkt"); p.style.background = farbe; c.appendChild(p); c.appendChild(document.createTextNode(t));
      c.onclick = function () {
        var n = aktiv.indexOf(t);
        if (n >= 0) { if (aktiv.length > 1) aktiv.splice(n, 1); } else aktiv.push(t);
        chips(); neueRunde(gewaehlte());
      };
      box.appendChild(c);
    });
  }

  function zeigen() {
    var main = $("karte"); main.textContent = "";
    var n = deck.length;
    var gl = D.karten.filter(function (k) { return gelernt[k.id]; }).length;
    $("zaehler").textContent = (i < n ? "Karte " + (i + 1) + " von " + n : "Fertig") + " · gelernt " + gl + "/" + D.karten.length;
    var bal = $("balken"); bal.textContent = "";
    [[anzahl(gewusst), "#6a921a"], [anzahl(nochmal), "#e07820"]].forEach(function (x) { var s = el("i"); s.style.width = (n ? 100 * x[0] / n : 0) + "%"; s.style.background = x[1]; bal.appendChild(s); });
    $("zurueck").disabled = i <= 0 || i >= n;
    $("weiter").disabled = i >= n;
    var knopf = i < n;
    $("gut").style.display = $("nochmalKnopf").style.display = knopf ? "" : "none";
    $("zurueck").style.display = $("weiter").style.display = knopf ? "" : "none";
    if (!knopf) return ende(main);

    var k = deck[i], zeigeFakten = offen || gleich;
    var karte = el("div", "karte"); karte.style.setProperty("--c", k.farbe);
    karte.tabIndex = 0; karte.setAttribute("role", "button"); karte.setAttribute("aria-label", "Karte umdrehen");
    var band = el("div", "band"); band.style.background = k.farbe;
    if (k.icon) band.appendChild(el("span", "sym", k.icon));
    band.appendChild(el("span", null, k.thema));
    karte.appendChild(band);
    var inh = el("div", "inhalt");
    var kopf = k.titel || (zeigeFakten ? "" : k.thema);
    if (kopf) { inh.appendChild(setze(el("h2", "titel"), kopf)); var st = el("div", "strich"); st.style.background = k.farbe; inh.appendChild(st); }
    if (zeigeFakten) {
      var ul = el("ul"); k.fakten.forEach(function (f) { var li = el("li"); li.appendChild(setze(el("span"), f)); ul.appendChild(li); }); inh.appendChild(ul);
    } else inh.appendChild(el("div", "hinweis", "Was weißt du dazu? Tippen zum Aufdecken."));
    karte.appendChild(inh);
    karte.onclick = function () { if (!gleich) { offen = !offen; zeigen(); } };
    main.appendChild(karte);
  }

  function ende(main) {
    var g = anzahl(gewusst), nm = anzahl(nochmal);
    var box = el("div", "ende");
    if (deck.length === 0) {
      box.appendChild(el("h2", null, "Alles gelernt! 🎉"));
      box.appendChild(el("p", null, "Alle gewählten Karten sind als gelernt gemerkt."));
      var r0 = el("button", "k", "Fortschritt zurücksetzen"); r0.type = "button";
      r0.onclick = function () { gelernt = {}; sichern(); neueRunde(gewaehlte()); };
      var kn0 = el("div", "knoepfe"); kn0.appendChild(r0); box.appendChild(kn0); main.appendChild(box); return;
    }
    box.appendChild(el("h2", null, nm === 0 ? "Geschafft! 🎉" : "Runde zu Ende"));
    box.appendChild(el("p", null, g + " gewusst, " + nm + " nochmal" + (deck.length - g - nm > 0 ? ", " + (deck.length - g - nm) + " nicht bewertet" : "")));
    var kn = el("div", "knoepfe");
    if (nm > 0) {
      var w = el("button", "k nochmal", "Nur die " + nm + " Nochmal-Karten üben"); w.type = "button";
      var rest = deck.filter(function (k) { return nochmal[k.id]; });
      w.onclick = function () { neueRunde(rest); }; kn.appendChild(w);
    }
    var v = el("button", "k", "Alles von vorn"); v.type = "button"; v.onclick = function () { neueRunde(gewaehlte()); }; kn.appendChild(v);
    box.appendChild(kn); main.appendChild(box);
  }

  function bewerten(gut) {
    if (i >= deck.length) return;
    var id = deck[i].id; delete gewusst[id]; delete nochmal[id];
    (gut ? gewusst : nochmal)[id] = true;
    if (gut) gelernt[id] = true; else delete gelernt[id];
    sichern();
    i++; offen = false; zeigen();
  }
  function weiter(d) { var n = i + d; if (n < 0 || n > deck.length) return; i = n; offen = false; zeigen(); }

  $("gut").onclick = function () { bewerten(true); };
  $("nochmalKnopf").onclick = function () { bewerten(false); };
  $("zurueck").onclick = function () { weiter(-1); };
  $("weiter").onclick = function () { weiter(1); };
  $("mischen").onchange = function (e) { mischen = e.target.checked; neueRunde(gewaehlte()); };
  $("ausblenden").onchange = function (e) { ausblenden = e.target.checked; neueRunde(gewaehlte()); };
  $("zuruecksetzen").onclick = function () { gelernt = {}; sichern(); neueRunde(gewaehlte()); };
  $("gleich").onchange = function (e) { gleich = e.target.checked; offen = false; zeigen(); };
  document.addEventListener("keydown", function (e) {
    if (e.target && /^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName) && (e.key === " " || e.key === "Enter")) return;
    if (e.key === "ArrowRight") weiter(1);
    else if (e.key === "ArrowLeft") weiter(-1);
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!gleich && i < deck.length) { offen = !offen; zeigen(); } }
    else if (e.key === "1") bewerten(false);
    else if (e.key === "2") bewerten(true);
  });
  var x0 = null;
  document.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 60) weiter(dx < 0 ? 1 : -1);
  }, { passive: true });

  laden(); chips(); neueRunde(gewaehlte());
})();
`;

/** Der ganze Kartensatz als eine HTML-Datei zum Lernen. */
export function kartenHtml(satz: Kartensatz): string {
  const farben = themenFarben(satz.karten);
  const texte = satz.karten.flatMap(k => [k.titel, ...k.fakten]);
  const daten = {
    titel: satz.titel, fach: satz.fach,
    mathe: Object.fromEntries(texte.filter(t => t.includes("$")).map(t => [t, alsHtml(t)])),
    karten: satz.karten.map(k => ({ id: k.id, thema: k.thema, titel: k.titel, icon: k.icon, fakten: k.fakten, farbe: `rgb(${farbe(farben, k).join(",")})` })),
  };
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(satz.titel)} – Karteikarten</title>
<style>${CSS}</style>
</head>
<body>
<header><h1>🗂️ ${esc(satz.titel)}</h1>${satz.fach ? `<span class="fach">${esc(satz.fach)}</span>` : ""}<span class="zaehler" id="zaehler"></span></header>
<div class="leiste" id="chips"></div>
<div class="leiste">
  <label><input type="checkbox" id="mischen"> Mischen</label>
  <label><input type="checkbox" id="gleich"> Fakten gleich zeigen</label>
  <label><input type="checkbox" id="ausblenden" checked> Gelernte ausblenden</label>
  <button class="chip" id="zuruecksetzen" type="button">↺ Fortschritt zurücksetzen</button>
</div>
<div class="balken" id="balken"></div>
<main>
  <div id="karte" style="width:100%;display:flex;justify-content:center"></div>
  <div class="knoepfe">
    <button class="k" id="zurueck" type="button" aria-label="Zurück">◀</button>
    <button class="k nochmal" id="nochmalKnopf" type="button">✗ Nochmal</button>
    <button class="k gut" id="gut" type="button">✓ Gewusst</button>
    <button class="k" id="weiter" type="button" aria-label="Weiter">▶</button>
  </div>
</main>
<footer>Tippen oder Leertaste: umdrehen · ← →: blättern · 1 = Nochmal, 2 = Gewusst · Der Lernfortschritt wird in einem Cookie (und localStorage) auf diesem Gerät gemerkt · erstellt mit TT – Teaching Tools</footer>
<script type="application/json" id="daten">${jsonFuerScript(daten)}</script>
<script>${SKRIPT}</script>
</body>
</html>
`;
}
