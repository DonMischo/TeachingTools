# Tippfehler: design

**As of:** 2026-12-28. Built: step 1 of section 13, the copying screen. Everything else is still a plan. Covers "DNA, copying, gene to protein" from [lehrplan-offene-themen.md](lehrplan-offene-themen.md) (Biologie Regelschule p. 28, 32) and adds the range of mutations, from useful to fatal. Section 14 is a mutation round for [SATT](plan-satt.md).

The class copies the DNA of small knitted creatures, against the clock. Whatever anyone gets wrong hatches on the projector.

## 1. What the class should take away

1. DNA is copied letter by letter, and each letter has one partner: A–T, C–G.
2. It is read three letters at a time. Each triplet stands for one building block of a protein.
3. Most typos do nothing visible or break something. A few change something.
4. A missing letter is usually worse than a wrong one, because everything after it is misread.
5. Whether a change is good or bad often depends on the place. Some are fatal everywhere.
6. Nobody aims. Typos happen by chance, and the place decides what stays.

The class causes each effect before anyone names it.

»Tarnung« already covers inheritance from two parents and selection by predators. This game stays with copying and reading. Its creatures have one parent and one set of genes.

## 2. The game in short

Every phone looks after one creature, a **Wollwesen**. One generation takes about 45 seconds:

1. **Copy** (about 27 s). Each phone copies one gene of its creature.
2. **Hatch** (about 8 s). The copies are read, and balls of wool open on the projector. Some stay shut.
3. **The place decides** (about 8 s). Snow, cave or forest: some creatures stay, others go.
4. **Next generation.** Each phone gets a child of one that stayed.

A round has seven generations, a little over five minutes. A phone always has something to copy, so **nobody is ever out**.

## 3. Copying

A strand of 27 letters runs through a needle at a steady pace, about one letter per second. For each letter you tap its partner. There are four large buttons: A, T, C, G.

The typos come from the hands, not from a dice roll:

| What happens at the phone | What happens to the DNA |
|---|---|
| Wrong button | a swapped letter |
| Too late, letter passes | a missing letter |
| Tapped twice | a doubled letter |

- **No feedback on errors.** The phone knits on as if nothing had happened. You find out when it hatches.
- **The pace adapts to each person.** The aim is about one typo in every two copies. Someone who copies without errors gets a faster strand next time, someone with many errors a slower one. So quick fingers don't decide who has mutations.
- **Everything runs on the phone** and is sent once at the end. A slow network can't cause typos.
- **Lost connection or no tap at all:** the computer makes that copy, with the same share of typos.

Which gene you copy changes each generation, so everyone meets all five.

## 4. Reading: how a typo becomes a body

Each creature has five genes. Each gene has nine triplets: a start signal, seven building blocks, a stop signal. The triplets are translated with the **real genetic code**.

| Gene | Normal | Shifted | Broken |
|---|---|---|---|
| **Farbe** | brown | lighter or darker | white |
| **Fell** | medium | thicker or thinner | bare |
| **Ohren** | medium | longer or shorter | none |
| **Augen** | see well | see a little worse | blind |
| **Herz** | beats | beats | **the ball stays shut** |

**The rule**, the same for every gene:

- Building blocks fall into four real groups: water-repelling, water-loving, positively charged, negatively charged.
- Two of the seven places are the **core**. If the group changes there, the gene is broken.
- The gene is also broken if the start signal is damaged, if a stop comes before the end of the core, or if there is no stop at all.
- At the other five places, a change of group shifts the trait a little. A change within the group shows nothing.

**Example, the colour gene.** The phone shows `TAC GAT GGT AGT CAG GCA TAG ATG ATT`. A correct copy is:

`ATG CTA CCA TCA GTC CGT ATC TAC TAA`

| Typo | Now it reads | What hatches |
|---|---|---|
| CTA → CTG | the same building block | brown, a **silent** typo |
| GTC → ATC | a different block, same group | brown, a **hidden** typo |
| CCA → CAA | a block from another group | lighter |
| TCA → CCA | another group in the core | white |
| TCA → TAA | stop, far too early | white |
| the T in CTA is missing | CAC CAT CAG TCC …, no stop any more | white |

The class can check every result by hand with the code sun from the textbook. Nothing is hidden in a random number.

## 5. The places

