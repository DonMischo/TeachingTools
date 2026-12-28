/**
 * Bühne des Blatts »Jahreszeiten«: links die Erde auf ihrer Bahn, rechts die
 * Erde aus der Nähe.
 *
 * Links sieht man, dass die Achse das ganze Jahr in dieselbe Richtung zeigt.
 * Rechts kommt das Licht immer von rechts; dadurch nickt die Erde im Lauf des
 * Jahres zur Sonne hin und von ihr weg. Der Breitenkreis des Ortes ist am Tag
 * gelb und in der Nacht blau: das Verhältnis der beiden Bögen ist die Tageslänge.
 */
import * as THREE from "three";
import { KOERPER_NACH_ID } from "@/lib/sonnensystem/daten";
import { kurz, rund, type Ort } from "@/lib/sonnensystem/himmel";
import { WENDEPUNKTE, datumsText, deklination, polarkreis, sonnenlaenge, tageslaenge, wendekreis } from "@/lib/sonnensystem/jahreszeiten";
import { baueKoerper, baueSonne, type KoerperObjekt } from "../szene";
import { kreis, linie, naehere, sonnenlicht, starteBuehne, strahlen, ziehbar, type Buehne } from "./buehne";

export interface Jahreswerte {
  tag: number;
  onTag: (tag: number) => void;
  neigung: number;
  ort: Ort;
  /** wahre Ortszeit, 0 … 24 */
  stunde: number;
  /** Wende- und Polarkreise zeigen */
  linien: boolean;
}

const BAHN = 6.4;
const GRAD = Math.PI / 180;

/** Eine Stange durch beide Pole. */
function achse(radius: number, dicke: number): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(dicke, dicke, radius * 3, 10),
    new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc861, emissiveIntensity: 0.6 }),
  );
}

/** Breitenkreis als Röhre über den Bogen von … bis (Grad um die Achse, 0 = Mittag). */
function bogen(breite: number, von: number, bis: number, farbe: number, dicke: number): THREE.Mesh {
  const r = Math.cos(breite * GRAD) * 1.012, y = Math.sin(breite * GRAD) * 1.012;
  const punkte = kreis(Math.max(r, 0.002), 96, von, bis).map(p => p.setY(y));
  return new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte), 128, dicke, 8),
    new THREE.MeshBasicMaterial({ color: farbe }),
  );
}

