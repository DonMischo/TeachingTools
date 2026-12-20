/** Speichern: PNG mit eingebettetem Zauber, WebM-Video, Datei. Ohne eigene Oberfläche, die Seite zeigt die Meldung. */
import { embedText, extractText } from "./core/png";
import { encodeSpell } from "./core/spellcode";
import type { Doc } from "./core/types";
import type { Stage3D } from "./render/stage3d";

export function herunterladen(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const dateiname = (s: string) => (s || "zauber").replace(/[^\w -]/g, "").trim().replace(/\s+/g, "-") || "zauber";

export async function pngBytes(stage: Stage3D, doc: Doc, t: number): Promise<Uint8Array> {
  stage.render(t);
  const blob: Blob = await new Promise((res, rej) => stage.canvas.toBlob(b => (b ? res(b) : rej(new Error("no image"))), "image/png"));
  const raw = new Uint8Array(await blob.arrayBuffer());
  return embedText(raw, "WonderVFX", await encodeSpell(doc));
}

export const zauberAusPng = (bytes: Uint8Array): string | null => extractText(bytes, "WonderVFX");

/** Nimmt eine Schleife auf. `bild(t)` zeichnet das Bild zur Zeit t; `laeuft(an)` hält die normale Wiedergabe an. */
export async function nimmAuf(stage: Stage3D, sekunden: number, laeuft: (an: boolean) => void): Promise<Blob> {
  if (!("MediaRecorder" in window)) throw new Error("Dieser Rechner kann kein Video aufnehmen.");
  const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(m => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error("Dieser Rechner kann kein WebM-Video aufnehmen.");
  const rec = new MediaRecorder(stage.canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const fertig = new Promise<void>(r => { rec.onstop = () => r(); });
  laeuft(true);
  try {
    rec.start();
    const t0 = performance.now();
    await new Promise<void>(resolve => {
      const schritt = () => {
        const t = (performance.now() - t0) / 1000;
        if (t >= sekunden) { resolve(); return; }
        stage.render(t);
        requestAnimationFrame(schritt);
      };
      schritt();
    });
    rec.stop();
    await fertig;
  } finally { laeuft(false); }
  return new Blob(chunks, { type: "video/webm" });
}