| Place | What helps there | What a typo can do |
|---|---|---|
| **Wald** (home) | everything as it is | Almost every visible change is a disadvantage |
| **Schnee** | white, thick fur, short ears | A broken colour gene, a flaw in the forest, is a gift here |
| **Höhle** | long ears, no eyes to waste energy on | A broken eye gene, a heavy handicap in the forest, helps here. Colour doesn't matter, nobody sees it |

A broken heart gene is fatal in all three.

How well a creature fits decides how likely it is to have offspring. A badly fitting one sometimes gets through, and a good one sometimes doesn't. There are always as many creatures in the next generation as before.

The cave has a real model: the Mexican cave fish, whose cave populations are blind and pale.

## 6. The rounds

| Round | What happens |
|---|---|
| **Abschreiben** | One generation in the forest, no explanation. Then all creatures line up from "unchanged" to "never hatched". Which typo did what? |
| **Schnee** | One generation in the forest, then it snows for six |
| **Bet** | Before the snow round: "What will most of them look like at the end?" Four pictures |
| **Zwei Länder** | The class splits. Same ancestor, one half in the snow, one in the cave. At the end both herds meet |
| **Korrekturlesen** (optional) | Before hatching, each phone sees its copy next to the original for five seconds and may fix one letter. Real cells do this too |

**The control.** The computer runs a second herd that copies without typos. Everything in it stays brown, and in the snow it fits as badly at the end as at the start. So perfect copying is not the winning move either.

**Rückblick after every round:**

- **The typo wall:** every typo of the round, sorted by effect: silent, hidden, shifted, broken, fatal. Tap one to see the triplet before and after.
- **The family tree:** follow a trait back to the one copy it came from.
- **On your phone:** "Your typo from generation 3 now lives in 14 of 24 creatures." That is the moment I'd build the game for.

## 7. The numbers so far

Calculated with a throwaway script: five genes built by the rules above, the real code, 80 simulated rounds per line.

**What single typos do** (every possible one in the five test genes):

| | silent | hidden | shifted | broken |
|---|---|---|---|---|
| Swapped letter | 20 % | 21 % | 25 % | 34 % |
| Doubled letter | 6 % | 0 % | 3 % | 91 % |
| Missing letter | 0 % | 0 % | 0 % | 100 % |

"Broken" includes fatal, which is a broken heart gene. As a comparison, across the whole genetic code 24 % of all swaps are silent and 4 % make a stop.

**One generation of 24**, at one typo in every two copies: 14 perfect, 2 silent or hidden, 1 or 2 shifted, 6 or 7 broken. About one ball stays shut.

**A round of 1 + 6 generations.** Fit runs from 0 to 1:

| | Fit, first → last | Without typos | Better than without typos |
|---|---|---|---|
| Schnee, 24 creatures | 0.18 → 0.57 | 0.19 | 100 % of rounds |
| Schnee, 12 creatures | 0.19 → 0.56 | 0.19 | 98 % |
| Höhle, 24 creatures | 0.25 → 0.71 | 0.23 | 100 % |
| Höhle, 12 creatures | 0.24 → 0.66 | 0.23 | 98 % |
| Wald, 24 creatures | 0.74 → 0.68 | 1.00 | never |

At the end about 95 % of the snow herd is white and 98 % of the cave herd is blind. In at least 80 % of the snow and cave rounds, one person's typo lives in half the herd or more.

**What the numbers changed:**

- **No desert.** I had planned one. There, useful changes needed several small steps, breakage was faster, and classes ended worse than they began. Schnee and Höhle work because one broken gene is enough.
- **Fewer typos.** At one per copy, almost half of all copies are broken. One in two copies is enough.

**Not known yet:** how many typos real students make, and of which kind. The script assumed 60 % swapped, 25 % missing, 15 % doubled. If missing letters dominate, the needle must wait longer.

## 8. Small groups

| People | Creatures |
|---|---|
| 12 or more | one each |
| 6 to 11 | two each, copied one after the other with shorter pauses |
| fewer than 6 | two each, and the computer looks after the rest, up to 12 |

»Zwei Länder« needs 12 creatures per half. Below 24, the computer fills both halves.

## 9. When someone plays against the group

As in [Nobody](plan-nobody.md): sabotage should be boring, harmless and never visible to the class.

