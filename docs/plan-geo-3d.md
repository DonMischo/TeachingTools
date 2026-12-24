# Plan: Wilson cycle and volcanoes as 3D block diagrams

Status 2026-12-24: built on `feat/geo-3d`, not merged. »Volcanic animations« means the eruption, section and map of the sim `vulkan`, plus the volcanoes inside the Wilson section.

## 1. Idea

Both sims become what geology textbooks have drawn for a century: a **block diagram**. A piece of the Earth stands in front of the sky, landscape on top, rock layers on the cut faces. It is more schematic than the tree (clear layers, labels, stated exaggeration) but lit, textured and moving like it.

- **Wilson:** a block 9600 km wide and 3300 km deep. The front face is the cross-section of the tested model. The landscape behind it is new: coastlines that fit together like a jigsaw because both inherit the same crack, a ridge with transform faults, volcanoes along the arc, a folded mountain belt with snow.
- **Vulkan:** the real height field of the model with a slice cut out like a piece of cake. Both cut walls show every layer of every eruption, the vent and the magma chamber. Ash column, bombs, lava fountain, glowing flows, pyroclastic flows, steam.

Vertical exaggeration, always stated in the page: Vulkan ×2 (16 km window) and ×10 (hotspot, 320 km window). Wilson is squeezed piecewise like the drawing, with a depth scale on the block. Liquid lava piles up in a narrow column over the vent in the model, so the block shows that column lower (`zeigeLava`).

## 2. What stays

- The models in `lib/wilson/modell.ts` and `lib/vulkan/modell.ts` keep their behaviour; only a wrong figure in the hotspot text was corrected (160 → 320 km). This is a rendering job.
- The present drawings stay as »Schema«. They also step in when the browser has no WebGL 2.
- Lexi tours, quiz, session reports, TaskCrawler stations keep working.

## 3. How it stays fast on school PCs

Target: 30 frames per second on integrated graphics of about 2017 (Intel UHD 620).

| Cost | Answer |
|---|---|
| Relief noise, normals, shadows, ambient occlusion | baked into one small texture (up to 1024 px), and only when the model changes. Screen size does not matter |
| Rebuilding geometry | never. Profiles and height fields are data textures, the grid is displaced in the vertex shader |
| Smoke overdraw | separate pass at half resolution, laid over the picture |
| Shadow map, screen-space occlusion, depth of field | left out |
| Slow device | three quality levels. The stage first lowers its resolution, then the level (same rule as the tree) |
| First visit | shaders compile in the background before the picture fades in |
| Hidden stage (other tab, offline file with all sims) | not built, not drawn, released after a while |

No new packages, no image files: textures are computed, so the offline file stays one file.

## 4. Files

- `lib/blockbild/`: shared stage (light, sky, noise, image chain, camera, smoke, sparks). Sky and light come from the tree's stage (`lib/baum/drei`, not yet on main). Once both are merged the tree can import them from here.
- `components/blockbild/Buehne3D.tsx`: React shell (lazy loading, quality, fallback, full screen).
- `lib/wilson/drei/`, `lib/vulkan/drei/`: the two scenes.

## 5. Checks

- `?takt` freezes time and exposes `window.hp3d.takt(n, dt)` for screenshots, `?guete=0|1|2` fixes the quality level. The level a device dropped to is kept in `sessionStorage` (`hp_3d_wilson`, `hp_3d_vulkan`).
- Unit tests for the pure parts: `wilson.drei.test.ts` (depth scale and its inverse, break line, film script), `vulkan.drei.test.ts` (cut walls, layer columns, subtitles), one case in `erde.konvektion.test.ts` (80 waves are enough).
- Existing tests for models, Lexi, colours, sessions stay green.

## 6. Measured

Snapdragon X Elite (Adreno X1-85), stage 1200 × 675, milliseconds per frame including the wait for the graphics card:

| | level 0 | level 1 | level 2 |
|---|---|---|---|
| Vulkan at rest | 2.5 | 5.1 | 7.5 |
| Vulkan, ash phase | 5.1 | 4.8 | 8.2 |
| Vulkan, lava flowing | 3.9 | 4.8 | 8.5 |
| Wilson running | 2.7 to 4.8 | not measured | 8.0 to 9.5 |

An Intel UHD 620 is estimated 8 to 10 times slower than this graphics chip. By that estimate level 0 reaches 30 frames per second and level 1 does not always, in which case the stage steps down by itself. **Not tested on a real school PC yet.** To try one: open the page, let it run for a minute, then compare with `?guete=0`.

The mantle solver was the expensive part of Wilson on the processor. It now uses 80 waves instead of all (error below 3 % of the top speed) and runs every second or third frame.
