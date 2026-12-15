/** Zettelbombe: Typen der Vorlage und der Live-Nachrichten (Spiegel von api/zettelbombe_*.py). */

export interface Paar { id: string; frage: string; antwort: string }

/** Die JSON-Vorlage: ein Satz aus Frage-Antwort-Paaren (Import, Export, Editor). */
export interface Satz {
  version: 1;
  titel: string;
  fach?: string;
  paare: Paar[];
}

export type Phase = "lobby" | "wickeln" | "frage" | "vorlesen" | "ende";
export type PaarStatus = "offen" | "geloest" | "uebersprungen";
export type Person = { key: string; name: string };

export interface Stats {
  gemeldet: number;
  richtig: number;
  falsch: number;
  flags: number;
  fehlflags: number;
  karte: boolean;
  geloest: boolean;
}

export interface Stand {
  phase: Phase;
  satz: { titel: string; anzahl: number; fach?: string | null } | null;
  wartende: number;
  gesamt: number;
  geloest: number;
  uebersprungen: number;
  nr: number | null;
  frage: string | null;
  sprecher: Person | null;
  antwort: string | null;
  wickler: Person | null;
  meldungen: Person[];
  ich: {
    karte: string | null;
    kartenStatus: PaarStatus | null;
    gemeldet: boolean;
    gesperrt: boolean;
    sprecher: boolean;
    darfWickeln: boolean;
    darfFlaggen: boolean;
    darfMelden: boolean;
    dabei: boolean;
  };
  /** nur für die Lehrkraft */
  leiter?: {
    passt: boolean | null;
    loesung: string | null;
    flagAufheben: boolean;
    fragen: { id: string; frage: string; antwort: string; status: PaarStatus; von: Person | null }[];
  };
  leute?: { key: string; name: string; da: boolean; stats: Stats | null; karte: string | null }[];
}
