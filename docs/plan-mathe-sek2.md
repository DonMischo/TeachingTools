# Maths for the Oberstufe (Sek II): competences and design

**As of:** 2026-12-29. Three sims for Kl. 11/12: `analysis`, `vektoren`, `stochastik-sek2`.

## 1. Sources

- **Thüringen:** Lehrplan Gymnasium Mathematik 2026, chapter 4 (Qualifikationsphase), in force for 11/12 since school year 2026/27. The editions of 1 and 25 August 2026 were compared word by word: chapter 4 has the same content in both.
- **KMK:** Bildungsstandards Mathematik für die Allgemeine Hochschulreife, 18 October 2012, Leitideen L1 to L5.
- **IQB:** Mathematisch-naturwissenschaftliche Formelsammlung (common Abitur document) for σ-rules, prediction and confidence intervals.

gA = grundlegendes, eA = erhöhtes Anforderungsniveau. Everything in gA is also part of eA.

### What Thüringen leaves out

| Topic | Thüringen 11/12 | Consequence |
|---|---|---|
| Hypothesis tests | not in the plan. KMK offers a choice for eA: estimating an unknown p (B1) or tests (B2). Thüringen lists B1 | not built |
| Quotient rule | not named | not needed; the derivative machine says so and rewrites as a product |
| Distance between skew lines | expressly excluded | not built |
| Matrices | not in the plan (KMK option A1) | not built |
| Conditional probability, Vierfeldertafel | assumed from Kl. 9/10 | link to »Daten und Stochastik« |

## 2. Competences and where they are taught

### Analysis (`analysis`)

| Goal (shortened) | Level | Lesson |
|---|---|---|
| Difference quotient as mean rate of change and slope of the secant | gA | 1 Änderungsrate |
| Limits; derivative as local rate and slope of the tangent | gA | 2 Ableitung |
| Derivative as best linear approximation | eA | 2 Ableitung, »Lupe« |
| Graph of f ↔ graph of f′, both ways | gA | 3 f und f′, game Ableitungs-Pilot, game Paare |
| Sum, power, factor, constant and product rule | gA | 4 Regeln |
| Chain rule, ln | eA | 4 Regeln |
| e-function, discovery of e; ln as its inverse (eA) | gA/eA | 5 Die Zahl e |
| Extrema, inflection and saddle points; influence of a parameter (gA), families (eA) | gA/eA | 6 Extrem- und Wendepunkte |
| Tangents, functions from given properties, optimisation; normals (eA) | gA/eA | 7 Anwenden |
| Definite integral as balance of areas | gA | 8 Integral |
| Antiderivatives, fundamental theorem, integral function | gA/eA | 9 Hauptsatz |
| Enclosed areas; stock from rate and starting value | gA | 10 Flächen und Bestand, game Staudamm |
| Volume of solids of revolution | eA | 11 Rotationskörper |

### Analytic geometry (`vektoren`)

| Goal (shortened) | Level | Lesson |
|---|---|---|
| Points, lines, solids in 3D coordinates | gA | 1 Punkte im Raum |
| Vectors: add, subtract, multiply, length | gA | 2 Vektoren, game Drohnenkurier |
| Linear dependence of two or three vectors | gA | 3 Abhängig oder nicht? |
| Dot product and angle | gA | 4 Skalarprodukt |
| Cross product as normal vector | gA | 5 Vektorprodukt |
| Lines; point on a line; families (eA) | gA/eA | 6 Geraden |
| Two lines: position, intersection, angle | gA | 7 Lage zweier Geraden, game Fluglotse |
| Planes: parametric and coordinate form, point in plane | gA | 8 Ebenen |
| Line and plane against coordinate planes (gA), in general and plane–plane (eA) | gA/eA | 9 Schnitte und Winkel, game Spiegellaser |
| Distances between points, lines and planes | eA | 10 Abstände |

### Stochastics (`stochastik-sek2`)

| Goal (shortened) | Level | Lesson |
|---|---|---|
| Bernoulli chains, conditions and limits of the model | gA | 1 Bernoulli-Kette |
| Binomial coefficients and what they count | gA | 2 Wege zählen |
| Bernoulli's formula | gA | 3 Formel von Bernoulli |
| Binomial distribution: calculate, draw, interpret | gA | 4 Binomialverteilung |
| Expected value and standard deviation | gA | 5 μ und σ |
| σ-rules, prediction interval | eA | 6 Prognose, game Intervall-Angler |
| 1/√n law, funnel diagram | eA | 7 Wurzeltrichter |
| Confidence interval, ellipse, sample size | eA | 8 Konfidenz, game Würfel-Detektiv |
| Normal distribution, density | eA | 9 Glockenkurve |

**Confidence interval:** the bounds are the solutions for p of |h − p| = c·√(p(1−p)/n), as in the IQB document. The common shortcut h ± c·√(h(1−h)/n) is only named as an approximation.

## 3. From zero to hero

- Every lesson: something to move, one sentence to remember, then a **check** in three levels. Solving level n at the first try without help gives star n.
- Stars add up to a rank from »Zero« to »Hero«. With gA selected, eA lessons don't count. A game adds one star at its target score.
- Tasks are rolled from a seed. Tests recompute the answers independently.

## 4. Games: the maths is the controller

| Game | What you do | What it trains |
|---|---|---|
| ✈️ Ableitungs-Pilot | Your stick is f′. Fly through the rings on f; level 3: the stick is f″ | f ↔ f′ ↔ f″ |
| 🌊 Staudamm | Only the inflow rate is visible. Shut the gate when the lake holds exactly the ordered amount | integral as stock, negative rate |
| 🃏 Paare | 60 seconds: which graph is the derivative? | reading graphs |
| 🚁 Drohnenkurier | Combine three engine vectors to reach the parcels between the towers | linear combination |
| 🔦 Spiegellaser | Give a direction so that the beam hits the target by way of a mirror plane | line, plane, reflection |
| 🗼 Fluglotse | Two flight paths: crossing, skew or parallel, and do they really collide? | position of lines, meaning of the parameter |
| 🎰 Galton-Wette | Bet chips on the slots before 200 balls fall | shape of B(n; p) |
| 🎣 Intervall-Angler | Cast the narrowest net that still holds the catch | prediction interval |
| 🕵️ Würfel-Detektiv | Every further pack of rolls costs a point: is the die loaded? | sample size, confidence interval |

## 5. How it is built

- Shared by all three: `lib/bausteine/oberstufe/` (terms with symbolic derivative, tasks, 3D geometry) and `components/bausteine/oberstufe/` (lesson path, check, 2D sheet, 3D space).
- ∫ and f′ come from »Rechenzeichen« (`components/rechenzeichen/Analysis.tsx`), extended by optional props; the manifest names it under `braucht`.
- Without WebGL the 3D space is drawn as SVG.

## 6. Open

- The curriculum file has no cards for Kl. 11/12, so there is nothing to link yet.
- The games' target scores are set by reasoning and simulated play, not by watching students.
