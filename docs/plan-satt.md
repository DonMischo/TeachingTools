# SATT: design

**As of:** 2026-12-28. Topic 5 in [lehrplan-offene-themen.md](lehrplan-offene-themen.md): food web, energy flow, material cycle, predator and prey, competition, tolerance (Biologie Regelschule p. 17, 30, 31, Kl. 9).

The class is a forest. Every phone is one group of plants or animals in it. You have to eat to live, but if everyone eats too well, everyone starves.

## 1. What the class should take away

1. Predators and prey swing, and the predators' curve follows the prey's with a delay.
2. Most of the energy is lost at every step of the food chain. That is why there are few predators.
3. Nothing disappears: what dies becomes litter, fungi turn it into nutrients, plants grow from them.
4. Taking out one species changes others that never touched it.
5. A drought hits every species differently.

The class causes each effect before anyone names it.

## 2. The forest

| Level | Species | Eats |
|---|---|---|
| Plants | Gras, Brombeere, Buche | light, water, nutrients |
| Plant-eaters | Maus | Gras, Buche |
| | Hase | Gras, Brombeere |
| | Reh | Brombeere, Buche |
| Predators | Fuchs | Maus, Hase |
| | Luchs | Reh, Hase |
| Decomposer | Pilz | everything dead |

Every plant-eater shares each of its foods with exactly one other species. That is the competition.

## 3. One year

Pitched as a season, now a **year**: stocks this large don't change that much in a season. A year lasts up to 20 seconds and ends early once all active players have chosen. Then the print takes about five seconds. A round has 16 years, about six minutes.

Everyone has exactly three choices, so one screen fits all roles.

| Role | 1 | 2 | 3 |
|---|---|---|---|
| Plant | **Wachsen**: fastest, but edible | **Wehren**: thorns and bitter leaves, slower | **Wurzeln**: store underground, nobody can eat it |
| Plant-eater | **Verstecken**: hardly seen, hardly fed | **Knabbern** | **Vollfressen**: most food, most visible |
| Predator | **Ruhen** | **Jagen** | **Viel jagen** |
| Pilz | nutrients to **Gras** | to **Brombeere** | to **Buche** |

Animals can also set which of their two foods they go for first.

**What a phone knows:** its own stock (100 = start), how much of its food is there, how much was taken from it. It never says by whom. The projector shows the forest, never who chose what.

**Nobody is out.** Under 12 % of its start, a group dies and its player becomes a fungus. After two years it returns to a species that would find enough food there.

**No choice made:** the computer plays that group with moderation. It also plays empty species in small groups. So four people are enough, and nobody can spoil a round by doing nothing. A lone glutton does well for itself, which is the point (section 5).

## 4. The four rounds

| Round | What happens |
|---|---|
| **Wald** | 16 years, no explanation |
| **Rückblick** (after every round) | The curves of all species, one above the other. A slider prints any year again. Food web with the real flows, energy per level. After a bet, the twin forest (section 5) as pale lines |
| **Eine Art fehlt** | After year 4 one species disappears. Everyone bets which other species suffers most; the Rückblick shows the answer |
| **Dürre** | Dry from year 5 to 10. Same bet. Buche suffers most, Gras least |

## 5. The numbers, and how they were found

The rules are in `api/satt_wald.py`. They were searched for with simulated players against fixed targets, 24 players, 16 years:

| Everyone plays | Species that disappear at some point | What it looks like |
|---|---|---|
| moderately | 0 | small swings, stable |
| like people (mixed, some hiding, some gorging) | 0.75 | plant-eaters fall, predators peak two to four years later |
| greedily | 3 | plants bare in year 4, plant-eaters gone in year 5, predators starve until year 9, then all of it again |
| at random | 1.5 | lively, no clear pattern |

Removing a species, stock six years later: without Maus the Fuchs keeps 21 %, without Reh the Luchs keeps 18 %, without Gras the Maus keeps 14 %.

**The bet needs a control.** Comparing a species with its own stock before the drought blamed the drought for swings that were coming anyway (in one test round, the hares). So from year 4 the server also runs a twin forest: same choices, no intervention. The answer is the species that lost most against its twin, over six years. In 30 simulated rounds each: Dürre → Buche 30, without Maus → Fuchs 27, without Reh → Luchs 27, without Gras → Maus 27. Without Hase, Fuchs or Luchs the answer varies, and it is often a plant.

One glutton among moderate players ends at about three times the stock of its neighbours. If all do it, all lose.

"Like people" is my guess at human play. **Only a real class can confirm it.**

Conservation is tested: living things, litter and nutrients always add up to the same total.

## 6. Style: a linocut that is printed again every year

Nobody is dark, 3D and glowing. SATT is the opposite: **paper, ink and knife.** The projector shows one large linocut of the forest. At the end of each year a roller moves across it and prints the next one. A bright print also reads well in a classroom that can't be darkened.

**The idea that carries it: one ink per level of the food chain.**

| Ink | Level |
|---|---|
| Teal | plants |
| Black | plant-eaters |
| Vermilion | predators, and the sun |
| bare paper | fungi, and whatever is missing |

- **Missing means unprinted.** When a species disappears, its silhouette stays in the picture as a white hole in the ink. Nobody has to say what is gone.
- **The state sets the mood, not a season.** A lush forest is dense teal. An overgrazed one is almost empty paper with stumps. In a drought the sun grows and the paper yellows.
- **Real printing marks:** plates slightly out of register, ink that covers unevenly, paper fibre, tones made of carved lines instead of grey, stray ridges where the knife missed.
- **Stop motion.** Things move in steps, three per second. That looks cut by hand and spares a school PC.
- **Type** is heavy and set like wood type, large numbers, few words.
- **The phone is a small print of the same series:** your species, large, with as many animals as your stock allows. Buttons look like printing blocks.
- **The curves are printed too,** in the same three inks, each line labelled directly.

**How it is made:** drawing code paints three plates into the red, green and blue channel of one canvas. A single WebGL shader prints them: ink, carving, paper, roller. No three.js, no image files. Without WebGL the same plates are coloured in 2D.

**Fixed rules:** no flashing above three per second; species differ in shape, never only in colour; with reduced motion there is no roller and no stepping.

## 7. Wiring

- Session tool `satt`, slug in `frontend/src/module/satt/modul.json`, code and guest access as for every sim.
- Room in memory, `/api/satt/{code}/ws` (`api/routers/satt.py`), same layer as Nobody (`api/live_raum.py`). No free text, no names on the projector.
- Phones send: `wahl`, `lieber`, `wette`. The teacher sends: `start` (with round), `weiter`, `pause`, `ende`, `lobby`.
- The Dashboard gets one value per round, the highest stock reached. No ranking: a high value is not a good one here.

## 8. What the debrief has to say

- **Animals don't agree to hold back.** In nature, hunger, hiding places and territories limit them, not good sense.
- There is no fixed "balance of nature". The forest that lasts swings as well.
- The model is small: eight species, no age, no illness, no migration except the return after a gap. Real forests have more alternatives, so losses are often softer.
- The famous curve of lynx and hare is from Canada. Here the lynx mostly hunts roe deer.

## 9. Open

- A round with real people. Are 20 seconds enough? Is a plant fun to be?
- Measuring on a school PC.
- Later: people as a ninth role (hunting, forestry), once the four rounds work.
