# Plan: »Anatomie« — the human body in layers

Status 2026-12-24: all six steps are built. Curriculum references are the Thüringen drafts of 2026 (page = PDF page). Slug `anatomie`, because `koerper` is already the geometry sim.

## 1. Idea

A standing person in detailed pixel art, front and back. Students strip the layers one by one (skin, muscles, deep muscles, organs, vessels, nerves, bones) or push a round X-ray lens over the body and look one layer deeper at just that spot. Every visible part can be tapped and has a German and a Latin name. Some parts open into a detail view that works: the eye focuses, the eardrum swings, the heart beats.

## 2. What the curriculum asks for

| Class | Goal | Page | Covered by |
|---|---|---|---|
| MNT 6 | structure of the skeleton, functions of bones, tube and plate bones, mineral salts | MNT 26, 29 | layer »Knochen«, detail »Knochen innen« |
| MNT 6 | a joint as an example, muscles and skeleton working together | MNT 26 | detail »Ellenbogen und Knie« |
| MNT 6 | build a skeleton model | MNT 26 | game »Skelett zusammensetzen« |
| MNT 6 | path of the nutrients | MNT 26 | detail »Verdauung« |
| MNT 6 | how tooth decay starts | MNT 27 | detail »Zahn« |
| MNT 6 | female and male organs, pregnancy, umbilical cord | MNT 27 | detail »Fortpflanzung« (unlocked by the teacher) |
| Bio 8 | structure and function of a sense organ (eye or ear) | 25 | details »Auge« and »Ohr« |
| Bio 8 | stimulus-response chain, central and peripheral nervous system, nerve cell, addictive substances | 25 | layer »Nerven«, activity »Reaktionsrennen«, details »Gehirn« and »Nervenzelle« |
| Bio 8 | cycle and hormones, development before birth, variants of sex development | 25 | detail »Fortpflanzung« |
| Bio 8 | breathing organs, movements, gas exchange | 26 | detail »Lunge« |
| Bio 8 | kidney, urinary tract, skin as an excretory organ | 26 | details »Niere« and »Haut« |
| Bio 8 | heart, lung and body circulation | 26 | detail »Herz«, layer »Gefäße« |
| Bio 8 | systems working together | 26 | »Reise eines Blutkörperchens« |
| Bio 10 | red-green colour blindness | 33 | detail »Auge«, glasses filter |
| Physics 8 | lens types, focal length, image construction, camera and eye | Ph 20 | »Linse und Bild« (5a) |

## 3. »All bones, muscles and organs named«: what that means

**Bones: 206, checked by a test.** Skull 22, hyoid 1, ear ossicles 6, spine 26 (24 vertebrae, sacrum, coccyx), ribs and sternum 25, arms and hands 64, legs and feet 62. Left and right share one entry, so there are fewer names than bones.

**Muscles.** Counts in books range from about 600 to over 700, depending on what is counted as one. The rule here: every muscle that is visible in a view has a name, and every named muscle can be seen in at least one view. The whole-body view carries the large ones; face, hand, foot, neck and back get region views at four times the resolution for the small ones. The data file states how many are in, and the page shows that number honestly. Built: 167 muscles and muscle groups in 23 views with 110 layer pictures; tests check the rule in both directions. Tiny ones are left out (the muscles inside the larynx, tongue and throat, the ring muscles of the perineum); eye and ear muscles are in the tabs »Auge« and »Ohr«.

**Organs: all** of the digestive, respiratory, urinary, circulatory, lymphatic, hormonal and nervous systems, the sense organs and the internal reproductive organs (see section 7). Built in step 3: 110 organ parts in 33 views, 84 vessels in 19 views, 31 nerves and plexuses in 15 views (139 layer pictures). Reproductive organs are not in these layers, only in the sheet »Fortpflanzung« (step 6); the urethra is a short stump.

