# Plan: curriculum gaps, one new activity, one new game, sim review

**Written:** 2026-12-23. **Status:** the defects in section 6 and the links in appendix A are fixed (2026-12-23). Sections 6 and 7 describe the state before that. »Lebende Tabelle« step 1 is being built, »Tarnung« follows.

## 1. Short version

- **Biggest gaps:** spreadsheets and databases (MBI 7/8), biology beyond photosynthesis, acids and bases, Moon/seasons/climate, and history and civics. Biology, history, German and music each appear on only 2 of 66 sims; maths appears on 29.
- **Activity to build:** *Lebende Tabelle*. Every phone becomes one cell of a spreadsheet, and the class sees formulas ripple through the room (section 4).
- **Game to build:** *Tarnung – ihr seid die Auslese*. The class hunts camouflaged moths, and the survivors breed. I simulated the rules, and the effect shows within 8 generations (section 5).
- **Existing sims:** 8 defects confirmed in the code and 1 suspected, most of them small (section 6).
- **Quick win:** 35 curriculum goals are already covered, fully or partly, by sims that nobody linked (appendix A).

## 2. How I compared, and what that leaves out

| Source | What I did |
|---|---|
| Maths, MBI, physics | Used the goal catalogues in `frontend/public/curriculum/`, then checked goals without a link against the code, because "no link" does not mean "no sim" |
| Biology, chemistry, history, civics, WRT, MNT, geography, music, art, ethics, German, English | Read the Thüringen Regelschule plans as PDF. Page numbers below are PDF pages of those plans |
| Existing sims | Read the code. **Nothing was run or clicked in a browser** |

Limits:

- Maths counts refer to the 2026 plan; the older maths plans are mapped onto it in the catalogue.
- For the 12 PDF subjects I read only the Regelschule plans, not Gymnasium.
- The new 2026 plans generally start with Kl. 7 in 2026/27 and reach Kl. 8 in 2027/28, Kl. 9 in 2028/29 and Kl. 10 in 2029/30. Until then the older plans apply to the upper classes. I did not compare those. So evolution in Kl. 10 comes from a plan that applies there only from 2029/30. I assume the current plan has it too, so please check before building.
- Civics 9/10 has only headings in the new plan. The new geography plan starts in 2027/28, so I used the 2012 one.

## 3. Gaps worth filling

> Newer and complete: [lehrplan-offene-themen.md](lehrplan-offene-themen.md) (2026-12-24).

A topic is on this list only if watching or trying helps clearly more than a textbook does. Order = my recommendation.

| # | Topic and place in the plan | Activity | Game |
|---|---|---|---|
| 1 | **Spreadsheets, databases** – MBI 78-daten-01 to 07 and 08, 09, 12 to 14; WRT p. 17, 21 | *Lebende Tabelle* (section 4) | *Die tote Zelle*: find the typed-in number that no longer recalculates. Later *Akte Schulfest*: solve a case by combining database filters |
| 2 | **Evolution, genetics** – Bio p. 28, 32, 34 | Cross moths, predict the offspring | *Tarnung* (section 5) |
| 3 | **Living together, rules** – Sozialkunde 7/8 p. 17. The plan asks for a simulation such as "Inselspiel, Dorfgründung" | *Insel ohne Regeln*: a shared fish stock on all phones. The class writes laws from blocks and votes, and the engine applies them **literally** | *Gesetzeslücke*: one team writes a law, the others look for the legal way around it |
| 4 | **Moon phases, eclipses, seasons** – physics 78-astro-05 to 13; Geografie p. 11 | *Das Zimmer ist das All*: the projector is the Sun, each pupil is Earth and the phone is their Moon | *Finsternis-Regie*: tilt and turn the orbit until an eclipse happens, and find out why it doesn't every month |
| 5 | **Acids, bases, neutralisation** – Chemie p. 27 to 29 | *Tropfen für Tropfen*: a burette with a particle view. Each pH step is visibly ten times more | *Das blinde Becken*: the class neutralises one tank, but each pupil sees only their own indicator |
| 6 | **Body systems and control loops** – Bio p. 25, 26 | Keep blood sugar steady by hand, then let the control loop take over | *Körper-Crew*: five phones are five organs of one athlete. Each sees only its own readings, so they have to talk |
| 7 | **Radiation balance, tipping points** – physics GY 910-astro-18 to 23, RS 910-wellen-15 to 20 | *Thermostat Erde*: set albedo and greenhouse gases, read the balance | *Schneeball*: tip the Earth into ice, then try to get back. The way back is much longer |
| 8 | **Spreading** – Bio p. 26 (immunity), maths Kl. 9/10 (exponential, logarithm), MBI 9/10 (opinion forming) | *Flüsterfieber*: an invented rumour or illness jumps from phone to phone. The curve grows live | Place five vaccine doses in the network so that the chain breaks |
| 9 | **Divisors and primes** – maths 56-zahl-06, 07, 13 | Lay each number as a rectangle. Primes refuse | *Zikaden*: choose a life cycle in years so that predators rarely meet you (kgV). The biological explanation is disputed, and the sim should say so |
| 10 | **Weimar Republic, elections** – Geschichte p. 25, 26 | *Reichstag-Baukasten*: form majorities, switch a 5 % hurdle on and off. Labelled as a model | *Sechs Minuten Regierung*: keep a coalition alive. The extremist parties are run by the system, and nobody plays them |
| 11 | **Market and price** – WRT p. 17 | *Apfelbörse*: buyers and sellers with secret limits trade live, and the price settles by itself | Bring in a price cap and predict who goes home empty-handed |
| 12 | **Perspective** – Kunst p. 20, 21 | Turn the camera until loose fragments snap into one picture | Build such an illusion for another team |

