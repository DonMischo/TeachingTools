/**
 * Der moderne PC als 3D-Modell: jedes Teil eine Gruppe, Maße in Zentimetern nach echten Vorbildern (ATX-Board,
 * 120-mm-Lüfter, 30-cm-Grafikkarte). Alles ist hier gerechnet oder gezeichnet, ohne fremde Modelle und ohne Marken.
 */
import * as THREE from "three";
import { BAENKE, BOARD, KASTEN, PC_RAUM } from "@/lib/pcbau/raum/pc";
import type { V3 } from "@/lib/pcbau/raum";
import { loch, luefter, rechteck, rohr, rundloch, Satz, vieleck, type Stoffe } from "./kit";

export type Modell = {
  teile: Record<string, THREE.Group>;
  /** Läufer der Lüfter: drehen sich um ihre z-Achse, solange der PC läuft */
  laeufer: { o: THREE.Object3D; tempo: number; teil: string }[];
  glas: THREE.Group;
  /** Sockelhebel: 0 = zu, 1 = offen */
  hebel: (offen: number) => void;
  /** Klammern an einem Speicher-Steckplatz: 0 = zu, 1 = offen */
  klammern: ((offen: number) => void)[];
  /** Wärmeleitpaste auf dem Prozessor: Halbmesser und Höhe in cm, 0 = keine */
  paste: (r: number, h: number) => void;
};

const SCHRIFT = "ui-sans-serif, system-ui, 'Segoe UI', sans-serif";
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lage = (o: THREE.Object3D, p: V3) => { o.position.set(...p); return o; };
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** fester Zufall, damit das Board jedes Mal gleich aussieht */
const wuerfel = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