Each entry: German name, Latin name, everyday name where there is one (Schienbein, Tibia), system, layer, region, one or two sentences on its job, for muscles also origin, insertion and movement (following the German textbooks where German and English sources swap origin and insertion). Two switches in the head: names »Alltag / Fachsprache« and class 6 / 8 / 10, which sets how many parts are labelled. Everything stays tappable.

## 4. Where the shapes come from

Drawing over 1,000 parts by hand in correct positions is not realistic, and image generators get anatomy wrong. So the shapes come from an open 3D model and are turned into pixel art by script.

| Source | Licence | Use | Checked on 2026-12-23 |
|---|---|---|---|
| BodyParts3D (DBCLS, Japan) | CC BY 4.0 | base for bones, organs, vessels, most muscles | licence page read; older copies say CC BY-SA, the official page is newer |
| Z-Anatomy | CC BY-SA 4.0, **with exceptions** | **not used**: the missing muscles are modelled by us (decided with step 2) | its inner ear and kidney are marked non-commercial: do not use them |
| Terminologia Anatomica | terms are public domain | Latin names | |
| Wikidata | CC0 | first draft of the German names via the FMA number | covers 513 of 1,518 terms, often only in Latin; the rest is written by hand |

Gaps found in the BodyParts3D parts list:

- **No** latissimus dorsi, straight, inner oblique and transverse abdominals, quadratus lumborum, multifidus, chewing and facial muscles, dorsal interossei of the foot, short toe extensors: 28 muscles, modelled by `nachbau.py` from origin and insertion on the bones of the model. They are simplified, least exact in the face, and the page marks each of them. (The erector spinae is there after all.)
- **No** ear ossicles, cochlea, eardrum, outer ear, menisci, cruciate ligaments, lymph nodes, sciatic nerve, thyroid gland: drawn by us, mostly in the detail views.
- The coccyx is part of the sacrum mesh; `rendern.py` cuts it off at its narrowest point.
- The teeth and the cartilage of ribs 8 to 10 are not in `partof`. The 28 teeth come from `isa` (no wisdom teeth), the cartilage is missing altogether.
- **No** lungs (only the bronchi and vessels inside them), thyroid, parathyroids, parotid gland, tonsils, spinal cord, lymph nodes and lymph vessels: modelled by `organe_nachbau.py` from the neighbouring parts. It also splits the ventricles and the colon into named sections and fills the grooves between the liver segments.
- **No** nerves except those of the eye socket, and gaps in the neck arteries and veins: modelled by `nerven_nachbau.py` as tubes along bones, muscles and vessels. Nerves are drawn thicker than they are. Fine skin nerves and the pelvic and genital nerves are left out.
- The model is an adult man. Uterus, ovaries and the female pelvis are missing and are drawn by us.

**Downloads need the user's OK first.** They stay outside the repo; only the finished pixel pictures and the scripts go in.

| File | Size | From | Needed for |
|---|---|---|---|
| `partof_BP3D_4.0_obj_99.zip` | 62 MB | dbarchive.biosciencedbc.jp | step 1b: all bones; later lungs and most organs |
| `isa_BP3D_4.0_obj_99.zip` | 136 MB | dbarchive.biosciencedbc.jp | step 1b: the 28 teeth; step 2: muscles; step 3: spleen |

### Parts that move (step 4)

The joints use the real bones: `gelenke.py` packs renders of arm and knee as sprites with a turning point and works out from the 3D bones how tibia and kneecap glide. Muscles, ligaments and cartilage are drawn by code at the current angle. `wege.py` finds the routes of the blood cell and the nerve signal along the pixels of the vessels and nerves.

### From the model to pixel art

`scripts/anatomie/`:

1. `rendern.py` (Blender 5.3, headless): places the parts, assigns layer and tissue from the data table and renders each layer twice from the same camera: once lit, once with one flat colour per part and no anti-aliasing (**the ID picture**).
2. `pixeln.py`: reduces both to the pixel grid. The most frequent ID in a cell wins; its brightness picks one of 5 tones from the tissue's colour ramp (bone, muscle, tendon, artery, vein, nerve, one ramp per organ). Then ordered dithering, a dark outline where two IDs meet, a light edge on the upper left.
3. Hand corrections as a separate, repeatable list (`korrekturen.json`), never painted into the output.