Smaller ideas:

- German: *Satz-Mobile*, where sentence parts hang on a mobile and moving them shows what still works (p. 24, 55).
- Music: *Intervall-Fahrstuhl* and a blues scheme to play together (p. 22, 28).
- Ethics: the class writes **one** rule that must then decide eight dilemmas (p. 15, 22).

Two cautions:

- *Flüsterfieber* should use an invented illness.
- *Weimar* needs your judgement as a teacher before anything is built.

## 4. Activity plan: »Lebende Tabelle« (slug `tabelle`)

**Aim:** pupils understand that a cell shows a *result*, that formulas depend on each other, and what copying does to references. These ideas stay invisible in Excel.

### Lesson flow (45 minutes)

1. **Join (5 min).** Each phone becomes a cell and shows its address in large type, for example **C4**. The projector shows the empty grid. 24 pupils give 4 × 6.
2. **Values (5 min).** Row 1 enters numbers from everyday life, for example minutes on the phone yesterday, invented if preferred. The other rows wait.
3. **First formula (10 min).** C4 builds `=SUMME(A1:C1)` from chips. The referenced phones light up. When A1 changes, the change **ripples** through the room as a wave, one level at a time.
4. **Copying (10 min).** The teacher copies a formula downwards. Arrows drift along with it. A `$` drops an anchor, and that arrow stays put.
5. **Accident (5 min).** Two cells refer to each other. Both phones blink at each other: a circular reference.
6. **Transfer (10 min).** Everyone continues alone in a small sheet with a case (Taschengeld, Klassenkasse, Notenschnitt).

### Sheets

| Sheet | Content |
|---|---|
| Zelle sein | the live part above |
| Tabellenblatt | small sheet for one person, with fill handle and visible reference arrows |
| Fälle | tasks. The checker **changes the inputs** and tests whether the table still works, so a typed-in result does not pass |
| Diagramm | the same data in four chart types, choose the suitable one and give a reason |
| Die tote Zelle | the game |

**Game »Die tote Zelle«:** in a full table, someone replaced one formula with a plain number. Pupils may change inputs and watch where the wave stops. Fewer probes give more points. Later levels: wrong SUMME range, missing `$`, two faults that cancel each other out.

### Technique

- `lib/tabelle/`: formulas (SUMME, MITTELWERT, MIN, MAX, ANZAHL, WENN, decimal comma, `;`), dependency graph with cycle detection, shifting references, checking, cases. All pure functions with vitest.
- Live part: `api/routers/tabelle_live.py` on top of `api/live_raum.py`. The projector calculates, the server only relays.
- **No free text.** Formulas are built from chips, and the server accepts only cell addresses, function names and numbers. This follows `physik_live.py`.
- If a phone drops out, its cell turns grey and keeps its value. More pupils than cells: two share one. Fewer: the system fills the rest.
- UI from `docs/styleguide.md`: SimKopf, ToolSessionBar, SitzungAnsicht. Keyboard operation and a Lexi tour from the start.

