# Zellteilung von Hand: design

**As of:** 2026-12-29. Covers "Mitosis and meiosis" from [lehrplan-offene-themen.md](lehrplan-offene-themen.md) (Biologie Regelschule p. 18) and the crossing part of "Heredity". Slug `zellteilung`, Kl. 9/10.

You pull the chromosomes apart yourself. Whatever goes wrong ends up in the daughter cells, and the simulation never tidies it up.

## 1. What a student should take away

1. Mitosis: copy, line up, separate the copies. Two cells with the same chromosomes.
2. Meiosis: first the pairs part, then the copies. Four cells with half the chromosomes.
3. Which side each pair goes to is chance, and crossing over mixes the pairs themselves. That is why siblings differ.
4. If a pair or a copy doesn't separate, the daughter cells carry one chromosome too many or too few.
5. A trait is dominant or recessive, linked or free, because its genes sit on real chromosomes that travel together or don't.

## 2. How it fits with its neighbours

- **»Tarnung«** (`auslese`) has moths with a pattern gene R (Rindenmuster, dominant) and r (light band, recessive). The breeding sheet uses the same gene, the same letters and the same painter (`lib/auslese/falter.ts`). Tarnung asks who gets offspring, this sim asks where the offspring's genes come from.
- **»Tippfehler«** is about copying letters. Here copying is a single step that always works; the mistakes are about sorting whole chromosomes.
- As in both, words stay kind: an egg "geht nicht auf", nothing is "missgebildet".

## 3. One model for everything

`lib/zellteilung/` is plain code without React.

- A **chromosome** is a strand of 12 pieces. Each piece remembers which founder it came from (its glass colour), and genes sit at fixed pieces.
- The moth has **three pairs**: pair 1 carries D (dark, dominant) at piece 2 and R (pattern) at piece 8, pair 2 carries G (large, dominant), pair 3 is Z/W and decides the sex.
- A **division** is a state machine with a few moves: copy, line up, swap ends, pull, pull both, cut. The 3D stage, the drawing, the keyboard list and the random generator all use the same moves.
- **Chance uses the same division.** "Twelve siblings" means twelve times two divisions with rolled moves. No ratio is written down anywhere; the tests measure them.
- **Phenotype** is read from the chromosomes that arrived. An egg with a missing or extra chromosome doesn't hatch.

Rules that make mistakes possible by hand:

| What the hand does | What happens |
|---|---|
| Grab an arm and pull | The knot gives way, the partner goes to the other side |
| Grab the knot and pull | Both go to the same side |
| Pinch while something is still in the middle | It ends up in neither nucleus |
| Line up too few chromosomes | The rest stays with both copies on the side where it lies |

Before pinching, anything can be moved again. After pinching it stays.

## 4. The sheets

| Sheet | What you do | What counts as solved |
|---|---|---|
| 🫧 **Mitose** | Copy, line up six chromosomes, pull, pinch. Go on dividing one of the daughters: a mistake is passed on | two complete cells; separately: a mistake made on purpose |
| ✂️ **Keimzellen** | Pair up, swap ends, pull twice, pinch twice. Then fuse one of the four cells with a normal one | four cells with three chromosomes each; one swap; one wrong division |
| 👯 **Geschwister** | Flip the pairs and collect all eight combinations; slider for the number of pairs; compare siblings piece by piece | all eight |
| 🦋 **Zucht** | Cross moths over generations, sperm and egg by hand or by chance, three breeding orders | each order |
| 🔍 **Spuren** | Finished cells: what happened here? Six rounds | points |

**The breeding orders** follow from the model:

1. *Hell aus Dunkel:* two dark moths, breed a light one. (recessive)
2. *Dunkel mit Binde:* the two genes sit on the same chromosome in the wrong combination. Only a swap between them in the **father** helps. (linkage)
3. *Klein, dunkel, Binde – und das für immer:* a pair whose offspring all look like that. (pure lines, free gene plus linked genes)

## 5. Look

Every sibling sim has its own material: wool, linocut, night garden, paper. This one is **glass on a light table**. Chromosomes are canes of coloured glass, backlit, with white threads twisted inside and enamel rings where genes sit. Each founder has a colour, so after a swap the cane shows the splice, and after three generations you can read the family history off a wing's chromosome. The cell is a soap-thin bubble with interference colours. When it is pinched it necks like hot glass and glows at the joint.

- 3D on the shared stage (`lib/blockbild/buehne.ts`), own shaders, no image files, no new packages. The canes are small rope simulations: arms trail behind when pulled, as in a real anaphase.
- Without WebGL, or by choice, the same division is drawn as SVG and can be dragged there too.
- Every move is also a button in the list below the stage (keyboard, screen reader, small phones).
- Reduced motion: no swaying, no shimmer.

## 6. Where the model bends the truth, and says so

- The peppered moth has 31 pairs of small, roundish chromosomes without a fixed centromere. The sim shows three pairs in the X shape used in textbooks.
- **Female moths have no crossing over.** The sim keeps this: in the mother the step is missing. It makes order 2 a real puzzle.
- In moths the female decides the sex (ZW), not the male (XY).
- D is modelled on the real dark form of the peppered moth, which is dominant. G and the exact place of R are invented.
- One swap per pair at most; humans have more.
- By hand you choose which sperm meets which egg. In nature nobody does. That is why the twelve siblings come from chance.
- Real cells check the spindle before they separate. Mistakes are much rarer than here.
- Trisomy 21 is mentioned once, factually: as the best-known example in people, about three quarters of the maternal cases arise in the first division.

## 7. Session, tour, sources

- `simAnsicht` with the tasks above and the game »Spuren«; Lexi has one tour per sheet plus an overview.
- Curriculum: `frontend/public/curriculum/` holds maths, MBI and physics only. There is no biology file, so there is nothing to link yet.
- Sources are listed in `frontend/src/lib/quellen/register.ts`.

## 8. Not included

Blood groups, family trees, sex-linked traits, human karyotypes. They fit on the same model later.