The ID picture does most of the work at runtime: exact tapping without polygons, highlighting a part, labels at its centre, search, the find game, and the test that no visible pixel is nameless.

Sizes: whole body 256 × 640 (one pixel is about 2.7 mm), region views four times finer. Seven layers, front and back, plus about ten regions: planned 3 MB, limit 5 MB. The pictures are packed with zlib and unpacked in the browser: the skeleton with 17 views takes 0.2 MB, the muscles with 110 pictures 2.1 MB, organs, vessels and nerves with 139 pictures 2.7 MB, the puzzle pieces and X-ray shadows 0.25 MB, the joints 0.03 MB. Together 5.3 MB, a little over the limit; nothing loads more than the one view it shows (the X-ray sheet: all shadows, 0.17 MB).

**Style bar:** detailed, calm textbook look with clear light from the upper left, muscle fibres following the direction of pull, no gore, no flat colour areas. The skin layer shows a neutral person in sports clothes with a choice of skin tones.

## 5. Views

- **Whole body:** layers as a peel slider (the skin rolls off in a pixel dissolve), X-ray lens for finger and mouse, front/back, search field, list of all parts per system, zoom into regions.
- **Detail views**, each a small working model in pixel art:
  - **Auge:** cross-section with light path. Move an object and the lens bulges; change the light and the iris reacts; make the eyeball longer or shorter and put on glasses; blind spot test; colour vision filter. The retina shows a computed picture, upside down and blurred when out of focus. Belongs together with »Linse und Bild«, section 5a.
  - **Ohr:** the whole way of hearing as one animation, section 5b.
  - **Ellenbogen und Knie:** pull the biceps and the triceps gives way; types of joints compared.
  - **Herz, Lunge, Verdauung, Niere, Gehirn, Haut, Zahn, Knochen innen, Nervenzelle, Fortpflanzung:** same frame.

### 5a. »Linse und Bild« (part of the eye)

The eye is only half understood without the lens. An optical bench in the same pixel style: candle, lens, screen, all three movable.

1. **Two lenses.** Converging and diverging lens side by side: shape and what each does to parallel light. The focal point is found by moving the screen until the spot is smallest; the distance is the focal length.
2. **Constructing the image.** The three principal rays (Parallelstrahl, Mittelpunktstrahl, Brennpunktstrahl) appear one after the other. Then the student draws them: pull a ray from the tip of the candle, it snaps when the direction is right and says why when it isn't.
3. **Sharp or blurred.** The screen shows the real picture for its position: upside down, larger or smaller, blurred by the size of the light circle at that spot. Values g, b, G, B and f run along. Cases: beyond 2f, at 2f, between f and 2f, at f (no image), inside f (magnifying glass, virtual image).
4. **Bench becomes camera becomes eye.** The candle stays, the housing changes. The camera keeps its lens and *moves* it, the eye keeps the distance and *reshapes* the lens. Same task in both: bring the near flower into focus, then the far tree. Short and long sight follow from this, and so do the glasses: diverging lens for short sight, converging lens for long sight.

Thin lens, 1/f = 1/g + 1/b, as in the school book and in the Physiklabor (`lib/physik/kern/optik.ts`); the eye is simplified to one lens in front of the retina, and the page says so. Curriculum: physics 8, `rs2026-78-opt-10` to `-14` (PDF page 20) and `gy2026-78-opt-11` to `-15` (page 23). Image construction and camera/eye had no sim until now.

### 5b. How hearing works (the ear)

One continuous ride with the sound, in slow motion, and the slow-motion factor is shown (a 440 Hz tone at about 1:1000). It can be stopped at each station; every part is named.