| Behaviour | What the game does |
|---|---|
| **Random tapping** | A copy with more than eight typos doesn't count. The computer makes that one, and only that phone reads: "Zu viel verrutscht. Neu gestrickt." |
| **Hammering** | More than two taps per letter are ignored |
| **Doing nothing** | The computer copies |
| **Wrong on purpose** | Looks like any other typo and is treated as one. In the snow it can even help, which is worth talking about |
| **Still disruptive** | The teacher hands that creature to the computer, on their own device only. The phone plays on without effect |

**Why the limit of eight:** without it, random tapping goes unpunished. In the snow and the cave a broken gene can help, so such lines spread about as well as the others. None of 5,000 random strands came closer than ten typos to the original, and an honest copy practically never has that many.

- The projector never shows whose typo it was. Only your own phone tells you.
- No free text, no names for creatures, no ranking.
- "Your creature didn't hatch" is never a loss: the next strand is already waiting.

**Tone.** Some students live with a genetic condition, or have one in the family. The game therefore uses invented creatures only and never compares them with people. A ball of wool stays shut; nothing suffers or dies on screen. The words are "verändert", "geht nicht mehr", "geht nicht auf". Never "missgebildet", "defekt" or "Fehler" for a creature, only for the letter. The teacher notes point this out before human examples come up.

## 10. Style: everything is knitted

Nobody is dark and glows. SATT is paper and ink. Tippfehler is **wool**: soft, thick, bright, slightly wonky.

**The idea that carries it: DNA as a knitting pattern.** A pattern is read in order, stitch by stitch. One wrong stitch is a small flaw. One dropped stitch shifts the whole row. That is what a missing letter does, and you can see it.

| On screen | Means |
|---|---|
| Four yarns, each with its own letter and stitch | A, T, C, G |
| Yarn running through a needle | copying |
| Three stitches pulled together into a bead | a triplet becomes a building block |
| A cut thread | the stop signal |
| A ball of wool that opens, or doesn't | hatching |

- **The creatures** are round and long-eared, with button eyes, visible stitches and a loose thread. Each is drawn from its genes: white wool, bare canvas where fur is missing, sewn-shut seams where eyes would be. They should be charming in every version, especially the odd ones.
- **The places are knitted blankets:** moss green with tree motifs, white on white with a cable pattern for snow, dark plum with stalactites for the cave. A new place rolls out over the old one like a blanket.
- **Hatching is the show.** All balls wobble, open one after another with a thread flying off, and the last few stay still. The room goes quiet by itself.
- **The herd** shuffles, looks around, turns its ears. When creatures leave, they walk out of the picture.
- **The phone** shows one thick strand, one needle, four big yarn buttons. Behind it your creature grows row by row.
- **Type** looks like a sewn-in label: short words, large numbers.

**How it is made:** each creature and blanket is a small grid, one cell per stitch, drawn by code. One WebGL shader turns every cell into a lit V-shaped stitch with fuzz and yarn twist. A dropped stitch is then simply a shifted grid. No three.js, no image files, no new packages. Without WebGL the grid appears as plain coloured stitches.

**Fixed rules:** every base has a letter and its own stitch, never only a colour; no flashing above three per second; with reduced motion the balls open without wobbling and the herd stands still; header, session list and dashboard follow the [style guide](styleguide.md).

## 11. Wiring

- Session tool `tippfehler`, folder `frontend/src/module/tippfehler/`, with code and guest access as for every sim.
- Room in memory, `/api/tippfehler/{code}/ws`, on the same layer as Nobody and SATT (`api/live_raum.py`). Restarting the API ends a round.
- The phone sends one finished copy per generation. The server accepts only A, T, C, G, at most 54 letters, only for the gene it handed out, and at most eight typos (section 9). Reading, fit and offspring are calculated on the server.
- The teacher can start, pause, skip, end, choose the round and hand a creature to the computer.
- The dashboard shows per person how many copies they made and how their typos were distributed. No ranking: few typos are not better.
- **Alone:** a practice sheet with one gene, no clock. Change any letter and watch the creature change. It needs no room and fits homework.

## 12. What the debrief has to say

