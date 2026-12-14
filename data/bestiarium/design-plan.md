# Creature Game: Design Plan

Dec 3, 2026 · @DonMischo

## The game in short

Players of about 12 explore a tile map, meet creatures where they live, earn their cards and use them in short duels. The story ties it together: the pages of a great bestiary have scattered, and each creature you get to know restores one.

- **Explore:** walk a region and follow tracks.
- **Meet:** talk, help, solve a riddle or duel, depending on the creature.
- **Collect:** the card opens first, its wiki page after you study it.
- **Duel:** build a 12-card deck and beat each region's Keeper to travel on.

## Exploring the map

Fifteen regions with 37 sub-areas cover the creatures' habitats, and our stats decide how each one is found and won. I assume your engine is the top-down tile world in TeachingTools, with its rule-built maps and Overworld, cave and indoor tiles.

| Region | Sub-areas | Cards | Legendary | Sacred |
| --- | --- | --- | --- | --- |
| Village and farm | houses, farms, workshops and taverns | 110 | 0 | 4 |
| Castles and ruins | halls, towers, old ruins | 33 | 1 | 0 |
| Graveyards and underworld | graveyards, night roads, underworld | 74 | 3 | 4 |
| Forest | woodland, old forest | 58 | 1 | 2 |
| Mythic forest | fairy mounds, sacred groves | 18 | 0 | 2 |
| Dark forest | misty wood, deep thicket | 9 | 1 | 0 |
| Rainforest and jungle | canopy, bamboo and wetland jungle | 37 | 1 | 5 |
| Moor and marsh | marsh, stone circles | 26 | 3 | 0 |
| Rivers and lakes | rivers and ponds, deep lakes | 65 | 5 | 8 |
| Sea and coast | rocky coast, open sea and islands, ships and harbours | 50 | 8 | 8 |
| Mountains | peaks, slopes and passes | 74 | 16 | 6 |
| Caves and mines | mines, deep caves, labyrinth | 28 | 3 | 1 |
| Snow and ice | snowfields, glaciers, tundra | 22 | 1 | 0 |
| Desert and temples | desert, savanna, temples and tombs | 36 | 4 | 7 |
| Sky and heavens | clouds, heavens and moon | 27 | 6 | 5 |

Every creature now has one region and sub-area in the data file. This is a first placement by habitat, so move any that feel wrong. Rainforest and dark forest are thin and are good places for your next creatures.

**How stats shape an encounter**

| Stat or flag | Effect on the map |
| --- | --- |
| Sacred (52 beings) | Won by talking: listen, ask, answer. Never a fight |
| Legendary beast (53) | Won in a duel with your own cards against a computer opponent |
| Good/Evil, everyone else | +2 and up: help with a small task. -1 to +1: solve a riddle. -2 and down: duel it |
| Elusiveness | 8 or 9: rare, visible only as a rustle or shimmer until you follow it |
| Sociability | High: walks up to you. Low: you have to search |
| Intellect | How hard the riddle or conversation is |

Creatures with a variable alignment, such as jinn, roll it fresh at each meeting. Night, weather and season can gate a few of them, for example the will-o'-the-wisp on the moor after dusk.

## Story and collection

**The Scattered Bestiary** (working title): a gust tears the pages out of the library's great book of creatures. Lexi, the TeachingTools librarian, sends you to bring them back. Each region is a chapter with its own small mystery.

A chapter ends with a duel against a Keeper. Winning opens neighbouring regions, so with fifteen of them the map can branch instead of forming one long line. Villagers tell rumours that hint at where rarer creatures appear.

| Card state | How you reach it | What you see |
| --- | --- | --- |
| Rumour | Hear of it or find a track | Silhouette and a hint |
| Met | Win the encounter | Card with stats and short background, usable in decks |
| Studied | Answer two questions about it | Full wiki page and a golden frame |

Studying gives no extra battle strength, so reading is rewarded without making fast readers unbeatable. Merged names such as djinn or sasquatch can appear as alternative card art.

**Sacred beings are won by talking.** A short dialogue asks players to listen and answer with care, using facts from the wiki. A wrong answer ends nothing: they can come back and try again. In the full list of 667 cards, 52 are sacred. I picked them by rule: gods and goddesses, celestial beings, and ancestral or place spirits that are worshipped in a living tradition. Please check this list, because it needs care.

Players start with 12 simple cards. Your Elemon game already has join codes and duels, which are worth reusing for matches between students.

## Playing together and legendary battles

**Shared world.** Two to four players join with a code, as in Elemon, and see each other on the map. Whoever takes part in an encounter gets the card. For a school setting I suggest preset phrases and emotes instead of free chat. Live positions need a steady server connection; I have not checked whether your current server can carry that.

