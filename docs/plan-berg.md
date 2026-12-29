# Plan: »Der Berg« (slug `berg`)

**Written:** 2026-12-29. Covers two chemistry rows in [lehrplan-offene-themen.md](lehrplan-offene-themen.md): energy diagram, activation energy and catalyst (PDF p. 20), and reaction rate (p. 37). The curriculum PDF was not on this computer, so the page numbers come from that list and the wording of the goals is still to be checked.

## 1. The idea in one picture

A reaction is a landscape made of stacked paper. **Height is energy**, one sheet of paper is one energy step. On the left lies the valley of the starting materials, on the right the valley of the products, between them a ridge. Hundreds of glowing beads jostle in the valley. Heat makes them jump higher. Now and then one gets over the pass.

Turn the relief to the side: the front half slides away, and **the cut edge is the energy diagram from the textbook**, with Eₐ and ΔH on it. That is the moment the whole sim is built around.

## 2. What it explains

| Topic | What you see |
|---|---|
| Activation energy | Even a reaction that goes downhill has to get over the pass first |
| Temperature | The beads jump higher. A little more heat, far more crossings |
| Catalyst | A second, lower pass opens beside the first. The mountain and both valleys stay as they are |
| Exothermic, endothermic | The right valley lies lower or higher. Released heat warms all beads |
| Number of particles | Twice the beads, twice the crossings per second, same share |
| Surface area | Beads inside a lump have to wait until they lie on the outside |
| Equilibrium | Beads also come back. A catalyst speeds up both directions and leaves the final state alone |

## 3. Sheets

1. **⛰️ Der Berg.** The 3D relief: temperature, number of beads, reaction, catalyst, side view. Assignments to solve in it.
2. **🔥 Zünden.** Heat stays in. A match starts the fire, and it carries on alone, or goes out if too much heat escapes. A cold pack does the opposite.
3. **🏁 Wettrennen.** Two mixtures. Which one gets 60 beads across first? Predict, then watch.
4. **📐 Diagramm lesen.** Read Eₐ and ΔH from changing diagrams, with the sign.
5. **🔢 Echte Zahlen.** Hydrogen peroxide with real activation energies.

## 4. The model

- Every bead moves on its own in the landscape: slope, friction, random kicks from the heat (Langevin). **Nothing about the rate is scripted.** Rate, equilibrium and the catalyst's effect come out of the motion.
- Tests measure this: ln(rate) against 1/T gives a line with the set Eₐ, the final ratio follows Boltzmann, the catalyst does not shift it, and crossings grow with the number of beads.
- **Heights and temperature are model steps, not kJ/mol or °C.** With real numbers (Eₐ about 30 times the thermal energy) nobody would ever see a crossing. The sim says so, and sheet 5 shows the real numbers.
- One bead stands for one group of starting particles that has met. So the model shows more crossings with more beads, but it does **not** show the collisions themselves. The text must not claim that.
- Heat balance on sheet 2: each crossing releases or takes the height difference, shared by all beads, and the surroundings cool.

## 5. Look

Night, a paper relief under one warm lamp. Teal in the valleys, ochre and coral on the slopes, cream on the peaks. White paper edges show every layer. The beads are glass embers, blue when slow and gold when fast, and they light up the paper around them. The backdrop warms with the temperature. When the catalyst opens, the sheets of the second pass slide away one by one.

Everything on the shared stage `lib/blockbild` (camera, labels, quality steps, fallback). The 2D view is not only a fallback: it is the energy diagram, cut live from the same landscape.

## 6. Limits

- Not covered: why endothermic reactions run at all (disorder), collision geometry, reaction orders, enzymes as shapes.
- Real activation energies differ by source and method, and a catalyst changes more than the height. Sheet 5 says this.
- Two passes are a picture. A real catalyst path usually has several small steps.

## 7. Open for later

A classroom mode in which every phone is one bead with its own energy. Wait until SATT, Nobody and Tippfehler have been tried with real people.
