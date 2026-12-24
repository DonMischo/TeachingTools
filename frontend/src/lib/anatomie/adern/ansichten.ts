/**
 * Blutgefäße und Nerven der Sim »Anatomie«: 34 gerenderte Ansichten (scripts/anatomie) in zwei Sammlungen.
 * Jede Ansicht ist ein eigener Brocken und wird erst geladen, wenn sie gebraucht wird.
 */
import { GEFAESSE } from "../gefaesse";
import { NERVEN } from "../nerven";
import { sammlung, type Gruppe } from "../sammlung";
import { HINTEN, VORN } from "../skelett/ansichten";
import { teil } from "../teile";
import type { Teil } from "../typen";
import WO_ADERN from "./wo-adern.json";
import WO_NERVEN from "./wo-nerven.json";

/** Diese Teile stehen bei den Organen, beim Auge oder beim Ohr, gehören aber auch hierher. */
export const TEILE_ADERN: Teil[] = [
  ...GEFAESSE,
  ...["arteria-carotis-interna", "vena-jugularis-interna", "aorta-ascendens", "arcus-aortae", "aorta-thoracica", "aorta-abdominalis",
    "vena-cava-superior", "vena-cava-inferior", "truncus-pulmonalis", "arteria-pulmonalis", "venae-pulmonales", "cor"].map(teil),
];
export const TEILE_NERVEN: Teil[] = [
  ...NERVEN,
  ...["nervus-opticus", "nervus-facialis", "medulla-spinalis", "cauda-equina", "lobus-frontalis", "lobus-parietalis", "lobus-temporalis",
    "lobus-occipitalis", "gyrus-praecentralis", "gyrus-postcentralis", "cerebellum", "mesencephalon", "pons", "medulla-oblongata"].map(teil),
];