**Legendary battle, alone.** The normal duel rules apply. The beast starts in the computer's hand and counts +2 on its place. Losing costs nothing and you can try again.

**Legendary battle, co-op.** Two partners each bring 6 cards worth at most 12 stars, keep their own hands (4 each, then 1 more each before rounds two and three) and share the board. The beast loses its +2.

| Mode | Win rate of the computer-run player side |
| --- | --- |
| Alone | 44 % |
| Co-op | 49 % |

So co-op is a little easier, before counting that two heads and two collections help. The test played the team as one hand and used a one-move-ahead player, so check both numbers with students.

## Cards: stats, stars and classes

Each card shows five numbers, a star level and one class ability. Your 18 categories fold into six classes, so there are only six abilities to learn.

| Class | Categories | Ability | Cards |
| --- | --- | --- | --- |
| Beast | beast, hybrid, cryptid | **Pack:** +2 if you have another Beast at the same place | 180 |
| Wild | fae, nature spirit, elemental, plant | **Home ground:** +2 at the home place | 186 |
| Folk | humanoid, caster, giant, folk figure, shapeshifter | **Trick:** when played, you may move one of your other cards | 116 |
| Spirit | ghost, undead | **Haunt:** once per round, a Spirit at a place you lost returns to your hand | 100 |
| Shadow | demon, jinn | **Curse:** when played, the strongest enemy card there gets -2 | 47 |
| Divine | deity, celestial | **Blessing:** your other cards there get +1 | 38 |

Star level comes from the sum of Strength, Magic, Wits, Stealth and Charm:

| Stars | Sum | Cards |
| --- | --- | --- |
| 1 | up to 22 | 324 |
| 2 | 23 to 27 | 222 |
| 3 | 28 and more | 121 |

The card counts cover the 667 creatures that are not flagged 16, which I recommend as the pool for 12-year-olds. The five numbers are your stats under friendlier names: Strength (physical), Magic, Wits (intellect), Stealth (elusiveness) and Charm (sociability). Good/Evil is used on the map and in the story, not in duels.

## Duel rules: Three Places

Play cards onto three places and hold more of them than your opponent. Each place counts a different number on the card, so every creature is strong somewhere and weak somewhere else.

&#91;embedded content: The duel board: three places, two slots per player at each\]

**Setup**

1. Each player builds a deck of 12 cards worth at most 24 stars.
2. Draw three of five places: Arena (Strength), Magic Circle (Magic), Riddle Stone (Wits), Misty Path (Stealth), Market Square (Charm).
3. Mark one of the three as the home place.
4. Each player draws 8 cards. A coin flip decides who starts.

**A turn:** play one card to a place, or pass. You may have at most 2 cards at each place. After passing you stay out until the round ends.

**Winning a round:** at each place the higher sum wins. Whoever wins more places takes the round. If that is level, the higher total of all three places decides. If still level, both get a point.

**Winning the duel:** first to two rounds; if both get there together, it is a draw. Played cards are discarded after each round. Draw 2 cards before rounds two and three; the loser of the last round starts.

**The strategy:** your 12 cards must last all three rounds. Giving up a round early can win the next two, much like Gwent.

**Example turn.** Places are Arena, Riddle Stone and Magic Circle. It is your move.

| Place | You | Opponent | Leader |
| --- | --- | --- | --- |
| Arena | Cerberos 9+2, Wolpertinger 2+2 = 15 | Troll 8 | You |
| Riddle Stone | Sphinx 9-2 = 7 | Thoth 9, Imp 5+1 = 15 | Opponent |
| Magic Circle | empty | empty | nobody |

One place each. If you now play the Phoenix (Magic 8) to the Magic Circle, you lead two places to one.

## What the test games show

In simulated games with your real stats, the rules are fair and choices matter, though no child has played them yet. Computer players of three levels played thousands of duels with random legal decks.

| Question | Result |
| --- | --- |
| Does the starting player have an edge? | No: the starter won 47 to 50 % |
| Does thinking beat random play? | Yes: about 95 % wins |
| Does reading the board beat "play the biggest number"? | Yes: 58 to 40, rest draws |
| Draws between equal players | About 2 % |
| Length | About 2.5 rounds, 23 cards played in total |

| Class | Win rate of decks, per card included |
| --- | --- |
| Spirit | 54 % |
| Shadow | 52 % |
| Beast | 50 % |
| Divine | 50 % |
| Wild | 49 % |
| Folk | 47 % |

