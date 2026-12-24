# Plan: »Mikroskop« — from the tree into the chloroplast

Status 2026-12-23: plan. Step 1 starts in its own session. Curriculum references are the Thüringen drafts of 2026 (page = PDF page).

## 1. Idea

One continuous zoom without a menu in between: a beech on a sunny meadow, a twig, a single leaf. A razor blade cuts the leaf, the view turns to the cut edge, and from there on everything is animated pixel art: tissue, cell, chloroplast, membrane. Photosynthesis runs at every scale at once, driven by the same three sliders (light, CO₂, temperature). Whoever turns the light down on the meadow sees fewer O₂ molecules leave the membrane.

Two places use it:

- **`baum` → »Fotosynthese«**: new first sub-tab »🔬 Ins Blatt«. The existing sheets (Pigmente, Lichtreaktion, Calvin-Zyklus, Einflussfaktoren, Quiz) stay and are linked from the matching zoom level.
- **own sim `mikroskop`** (`/simulationen/mikroskop`): the same leaf plus, later, further specimens and the handling of a real microscope.

## 2. What the curriculum asks for

| Class | Goal | Page | Covered by |
|---|---|---|---|
| Bio 8 | plant and animal cell: nucleus, membrane, plasma, chloroplast, mitochondrion, wall, vacuole | 23 | level »Zelle«, step 4 |
| Bio 8 | handle a microscope, prepare fresh specimens, read images, draw them | 24 | step 4 |
| Bio 9 | structure and function of a leaf | 29 | levels »Blatt« to »Gewebe« |
| Bio 9 | photosynthesis: chloroplast, energy conversion, O₂ as by-product, word and overall equation | 29 | all levels |
| Bio 9 | interpret how light affects photosynthesis; extra light in a greenhouse | 29 | sliders, step 3 tasks |
| Bio 9 | leaf cross-section under the microscope | 29 | level »Gewebe« next to a real photo |
| Bio 9 | respiration in mitochondria | 29 | night mode, step 3 |

Light reaction and Calvin cycle go beyond the Regelschule. They sit behind a switch »Niveau: Klasse 9 / Oberstufe«; the default is Klasse 9.

## 3. The levels

Zoom is one number: the width of the picture in metres, on a logarithmic scale. A ladder at the edge shows it, with the border between light and electron microscope at 200 nm.

| # | Level | Picture width | Look | What moves |
|---|---|---|---|---|
| 0 | Baum auf der Wiese | 12 m | rendered | light patches, dust in the sun, day/night by slider |
| 1 | Zweig | 60 cm | rendered | the same |
| 2 | Blatt | 8 cm | rendered | vein pattern lights up: water in, sugar out |
| 3 | Blattunterseite | 0.4 mm | pixel | stomata open and close, CO₂ in, O₂ and water vapour out |
| — | **Schnitt** | — | transition | the student draws the razor blade across the leaf; the strip tips over |
| 4 | Gewebe (Querschnitt) | 0.25 mm | pixel | light rays, CO₂ through the air spaces, water in the xylem, sugar in the phloem |
| 5 | Palisadenzelle | 60 µm | pixel | chloroplasts drift with the plasma; in glaring light they move to the side walls |
| 6 | Chloroplast | 6 µm | pixel | grana light up, starch grains grow by day and shrink at night |
| 7a | Thylakoidmembran | 80 nm | pixel | water splitting, electrons, protons, ATP synthase turning |
| 7b | Stroma | 80 nm | pixel | Calvin cycle as a carousel of carbon beads |

Sizes to check while building: beech leaf 0.1 to 0.2 mm thick, stoma about 25 µm, palisade cell about 50 × 12 µm, chloroplast about 5 µm, membrane about 5 nm. Where a drawing deviates (molecules are drawn far too large on levels 3 to 6), the legend says so.

### Rendered part (levels 0 to 2)

Blender 5.3 is installed. One scene, **one camera position**, only the focal length changes. Every picture is then exactly a crop of the one before, so the transition is seamless by construction. Six stills, each about 2.5 to 3 times narrower than the previous one, 1600 px wide, WebP, together at most 3 MB. No WebGL at runtime, so it runs on old tablets and in the offline file.

- The scene must be designed: evening-gold backlight, translucent leaves, meadow with flowers, hazy hills, shallow depth of field in the far stills. No primitive shapes.
- Life comes from overlays in the canvas: drifting light patches, pollen, a slight shimmer. Night is a second colour grading, not a second render.
- Script and scene settings in `scripts/mikroskop/` so the pictures can be rebuilt.

### Pixel part (levels 3 to 7)