| Station | What is animated |
|---|---|
| 1 Air | the source pushes air particles together and apart; the particles only swing, the wave travels |
| 2 Outer ear and ear canal | the auricle collects the wave, it runs to the eardrum |
| 3 Eardrum | swings in the rhythm of the sound: higher tone faster, louder tone wider (drawn strongly exaggerated, with a note) |
| 4 Hammer, anvil, stirrup | the lever chain moves; large eardrum onto small oval window gives about 20 times the pressure. Trial: without the ossicles hardly anything gets into the fluid |
| 5 Cochlea | the stirrup pushes the oval window, the round window bulges out, a wave runs along the basilar membrane. The cochlea can be unrolled: high tones peak at the entrance, low tones at the tip |
| 6 Hair cells | close-up: the membrane rises, the fine hairs bend, channels open, the cell passes the signal on |
| 7 Nerve and brain | impulses run along the auditory nerve over the brain stem to the auditory cortex; louder means more impulses, another tone means other fibres |

What students do with it:

- **Tone generator:** pitch and volume by slider; every station reacts at once. Two tones together give two peaks on the cochlea.
- **Your own voice:** on a tap the microphone feeds the cochlea. Whistle, hum, say »sss«: each lights up another place. The sound is analysed on the device, never stored and never sent.
- **Noise damage:** too loud for too long and the hairs at that place lie flat, for good. Afterwards the same piece of sound can be heard with that gap. Links to »Vermeidung von Reizüberflutung durch Lärm« (Bio 8, page 25).
- **Where does it come from?** Two ears, a tiny time difference of at most about 0.7 ms: drag the source round the head and watch which side fires first.

Sound starts only after a tap, quietly, with a fixed upper limit. No hearing test and no statement about the student's own hearing. The organ of balance is shown and named but not animated. Class switch: stations 1 to 5 and 7 for class 8, the channels in the hair cells only at the higher level.

## 6. Activities and games

1. **Finde es!** A name appears, tap the part. Wrong taps say what was hit. Difficulty by class; parts that were missed come back.
2. **Skelett zusammensetzen:** a heap of bones, each snaps into place. Hard mode: is that a left or a right shoulder blade?
3. **Reaktionsrennen:** a real reaction test: the light turns green, tap. Then the sim plays *these* milliseconds in slow motion as a signal through your own body: eye, optic nerve, brain, spinal cord, arm, finger, with the time each leg took. Second round with a sound instead of light: the ear is faster, and the picture shows why. This makes the stimulus-response chain something you did yourself.
4. **Reise eines Blutkörperchens:** steer a red blood cell to a muscle that needs oxygen. Every junction is a real vessel; whoever turns wrongly ends up in the kidney and learns why the way back always leads through the heart and lungs.
5. **Röntgen-Detektiv:** a shadow of a single bone or organ on a light box. Which one is it, and from which side do we look?

## 7. Care

- Neutral and factual. No naked figure: the skin layer wears sports clothes. Internal reproductive organs appear only as schematic sectional drawings in their own detail view, which the teacher unlocks per session. They come last, and the wording follows the curriculum for class 8. Built as `gesperrt` in the sheet list: teachers always see the sheet, students only when the session unlocks it. TaskCrawler stations and the offline file keep it closed. The lock is in the interface, not on the server. Contraception and sexually transmitted infections are not covered; they stay with the teacher.
- No norm bodies: a note says that bodies differ and that organs vary in place and size.
- No health advice and no input of personal health data. The reaction times stay on the device and are not stored; the class dashboard only learns that the race was played.
- The lens and the peel effect respect `prefers-reduced-motion`; all parts are also reachable as a list with the keyboard.

## 8. Steps