With all 667 cards, single cards ranged from about 41 % (Wechselbalg, Jangseung) to 59 % (Champ, Guabancex), and the three star levels came out even at about 50 %. Haunt was first too strong at 56 % for Spirits, so it now returns only one card per round, and only from a lost place.

**Limits:** the computer looks only one move ahead. It also showed no gain from giving up rounds early, so the Gwent-like tension is still unproven and is the first thing to watch in a paper test.

## Languages and pictures

**English and German from the start.** Every text a player sees gets both: names, card backgrounds, wiki pages, quizzes and dialogue. Region names are already in both; the creature texts are English only so far.

**Pictures, cheapest first**

1. Freely licensed pictures from Wikimedia Commons. I could not download from my workspace, so the data file holds search links for 148 creatures (licences not checked), and `fetch_cc_images.py` does the download on your computer and writes `attributions.json`.
2. ComfyUI for the gaps, one region at a time as it gets built. For large batches, a script sending jobs to ComfyUI should cost far less AI usage than asking for each picture in a chat over MCP.
3. A silhouette placeholder until then.

Review every downloaded picture before students see it: searches return wrong subjects, and classical art can show nudity or gore. For sacred beings from living traditions, such as kachina, a respectful museum photo or symbol is safer than a generated picture.

## Next steps and open decisions

**Data to add to the creature file**

- Done: `class`, `stars`, region and sub-area, encounter type, picture search links
- German names and texts
- `quiz`: two questions with answers per wiki entry, also used in sacred dialogues
- One checked picture per creature

**Build order**

1. Print about 40 cards and play on paper with a few students.
2. Program the duel against a computer player, including legendary battles.
3. Build one region in both languages with encounters, story and Keeper.
4. Add the collection book, quizzes and sacred dialogues.
5. Add the shared world, co-op battles and duels between students.
6. Add the other regions.

**To decide**

- [x] Languages: English and German
- [x] Title: The Scattered Bestiary
- [x] Sacred beings are won by talking
- [x] Engine: one shared world data set with two renderers, a 3D stage and the tile map (see “World and look” below)
- [ ] Are the lists of 52 sacred beings and 53 legendary beasts right?
- [ ] May sacred beings' cards be played in duels, or are they collection only?
- [ ] Should figures from living religions that are not in the sacred list, such as Iblis or the devil, still be duelled?

## World and look (Dec 9, 2026)

Decided with @DonMischo; built the same day.

**One world, two renderers.** Every map is a raster plus an object list (`frontend/src/lib/bestiarium/karten`). Walking, talking and picking up live in `components/bestiarium/lauf.ts` and are shared, so both looks play the same.

| Look | For | How it is made |
| --- | --- | --- |
| 3D stage, storybook style (look B of the style samples) | default | painted ground texture, Blender kit `scripts/bestiarium/modelle/baue.py`, instanced in `components/bestiarium/drei/szene.ts`; detail “fine” or “light” |
| Tile map | calm alternative for neurodivergent students | `scripts/bestiarium/karte_malen.py` paints soft shores, road borders and nine tree species in four sizes from the CC0 tileset; a second layer hides the player behind crowns and roofs |

**Navigation like Diablo 2, no action combat.** Fixed camera above the player, click to walk, a teleport stone in every region, the capital Aldermark as hub. Encounters stay as designed above. The player always stands on a grid cell and only the drawing glides, so nobody gets stuck in a wall; free movement and real-time combat can replace this later without touching the map data.

**Aldermark.** Walled capital with market square, cathedral, Great Library (Lexi, start of the game), town hall, guild hall, inn, half-timbered streets, canal and south gate to the village. Fields, forest and rivers lie around it, no swamp.

**Roads and stones.** Regions connect through paths at the map edge (`welt_verbinden.py`). A path opens when the keeper of the region is beaten, as before. A stone works once touched; the capital is always reachable.

**Buildings.** 36 interiors from templates that follow real floor plans (cathedral with nave, aisles, pillar rows and choir; library with shelf aisles; great hall with long tables). Up to two creatures of the matching sub-area live in each house.

**It should feel real.** Buildings keep real proportions and parts, then get taller and more colourful. The kit bevels large edges so shapes catch light instead of looking like blocks.

**Known faults of the old 3D worlds, and what prevents them here**

| Fault | Prevention |
| --- | --- |
| Stuck in a wall | grid-based position; a test checks that no tall model stands on a walkable cell |
| Seeing through walls | camera fixed outside all geometry; interiors are open at the front like a doll's house |
| Flickering overlapping textures | no two surfaces in one plane (water, surroundings and shadows have their own heights), narrow depth range |

**Sound and reading.** Three looping pieces set in REAPER (`scripts/bestiarium/musik/komponiere.py`), off until the music button is pressed. A speaker button next to dialogue, questions and wiki pages uses the browser's speech output.