- **The game copies far too badly.** Real cells check and repair as they go. About one letter in a billion stays wrong. A person still carries some dozens of new changes, because the genome is so long.
- **Real genes are much longer**, often more than a thousand letters, and one gene rarely stands for one trait. DNA is not a picture of the body, although the knitting pattern may suggest it.
- **"Broken and useful" is overrepresented.** Breaking is what a single typo does most easily, so it dominates in seven generations. New abilities usually take many steps and far more time.
- **White animals in the snow** are often not white because of a broken colour gene. Many change colour with the season.
- **Blind is not "lazy".** Eyes don't disappear because they aren't used. In the dark, a typo in the eye gene simply does no harm any more, and saves energy.
- **In one step:** in a real cell, a typo first sits opposite the old, correct letter. It becomes permanent with the next copy.
- **Only typos in egg and sperm cells are inherited.** Others stay in the body that has them.

The error rates and the examples come from general knowledge. They must be checked against sources before they go into student texts.

## 13. Order of work and open points

1. **Copying alone:** the phone view with needle and four buttons. Try it with three or four people and count the typos. Everything else depends on this.
2. The rules of reading, with tests, and the practice sheet.
3. Creatures and wool shader, as stills first.
4. The live room with »Abschreiben« and »Schnee«.
5. »Zwei Länder«, Rückblick with typo wall and family tree.
6. The SATT round.

**Open:**

- Is tapping partners for 27 seconds fun seven times over? If not: shorter genes or fewer generations.
- Does the plan's wording for Kl. 9 and 10 ask for RNA as its own step? I only have the topic list, not the text of p. 28 and 32. The design shows RNA briefly in the Rückblick (T becomes U).
- Smoothness on a school PC with 24 knitted creatures.
- The name. »Laufmasche« would fit the wool even better, »Tippfehler« says at once what it is about.

## 14. The mutation round in SATT: »Etwas ist anders«

A fourth playable round for SATT, after »Wald«, »Eine Art fehlt« and »Dürre« have been played. The other rounds stay exactly as they are, because their numbers are tuned.

**What happens.** Once per game, between year 2 and 6, each phone reads: "Eins deiner Jungen ist anders", or for plants "Einer deiner Keimlinge ist anders". It names the trait, but not whether it is good. From year 6 to 12 there is a drought.

**The difference to Tippfehler:** there, a phone is one creature. Here it is a whole stock. So the question is not "what does the typo do?" but "**does it spread?**"

| Species | Possible change | Spreads when |
|---|---|---|
| Buche, Brombeere, Gras | needs less water, grows a little slower | it is dry |
| | more bitter leaves, grows a little slower | many plant-eaters are around |
| Maus, Hase, Reh | harder to spot | predators hunt a lot |
| | always hungry: eats more, uses more | there is plenty of food |
| Fuchs, Luchs | hears better | prey is scarce |
| | needs more food | practically never |
| any | **doesn't grow up** | never, gone in the same year |

**How it spreads.** The trait starts in 5 % of the stock. If it helps, its share grows every year; if it harms, it shrinks. The stock's values shift with that share. The phone shows it as a second number: "anders: 5 von 100".

| Advantage per year | after 4 years | after 8 years | after 12 years |
|---|---|---|---|
| +30 % | 13 % | 30 % | 55 % |
| +40 % | 17 % | 44 % | 75 % |
| +50 % | 21 % | 57 % | 87 % |
| −30 % | 1 % | 0 % | 0 % |

An advantage of 40 to 50 % is therefore about right for a round of 16 years. A trait that only helps in the drought spreads for six years and then declines slowly.

**Fatal stays small, and that is the point.** One young that doesn't grow up barely changes a stock of 100. In Tippfehler a fatal typo is a ball that stays shut. In SATT it is hardly noticed. Both are true.

**On the projector.** Changed animals and plants are printed with an extra cut: a notch in the ear, a stripe, a different leaf edge. The share of marked figures follows the share in the stock. No fourth ink, because colour means level in the food chain.

**Rückblick.** A thin second line in each curve shows the changed share. The twin forest gets a new job: same choices and same drought, but no typos. Where the lines separate, the typo mattered.

**The bet:** "Which change will be the most common at the end?"

**What needs care:**

- **Its own tuning.** Traits change appetite, growth and visibility, the values the forest is balanced on. Before building, the same simulated players as in SATT section 5 have to run with them. Target: moderate play still loses no species.
- **One change per phone at most**, otherwise nobody can follow.
- **No choice about it.** The player can't pick or refuse the trait. That would be breeding, not mutation.
- **Say aloud:** 16 years are far too few for this. A beech is several decades old before it first bears seed. In mice it is conceivable, in beeches it takes many centuries.

**Order in class:** Tippfehler first, then this round. Then everyone knows where "anders" comes from.
