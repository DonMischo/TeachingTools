/**
 * Alle Szenen der Ruhe-Safari. Neue Szene: Datei daneben anlegen, hier
 * eintragen und für jeden Stil die Bilder in components/ruhesafari/stile/
 * ergänzen. Die Logik bleibt unberührt; ein Test prüft, dass jedes Tier in
 * jedem Stil ein Bild hat.
 */
import type { Szene } from "../typen";
import { SAVANNE } from "./savanne";
import { RIFF } from "./riff";
import { WALD } from "./wald";
import { ARKTIS } from "./arktis";
import { DSCHUNGEL } from "./dschungel";
import { URZEIT } from "./urzeit";
import { FANTASIE } from "./fantasie";
import { SAGEN_SZENEN } from "./sagen";

export const SZENEN: Szene[] = [SAVANNE, RIFF, WALD, ARKTIS, DSCHUNGEL, URZEIT, FANTASIE, ...SAGEN_SZENEN];

export const szeneMit = (id: string): Szene => SZENEN.find(s => s.id === id) ?? SZENEN[0];