| Step | Content | Done when |
|---|---|---|
| 1a | sim frame, data format, layer engine (ID picture, tapping, labels, lens, highlight), drawn by code: **Auge** with »Linse und Bild« (5a), then **Ohr** with the way of hearing (5b). No download needed | eye, bench and ear work on touch and mouse; every visible pixel of eye and ear has a name; a complete ride from air to brain has been watched in the browser |
| 1b | pipeline model → pixel art with the **skeleton**, front and back, plus skull, hand and foot as regions; all 206 bones named; »Finde es!« | bone test green, skeleton looked at in full size, total weight known |
| 2 | muscles, whole body and eight regions, each in up to six layers; peel slider, X-ray lens, »Finde es!«; the 28 missing muscles modelled by us | name rule from section 3 tested |
| 3 | tab »Organe« (views in layers, »Finde es!«) with the working sheets **Herzschlag**, **Blutkreislauf**, **Atmen** and **Gasaustausch**; tab »Adern und Nerven« | name rule from section 3 tested; pressure curve, stroke volume, breath volume and diffusion tested as pure functions; all sheets seen in the browser |
| 4 | tab »Skelett«: **Ellenbogen und Knie** (real bones, turned by code; muscle force; knee also in section) and **Gelenkarten**; tab »Organe«: **Verdauung** with a lab and **Niere** down to one nephron; tab »Adern und Nerven«: **Reaktionsrennen** and **Reise eines Blutkörperchens** on paths along the real vessels and nerves | kneecap ligament and cruciate ligaments keep their length in the test, lever force matches the textbook value; kidney particles are conserved; the reaction stages add up to the measured time; every target of the journey is reachable and every way home ends in the right atrium; all sheets seen in the browser |
| 5 | tab »Skelett«: **Skelett zusammensetzen** (five kits, pieces rendered with the camera of the finished picture) and **Röntgen-Detektiv** (36 cases, shadows computed from the thickness of the model); class session (sheets, class, names, task), evaluation, 20 Lexi tours, stations with class and names, print sheets with blank labels and separate solutions | every pixel of the finished skeleton belongs to a piece and the finished puzzle equals the picture; every case has a body picture in which the part is visible; labels on paper equal those on the screen and fit on the page for every view; both games, the session and a print sheet seen in the browser |
| 6 | tab »Skelett«: **Knochen innen**; tab »Organe«: **Zahn**, **Haut** and, unlocked by the teacher, **Fortpflanzung**; tab »Adern und Nerven«: **Gehirn** and **Nervenzelle**. All drawn by code | models tested as pure functions (threshold and conduction time, synapse particles, two-point distance, heat balance, acid in plaque, tube against rod, cycle, exchange in the placenta); a locked sheet appears only for teachers or in a session that unlocks it; all sheets seen in the browser |

## 9. Tests

- Data: 206 bones by region, no duplicate names, every entry with German, Latin, system, layer and text.
- Pictures against data: every ID in an ID picture has an entry; every entry appears in at least one view with enough pixels to hit on a phone, otherwise in a region view.
- Eye model: lens power against object distance, sharp image point, short and long sight with the right glasses.
- Optical bench: all five cases against the lens equation; blur is zero exactly at b; each principal ray meets the image point; no image at g = f; eye and bench use the same functions.
- Ear: place on the cochlea falls steadily with pitch and stays within 20 Hz to 20 kHz (Greenwood function); two tones give two peaks; amplitude grows with volume; the microphone is off until tapped and is released on leaving.
- Reaction race: the stages add up to the measured time.
- Puzzle and X-ray: pieces cover the board, left and right are told apart, wrong answers are never the case itself; print layout stays on the page.
- Sim manifest, sources register, colour guard with an exception for the pixel ramps, total size limit.

## 10. Risks

| Risk | Answer |
|---|---|
| reduced 3D renders look like blurry photos, not pixel art | step 1b starts with one trial part (the skull) and is judged at real size before the rest is rendered |
| wrong names or sides | Latin from the terminology, German checked by a second source; left/right from the ID of the model, not guessed; front view: the body's left is on the right of the picture, and the page says so |
| too much on a phone | whole body shows only large labels, small parts appear in regions |
| mixed licences | all shapes come from BodyParts3D (CC BY 4.0) or are our own; sources register names it |
| size of the work | each step is usable alone; the data file grows with it |
