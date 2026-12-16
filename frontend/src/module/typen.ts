/** Form einer modul.json — die verbindliche Beschreibung steht in modul.schema.json. */
export type Bereich = "aktivitaeten" | "simulationen" | "tools";

export interface Recht {
  teacher: boolean;
  student: boolean;
}

export interface Station {
  config: Record<string, string>;
  hinweis?: string;
  objekt?: string;
  name?: string;
  vorlagenName?: string;
  komponente?: string;
}

export interface Modul {
  slug: string;
  titel: string;
  icon: string;
  bereich: Bereich;
  pfad: string;
  beschreibung?: string;
  farbe?: string;
  reihenfolge?: number;
  faecher?: string[];
  komponente?: string;
  ansicht?: string;
  rechte: { use: Recht; host?: Recht; create?: Recht; upload?: Recht };
  station?: Station;
  /** In der Offline-Datei (standalone/main.tsx) */
  /** Andere Module, deren Code diese Sim absichtlich zeigt */
  braucht?: string[];
  standalone?: boolean;
  standaloneProps?: Record<string, unknown>;
  speicher?: { maxKB: number; basis?: string };
  hilfe?: { title?: string; intro: string; sections: { label: string; text: string }[] };
}