### Steps

| Step | Result | Check |
|---|---|---|
| 1 | Engine, Tabellenblatt, three cases, usable alone | vitest for formulas, cycles, shifting. One case solved in the browser |
| 2 | Live part | pytest for the room, then 6 browser tabs, one of them dropping out |
| 3 | Game and chart sheet | every level is solvable, tested by script |
| 4 | Separate sim `datenbank` | own plan |

Step 1 starts with `npm run neu-sim tabelle`. Every step updates `README.md` and `features.yml`.

**Main risk:** a cell with nothing to do is boring. So the wave has to pass every phone within the first minutes, and roles rotate at every step.

## 5. Game plan: »Tarnung – ihr seid die Auslese« (slug `auslese`)

**Aim:** get rid of "the animals adapt because they want to". The class *is* natural selection and notices it only at the end.

There is a real model for this: Bond and Kamil let blue jays hunt digital moths on a screen. The moths became harder to find and more varied (Nature 2002).

### Flow

1. **Prediction.** "What will the moths look like after 8 generations?" Everyone commits before the start.
2. **Hunt.** Moths sit on bark for a short time. Tap them before they vanish. Wild tapping locks the screen briefly.
3. **Breeding.** The half that was found least has offspring, with recombination and a few mutations.
4. **Next generation**, 8 times. The catch curve falls, and the class thinks it is getting worse.
5. **Reveal.** Generation 0 and generation 8 side by side on the same bark. Next to it a control population whose survivors were drawn at random: it hasn't changed.
6. **Isolation.** The two halves of the class hunted on different bark. Now they swap. The foreign moths stick out at once.

### What the simulation shows

150 runs per row, with my own assumed curve for how easily a moth is spotted. Real pupils may differ.

| Set-up | Chance of being found, start → end | Drop of 40 % or more |
|---|---|---|
| 24 moths, 6 looks each, 8 generations | 0.67 → 0.28 | 95 % of runs |
| Survivors drawn at random (control) | 0.66 → 0.70 | 1 % |
| Half a class per habitat, 16 moths | → 0.34 | 77 % |
| Small group of 10 | → 0.32 | 85 % |
| Alone, 12 moths, 2 looks | → 0.40 | 51 % |
| Alone, 12 moths, 4 looks | 0.66 → 0.31 | 80 % |
| Mutation far too high (0.25) | → 0.46 | 20 % |
| **All moths identical, no mutation** | 0.60 → 0.60 | 0 % |
| All moths identical, mutation 0.08 | 0.60 → 0.53 | 5 % |

What follows for the design:

- 24 moths, 6 looks per moth, 8 generations, mutation about 0.08.
- The game hands out about 6 looks per moth **whatever the class size**. That is 144 looks per generation: 6 per pupil with 24 pupils, 12 with 12.
- Playing alone needs 4 looks per moth, not 2.
- The identical moths make an excellent second round: **without variation, selection has nothing to work on.**
- After swapping habitats, moths are found with 0.33 at home and 0.90 abroad; hybrids are at 0.61.
- An unfavourable recessive allele is still there in 70 % of runs, a dominant one in only 4 %. That leads straight to Mendel (p. 28, 32).

### Technique

- Genome: 5 additive genes for colour and size, 1 gene with a dominant and a recessive pattern. Everything in `lib/auslese/`, with a seeded random generator, so that runs can be repeated.
- The projector does the breeding. The server relays and keeps the last state.
- **Colour vision:** contrast must come from brightness and pattern as well as hue. The sim never shows who finds fewer moths; the class sees only totals.

### Steps

| Step | Result | Check |
|---|---|---|
| 1 | Breeding in `lib/auslese/`, playable alone | vitest repeats the table above with fixed seeds |
| 2 | Live hunt for the class | pytest, then 6 tabs over 8 generations |
| 3 | Control, two habitats, crossing | the swap effect shows up in the test |
| 4 | Dashboard, Lexi tour, TaskCrawler station | styleguide checklist |

Step 1 starts with `npm run neu-sim auslese`. Every step updates `README.md` and `features.yml`.

**Main risk:** my spotting curve is a guess. After step 1, try it with a handful of people and adjust size and display time.

## 6. Existing sims

### Defects I read in the code myself