export function pcModell(st: Stoffe): Modell {
  const laeufer: Modell["laeufer"] = [], neu = () => new Satz(st.guete), R = PC_RAUM.teile, teile: Modell["teile"] = {};

  // ── Gehäuse ────────────────────────────────────────────────────────────────
  const K = KASTEN, mx = (K.links + K.rechts) / 2 + .4, bx = K.rechts - K.links + 2.6, hy = K.oben - K.unten + 2, my = (K.oben + K.unten) / 2, tz = K.tief - K.hinten, mz = (K.tief + K.hinten) / 2;
  const g = neu();
  // Trägerblech mit Ausschnitt hinter dem Prozessor, Kabeldurchführungen und Öffnung unter der Abdeckung
  const blech = rechteck(41.4, 47.6, .5, -1.2, my);
  loch(blech, 12, 12.5, 1.2, -9.4, 34.6); loch(blech, 2.9, 8.6, 1.4, 7, 35.2); loch(blech, 2.9, 8.6, 1.4, 7, 23.6); loch(blech, 5.4, 1.7, .8, -16.6, 46.2); loch(blech, 7, 8, 1, 2.2, 5.6);
  g.platte(st.blech, blech, .16, 0, 0, -1.16, undefined, .03);
  const tuelle = (x: number, y: number, b: number, h: number, r: number) => { const s = rechteck(b + .5, h + .5, r + .25); loch(s, b - .35, h - .35, r - .18, 0, 0); g.platte(st.gummi, s, .42, x, y, -1.28, undefined, .1); };
  tuelle(7, 35.2, 2.9, 8.6, 1.4); tuelle(7, 23.6, 2.9, 8.6, 1.4); tuelle(-16.6, 46.2, 5.4, 1.7, .8);
  // Prägungen und Befestigungspunkte im Blech
  for (const y of [15, 28.6, 41.8]) g.quader(st.blechDunkel, .22, 6.4, .06, 11.2, y, -.98, .03).quader(st.blechDunkel, .22, 6.4, .06, 13, y, -.98, .03);
  for (const [u, w] of BOHRUNGEN) g.walze(st.gold, .3, .85, BOARD.x + u, BOARD.y - w, -.6, "z", 6);
  // Boden, Decke mit Lochfeld, Rückwand mit Ausschnitten
  g.quader(st.blech, bx, .5, tz, mx, K.unten - .75, mz, .2);
  const decke = rechteck(bx, tz, .8); loch(decke, 34, 14.5, 1, 1, .8); g.platte(st.blech, decke, .45, mx, K.oben + .75, mz, [-Math.PI / 2, 0, 0]);
  const heck = rechteck(tz, hy, .4); loch(heck, 11.6, 11.8, 5.6, -(12 - mz), 39 - my); loch(heck, 4.6, 16.2, .3, -(2.1 - mz), 34.4 - my); loch(heck, 13.4, 13.6, .3, -(7.6 - mz), 18.4 - my); loch(heck, 14.4, 8.2, .4, -(7.5 - mz), 5.3 - my);
  g.platte(st.blech, heck, .3, K.links - .55, my, mz, [0, -Math.PI / 2, 0]);
  for (let i = 0; i < 7; i++) if (i > 1) g.quader(st.aluDunkel, .12, 1.7, 12.6, K.links - .5, 24 - i * 2.03 + .2, 7.4, .04).quader(st.blechDunkel, .16, .5, 9, K.links - .5, 24 - i * 2.03 + .2, 7.2, .2);
  // Rahmenkanten vorn und hinten
  for (const z of [K.tief - .35, K.hinten + .35]) for (const y of [K.unten - .5, K.oben + .5]) g.quader(st.blech, bx, 1, .7, mx, y, z, .25);
  g.quader(st.blech, 1, hy, .7, K.links - .2, my, K.tief - .35, .25);
  // Front: Säule, Lochblech, Lichtkante
  g.quader(st.blechDunkel, 1.5, hy + 1, 1.6, K.rechts + 1, my, K.tief - .8, .45).quader(st.blechDunkel, 1.5, hy + 1, 1.6, K.rechts + 1, my, K.hinten + .8, .45);
  for (const y of [K.unten - .4, K.oben + .4]) g.quader(st.blechDunkel, 1.5, 1.6, tz, K.rechts + 1, y, mz, .45);
  g.quader(st.led, .22, hy - 4, .22, K.rechts + 1.78, my, K.tief - 1, .1);
  g.quader(st.blech, .5, 36.8, .5, K.rechts - .5, 29.6, 1.9, .1).quader(st.blech, .5, 36.8, .5, K.rechts - .5, 29.6, 15.3, .1);
  // Füße, Bedienfeld oben
  for (const x of [K.links + 4, K.rechts - 3]) for (const z of [K.hinten + 3, K.tief - 3]) g.walze(st.gummi, 1.7, 1.1, x, K.unten - 1.5, z, "y", 28, 1.5).walze(st.aluMatt, 1.75, .18, x, K.unten - 1.08, z, "y", 28);
  g.walze(st.aluDunkel, .95, .24, 19.4, K.oben + 1.28, 3, "y", 32).walze(st.led, .72, .28, 19.4, K.oben + 1.28, 3, "y", 32).walze(st.aluMatt, .6, .34, 19.4, K.oben + 1.28, 3, "y", 32);
  for (const z of [6, 8.2]) g.quader(st.blechDunkel, .7, .1, 1.5, 19.4, K.oben + 1.22, z, .04).quader(st.weiss, .2, .12, 1.1, 19.4, K.oben + 1.22, z);
  g.walze(st.blechDunkel, .3, .1, 19.4, K.oben + 1.22, 10.4, "y", 18);
  // Netzteil-Abdeckung: Deckel mit Lochfeld und Kabelschlitzen, vorn ein Rahmen mit drei Fenstern
  const deckel = rechteck(43.4, 19.8, .4, 0, 0); loch(deckel, 4.4, 5.2, .9, 5.2, -(4.6 - 9)); loch(deckel, 7.4, 6, 1.2, 13.6, -(9.6 - 9)); loch(deckel, 10, 9, .6, -13, -.6);
  g.platte(st.blech, deckel, .28, -.2, K.decke - .14, 9, [-Math.PI / 2, 0, 0], .06);
  const rahmen = rechteck(43.4, K.decke + .6, .4, 0, 0); loch(rahmen, 16.5, 9.8, .7, -13.1, -.2); loch(rahmen, 8.6, 9.8, .7, .5, -.2); loch(rahmen, 15.6, 10.6, .7, 14.1, 0);
  g.platte(st.blech, rahmen, .28, -.2, K.decke / 2 - .1, K.tief - 1.1, undefined, .06);
  g.quader(st.led, 42.4, .2, .16, -.2, K.decke + .22, K.tief - .75, .08);
  // Netzteil-Ablage und Laufwerksschlitten
  for (const z of [2.5, 12.5]) g.quader(st.gummi, 15, .5, 1.2, -13.3, .72, z, .15);
  for (const y of [.55, 10.7]) g.quader(st.kunstGrau, 15.4, .35, 4.2, 14.1, y, 5.2, .12); g.quader(st.kunstGrau, 14.8, 9.8, .3, 14.1, 5.65, 4.5, .1);
  // Anschlusskabel der Gehäusefront mit kleinem Stecker
  g.quader(st.kunst, 1.2, .6, 1.5, 17.7, 13, 2.4, .1).quader(st.kunstGrau, .3, .7, 1.7, 18.2, 13, 2.4, .1);
  ["#ef5a5a", "#4fc27a", "#5b8def", "#e8ebf0", "#e6b450"].forEach((f, i) => { const m = st.fremd(new THREE.MeshStandardMaterial({ color: f, roughness: .6 })); g.form(m, rohr([v(18.2, 13, 1.95 + i * .22), v(19.2, 13.1, 1.7 + i * .15), v(20.6, 14.6, .5 + i * .1), v(21.6, 22, -.4 + i * .1), v(21.5, 46.5, .4 + i * .1), v(19.6, 48, 2.2 + i * .2)], .085, 40, 5)); });
  const kasten = g.bau();
  const gitterFront = new THREE.Mesh(new THREE.PlaneGeometry(tz - 2, hy - 1), st.lochblech(tz - 2, hy - 1)); gitterFront.rotation.y = Math.PI / 2; gitterFront.position.set(K.rechts + 1.4, my, mz);
  const gitterOben = new THREE.Mesh(new THREE.PlaneGeometry(34.4, 14.9), st.lochblech(34.4, 14.9)); gitterOben.rotation.x = -Math.PI / 2; gitterOben.position.set(mx + 1, K.oben + .95, mz - .8);
  const gitterDeckel = new THREE.Mesh(new THREE.PlaneGeometry(10.3, 9.3), st.lochblech(10.3, 9.3, .7)); gitterDeckel.rotation.x = -Math.PI / 2; gitterDeckel.position.set(-13.2, K.decke, 9.6);
  kasten.add(gitterFront, gitterOben, gitterDeckel);
  const hl = luefter(st, 12, 2.5); hl.gruppe.rotation.y = -Math.PI / 2; hl.gruppe.position.set(K.links + 1.1, 39, 12); kasten.add(hl.gruppe); laeufer.push({ o: hl.laeufer, tempo: 9, teil: "gehaeuse" });
  teile.gehaeuse = kasten;

  const lg = new THREE.Group();
  for (const y of [-12, 0, 12]) { const l = luefter(st, 12, 2.5); l.gruppe.rotation.y = -Math.PI / 2; l.gruppe.position.y = y; l.gruppe.add(neu().quader(st.led, .12, 8.6, .34, 6.02, 0, 0, .05).bau()); lg.add(l.gruppe); laeufer.push({ o: l.laeufer, tempo: 8 + y / 20, teil: "luefter" }); }
  teile.luefter = lg;

  // Glasscheibe mit dunklem Rand und Rändelschrauben
  const glas = new THREE.Group(), scheibe = new THREE.Mesh(new THREE.BoxGeometry(bx - .4, hy - .2, .35), st.fremd(new THREE.MeshPhysicalMaterial({ color: "#8fa3b5", roughness: .03, metalness: 0, transparent: true, opacity: .1, envMapIntensity: 1.4, depthWrite: false, clearcoat: st.guete ? 1 : 0, clearcoatRoughness: .02 })));
  const rand = rechteck(bx - .4, hy - .2, .5); loch(rand, bx - 2.6, hy - 2.2, .7, 0, 0); const gr = neu().platte(st.kunst, rand, .1, 0, 0, -.24, undefined, 0);
  for (const x of [-1, 1]) for (const y of [-1, 1]) gr.walze(st.aluMatt, .62, .55, x * (bx / 2 - 1.1), y * (hy / 2 - 1.1), .4, "z", 28);
  const grb = gr.bau(false); scheibe.renderOrder = 5; glas.add(scheibe, grb); glas.position.set(mx, my, K.tief + .3);

  // ── Mainboard ──────────────────────────────────────────────────────────────
  const P = (u: number, w: number): [number, number] => [u - BOARD.b / 2, BOARD.h / 2 - w], m = neu(), z0 = wuerfel(77);
  m.quader(st.platine, BOARD.b, BOARD.h, .16, 0, 0, -.081, .03);
  m.tafel(st.gemalt(1952, 2440, boardBild, .42, .16), BOARD.b - .06, BOARD.h - .06, 0, 0, .006);
  for (const [u, w] of BOHRUNGEN) { const [x, y] = P(u, w); m.form(st.gold, new THREE.RingGeometry(.2, .42, 24), x, y, .012); m.schraube(st.nickel, x, y, .1, .36); m.quader(st.chip, .42, .08, .04, x, y, .19); m.quader(st.chip, .08, .42, .04, x, y, .19); }
  // Sockel: Rahmen, Kontaktfeld, Halterung für den Kühler
  { const [x, y] = P(11.8, 9.2), rf = rechteck(5.2, 5.4, .3); loch(rf, 4.1, 4.1, .1, 0, 0);
    m.platte(st.kunst, rf, .42, x, y, 0, undefined, .06).tafel(st.gemalt(512, 512, c => { c.fillStyle = "#2b2418"; c.fillRect(0, 0, 512, 512); c.fillStyle = "#f0c667"; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) if (Math.abs(i - 19.5) > 6 || Math.abs(j - 19.5) > 6) c.fillRect(i * 12.8 + 3, j * 12.8 + 3, 6, 6); }, .35, .5), 4.1, 4.1, x, y, .1);
    m.form(st.gold, new THREE.ShapeGeometry(vieleck([[0, 0], [.42, 0], [0, .42]])), x - 2.45, y - 2.55, .43);
    for (const s of [-1, 1]) { m.quader(st.kunstGrau, 7.8, .9, .5, x, y + s * 4.6, .26, .15); for (const q of [-1, 1]) m.walze(st.nickel, .32, .75, x + q * 3.3, y + s * 4.6, .55, "z", 14); } }
  // Speicherbänke mit Metallverstärkung
  const bankY = P(0, 9.1)[1];
  BAENKE.forEach((d, i) => { const x = P(19.1, 0)[0] + d; m.quader(i % 2 ? st.kunstGrau : st.kunst, .62, 14.2, .62, x, bankY, .31, .06).quader(st.blechDunkel, .16, 13.2, .1, x, bankY, .6); if (i % 2) m.quader(st.aluMatt, .7, 13.4, .36, x, bankY, .22, .03); });
  // PCIe: langer verstärkter Steckplatz, darunter zwei kurze
  const steckplatz = (u: number, w: number, l: number, stahl = false) => { const [x, y] = P(u + l / 2, w); m.quader(st.kunst, l, .74, .95, x, y, .48, .06).quader(st.blechDunkel, l - .5, .17, .1, x, y, .93); if (stahl) { const r = rechteck(l + .2, .98, .1); loch(r, l - .1, .74, .02, 0, 0); m.platte(st.alu, r, .86, x, y, 0, undefined, .02); for (let i = 0; i < 6; i++) m.quader(st.nickel, .3, .05, .2, x - l / 2 + 1 + i * (l - 2) / 5, y - .51, .55); } m.quader(st.kunstGrau, .7, .9, 1.15, x + l / 2 + .4, y, .58, .1); };
  steckplatz(5.1, 20, 8.9, true); steckplatz(5.1, 24.1, 2.6); steckplatz(5.1, 28.2, 8.9);
  // M.2: Buchse links, Schraubhülse rechts, darunter ein Wärmepad
  { const [x, y] = P(6.9, 17.2); m.quader(st.kunst, .75, 2.35, .62, x, y, .31, .06).quader(st.gold, .08, 2, .12, x + .38, y, .4); const [q] = P(15.25, 0); m.walze(st.gold, .3, .36, q, y, .18, "z", 6); m.quader(st.paste, 5.6, 1.7, .1, x + 4.3, y, .06, .03); }
  // Stromversorgung um den Sockel: Spulen und Kondensatoren
  const spule = (u: number, w: number) => { const [x, y] = P(u, w); m.quader(st.chip, 1.02, 1.02, .82, x, y, .42, .12).quader(st.aluDunkel, .72, .72, .04, x, y, .84, .02); };
  const elko = (u: number, w: number, r = .3, h = .75) => { const [x, y] = P(u, w); m.walze(st.chip, r, h, x, y, h / 2, "z", 18).walze(st.alu, r * .9, .03, x, y, h + .01, "z", 18).quader(st.chip, r * 1.5, .05, .02, x, y, h + .03).quader(st.chip, .05, r * 1.5, .02, x, y, h + .03); };
  for (let i = 0; i < 8; i++) spule(7.1 + i * 1.16, 4.95); for (let i = 0; i < 5; i++) spule(7.3, 6.7 + i * 1.18);
  for (let i = 0; i < 7; i++) elko(8.7 + i * .8, 13.4); for (let i = 0; i < 4; i++) elko(15.9, 6 + i * .85, .28); for (const [u, w] of [[22.6, 13.2], [22.6, 14.1], [15.2, 22.4], [16.1, 22.4], [2, 21.6], [2, 22.5], [2, 24.8], [2.9, 24.8], [2, 25.7], [2.9, 25.7]] as const) elko(u, w);
  for (let i = 0; i < 3; i++) elko(18 + i * .72, 1.35, .24, .6);
  // Chips und Kleinteile
  const ic = (u: number, w: number, b: number, h: number, d = .12) => { const [x, y] = P(u, w); m.quader(st.chip, b, h, d, x, y, d / 2 + .01, .02); const n = Math.floor(b / .16); for (let i = 0; i < n; i++) for (const s of [-1, 1]) m.quader(st.nickel, .06, .12, .05, x - b / 2 + (i + .5) * b / n, y + s * (h / 2 + .04), .04); };
  ic(2.6, 28.4, 1.1, 1.1); ic(4.1, 22.2, .9, .9); ic(17.4, 22.6, .8, .6); ic(21.9, 21.4, 1.2, 1); ic(9.6, 25.9, 1.3, .8); ic(3.2, 20.2, .7, .7);
  const anzahl = [90, 170, 260][st.guete], smd = (a: THREE.Material, b: THREE.Material) => { for (let i = 0; i < anzahl; i++) { const [cu, cw, bu, bw] = [[11.8, 9.2, 6.4, 7], [18.5, 20.5, 5, 4.6], [5, 27, 4, 5], [13, 24.6, 7, 4], [21, 4, 3, 3], [22.3, 17.5, 2, 6]][i % 6]; const u = cu + (z0() - .5) * bu, w = cw + (z0() - .5) * bw, q = z0() > .5; const [x, y] = P(u, w); if (Math.abs(u - 11.8) < 2.8 && Math.abs(w - 9.2) < 2.9) continue; if (Math.abs(w - 20) < .7 || Math.abs(w - 17.2) < 1.3 || Math.abs(w - 28.2) < .7) continue; m.quader(i % 3 ? a : b, q ? .16 : .09, q ? .09 : .16, .07, x, y, .04).quader(st.nickel, q ? .2 : .07, q ? .07 : .2, .045, x, y, .025); } };
  smd(st.keramik, st.chip);
  // Buchsen
  const buchse = (mat: THREE.Material, u: number, w: number, b: number, h: number, n: number, rn: number, d = 1.1) => { const [x, y] = P(u, w), r = rechteck(b, h, .08); loch(r, b - .22, h - .22, .04, 0, 0); m.platte(mat, r, d, x, y, 0, undefined, .03).quader(st.blechDunkel, b - .2, h - .2, .1, x, y, .12); for (let i = 0; i < n; i++) for (let j = 0; j < rn; j++) m.quader(st.gold, .07, .07, d * .7, x + (n > 1 ? (i / (n - 1) - .5) * (b - .6) : 0), y + (rn > 1 ? (j / (rn - 1) - .5) * (h - .6) : 0), d * .4); };
  buchse(st.weiss, 23.3, 8.7, 1.15, 5.3, 2, 12); buchse(st.weiss, 4.6, .95, 2, 1.15, 4, 2); buchse(st.weiss, 14.8, .75, 1.1, .6, 4, 1, .8); buchse(st.kunst, 20.6, 29.8, 2, .75, 5, 2, .8); buchse(st.kunstGrau, 16.6, 29.8, 2.3, .85, 9, 2, .8);
  for (const w of [25.4, 27.2]) { const [x, y] = P(23.7, w), r = rechteck(1.5, 1.3, .1); loch(r, 1.1, .7, .05, 0, 0); m.platte(st.kunstGrau, r, 1.6, x - .75, y, .75, [Math.PI / 2, 0, Math.PI / 2], .04).quader(st.kunst, 1.2, .9, .1, x, y, .7).quader(st.gold, .5, .8, .03, x + .3, y, .78); }
  // Fehler-LEDs unten rechts, Lichtkante am rechten Rand
  { const [x, y] = P(24.1, 17.4); m.quader(st.led, .14, 6, .1, x, y, .05, .04); }
  const board = m.bau();
  // Hebel am Sockel
  const hebel = new THREE.Group(); hebel.add(neu().form(st.chrom, rohr([v(0, 0, 0), v(0, 4.4, 0), v(0, 4.7, .05), v(.5, 4.9, .1)], .09, 14, 8)).walze(st.chrom, .1, 1.2, -.5, 0, 0, "x", 10).bau()); { const [x, y] = P(14.55, 11.6); hebel.position.set(x, y, .5); } board.add(hebel);
  // Klammern an beiden Enden jeder Speicherbank
  const klammern = BAENKE.map(d => { const paar = [-1, 1].map(s => { const k = new THREE.Group(); k.add(neu().quader(st.weiss, .56, .42, 1.25, 0, 0, .55, .1).quader(st.weiss, .5, .5, .24, 0, s * .16, 1.1, .08).bau()); k.position.set(P(19.1, 0)[0] + d, bankY + s * 7.25, .1); board.add(k); return { k, s }; }); return (o: number) => { for (const { k, s } of paar) k.rotation.x = -s * o * .42; }; });
  teile.mainboard = board;

  // Feste Teile auf dem Board
  const aufBoard = (id: string, o: THREE.Group) => { lage(o, minus(R[id].ort, R.mainboard.ort)); board.add(o); teile[id] = o; };
  { const s = neu(), f = vieleck([[-1.9, -8], [1.5, -8], [2.1, -7.2], [2.1, 4.6], [1.2, 6.2], [1.2, 8], [-1.9, 8]]); s.platte(st.kunst, f, 3.1, 0, 0, .05, undefined, .18);
    s.platte(st.aluDunkel, vieleck([[-1.4, -7.5], [1.2, -7.5], [1.7, -6.8], [1.7, -1], [-1.4, 2.4]]), .16, 0, 0, 3.12, undefined, .05); for (let i = 0; i < 3; i++) s.quader(st.led, .16, 2.6 - i * .5, .1, -.8 + i * .5, 5.2 - i * .2, 3.17, .05, [0, 0, -.6]);
    s.quader(st.nickel, .1, 15.6, 3.6, -2.15, 0, 1.9, .03); const p = (y: number, h: number, b: number, mm: THREE.Material, z = 1.9) => s.quader(st.blechDunkel, .1, h, b, -2.22, y, z).quader(mm, .12, h * .24, b * .7, -2.24, y, z);
    p(6.4, .6, 1.5, st.weiss, 1.1); p(6.4, .6, 1.5, st.weiss, 2.8); p(4.8, .6, 1.5, st.fluegel, 1.1); p(4.8, .6, 1.5, st.fluegel, 2.8); p(2.6, 1.4, 1.6, st.gold); p(.4, .6, 1.5, st.weiss, 1.1); p(.4, .6, 1.5, st.weiss, 2.8); for (const y of [-2, -3.4, -4.8]) for (const z of [1.1, 2.7]) s.walze(st.gold, .34, .14, -2.24, y, z, "x", 18).walze(st.blechDunkel, .2, .18, -2.25, y, z, "x", 14);
    aufBoard("io", s.bau()); }
  { const s = neu(), rippe = (x: number, y: number, b: number, h: number, quer: boolean) => { s.quader(st.aluDunkel, b, h, .7, x, y, .55, .08); const n = Math.round((quer ? h : b) / .42); for (let i = 0; i < n; i++) quer ? s.quader(st.aluMatt, b, .16, 1.5, x, y - h / 2 + (i + .5) * h / n, 1.55, .04) : s.quader(st.aluMatt, .16, h, 1.5, x - b / 2 + (i + .5) * b / n, y, 1.55, .04); };
    rippe(.4, 0, 10.6, 2, false); rippe(-6, -6.2, 1.9, 8.6, true); s.quader(st.aluDunkel, 4, 2.06, .5, 3.4, 0, 2.2, .1).quader(st.led, 3, .14, .08, 3.4, -.4, 2.47, .03); s.form(st.nickel, rohr([v(-3.6, .2, .9), v(-5.6, .1, .95), v(-6, -.8, .95), v(-6, -3, .95)], .26, 20, 10));
    aufBoard("vrm", s.bau()); }
  { const s = neu(); s.platte(st.aluDunkel, vieleck([[-2.7, -1.9], [2, -1.9], [2.7, -1.2], [2.7, 1.9], [-2, 1.9], [-2.7, 1.2]]), .75, 0, 0, .06, undefined, .1); for (let i = 0; i < 5; i++) s.quader(st.blechDunkel, 5.6, .1, .06, 0, 0, .8, 0, [0, 0, .62]).quader(st.aluMatt, 1.6 - i * .2, .12, .05, -1.4 + i * .12, 1.1 - i * .32, .82, .02);
    s.quader(st.led, 1.9, .16, .06, 1.2, -1.2, .82, .03); aufBoard("chipsatz", s.bau()); }
  { const s = neu(); s.walze(st.kunst, 1.12, .26, 0, 0, .14, "z", 36).walze(st.nickel, .98, .2, 0, 0, .3, "z", 40).form(st.nickel, new THREE.TorusGeometry(.93, .05, 8, 40), 0, 0, .39).quader(st.nickel, .5, .3, .08, 1, 0, .42, .03); s.tafel(st.gemalt(256, 256, x => { x.fillStyle = "#cfccc6"; x.fillRect(0, 0, 256, 256); x.fillStyle = "#6b6860"; x.textAlign = "center"; x.font = `700 44px ${SCHRIFT}`; x.fillText("CR2032", 128, 118); x.font = `900 60px ${SCHRIFT}`; x.fillText("+", 128, 180); x.font = `600 24px ${SCHRIFT}`; x.fillText("3 V", 128, 214); }, .25, .9), 1.1, 1.1, 0, 0, .405); aufBoard("cmos", s.bau()); }

  // ── Prozessor ──────────────────────────────────────────────────────────────
  { const s = neu(); s.quader(st.gruen, 4, 4, .14, 0, 0, .07, .03); const d = vieleck([[-1.6, -1.3], [-1.6, 1.3], [-1.3, 1.3], [-1.3, 1.65], [1.3, 1.65], [1.3, 1.3], [1.6, 1.3], [1.6, -1.3], [1.3, -1.3], [1.3, -1.65], [-1.3, -1.65], [-1.3, -1.3]]); s.platte(st.deckel, d, .26, 0, 0, .13, undefined, .07);
    s.tafel(st.gemalt(512, 512, x => { x.clearRect(0, 0, 512, 512); x.fillStyle = "#4a4f57"; x.textAlign = "center"; x.font = `800 104px ${SCHRIFT}`; x.fillText("CPU", 256, 200); x.font = `600 38px ${SCHRIFT}`; x.fillText("8 KERNE · 5,4 GHz", 256, 268); x.font = `500 26px monospace`; x.fillText("SOCKEL-CHIP TT-8054", 256, 330); x.fillRect(120, 370, 272, 5); x.strokeStyle = "#4a4f57"; x.lineWidth = 4; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 5 + j * 3 + i * j) % 3) x.fillRect(222 + i * 10, 392 + j * 10, 9, 9); }, .3, .8, { transparent: true, depthWrite: false }), 2.5, 2.5, 0, 0, .395);
    s.form(st.gold, new THREE.ShapeGeometry(vieleck([[0, 0], [.46, 0], [0, .46]])), -1.92, -1.92, .146); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) s.quader(st.keramik, .12, .07, .05, -1.2 + i * .3, q * 1.83, .16);
    s.tafel(st.gold, 3.7, 3.7, 0, 0, -.004, [Math.PI, 0, 0]); teile.cpu = s.bau(); }
  const paste = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), st.paste); paste.visible = false; paste.position.z = .39; teile.cpu.add(paste);

  // ── Turmkühler: Bodenplatte, vier Wärmerohre, Lamellen, Haube, Lüfter zur Front ──
  { const s = neu(), n = [26, 34, 42][st.guete], B = 5.6, H = 12.2;
    s.quader(st.kupfer, 3.8, 3.8, .55, 0, 0, .28, .08).quader(st.alu, 4.4, 4.2, .9, 0, 0, .98, .1).quader(st.aluDunkel, 2, 10.6, .3, 0, 0, 1.2, .1); for (const y of [-4.6, 4.6]) s.walze(st.nickel, .3, 1.5, 0, y, 1.3, "z", 16).walze(st.aluDunkel, .48, .3, 0, y, 2, "z", 16);
    for (const y of [-1.35, -.45, .45, 1.35]) for (const q of [-1, 1]) { const e = q * (2.3 + Math.abs(y) * 1.7), x = (y > 0 ? 1 : -1) * (Math.abs(y) > 1 ? 1.3 : .4); s.form(st.nickel, rohr([v(0, y * .8, .75), v(x * .3, y + q * 1.2, .75), v(x, e * .8, 1.3), v(x, e, 2.8), v(x, e, 5), v(x, e, 14.75)], .3, [16, 24, 32][st.guete], 10)); }
    const lam = vieleck([[-B / 2, -H / 2 + .8], [-B / 2 + .6, -H / 2], [B / 2, -H / 2], [B / 2, H / 2], [-B / 2 + .6, H / 2], [-B / 2, H / 2 - .8], [-B / 2 + .5, 0]]);
    for (let i = 0; i < n; i++) s.form(st.alu, new THREE.ExtrudeGeometry(lam, { depth: .05, bevelEnabled: false }), 0, 0, 3.5 + i * (10.7 / n));
    s.platte(st.kunst, rechteck(B + .15, H + .15, .7), .55, 0, 0, 14.35, undefined, .12); const zier = rechteck(3.6, 9.4, .6); loch(zier, 3.3, 9.1, .5, 0, 0); s.platte(st.led, zier, .06, 0, 0, 14.88, undefined, 0);
    s.tafel(st.gemalt(256, 768, x => { x.clearRect(0, 0, 256, 768); x.save(); x.translate(128, 384); x.rotate(-Math.PI / 2); x.fillStyle = "#cfd6df"; x.textAlign = "center"; x.font = `300 74px ${SCHRIFT}`; x.fillText("K Ü H L E R", 0, 26); x.restore(); }, .4, .4, { transparent: true, depthWrite: false }), 2.6, 7.8, 0, 0, 14.93);
    const k = s.bau(), l = luefter(st, 12, 2.5); l.gruppe.rotation.y = Math.PI / 2; l.gruppe.position.set(B / 2 + 1.35, 0, 8.6); k.add(l.gruppe); k.add(neu().form(st.kunst, rohr([v(3.4, 5.8, 3), v(3.2, 7, 2.6), v(3, 8, 2.4), v(3, 8.45, 1.6)], .11, 20, 6)).quader(st.kunst, 1, .55, .8, 3, 8.45, .6, .08).bau());
    laeufer.push({ o: l.laeufer, tempo: 13, teil: "kuehler" }); teile.kuehler = k; }

  // ── Arbeitsspeicher: zwei Riegel mit Leuchtleiste ──────────────────────────
  { const etikett = st.gemalt(1024, 256, x => { const v1 = x.createLinearGradient(0, 0, 1024, 0); v1.addColorStop(0, "#20242c"); v1.addColorStop(1, "#343b47"); x.fillStyle = v1; x.fillRect(0, 0, 1024, 256); x.fillStyle = "#e8edf3"; x.font = `800 92px ${SCHRIFT}`; x.fillText("DDR5", 60, 128); x.font = `500 46px ${SCHRIFT}`; x.fillText("16 GB · 6000 MT/s", 60, 196); x.fillStyle = "#22d3ee"; x.fillRect(60, 24, 90, 8); }, .4, .6);
    const riegel = () => { const s = neu(), L = 13.3; s.quader(st.gruen, .12, L, 3, 0, 0, 1.35).quader(st.gold, .14, 6.9, .3, 0, 2.6, .02).quader(st.gold, .14, 4.9, .3, 0, -3.8, .02);
      const p = vieleck([[-L / 2, .5], [L / 2, .5], [L / 2, 3], [L / 2 - 1.6, 3.5], [1.6, 3.5], [1, 3.15], [-1, 3.15], [-1.6, 3.5], [-L / 2 + 1.6, 3.5], [-L / 2, 3]]);
      s.platte(st.aluDunkel, p, .62, -.31, 0, 0, [Math.PI / 2, Math.PI / 2, 0], .07); for (const q of [-1, 1]) { s.tafel(etikett, 5.2, 1.3, q * .325, q * 2.6, 1.75, [Math.PI / 2, q * Math.PI / 2, 0]); for (let i = 0; i < 6; i++) s.quader(st.aluMatt, .04, .16, 1.7, q * .32, q * (-1.8 - i * .5), 1.8, 0, [.5 * q, 0, 0]); }
      s.quader(st.led, .46, L - .4, .75, 0, 0, 3.6, .2); return s.bau(); };
    const r = new THREE.Group(); for (let i = 0; i < 2; i++) { const e = riegel(); e.name = `stueck-${i}`; r.add(e); } teile.ram = r; }

  // ── M.2-SSD ────────────────────────────────────────────────────────────────
  { const s = neu(), umriss = rechteck(8, 2.2, .06, 4, 0); rundloch(umriss, .16, 7.86, 0); s.platte(st.gruen, umriss, .09, 0, 0, 0, undefined, 0); for (let i = 0; i < 18; i++) if (i !== 13) s.quader(st.gold, .36, .07, .1, .18, -.98 + i * .115, .045);
    s.quader(st.chip, 1.2, 1.2, .14, 1.5, 0, .16, .02).quader(st.chip, 1.7, 1.5, .15, 3.6, 0, .16, .02).quader(st.chip, 1.7, 1.5, .15, 5.8, 0, .16, .02); for (let i = 0; i < 14; i++) s.quader(st.keramik, .1, .06, .06, .8 + (i % 7) * .15, i < 7 ? .85 : -.85, .12);
    s.tafel(st.gemalt(1024, 280, x => { x.fillStyle = "#12151b"; x.fillRect(0, 0, 1024, 280); const f = x.createLinearGradient(0, 0, 1024, 0); f.addColorStop(0, "#22d3ee"); f.addColorStop(1, "#a855f7"); x.fillStyle = f; x.fillRect(0, 252, 1024, 28); x.fillStyle = "#f1f5f9"; x.font = `800 104px ${SCHRIFT}`; x.fillText("SSD 2 TB", 48, 140); x.font = `500 44px ${SCHRIFT}`; x.fillStyle = "#a9b4c2"; x.fillText("NVMe · M.2 2280 · PCIe ×4", 50, 212); }, .35, .2), 5.6, 1.62, 4.2, 0, .25); s.quader(st.aluMatt, 5.6, 1.62, .02, 4.2, 0, .235);
    s.schraube(st.nickel, 8.1, 0, .14, .3); teile.m2 = s.bau(); }

  // ── Grafikkarte: Steckrichtung −z, Lüfter nach unten, Leuchtkante zur Glasseite ──
  { const s = neu(), L0 = -9.4, L1 = 20.4, l = L1 - L0, mitte = (L0 + L1) / 2, T0 = 1.2, T1 = 12.7;
    s.quader(st.gruen, l - 1, .16, 11, mitte - .3, 0, 6.6).quader(st.gold, 8.4, .17, .9, 0, 0, .12).quader(st.gruen, 8.6, .15, 1, 0, 0, .5);
    // Rückplatte mit Durchblick und Prägung
    const rp = vieleck([[L0, T0], [L1 - 1.4, T0], [L1, T0 + 1.6], [L1, T1 - 1], [L1 - 1, T1], [L0, T1]]); for (let i = 0; i < 7; i++) { const w = new THREE.Path(); const a = 13.4 + i * .85; w.moveTo(a, T0 + 2.4); w.lineTo(a + .45, T0 + 2.4); w.lineTo(a + 1.35, T1 - 2.4); w.lineTo(a + .9, T1 - 2.4); w.closePath(); rp.holes.push(w); } s.platte(st.aluDunkel, rp, .18, 0, .82, 0, [Math.PI / 2, 0, 0], .05);
    s.tafel(st.gemalt(1536, 512, x => { x.clearRect(0, 0, 1536, 512); x.fillStyle = "#aeb8c6"; x.font = `200 150px ${SCHRIFT}`; x.fillText("GRAFIK", 60, 210); x.font = `600 52px ${SCHRIFT}`; x.fillStyle = "#6f7b8b"; x.fillText("16 GB · PCIe ×16 · 320 W", 66, 300); x.strokeStyle = "#5b6675"; x.lineWidth = 6; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(780 + i * 70, 430); x.lineTo(1010 + i * 70, 80); x.stroke(); } }, .45, .5, { transparent: true, depthWrite: false }), 17, 5.7, 1.4, .835, 7.2, [-Math.PI / 2, 0, 0]);
    // Lamellen unter der Platine
    const n = [44, 64, 88][st.guete]; for (let i = 0; i < n; i++) s.quader(st.alu, .06, 2.7, T1 - T0 - .9, L0 + .8 + i * (l - 1.6) / n, -1.6, (T0 + T1) / 2 - .1); for (const z of [3.4, 5.6, 8.2, 10.4]) s.walze(st.nickel, .3, l - 3, mitte, -1.1, z, "x", 12);
    // Haube mit drei Lüfteröffnungen
    const h = vieleck([[L0, T0 + .4], [L1 - 2, T0], [L1, T0 + 2], [L1, T1 - 1.4], [L1 - 1.4, T1], [L0, T1]]), fx = [L0 + 5.3, mitte, L1 - 5.3], fz = (T0 + T1) / 2; for (const x of fx) rundloch(h, 4.55, x, fz); s.platte(st.kunst, h, 1.7, 0, -3.1, 0, [Math.PI / 2, 0, 0], .16);
    // Seite zur Glasscheibe: Blende, Leuchtstreifen, Schrift
    s.platte(st.kunst, vieleck([[L0, -.3], [L0, -1.1], [L0 + 6, -1.1], [L0 + 7.4, -2.6], [L1 - 9, -2.6], [L1 - 7.6, -1.1], [L1 - .8, -1.1], [L1 - .8, -.3]]), .3, 0, 0, T1 - .32, undefined, .06).quader(st.led, 13.2, .26, .24, 4, -.72, T1 + .02, .1);
    s.tafel(st.gemalt(1024, 128, x => { x.clearRect(0, 0, 1024, 128); x.fillStyle = "#e8edf3"; x.font = `700 84px ${SCHRIFT}`; x.textAlign = "center"; x.fillText("G R A F I K  ·  1 6  G B", 512, 94); }, .4, .3, { transparent: true, depthWrite: false }), 8.4, 1.05, 3.8, -1.72, T1 + .002);
    // Stromanschluss
    const bu = rechteck(2.1, 1, .08); loch(bu, 1.85, .76, .04, 0, 0); s.platte(st.kunst, bu, 1.2, 16.9, -.7, T1 - .9, undefined, .03).quader(st.blechDunkel, 1.9, .8, .1, 16.9, -.7, T1 - .5);
    // Slotblech mit Bildausgängen
    s.quader(st.nickel, .14, 5.6, 12.2, L0 - .15, -1.9, 6.4, .03).quader(st.nickel, 1.2, 5.6, .14, L0 - .4, -1.9, 12.5, .03); for (let i = 0; i < 3; i++) s.quader(st.blechDunkel, .08, .6, 1.7, L0 - .24, -.6, 3 + i * 2.6, .03).quader(st.gold, .1, .1, 1.2, L0 - .25, -.6, 3 + i * 2.6); for (let i = 0; i < 9; i++) s.quader(st.blechDunkel, .06, 1.8, .5, L0 - .23, -3.2, 2 + i * 1.1, .02); for (const y of [-.4, -2.6]) s.schraube(st.aluMatt, L0 - .6, y, 12.65, .34);
    const k = s.bau(); fx.forEach((x, i) => { const f = luefter(st, 8.9, 1.5, { rahmen: false, fluegel: 11 }); f.gruppe.rotation.x = Math.PI / 2; f.gruppe.position.set(x, -4, fz); k.add(f.gruppe); laeufer.push({ o: f.laeufer, tempo: i === 1 ? -11 : 11, teil: "gpu" }); }); teile.gpu = k; }

  // ── Netzteil ───────────────────────────────────────────────────────────────
  { const s = neu(), B = 16, H = 8.6, T = 15; s.quader(st.blechDunkel, B, H, T, 0, 0, 0, .3);
    s.tafel(st.gemalt(1536, 820, x => { x.fillStyle = "#14171d"; x.fillRect(0, 0, 1536, 820); x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(760, 0); x.lineTo(520, 820); x.lineTo(0, 820); x.clip(); x.fillStyle = "#1d222b"; x.fillRect(0, 0, 1536, 820); x.strokeStyle = "#2f3744"; x.lineWidth = 5; for (let r = 60; r < 900; r += 46) { x.beginPath(); x.arc(150, 700, r, 0, 7); x.stroke(); } x.restore(); const f = x.createLinearGradient(760, 0, 520, 820); f.addColorStop(0, "#22d3ee"); f.addColorStop(1, "#a855f7"); x.strokeStyle = f; x.lineWidth = 12; x.beginPath(); x.moveTo(760, 0); x.lineTo(520, 820); x.stroke();
      x.fillStyle = "#f1f5f9"; x.font = `800 250px ${SCHRIFT}`; x.fillText("750", 760, 390); x.font = `300 150px ${SCHRIFT}`; x.fillText("W", 1210, 390); x.fillStyle = "#d9b45a"; x.font = `700 62px ${SCHRIFT}`; x.fillText("WIRKUNGSGRAD GOLD", 730, 500); x.fillStyle = "#8b97a7"; x.font = `500 44px ${SCHRIFT}`; x.fillText("12 V · 5 V · 3,3 V   modular", 710, 580); x.fillText("230 V ~ 50 Hz", 690, 650); }, .5, .25), B - .8, H - .7, 0, 0, T / 2 + .006);
    s.quader(st.kunst, .2, H - .8, T - 1.4, B / 2 + .02, 0, 0, .06); for (const [id, b] of [["psu_24", 5.2], ["psu_cpu", 2.1], ["psu_pcie", 2.1], ["psu_sata", 2.1], ["psu_molex", 2.1]] as const) { const p = PC_RAUM.ports[id].ort, r = rechteck(1.1, b, .08); loch(r, .86, b - .24, .04, 0, 0); s.platte(st.kunstGrau, r, .3, B / 2 + .06, p[1] - R.psu.ort[1], p[2] - R.psu.ort[2], [Math.PI / 2, 0, Math.PI / 2], .03).quader(st.gold, .06, .5, b - .6, B / 2 + .12, p[1] - R.psu.ort[1], p[2] - R.psu.ort[2]); }
    s.quader(st.kunst, .16, 2.4, 3, -B / 2 - .02, -1.4, -4.6, .1).quader(st.gold, .2, .7, .2, -B / 2 - .05, -1.4, -4.6).quader(st.kunstGrau, .24, 1.4, 1.9, -B / 2 - .04, 1.8, -4.6, .08);
    const k = s.bau(), q = new THREE.Mesh(new THREE.PlaneGeometry(9, 7.4), st.lochblech(9, 7.4)); q.rotation.y = -Math.PI / 2; q.position.set(-B / 2 - .03, 0, 2.2); k.add(q); teile.psu = k; }

  // ── Festplatte ─────────────────────────────────────────────────────────────
  { const s = neu(), B = 14.6, H = 10.1, T = 2.6; s.quader(st.aluDunkel, B, H, T, 0, 0, 0, .3); s.platte(st.alu, vieleck([[-B / 2 + .5, -H / 2 + .5], [B / 2 - .5, -H / 2 + .5], [B / 2 - .5, H / 2 - .5], [-B / 2 + 2.4, H / 2 - .5], [-B / 2 + .5, H / 2 - 2.2]]), .22, 0, 0, T / 2 - .06, undefined, .08); s.form(st.aluMatt, new THREE.TorusGeometry(4, .1, 8, 64), 2.1, 0, T / 2 + .14).form(st.aluMatt, new THREE.TorusGeometry(1.3, .08, 8, 40), 2.1, 0, T / 2 + .14); for (const [x, y] of [[-6.4, -4.2], [6.4, -4.2], [6.4, 4.2], [-4.4, 4.2], [0, -4.3], [2.1, 0]]) s.schraube(st.chrom, x, y, T / 2 + .2, .26);
    s.tafel(st.gemalt(768, 768, x => { x.fillStyle = "#e9edf2"; x.fillRect(0, 0, 768, 768); x.fillStyle = "#1a2130"; x.fillRect(0, 0, 768, 180); x.fillStyle = "#fff"; x.font = `800 130px ${SCHRIFT}`; x.fillText("4 TB", 44, 136); x.fillStyle = "#1a2130"; x.font = `600 56px ${SCHRIFT}`; x.fillText("Festplatte", 44, 280); x.font = `500 44px ${SCHRIFT}`; x.fillText("7200 U/min · SATA", 44, 350); x.fillStyle = "#64748b"; for (let i = 0; i < 46; i++) x.fillRect(44 + i * 14, 560, (i * 7) % 3 ? 5 : 10, 130); }, .55, 0), 5, 5, -4, -1.1, T / 2 + .175);
    s.quader(st.kunst, .5, 1.6, .7, -B / 2 - .02, 2.1, .1, .05).quader(st.gold, .55, 1.2, .1, -B / 2 - .02, 2.1, .1).quader(st.kunst, .5, 2.8, .7, -B / 2 - .02, -1.5, .1, .05).quader(st.gold, .55, 2.4, .1, -B / 2 - .02, -1.5, .1); teile.hdd = s.bau(); }

  for (const [id, o] of Object.entries(teile)) { o.userData.teil = id; if (!["io", "vrm", "chipsatz", "cmos"].includes(id)) lage(o, R[id].ort); }
  return {
    teile, laeufer, glas, klammern,
    hebel: o => { hebel.rotation.x = o * 1.9; },
    paste: (r, h) => { paste.visible = r > 0; paste.scale.set(r, r, Math.max(.001, h)); },
  };
}

