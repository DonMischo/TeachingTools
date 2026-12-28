# Plan: »Säuren und Basen« (slug `saeuren`)

**Written:** 2026-12-25. Number 4 in [lehrplan-offene-themen.md](lehrplan-offene-themen.md).

## 1. What it covers

Regelschule plan Chemie 2026, PDF pages 27 to 29 (Kl. 8: acids, bases, neutralisation) and 35 to 37 (Kl. 10: ethanoic acid, ammonia, proton transfer, reaction with metals). The new plan reaches Kl. 8 in 2027/28 and Kl. 10 in 2029/30; I didn't compare the older plan that applies there until then.

| Sheet | Content | Goal in the plan |
|---|---|---|
| 🍋 Was ist sauer? | 16 everyday liquids, six indicators, narrow down an unknown sample | colours of indicators, use, rules for handling |
| 🔟 Zehnmal mehr | the cube of solution that holds exactly one H⁺, dilution series | pH value |
| 🔬 Teilchen | what dissolves into ions, what conducts, move protons by hand | Arrhenius, conductivity, proton transfer |
| ⚗️ Versuche | predict, watch, explain: metal, lime, sulfur, calcium, dilution, white smoke, ammonium test | reactions of acids, formation of acid and basic solutions, detection of ammonium |
| 💧 Tropfen für Tropfen | titration bench: colour streaks, magnifier, curve, unknown concentration | neutralisation with an indicator, simple stoichiometry |
| 🧩 Formeln | pair H⁺ with OH⁻ until nothing is left, names of acids and their ions | formulas, word and ion equations |
| 🌫️ Das blinde Becken | game: neutralise a covered tank by indicator colours only; in class everyone has one indicator | meaning of neutralisation |

Not covered: Haber-Bosch, making ethanoic acid by fermentation, salts beyond neutralisation.

## 2. Decisions

- **The pH is calculated**, not stored: charge balance over all dissolved substances (`lib/saeuren/loesung.ts`), tested against textbook values. Dilute solutions at 25 °C, no activities.
- **Streaks in the flask are real:** every cell of a grid knows its share of titrant and gets its own pH and colour (`mischung.ts`).
- **One particle in the magnifier stands for a fixed amount** (`teilchenwelt.ts`). So what is left over is always right. Water is only hinted at.
- **H₃O⁺ and H⁺:** pictures show H₃O⁺, equations in Kl. 8 use H⁺ as the plan does. The legend says so once.
- **Colours always have a name in text**, for people who can't tell them apart.
- **The tank contains hard water**, whose hydrogen carbonate buffers. Without it nobody could hit the window by hand; the case »Weiches Wasser« shows exactly that.

## 3. Rules for everyone who builds here

- One lab for all sheets: `stil.ts` (colours), `Glas.tsx` (vessels, table), `Lupe.tsx` (particles), `useTakt.ts` (animation clock, `?takt` for checking).
- Calculation belongs in `lib/saeuren/` with a test, not in the component.
- Sheets get `BlattProps` and report through `useSimMelden()` with the ids in `lib/saeuren/sitzung.ts`.

## 4. Live game

Room `/api/saeuren/{code}/ws` on top of `api/live_raum.py`. Everyone gets a fixed seat, and the device derives the indicator from it. The pump passes round the seats: whoever has it adds acid or base. The valve opens on a majority vote. The server only keeps the list of events and knows no pH; every device calculates the same tank. It accepts case ids, fixed doses and yes votes, no free text.