| Where | Problem |
|---|---|
| Schriftlich rechnen, Fehlerdetektiv (`Schriftlich.tsx:130`) | Accepts only the rightmost wrong digit. With 52 − 28 = 36 (correct: 24), tapping the equally wrong tens digit counts as a mistake. In 20,000 generated three-digit subtractions, 89 % had more than one wrong digit; additions 6 % |
| Brüche (`lib/brueche.ts:217`) | 2/3 is shown as 66,6 % and 1/6 as 16,6 %. Rounded, they are 66,7 % and 16,7 % |
| Ähnlichkeit (`lib/aehnlichkeit.ts:38`, `Aehnlich.tsx:56`) | With sides 4, 3, 5 it says "Ähnlich mit k = 1" next to the ratios 1,33 / 0,75 / 1 |
| Curriculum page | Two MBI goals (56-gest-06, 09) also link to `binaerrechner`, which no longer exists as a sim. The click ends in an error message |
| Digitale Bilder (`Codieren.tsx:54`, `Zoom.tsx:96`) | Painting by swiping and moving the zoomed picture work only with a mouse, not with a finger |
| Elemon help text (`elemon/modul.json`) | Promises ads and paid offers that the standalone version doesn't have |
| Physics catalogue (`lib/physik/lehrplan.ts:56`) | Claims image formation by lenses, but no task covers it |
| Abakus (`Abakus.tsx:165`) | Help says "schieben", but beads react only to clicks, and there is no keyboard control |
| Vierecke, fence and tiles (`Vierecke.tsx:117`) | Swiping probably fails on phones. **Needs a test on a device** |

### Weak spots that need content, not repairs