export const GRUPPEN_ADERN: Gruppe[] = [
  { id: "koerper", name: "Ganzer Körper", ansichten: [
    { id: "adern-koerper-vorn", name: "von vorn", hinweis: VORN, stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-koerper-hinten", name: "von hinten", hinweis: HINTEN, stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
  ] },
  { id: "kopf", name: "Kopf und Hals", ansichten: [
    { id: "adern-kopf", name: "Kopf", hinweis: "Die linke Seite des Kopfes, das Gesicht schaut nach links.", stufen: ["Venen und Arterien", "nur Arterien"] },
    { id: "adern-hals", name: "Hals", hinweis: VORN, stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-gehirn-unten", name: "Gehirn von unten", hinweis: "Blick von unten, die Stirn liegt oben im Bild. In der Mitte schließen sich die Arterien zu einem Ring.", stufen: ["Arterien"] },
    { id: "adern-gehirn-seite", name: "Gehirn von der Seite", hinweis: "Die linke Seite, die Stirn liegt links im Bild.", stufen: ["Arterien"] },
  ] },
  { id: "rumpf", name: "Brust und Bauch", ansichten: [
    { id: "adern-brust", name: "Brust", hinweis: VORN, stufen: ["mit Rippen", "ohne Rippen", "ohne Herz", "nur Arterien"] },
    { id: "adern-bauch", name: "Bauch", hinweis: VORN, stufen: ["Venen und Arterien", "nur Arterien"] },
    { id: "pfortader", name: "Pfortader", hinweis: `${VORN} Violett ist die Pfortader mit ihren Zuflüssen: Sie bringt Nährstoffe vom Darm zur Leber.`, stufen: ["mit Leber und Magen", "ohne Leber und Magen", "nur Adern, Milz und Dickdarm"] },
  ] },
  { id: "arm", name: "Arm und Hand", ansichten: [
    { id: "adern-oberarm", name: "Oberarm", hinweis: "Der linke Arm mit der Schulter von vorn.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-unterarm", name: "Unterarm", hinweis: "Der linke Unterarm, die Handfläche zeigt nach vorn.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-hand", name: "Handfläche", hinweis: "Die linke Hand, Blick auf die Handfläche.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-handruecken", name: "Handrücken", hinweis: "Die linke Hand, Blick auf den Handrücken.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
  ] },
  { id: "bein", name: "Bein und Fuß", ansichten: [
    { id: "adern-oberschenkel", name: "Oberschenkel vorn", hinweis: "Das linke Bein von vorn.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-oberschenkel-hinten", name: "Oberschenkel hinten", hinweis: "Das linke Bein von hinten.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-unterschenkel", name: "Unterschenkel vorn", hinweis: "Der linke Unterschenkel von vorn.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-wade", name: "Wade", hinweis: "Der linke Unterschenkel von hinten.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-fuss", name: "Fußrücken", hinweis: "Der linke Fuß von oben.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
    { id: "adern-fuss-sohle", name: "Fußsohle", hinweis: "Die Sohle des linken Fußes.", stufen: ["alle Adern", "ohne Hautvenen", "nur Arterien"] },
  ] },
];

export const GRUPPEN_NERVEN: Gruppe[] = [
  { id: "koerper", name: "Ganzer Körper", ansichten: [
    { id: "nerven-koerper-vorn", name: "von vorn", hinweis: VORN, stufen: ["mit Skelett", "nur das Nervensystem"] },
    { id: "nerven-koerper-hinten", name: "von hinten", hinweis: HINTEN, stufen: ["mit Skelett", "Gehirn und Rückenmark frei"] },
  ] },
  { id: "kopf", name: "Kopf", ansichten: [
    { id: "nerven-kopf", name: "von der Seite", hinweis: "Die linke Seite des Kopfes, das Gesicht schaut nach links.", stufen: ["mit Schädel", "ohne Schädel"] },
    { id: "nerven-gehirn", name: "Hirnnerven", hinweis: "Blick von unten auf das Gehirn, die Stirn liegt oben im Bild. Zwölf Nervenpaare kommen direkt aus dem Gehirn.", stufen: ["Hirnnerven"] },
  ] },
  { id: "rumpf", name: "Rumpf", ansichten: [
    { id: "nerven-rumpf", name: "von vorn", hinweis: VORN, stufen: ["mit Herz und Zwerchfell", "ohne Herz und Zwerchfell", "nur Nerven und Knochen"] },
    { id: "rueckenmark", name: "Rückenmark", hinweis: HINTEN, stufen: ["im Wirbelkanal", "ohne Wirbel"] },
  ] },
  { id: "arm", name: "Arm und Hand", ansichten: [
    { id: "nerven-oberarm", name: "Oberarm vorn", hinweis: "Der linke Arm mit der Schulter von vorn.", stufen: ["Nerven"] },
    { id: "nerven-oberarm-hinten", name: "Oberarm hinten", hinweis: "Der linke Arm mit der Schulter von hinten.", stufen: ["Nerven"] },
    { id: "nerven-unterarm", name: "Unterarm", hinweis: "Der linke Unterarm, die Handfläche zeigt nach vorn.", stufen: ["Nerven"] },
    { id: "nerven-hand", name: "Hand", hinweis: "Die linke Hand, Blick auf die Handfläche.", stufen: ["Nerven"] },
  ] },
  { id: "bein", name: "Bein und Fuß", ansichten: [
    { id: "nerven-oberschenkel", name: "Oberschenkel vorn", hinweis: "Das linke Bein von vorn.", stufen: ["Nerven"] },
    { id: "nerven-oberschenkel-hinten", name: "Oberschenkel hinten", hinweis: "Das linke Bein von hinten.", stufen: ["Nerven"] },
    { id: "nerven-unterschenkel", name: "Unterschenkel vorn", hinweis: "Der linke Unterschenkel von vorn.", stufen: ["Nerven"] },
    { id: "nerven-wade", name: "Wade", hinweis: "Der linke Unterschenkel von hinten.", stufen: ["Nerven"] },
    { id: "nerven-fuss-sohle", name: "Fußsohle", hinweis: "Die Sohle des linken Fußes.", stufen: ["Nerven"] },
  ] },
];

const BILDER_ADERN: Record<string, () => Promise<{ default: unknown }>> = {
  "adern-koerper-vorn": () => import("./bilder/adern-koerper-vorn.json"),
  "adern-koerper-hinten": () => import("./bilder/adern-koerper-hinten.json"),
  "adern-kopf": () => import("./bilder/adern-kopf.json"),
  "adern-hals": () => import("./bilder/adern-hals.json"),
  "adern-gehirn-unten": () => import("./bilder/adern-gehirn-unten.json"),
  "adern-gehirn-seite": () => import("./bilder/adern-gehirn-seite.json"),
  "adern-brust": () => import("./bilder/adern-brust.json"),
  "adern-bauch": () => import("./bilder/adern-bauch.json"),
  "pfortader": () => import("./bilder/pfortader.json"),
  "adern-oberarm": () => import("./bilder/adern-oberarm.json"),
  "adern-unterarm": () => import("./bilder/adern-unterarm.json"),
  "adern-hand": () => import("./bilder/adern-hand.json"),
  "adern-handruecken": () => import("./bilder/adern-handruecken.json"),
  "adern-oberschenkel": () => import("./bilder/adern-oberschenkel.json"),
  "adern-oberschenkel-hinten": () => import("./bilder/adern-oberschenkel-hinten.json"),
  "adern-unterschenkel": () => import("./bilder/adern-unterschenkel.json"),
  "adern-wade": () => import("./bilder/adern-wade.json"),
  "adern-fuss": () => import("./bilder/adern-fuss.json"),
  "adern-fuss-sohle": () => import("./bilder/adern-fuss-sohle.json"),
};
const BILDER_NERVEN: Record<string, () => Promise<{ default: unknown }>> = {
  "nerven-koerper-vorn": () => import("./bilder/nerven-koerper-vorn.json"),
  "nerven-koerper-hinten": () => import("./bilder/nerven-koerper-hinten.json"),
  "nerven-kopf": () => import("./bilder/nerven-kopf.json"),
  "nerven-gehirn": () => import("./bilder/nerven-gehirn.json"),
  "nerven-rumpf": () => import("./bilder/nerven-rumpf.json"),
  "rueckenmark": () => import("./bilder/rueckenmark.json"),
  "nerven-oberarm": () => import("./bilder/nerven-oberarm.json"),
  "nerven-oberarm-hinten": () => import("./bilder/nerven-oberarm-hinten.json"),
  "nerven-unterarm": () => import("./bilder/nerven-unterarm.json"),
  "nerven-hand": () => import("./bilder/nerven-hand.json"),
  "nerven-oberschenkel": () => import("./bilder/nerven-oberschenkel.json"),
  "nerven-oberschenkel-hinten": () => import("./bilder/nerven-oberschenkel-hinten.json"),
  "nerven-unterschenkel": () => import("./bilder/nerven-unterschenkel.json"),
  "nerven-wade": () => import("./bilder/nerven-wade.json"),
  "nerven-fuss-sohle": () => import("./bilder/nerven-fuss-sohle.json"),
};

export const ADERN_SAMMLUNG = sammlung({ gruppen: GRUPPEN_ADERN, teile: TEILE_ADERN, wo: WO_ADERN, bilder: BILDER_ADERN });
export const NERVEN_SAMMLUNG = sammlung({ gruppen: GRUPPEN_NERVEN, teile: TEILE_NERVEN, wo: WO_NERVEN, bilder: BILDER_NERVEN });
