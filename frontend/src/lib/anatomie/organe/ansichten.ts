/**
 * Die Organe der Sim »Anatomie«: 32 gerenderte Ansichten (scripts/anatomie), nach Organsystem gruppiert, viele in
 * Schichten zum Abnehmen. Jede Ansicht ist ein eigener Brocken und wird erst geladen, wenn sie gebraucht wird.
 */
import { ORGANE } from "../organe";
import { sammlung, type Gruppe } from "../sammlung";
import { HINTEN, VORN } from "../skelett/ansichten";
import { teil } from "../teile";
import type { Teil } from "../typen";
import WO from "./wo.json";

/** Diese Teile stehen bei Auge, Ohr oder Muskeln, gehören aber auch hierher. */
const ANDERSWO = [
  "trachea", "cartilago-thyroidea", "cartilago-cricoidea", "diaphragma", "glandula-parotidea",
  "lobus-frontalis", "lobus-temporalis", "substantia-alba", "thalamus", "mesencephalon", "pons", "medulla-oblongata",
  "cerebellum", "colliculus-inferior", "nervus-opticus",
];
export const TEILE_ORGANE: Teil[] = [...ORGANE, ...ANDERSWO.map(teil)];

export const GRUPPEN: Gruppe[] = [
  { id: "rumpf", name: "Brust und Bauch", ansichten: [
    { id: "rumpf-vorn", name: "von vorn", hinweis: VORN, stufen: ["mit Rippen", "ohne Rippen", "ohne Lunge, Leber und Dünndarm", "ohne Herz, Magen und Querdarm", "nur Nieren, Blase und große Adern"] },
    { id: "rumpf-hinten", name: "von hinten", hinweis: HINTEN, stufen: ["mit Rippen und Schulterblättern", "ohne Rippen und Schulterblätter", "ohne Lunge und Wirbelsäule", "ohne Nieren und Aorta"] },
  ] },
  { id: "atmung", name: "Atmung", ansichten: [
    { id: "atmung-vorn", name: "Brustkorb", hinweis: `${VORN} Das rote Kuppeldach unter der Lunge ist das Zwerchfell.`, stufen: ["mit Rippen", "ohne Rippen", "ohne Lungenflügel", "nur die Luftwege"] },
    { id: "lunge-rechts-aussen", name: "Rechter Lungenflügel", hinweis: "Der rechte Lungenflügel von der Seite, vorn liegt rechts im Bild. Zwischen den drei Lappen laufen tiefe Spalten.", stufen: ["die Lappen", "Bronchien und Gefäße darin"] },
    { id: "lunge-rechts-innen", name: "Rechts, Innenseite", hinweis: "Die Seite, die zum Herzen zeigt. In der Mitte treten Bronchus und Gefäße ein.", stufen: ["Innenseite"] },
    { id: "lunge-links-aussen", name: "Linker Lungenflügel", hinweis: "Der linke Lungenflügel von der Seite, vorn liegt links im Bild. Er hat nur zwei Lappen.", stufen: ["die Lappen", "Bronchien und Gefäße darin"] },
    { id: "lunge-links-innen", name: "Links, Innenseite", hinweis: "Die Seite, die zum Herzen zeigt. Vorn ist die Bucht, in der das Herz liegt.", stufen: ["Innenseite"] },
  ] },
  { id: "kehlkopf", name: "Kehlkopf", ansichten: [
    { id: "kehlkopf-vorn", name: "von vorn", hinweis: VORN, stufen: ["mit Muskeln und Schilddrüse", "ohne Muskeln und Schilddrüse", "ohne Schildknorpel und Zungenbein"] },
    { id: "kehlkopf-seite", name: "von der Seite", hinweis: "Die linke Seite, vorn liegt links im Bild.", stufen: ["mit Muskeln und Schilddrüse", "ohne Muskeln und Schilddrüse", "ohne Schildknorpel und Zungenbein"] },
    { id: "kehlkopf-hinten", name: "von hinten", hinweis: HINTEN, stufen: ["mit Muskeln und Schilddrüse", "ohne Muskeln und Schilddrüse", "ohne Schildknorpel und Zungenbein"] },
  ] },
  { id: "herz", name: "Herz", ansichten: [
    { id: "herz-vorn", name: "von vorn", hinweis: `${VORN} Blau heißt sauerstoffarm, rot sauerstoffreich.`, stufen: ["von außen", "nur Kranzgefäße und Aorta", "nur die Klappen"] },
    { id: "herz-hinten", name: "von hinten", hinweis: HINTEN, stufen: ["von außen", "nur Kranzgefäße und Aorta"] },
    { id: "herz-schnitt", name: "aufgeschnitten", hinweis: `${VORN} Das Herz ist in der Mitte durchgeschnitten, die vordere Hälfte fehlt.`, stufen: ["aufgeschnitten"] },
    { id: "herz-klappen", name: "Klappen von oben", hinweis: "Blick von oben auf die vier Klappen, die Vorhöfe und großen Gefäße sind abgenommen. Vorn liegt oben im Bild, die linke Körperseite links.", stufen: ["ohne Vorhöfe"] },
  ] },
  { id: "verdauung", name: "Verdauung", ansichten: [
    { id: "verdauung-vorn", name: "der ganze Weg", hinweis: `${VORN} Vom Mund bis zum After ist der Weg rund sieben Meter lang.`, stufen: ["alles", "ohne Leber und Dünndarm", "ohne Magen und Querdarm"] },
    { id: "mund-seite", name: "Mund und Rachen", hinweis: "Die linke Seite des Kopfes, das Gesicht schaut nach links.", stufen: ["mit Unterkiefer", "ohne Unterkiefer und Zähne"] },
    { id: "oberbauch-vorn", name: "Oberbauch", hinweis: VORN, stufen: ["mit Leber", "ohne Leber", "ohne Magen", "nur Gänge und Zwölffingerdarm"] },
    { id: "leber-hinten", name: "Leber von hinten", hinweis: HINTEN, stufen: ["Rückseite"] },
    { id: "leber-unten", name: "Leber von unten", hinweis: "Blick von unten auf die Leber. Vorn liegt oben im Bild.", stufen: ["Unterseite"] },
    { id: "darm-vorn", name: "Darm", hinweis: VORN, stufen: ["Dünndarm und Dickdarm", "nur der Dickdarm"] },
    { id: "darm-hinten", name: "Dickdarm von hinten", hinweis: HINTEN, stufen: ["Rückseite"] },
  ] },
  { id: "harnwege", name: "Niere und Blase", ansichten: [
    { id: "harnwege-vorn", name: "von vorn", hinweis: VORN, stufen: ["mit Skelett", "ohne Skelett"] },
    { id: "harnwege-hinten", name: "von hinten", hinweis: `${HINTEN} Die Nieren liegen höher, als viele denken: halb unter den untersten Rippen.`, stufen: ["mit Skelett", "ohne Skelett"] },
  ] },
  { id: "druesen", name: "Hormondrüsen", ansichten: [
    { id: "hormone-vorn", name: "Überblick", hinweis: `${VORN} Zwei weitere Hormondrüsen, Hirnanhangdrüse und Zirbeldrüse, findest du beim Gehirn (von innen).`, stufen: ["Hormondrüsen am Rumpf"] },
    { id: "schilddruese-vorn", name: "Schilddrüse vorn", hinweis: VORN, stufen: ["Schilddrüse"] },
    { id: "schilddruese-hinten", name: "Schilddrüse hinten", hinweis: HINTEN, stufen: ["Nebenschilddrüsen"] },
  ] },
  { id: "lymphe", name: "Lymphsystem", ansichten: [
    { id: "lymphe-vorn", name: "Ganzer Körper", hinweis: `${VORN} Gezeigt sind nur wenige Lymphbahnen und Knoten; in Wirklichkeit sind es 600 bis 700 Lymphknoten.`, stufen: ["Lymphsystem"] },
    { id: "lymphe-rumpf", name: "Rumpf", hinweis: `${VORN} Gezeigt sind nur wenige Lymphbahnen und Knoten.`, stufen: ["Lymphsystem"] },
  ] },
  { id: "gehirn", name: "Gehirn", ansichten: [
    { id: "gehirn-links", name: "von links", hinweis: "Die linke Seite, die Stirn liegt links im Bild. Die Lappen sind zur Unterscheidung verschieden getönt, in Wirklichkeit ist die Rinde überall rosagrau.", stufen: ["Hirnrinde", "ohne Hirnrinde", "nur Kerne und Hirnkammern", "ohne Schalenkern und Kleinhirn"] },
    { id: "gehirn-mitte", name: "von innen", hinweis: "Die rechte Hirnhälfte von innen, als wäre das Gehirn in der Mitte geteilt. Die Stirn liegt links im Bild.", stufen: ["Innenseite"] },
    { id: "gehirn-oben", name: "von oben", hinweis: "Blick von oben, die Stirn liegt oben im Bild.", stufen: ["Hirnrinde"] },
    { id: "gehirn-unten", name: "von unten", hinweis: "Blick von unten, die Stirn liegt oben im Bild.", stufen: ["Unterseite"] },
    { id: "gehirn-hirnstamm", name: "Hirnstamm von hinten", hinweis: "Großhirn und Kleinhirn sind abgenommen. Unter der Zirbeldrüse liegen die vier Hügel.", stufen: ["Hirnstamm"] },
  ] },
];