- **Maths practice says "wrong", not why.** Five geometry sims share one task sheet, so one improvement there reaches all five.
- **No maths sim has a live room**, although maths is by far the largest group.
- **Sandboxes without a goal:** Diagramme, WFC, WonderVFX, SynthForge, Erosion, Vulkane, Wilson-Zyklus. (Taken partly from the subagents' review, see appendix B.)
- **Größen** has no practice at all. In **Gleichungssysteme** pupils never set up their own equations. **Code-Abenteuer** has no variables.

### More inventive additions to what exists

| Sim | Idea |
|---|---|
| **Leviathan** | Elections are a dice roll today. Let the class vote with Erst- and Zweitstimme, 5 % hurdle, seats and coalition |
| **Stromkreise** | *Sabotage*: one pupil hides a fault, the others find it with as few measurements as possible |
| **Stochastik** | *Lügen-Statistik*: make a true data set look as misleading as possible, then expose the others' charts |
| **Küstendynamik** | *Küstenrat*: municipalities share one budget. Your groyne costs the neighbour their beach |
| **KI-Werkstatt** | *Vergiftetes Korpus*: slip in a few sentences and see what the model repeats |
| **Suchwerkstatt** | *SEO-Krieg*: teams push their page upwards until the results are useless |
| **Stellenwerttafeln** | *Menschlicher Zähler*: eight pupils are eight bits and count together |
| **Körper** | *Blind-Architekt*: one describes a solid, the other builds it unseen |
| **Strahlensätze** | *Schulhof-Peilung*: measure the real school building with phone and stick |
| **SynthForge** | *Klang-Forensik*: rebuild a given sound by ear |
| **Fraktales Wachstum** | *Rezept raten*: which settings made this crystal? |
| **Elemon** | *Lootbox-Werkstatt*: design a fair-looking, unfair box and calculate its expected value |

**My pick from this table:** the Leviathan election. The sim, the parties and the session are already there, and it also covers part of the civics gap.

## 7. Other weaknesses

- **Curriculum links are out of date.** Brüche, Gleichungssysteme, Ähnlichkeit, Zahlenbereiche, Strahlensätze, Suchwerkstatt and Schreibwerkstatt are newer than their catalogues and are linked nowhere. 20 of 52 open maths goals and 12 of 61 open MBI goals could be linked today (appendix A).
- **Nothing guards those links.** A small test ("every linked sim exists") would have caught `binaerrechner`.
- **Physics links look better than they are.** They are set per chapter, so a goal can count as covered without a task for it.
- **12 sims have no TaskCrawler station:** aehnlichkeit, brueche, leben, lgs, physik, pixel, schriftlich, spielalgo, stillepost, strahlensaetze, verkehr, zahlenbereiche.
- **Security** has its own report, so I didn't repeat it here.

## 8. Suggested order

1. Fix the defects, link the existing sims, add the link test. Small, and it helps at once.
2. *Lebende Tabelle*, steps 1 and 2. It covers seven MBI goals that have nothing today.
3. *Tarnung*, step 1, then try it with a few people before building the live part.
4. *Insel ohne Regeln*. The Kl. 7 plan that asks for it already applies this school year, so move it to the front if you teach civics.
5. The Leviathan election.

Delegation when building: fixed specs and tests to cheaper models, the rules of the game and the final review in the main session.

## Appendix A: goals that existing sims already cover

Linked on 2026-12-23 by `frontend/scripts/lehrplan-links.mjs`. New sims get a line there.

| Sim | Goals |
|---|---|
| `brueche` | 56-zahl-17, 18, 19, 21, 26 |
| `zahlenbereiche` | 56-zahl-20; 78-zahl-01, 34, 35 |
| `quadratisch` | 78-zahl-27, 28; 910-fkt-04 |
| `lgs` | 910-zahl-03 |
| `aehnlichkeit` | 56-gr-04; 910-geo-01, 03 to 06 |
| `strahlensaetze` | 910-geo-05, 06 |
| `koerper` | 910-geo-07 |
| `suche` | MBI 56-info-01 to 06; 78-info-01 (partly) |
| `markieren` | MBI 56-info-07; 56-gest-02 |
| `schreibwerkstatt` | MBI 56-gest-03 |
| `pixel`, `bildformate` | MBI 56-gest-10 |
| `klikk` | MBI 910-ges-10. Not `elemon`: the standalone version has no ads or purchases |
| `sonnensystem` | physics 78-astro-06 to 13 (Moon, eclipses, seasons; since 2026-12-25), 17, 18; 910-astro-02 (Kepler). Not 78-astro-16 and 19: origin of the solar system and the role of small bodies are missing |

**Dead link `binaerrechner`:** remove it from 56-gest-06, which already links `stellenwert`. Replace it with `stellenwert` in 56-gest-09.

## Appendix B: weaknesses reported by the review, not rechecked

These come from subagents that read the code. Check each one before acting on it.

| Kind | Reported for |
|---|---|
| Says wrong, but not why | brueche, groessen, aehnlichkeit, uebung, pse (Rallye), sonnensystem (tasks), pcbau (Erkennen) |
| Shared geometry sheet (`bausteine/geometrie/Aufgabenblatt.tsx`) | no levels, only ✔/✘. Affects dreiecke, geometrie, koerper, kreis, vierecke |
| No keyboard control | dragging in strahlensaetze, dreiecke, geometrie (Lage); rows in schichten; list in synthforge |
| No tasks or no answer check | stromkreis, stroemung (Leitfrage), atommodelle, strukturformeln, dla |
| No goal or way to win | kueste (shows costs, but has no budget), vulkan, erosion, wfc, wondervfx, synthforge, diagramme |
| Quiz | wilson: random and without an end. erdaufbau: works only with WebGL |
| Narrow content | nachbarzahlen: only successors, 1 to 99. lgs Tarif-Check: only 5 fixed offers. rechenzeichen: only counts what was viewed |
| Operation | atommodelle: deleting needs a double-click or Shift. stromkreis: zoom only by wheel. hoellenpost: the devil's task can be solved by trial and error |

**Sims without a game, according to their help text (13):** abacus, diagramme, dla, gleichungswaage, nachbarzahlen, physik, rechenregeln, rechenzeichen, strahlensaetze, strukturformeln, suche, uhrzeit, wfc.

**Only skimmed:** quadratisch, kreis, koerper, trigonometrie, stochastik.

## Sources

- Thüringen curricula: [Regelschule](https://www.schulportal-thueringen.de/lehrplaene/regelschule), [Gymnasium](https://www.schulportal-thueringen.de/lehrplaene/gymnasium)
- Bond & Kamil 2002, Nature 415: [abstract](https://ideas.repec.org/a/nat/nature/v415y2002i6872d10.1038_415609a.html), [2006 follow-up](https://pmc.ncbi.nlm.nih.gov/articles/PMC1413896)
- Classroom double auction (for *Apfelbörse*): [introduction](https://web.stanford.edu/~niederle/doubleauction.pdf), [limits in teaching](https://www.colorado.edu/economics/sites/default/files/attached-files/wp07-07.pdf)