**Pictures.** `wesen_bilder.py` generates card art locally with ComfyUI and the Comic Magic LoRA; a picture shows in the game only after its id is entered in `lib/bestiarium/bilder.json`. `cc_bilder_suchen.py` collects freely licensed depictions from Wikimedia Commons as candidates for review (metadata only, nothing is downloaded). Sacred beings get no generated picture.

**Build order of the map files:** `<region>_raster.py` or `stadt_raster.py` → `welt_verbinden.py` → `karte_malen.py alle` (tiles, ground textures, interiors).

**Added the same day after play-testing**

- **Free movement:** the player is a circle that slides along blocked cells; hold the mouse button to walk towards the pointer, click to path-find, Shift sneaks (shy creatures let a sneaking player come closer). Doors and exits fire only when the player stands on them, and planned routes avoid them.
- **Look B, second pass:** procedural surface detail in the shader (roof tiles, masonry, wood, plaster, foliage), baked ambient occlusion in the kit, warm low sun, a miniature tilt-shift blur with colour grading on “fine”, crooked half-timbered houses with flower boxes, shutters and lanterns. The camera never shows the area outside the map.
- **Occlusion:** a dithered see-through circle follows the player; hidden creatures and items further away appear as dark silhouettes with a thin outline. Villagers are 3D figures (TaskCrawler avatars); Lexi has her own model built from her pixel portrait.
- **Storeys:** houses have as many floors as their height suggests, connected by stairs (79 rooms in 37 houses).
- **Items:** five rarities (common, uncommon, magical, epic, legendary), stacking bag, thalers, four vendors, gear with a place bonus in “Three Places” (at most three pieces, at most +3 per place, only where one of your cards lies), finds scattered by Poisson-disc sampling away from people and creatures, a companion creature that fetches items within a range set by its rarity.
- **Regions:** Moor and marsh (26 creatures) and Caves and mines (30) are reviewed against sources and playable.
- **Pictures:** the first batch (Comic Magic LoRA) was too creepy for students and is withdrawn (`data/bestiarium/bilder_verworfen_comic`). New pictures use the Magic Academy LoRA at strength 0.8 with a prompt that only says what should be visible (Flux has no negative prompt). The workflow lives in `data/bestiarium/wesen_workflow.json` and can be edited in ComfyUI.

**Third round (Dec 9, 2026): open world and card game**

- **Surroundings:** every region map sits in generated land 18 cells wide on each side (`frontend/src/lib/bestiarium/umland.ts`), built from a seed with integer maths only so every device gets the same map. In a session the seed is the session code: the teacher starts the session and everyone shares one landscape. The tile view paints it at runtime from a sprite atlas (`scripts/bestiarium/atlas_bauen.py`), the 3D view from a painted ground canvas.
- **Search and explore:** creatures belong to fixed spots (hiding places in the surroundings, a few places in the core, houses). One creature shows per spot, at most twelve outdoors. Two- and three-star creatures appear only after a rumour, which names the hiding place and compass direction. Shy creatures flee to another spot unless you sneak. Weak, keen-sensed companions point to the nearest creature.
- **Chests and the mimic:** chests in the surroundings; some hold a mimic (a card of its own, from Dungeons & Dragons 1977, explained as a modern invention). Losing the duel costs thalers that the mimic hoards; winning returns the hoard.
- **Duel:** place rules (tailwind, headwind, silence, tight spot), a pause at the end of every round, +1 for studied cards at their best stat, star limit growing from 24 to 40 with progress.
- **Riddles:** each riddle fits its creature; 92 of 188 are traditional riddles with a source (`data/bestiarium/raetsel`). About twenty attributions are loose (neighbouring culture, source without the word “traditional”) and are marked in the helpers' reports: review before class use.
- **Castle town:** Aldermark has a castle on the north rise, wall towers, market, canal, fields outside the wall (`scripts/bestiarium/stadt_raster.py`).
- **Additions by hand:** `data/bestiarium/zusatz.json` (mimic; Incubus and Succubus as two beings) is merged by `scripts/bestiarium/wesen_bauen.py`.

**Still open**

- [ ] Devices: check “light” on a real school tablet
- [ ] Castle map: still a flat ground plan; it deserves a keep with real rooms
- [ ] Review calls made by the text reviewers: Camazotz, Kalku, Behemoth and Bunyip were changed from duel to riddle (living traditions); Ifrit likewise
- [ ] Creatures in 3D are flat pictures above the stage; a 3D figure per creature is not planned
- [ ] Better instruments for the music (REAPER has only its own synth installed)
