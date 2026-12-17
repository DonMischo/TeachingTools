// Packt alle Modelle samt Farbfassungen in eine kleine .glb fürs Spiel: je Fassung ein Netz mit
// Eckenfarben (aus der Palettentextur von palettekit ausgelesen). Wird von bauen.mjs aufgerufen.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export async function packen(kit, eintraege, ziel) {
  const brauche = createRequire(kit);
  const laden = async name => import(pathToFileURL(brauche.resolve(name)).href);
  const { NodeIO, Document } = await laden("@gltf-transform/core");
  const { PNG } = (await laden("pngjs")).default ?? await laden("pngjs");
  const io = new NodeIO();
  const linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const aus = new Document(), puffer = aus.createBuffer(), szene = aus.createScene();
  const stoff = aus.createMaterial("farbe").setRoughnessFactor(0.85).setMetallicFactor(0);
  let ecken = 0;
  for (const { name, datei } of eintraege) {
    const doc = await io.read(datei);
    const pos = [], farbe = [], index = [], schon = new Map(), bilder = new Map();
    for (const knoten of doc.getRoot().listNodes()) {
      const netz = knoten.getMesh();
      if (!netz) continue;
      const m = knoten.getWorldMatrix();
      for (const p of netz.listPrimitives()) {
        const P = p.getAttribute("POSITION"), mat = p.getMaterial(), tex = mat?.getBaseColorTexture();
        const UV = tex ? p.getAttribute(`TEXCOORD_${mat.getBaseColorTextureInfo().getTexCoord()}`) : null;
        let bild = null;
        if (tex) { bild = bilder.get(tex) ?? PNG.sync.read(Buffer.from(tex.getImage())); bilder.set(tex, bild); }
        const I = p.getIndices(), n = I ? I.getCount() : P.getCount();
        for (let k = 0; k < n; k++) {
          const v = I ? I.getScalar(k) : k, a = P.getElement(v, []);
          const w = [0, 1, 2].map(z => +(m[z] * a[0] + m[4 + z] * a[1] + m[8 + z] * a[2] + m[12 + z]).toFixed(3));
          let c;
          if (bild) {
            const uv = UV.getElement(v, []);
            const x = Math.min(bild.width - 1, Math.floor(uv[0] * bild.width)), y = Math.min(bild.height - 1, Math.floor(uv[1] * bild.height));
            const o = (y * bild.width + x) * 4;
            c = [0, 1, 2].map(z => linear(bild.data[o + z] / 255));
          } else c = (mat?.getBaseColorFactor() ?? [0.8, 0.8, 0.8]).slice(0, 3);
          const c8 = c.map(x => Math.round(x * 65535));
          const schluessel = `${w}|${c8}`;
          let e = schon.get(schluessel);
          if (e === undefined) { e = pos.length / 3; schon.set(schluessel, e); pos.push(...w); farbe.push(...c8, 65535); }
          index.push(e);
        }
      }
    }
    ecken += pos.length / 3;
    const acc = (typ, daten) => aus.createAccessor().setType(typ).setArray(daten).setBuffer(puffer);
    const prim = aus.createPrimitive().setMaterial(stoff)
      .setAttribute("POSITION", acc("VEC3", new Float32Array(pos)))
      .setAttribute("COLOR_0", acc("VEC4", new Uint16Array(farbe)).setNormalized(true))
      .setIndices(acc("SCALAR", pos.length / 3 > 65535 ? new Uint32Array(index) : new Uint16Array(index)));
    szene.addChild(aus.createNode(name).setMesh(aus.createMesh(name).addPrimitive(prim)));
  }
  await io.write(ziel, aus);
  return ecken;
}
