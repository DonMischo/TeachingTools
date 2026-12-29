# Plan: »Sternenleben« (sim `sterne`)

Decided on 2026-12-29. Physics Kl. 9/10: 910-astro-04, 06, 08, 11, 12, 13 (Regelschule and Gymnasium), partly 16.

## The idea

You choose one number, the mass. Everything else follows: colour, size, how long the star lives and how it dies.
A heavy star has far more fuel and is still finished first. That is the surprise the whole sim is built around.

Our Sun is always in the picture as the measure.

## Sheets

| Sheet | What you do | What you find out |
|---|---|---|
| 🌟 Ein Sternenleben | Choose a mass from 0.1 to 60 Suns, predict the end, watch the life in 3D | Mass decides lifetime and end |
| 📏 Größenvergleich | Fly from a neutron star to the largest known stars, all true to scale, the Sun always beside them. Guess first how many Suns fit side by side | A giant is not a heavy star, it is a swollen one |
| 🌈 Farbe und Temperatur | Turn the temperature and watch spectrum and colour; place real stars in the Hertzsprung-Russell diagram | Blue is hot, red is cool. Most stars lie on one line |
| ⏳ Sternhaufen | 300 stars born together. Let time run, then estimate the age of unknown clusters | The bright ones vanish first, that is how age is measured |
| ☀️ Unsere Sonne | Peel off the layers, look through the satellites' eyes | Structure, fusion, activity |
| 🔭 Echte Bilder | Photos from Webb, Hubble, ESO, SDO and others; put them in the order of a star's life | What the stages really look like |
| 📰 Neu erforscht | Findings from 2024 to 2026; decide: sure, likely or disputed? | Research is not finished, and experts disagree |

## The model

- Luminosity and radius at the start: formulas by Tout et al. 1996. Lifetime on the main sequence: Hurley, Pols and Tout 2000.
- The Sun's future: table 1 of Schröder and Smith 2008.
- Giants and supergiants of other masses: rounded support points between those anchors, checked against measured stars. The sim says so.
- Temperature always follows from luminosity and radius (Stefan-Boltzmann), so colour, size and brightness can't contradict each other.
- Measured sizes come with their uncertainty. For Betelgeuse or WOH G64 the literature gives a range, and so does the sim.

## Honest limits

- Single stars only. Many heavy stars have a companion and live differently.
- Where neutron star ends and black hole begins is not sharp (roughly 20 to 25 solar masses). The sim says "probably".
- Loss of mass is simplified. Colours are what the eye would see; many telescope pictures are in infrared or X-ray and coloured afterwards. The gallery says which.

## Look

The star itself is the stage: boiling surface from a shader, dark edge, corona, slow rotation, glowing film look. Red giants get few huge bubbles, as ESO and ALMA really see them. Death is a scene, not a caption.