export function baueJahresBuehne(el: HTMLElement, z: { current: Jahreswerte }): Buehne | null {
  // Auf schmalen Schirmen stehen die beiden Ansichten übereinander.
  const quer = (b: number, h: number) => b > h * 1.15;
  return starteBuehne(el, [
    {
      kamera: [0, 14, 17.5], ziel: [0, 0, 0.4], oeffnung: 40, quer: 1, nah: 6, fern: 40,
      feld: (b, h) => (quer(b, h) ? { x: 0, y: 0, b: Math.round(b * 0.52), h } : { x: 0, y: 0, b, h: Math.round(h / 2) }),
    },
    {
      kamera: [0.36, 1, 6.9], ziel: [0.36, 0, 0], oeffnung: 32, quer: 0.95, nah: 3, fern: 12, rahmen: true,
      feld: (b, h) => (quer(b, h)
        ? { x: Math.round(b * 0.52), y: 6, b: b - Math.round(b * 0.52) - 6, h: h - 12 }
        : { x: 6, y: Math.round(h / 2), b: b - 12, h: h - Math.round(h / 2) - 6 }),
    },
  ], b => {
    const [all, nah] = b.ansichten;

    // ── links: die Bahn ──
    const sonne = baueSonne(1.05, b.texturen);
    sonne.glanz.scale.setScalar(6.5);
    all.szene.add(sonne.gruppe, new THREE.PointLight(0xfff0d8, 3.2, 0, 0), new THREE.AmbientLight(0x8fa8d8, 0.45));
    all.szene.add(linie(kreis(BAHN), 0x7fb0ff, 0.6));

    const erdeAufBahn = (radius: number): KoerperObjekt & { stange: THREE.Mesh } => {
      const o = baueKoerper(KOERPER_NACH_ID.erde, radius, b.texturen, 48);
      const stange = achse(radius, radius * 0.045);
      o.achse.add(stange);
      all.szene.add(o.gruppe);
      return { ...o, stange };
    };
    /** Ort auf der Bahn: die Erde steht der Sonnenlänge gegenüber. */
    const aufBahn = (laenge: number, v: THREE.Vector3) => v.set(-BAHN * Math.cos(laenge * GRAD), 0, BAHN * Math.sin(laenge * GRAD));

    const stationen = WENDEPUNKTE.map(p => {
      const o = erdeAufBahn(0.42);
      aufBahn(sonnenlaenge(p.tag), o.gruppe.position);
      const s = all.schild(`${datumsText(p.tag)}`, "text-slate-300");
      s.ort.copy(o.gruppe.position).add(new THREE.Vector3(0, -0.95, 0));
      return { o, s, laenge: sonnenlaenge(p.tag) };
    });
    const erde = erdeAufBahn(0.72);
    const sJetzt = all.schild("", "text-amber-200 text-xs");
    ziehbar(b, all, () => erde.gruppe.position, w => {
      // Winkel der Erde auf der Bahn → Sonnenlänge → Tag
      const laenge = rund(w + 180);
      let best = 1, fehler = 999;
      for (let t = 1; t <= 365; t++) {
        const f = Math.abs(kurz(sonnenlaenge(t) - laenge));
        if (f < fehler) { fehler = f; best = t; }
      }
      z.current.onTag(best);
    });

    // ── rechts: die Erde aus der Nähe, Sonne bei +x ──
    sonnenlicht(nah.szene, new THREE.Vector3(1, 0, 0), 0.2);
    const kugel = baueKoerper(KOERPER_NACH_ID.erde, 1, b.texturen, 96);
    for (const m of kugel.sonnenMaterialien) m.uniforms.sonne.value.set(1_000, 0, 0);
    kugel.achse.add(achse(1, 0.018));
    nah.szene.add(kugel.gruppe, strahlen(2.2, 0.55, [-0.75, -0.25, 0.25, 0.75], [0]));
    const nadel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff5a5a }));
    kugel.kugel.add(nadel);
    // Der Tag-Nacht-Kreis steht senkrecht zum Licht.
    const grenze = linie(kreis(1.016), 0xffffff, 0.35);
    grenze.rotation.z = Math.PI / 2;
    nah.szene.add(grenze);
    const sOrt = nah.schild("", "text-rose-200"), sTag = nah.schild("Tag", "text-amber-200"), sNacht = nah.schild("Nacht", "text-sky-300"), sPol = nah.schild("Nordpol");
    sTag.ort.set(1.32, -1.12, 0);
    sNacht.ort.set(-1.32, -1.12, 0);

    let kreise = new THREE.Group(), gebaut = "";
    const kreisSchilder = ["Äquator", "Wendekreis", "Polarkreis"].map(n => nah.schild(n, "text-[10px] text-slate-300"));

    let tag = z.current.tag, neigung = z.current.neigung, stunde = z.current.stunde;
    const v = new THREE.Vector3();
    return dt => {
      const soll = z.current;
      const restTag = ((soll.tag - tag + 547.5) % 365) - 182.5;
      tag = Math.abs(restTag) < 0.02 ? soll.tag : ((naehere(tag, tag + restTag, dt) - 1 + 365) % 365) + 1;
      neigung = Math.abs(soll.neigung - neigung) < 0.02 ? soll.neigung : naehere(neigung, soll.neigung, dt);
      stunde = Math.abs(soll.stunde - stunde) < 0.01 ? soll.stunde : naehere(stunde, soll.stunde, dt);

      const laenge = sonnenlaenge(tag), dekl = deklination(tag, neigung), { breite, laenge: ostlaenge } = soll.ort;
      // links: Achse fest im Raum (Nordpol zur Länge 90°), Erde wandert
      for (const { o, s, laenge: l } of stationen) {
        o.achse.rotation.x = -neigung * GRAD;
        o.gruppe.visible = s.sichtbar = Math.abs(kurz(l - laenge)) > 9;
      }
      erde.achse.rotation.x = -neigung * GRAD;
      erde.kugel.rotation.y = stunde * 15 * GRAD;
      aufBahn(laenge, erde.gruppe.position);
      sJetzt.ort.copy(erde.gruppe.position).add(v.set(0, 1.35, 0));
      sJetzt.el.textContent = datumsText(Math.round(tag));

      // rechts: dieselbe Achse, aber so gedreht, dass die Sonne bei +x bleibt
      kugel.gruppe.rotation.y = -laenge * GRAD;
      kugel.achse.rotation.x = -neigung * GRAD;
      // Mittagspunkt um die Achse: Rektaszension der Sonne
      const mittag = Math.atan2(Math.sin(laenge * GRAD) * Math.cos(neigung * GRAD), Math.cos(laenge * GRAD)) / GRAD;
      kugel.kugel.rotation.y = (mittag + (stunde - 12) * 15 - ostlaenge) * GRAD;
      nadel.position.set(Math.cos(breite * GRAD) * Math.cos(ostlaenge * GRAD), Math.sin(breite * GRAD), -Math.cos(breite * GRAD) * Math.sin(ostlaenge * GRAD)).multiplyScalar(1.02);

      const schluessel = [Math.round(dekl * 20), Math.round(neigung * 10), breite, soll.linien].join();
      if (schluessel !== gebaut) {
        gebaut = schluessel;
        kugel.achse.remove(kreise);
        kreise.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
        kreise = new THREE.Group();
        const halb = (tageslaenge(breite, dekl) / 24) * 180;
        if (halb > 0.5) kreise.add(bogen(breite, -halb, halb, 0xffc93c, 0.016));
        if (halb < 179.5) kreise.add(bogen(breite, halb, 360 - halb, 0x3f8cff, 0.016));
        if (soll.linien)
          for (const [breiten, farbe] of [[[0], 0xffffff], [[wendekreis(neigung), -wendekreis(neigung)], 0xff9d5c], [[polarkreis(neigung), -polarkreis(neigung)], 0x8be0ff]] as const)
            for (const br of breiten) kreise.add(linie(kreis(Math.cos(br * GRAD) * 1.014).map(p => p.setY(Math.sin(br * GRAD) * 1.014)), farbe, 0.75));
        kugel.achse.add(kreise);
      }
      kreise.rotation.y = mittag * GRAD;

      kugel.gruppe.updateMatrixWorld(true);
      sOrt.ort.setFromMatrixPosition(nadel.matrixWorld).multiplyScalar(1.13);
      sOrt.el.textContent = soll.ort.name.replace(/ \(.*/, "");
      // Auf der Rückseite der Kugel gehört das Schild nicht nach vorn.
      sOrt.sichtbar = v.copy(sOrt.ort).normalize().dot(nah.kamera.position.clone().normalize()) > -0.1;
      sPol.ort.set(0, 1.62, 0).applyMatrix4(kugel.achse.matrixWorld);
      // Beschriftung der Kreise links neben der Kugel, von der Kamera aus gesehen
      const pol = new THREE.Vector3(0, 1, 0).transformDirection(kugel.achse.matrixWorld);
      const seite = new THREE.Vector3(-1, 0, 0).applyQuaternion(nah.kamera.quaternion);
      seite.addScaledVector(pol, -seite.dot(pol)).normalize();
      [0, wendekreis(neigung), polarkreis(neigung)].forEach((br, i) => {
        const s = kreisSchilder[i];
        s.sichtbar = soll.linien;
        s.ort.copy(seite).multiplyScalar(Math.cos(br * GRAD) + 0.24).addScaledVector(pol, Math.sin(br * GRAD));
      });
      return tag !== soll.tag || neigung !== soll.neigung || stunde !== soll.stunde;
    };
  });
}