Native canvas 384 × 216, scaled with `image-rendering: pixelated`, one fixed palette of at most 32 colours for all levels (leaf green, water blue, sugar amber, CO₂ grey, O₂ red, light yellow). Drawn by code from seeded shapes, not from images: cells need variety, and particles must know where walls, openings and chloroplasts are.

- Each level is a painter with the same interface: `{ id, breite, anker, male(ctx, zustand, t), teile }`. `anker` is the rectangle in which the next level lies.
- Transition: the next level fades in inside the anchor while the outer one grows. The anchor of level n must show the coarse form of level n+1 (same outline, same colours), otherwise it looks like a slide change.
- Every part has a hit area, a name and one sentence. The texts come from `lib/baum/photo.ts` (`PARTS` and the chloroplast parts); they move into one shared file so they exist once.
- Quality bar: 2 to 4 tones per material with a light direction, selective outlines, dithering in shadows, idle animation of 4 to 8 frames. Not flat coloured blobs.

## 4. One model behind all levels

`lib/mikroskop/modell.ts`, pure and tested:

- `rate(licht, co2, temp, schatten)` is the existing function from `lib/baum/photo.ts:317`, moved here and imported there. Same numbers in both places.
- A bookkeeping of particles: water, CO₂, O₂, sugar, starch. 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂ must balance at all times; sugar appears only after six CO₂.
- Each level shows events of this one model at its own tempo. The legend gives the time lapse (»1 s hier = 1 h im Blatt«).
- Below the compensation point the net flow turns round: O₂ in, CO₂ out, starch shrinks. That is the respiration goal on page 29 without an extra page.

## 5. What students do, not only watch

1. **Schneiden:** the cut is their own hand movement. It is the step they also do in the lab.
2. **Schulmikroskop-Blick:** a button shows what the 400× microscope in the classroom really shows at this level: a photo of a real leaf section (Wikimedia Commons, credited) next to the drawing. Below 200 nm it stays grey: »Hier endet dein Mikroskop.«
3. **Folge dem Atom** (step 3): first a question, »Woher stammt der Sauerstoff, den du atmest: aus CO₂ oder aus Wasser?« Then the student tags an atom and travels with it through all levels. The O of water ends in the air, the C of CO₂ ends in sugar, in starch, in wood. Most learners guess wrong, and the ride shows why.
4. **Der Engpass** (step 3): a leaf that hardly works. Which slider helps? Only the limiting factor does. Then the greenhouse question: is more light worth its electricity?

## 6. Steps

| Step | Content | Done when |
|---|---|---|
| 1 | engine (log zoom, anchors, pinch, wheel, slider, keyboard), rendered levels 0 to 2, cut, levels 4 to 6 with animated photosynthesis, three sliders, legend, parts clickable; in `baum` and as `mikroskop` | one uninterrupted zoom from meadow to chloroplast and back in the browser, at 375 px and on desktop; particle balance and rate tests green |
| 2 | levels 3 and 7a/7b with the Niveau switch; links to Lichtreaktion and Calvin-Zyklus | the counters of the membrane match the existing sheets |
| 3 | Folge dem Atom, Der Engpass, night mode; class session and evaluation (`useMeinStand`), Lexi tour | a session shows prediction and result per student |
| 4 | real microscope: specimen (onion skin, waterweed, cheek cells, insect leg, blood), objective, focus, aperture, preparing a fresh specimen, drawing task | goals of page 24 are linked |
| 5 | TaskCrawler station, offline file, print sheet »beschrifte den Querschnitt« | |

## 7. Tests

- `zoom.ts`: position ↔ picture width is monotonic; at every border the anchor of level n fills exactly the frame of level n+1; no gap and no jump in the scale bar.
- `modell.ts`: atoms balance after any number of steps and for random slider positions; darkness gives net O₂ uptake; `rate` returns the same values as before the move.
- Parts: every part of every level has name, text and a hit area inside the picture.
- Sim manifest, colour guard (`stil.farben.test.ts`, exception for the pixel palette) and `baum` tests stay green.

## 8. Risks

| Risk | Answer |
|---|---|
| the seam between render and pixel art breaks the illusion | the cut is a real, visible action there; the leaf still is drawn with the same palette mood |
| pixel art looks cheap | build level 4 first to final quality and look at it at real size before the others start |
| misconception: molecules look as big as cells | size note in the legend, molecules only as symbols above level 7 |
| `baum` is untyped DOM code | the engine is framework-free (`mount(canvas, optionen)` returns a clean-up function), so React and `baum` use the same one |
| weight on slow tablets | 384 × 216 canvas, particle cap, pause when hidden, `prefers-reduced-motion` shows still frames with arrows |