/** Schraublöcher im ATX-Raster (u, v) */
const BOHRUNGEN: [number, number][] = [[.9, 2], [16.6, 2.3], [23.6, 2], [.9, 19], [16.9, 18.9], [23.6, 19.4], [.9, 29.7], [13.9, 29.7], [23.7, 29.3]];

/** Leiterplatte: Leiterbahnen, Durchkontaktierungen, Lötaugen und Beschriftung; 80 Bildpunkte je Zentimeter */
function boardBild(x: CanvasRenderingContext2D) {
  const B = BOARD.b, H = BOARD.h, w = wuerfel(4711); x.scale(80, 80);
  const g = x.createLinearGradient(0, 0, B, H); g.addColorStop(0, "#10161f"); g.addColorStop(.5, "#0c1219"); g.addColorStop(1, "#111824"); x.fillStyle = g; x.fillRect(0, 0, B, H);
  x.fillStyle = "#151d29"; x.beginPath(); x.moveTo(0, 21.2); x.lineTo(9, 21.2); x.lineTo(16, 30.5); x.lineTo(0, 30.5); x.fill(); x.beginPath(); x.moveTo(16.6, 0); x.lineTo(24.4, 0); x.lineTo(24.4, 6); x.fill();
  x.lineCap = "round"; x.lineJoin = "round";
  /** Bündel paralleler Bahnen durch dieselben Knicke */
  const buendel = (p: [number, number][], n: number, ab: number, farbe: string, d = .035, versatz: [number, number] = [0, 1]) => { x.strokeStyle = farbe; x.lineWidth = d; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * ab; x.beginPath(); p.forEach(([a, b], k) => { const q = a + versatz[0] * o, r = b + versatz[1] * o; k ? x.lineTo(q, r) : x.moveTo(q, r); }); x.stroke(); } };
  const hell = "#24425a", matt = "#1c3042", tief = "#182737";
  // Speicherbus: gerade und mit Schlangen auf gleiche Länge gebracht
  x.strokeStyle = hell; x.lineWidth = .032; for (let i = 0; i < 46; i++) { const y0 = 6.8 + i * .105, y1 = 3 + i * .27, k = 14.6 + Math.abs(i - 23) * .028; x.beginPath(); x.moveTo(13.6, y0); x.lineTo(k, y0); let px = k + Math.abs(y1 - y0) * .5; x.lineTo(px, y1); if (i % 3 === 0) for (let s = 0; s < 4; s++) { x.lineTo(px + .06, y1 + .07); x.lineTo(px + .12, y1 - .07); px += .12; } x.lineTo(21, y1); x.stroke(); }
  buendel([[10.6, 11.5], [10.6, 14.2], [8.2, 17.6], [8.2, 19.8]], 26, .1, hell, .03, [1, 0]); buendel([[13, 11.5], [13, 15], [15.6, 18.4], [18.2, 21.4], [18.2, 25]], 14, .12, matt, .035, [1, 0]);
  buendel([[20.6, 26.2], [23.4, 25.4]], 5, .14, hell); buendel([[20.6, 27.6], [23.4, 27.2]], 5, .14, hell); buendel([[16.4, 27], [13.8, 28], [9, 28], [6, 28]], 8, .1, matt); buendel([[18, 28.4], [17.2, 29.6]], 7, .16, matt, .03, [1, 0]); buendel([[21, 28.6], [21, 29.6]], 6, .2, matt, .03, [1, 0]);
  buendel([[4.2, 6], [5.6, 14.4], [5.6, 24], [3.4, 27.4], [3.4, 29]], 9, .11, tief, .045, [1, 0]); buendel([[22.6, 11.6], [22, 16], [22, 22]], 9, .13, matt, .05, [1, 0]); buendel([[1.8, 20.4], [1.8, 28]], 6, .16, matt, .05, [1, 0]); buendel([[15.6, 18.6], [11, 22.6], [6.6, 22.6]], 10, .1, tief);
  buendel([[6.6, 25.6], [12, 25.6], [14, 23.4], [16.6, 23.4]], 7, .11, matt);
  // Breite Stromflächen
  x.fillStyle = "rgba(80,110,140,.13)"; for (const [a, b, c, d] of [[6.4, 5.8, 11, .9], [21.8, 5.6, 2.2, 6.4], [3.6, .4, 2.4, 1.4], [7.9, 12.7, 6.6, 1.4]]) x.fillRect(a, b, c, d);
  // Durchkontaktierungen und Lötaugen
  for (let i = 0; i < 1500; i++) { const a = w() * B, b = w() * H, r = .025 + w() * .03; x.fillStyle = w() > .3 ? "#31536e" : "#8a7440"; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.fillStyle = "#070a0f"; x.beginPath(); x.arc(a, b, r * .45, 0, 7); x.fill(); }
  // Beschriftung
  const t = (s: string, a: number, b: number, h = .34, f = "#b8c4d2", al: CanvasTextAlign = "left", dreh = 0) => { x.save(); x.translate(a, b); x.rotate(dreh); x.fillStyle = f; x.textAlign = al; x.font = `700 ${h}px ${SCHRIFT}`; x.fillText(s, 0, 0); x.restore(); };
  x.strokeStyle = "#7f8c9c"; x.lineWidth = .03; const kasten = (a: number, b: number, c: number, d: number) => x.strokeRect(a, b, c, d);
  ["A1", "A2", "B1", "B2"].forEach((s, i) => t(s, 19.1 + BAENKE[i], 17.05, .46, "#e4ebf3", "center"));
  kasten(6.5, 15.9, 9.4, 2.6); t("M.2", 15.4, 18.35, .4, "#8fa0b3", "right"); t("SOCKEL", 9.4, 6.15, .34, "#8fa0b3"); t("CPU_FAN", 14.8, 1.6, .28, "#8fa0b3", "center"); t("PCIE_16", 15.2, 20.9, .32, "#8fa0b3"); t("SATA", 22.7, 24.3, .32, "#8fa0b3", "right"); t("F_PANEL", 20.6, 29.2, .28, "#8fa0b3", "center"); t("F_USB", 16.6, 29.2, .28, "#8fa0b3", "center"); t("ATX_PWR", 22.4, 8.7, .3, "#8fa0b3", "center", -Math.PI / 2);
  t("MAINBOARD", 6.2, 26.6, .78, "#dfe7f0"); t("ATX · DDR5 · PCIe ×16", 6.25, 27.25, .34, "#7f8c9c"); t("AUDIO", 1.3, 27, .3, "#8fa0b3", "left", -Math.PI / 2);
  x.strokeStyle = "#b9953f"; x.lineWidth = .07; x.beginPath(); x.moveTo(4.8, 19.2); x.lineTo(4.8, 23); x.lineTo(4.1, 24.2); x.lineTo(4.1, 30.2); x.stroke();
}