const BILDER: Record<string, () => Promise<{ default: unknown }>> = {
  "rumpf-vorn": () => import("./bilder/rumpf-vorn.json"),
  "rumpf-hinten": () => import("./bilder/rumpf-hinten.json"),
  "atmung-vorn": () => import("./bilder/atmung-vorn.json"),
  "lunge-links-aussen": () => import("./bilder/lunge-links-aussen.json"),
  "lunge-links-innen": () => import("./bilder/lunge-links-innen.json"),
  "lunge-rechts-aussen": () => import("./bilder/lunge-rechts-aussen.json"),
  "lunge-rechts-innen": () => import("./bilder/lunge-rechts-innen.json"),
  "kehlkopf-vorn": () => import("./bilder/kehlkopf-vorn.json"),
  "kehlkopf-hinten": () => import("./bilder/kehlkopf-hinten.json"),
  "kehlkopf-seite": () => import("./bilder/kehlkopf-seite.json"),
  "verdauung-vorn": () => import("./bilder/verdauung-vorn.json"),
  "oberbauch-vorn": () => import("./bilder/oberbauch-vorn.json"),
  "leber-hinten": () => import("./bilder/leber-hinten.json"),
  "leber-unten": () => import("./bilder/leber-unten.json"),
  "darm-vorn": () => import("./bilder/darm-vorn.json"),
  "darm-hinten": () => import("./bilder/darm-hinten.json"),
  "mund-seite": () => import("./bilder/mund-seite.json"),
  "herz-vorn": () => import("./bilder/herz-vorn.json"),
  "herz-hinten": () => import("./bilder/herz-hinten.json"),
  "herz-klappen": () => import("./bilder/herz-klappen.json"),
  "herz-schnitt": () => import("./bilder/herz-schnitt.json"),
  "harnwege-vorn": () => import("./bilder/harnwege-vorn.json"),
  "harnwege-hinten": () => import("./bilder/harnwege-hinten.json"),
  "hormone-vorn": () => import("./bilder/hormone-vorn.json"),
  "schilddruese-vorn": () => import("./bilder/schilddruese-vorn.json"),
  "schilddruese-hinten": () => import("./bilder/schilddruese-hinten.json"),
  "lymphe-vorn": () => import("./bilder/lymphe-vorn.json"),
  "lymphe-rumpf": () => import("./bilder/lymphe-rumpf.json"),
  "gehirn-links": () => import("./bilder/gehirn-links.json"),
  "gehirn-oben": () => import("./bilder/gehirn-oben.json"),
  "gehirn-unten": () => import("./bilder/gehirn-unten.json"),
  "gehirn-mitte": () => import("./bilder/gehirn-mitte.json"),
  "gehirn-hirnstamm": () => import("./bilder/gehirn-hirnstamm.json"),
};

export const ORGAN_SAMMLUNG = sammlung({ gruppen: GRUPPEN, teile: TEILE_ORGANE, wo: WO, bilder: BILDER });
