# Design: »Nobody« (working title)

**Written:** 2026-12-28. Built so far: the worm test (section 12). All other numbers are starting values, to be tuned in the worm test (section 12).

## 1. The game in short

A newborn animal lies in a dark garden on the projector. Every person in the room is one or two of its nerve cells and plays on a phone. Nobody controls the animal, and nobody is told what their cell does. The room learns to move it, and the animal keeps what the room practises. In the end everyone puts their phone down and it lives on that alone.

- **Players:** 4 to 36, best with 16 to 30, plus one teacher who leads
- **Length:** one 45-minute lesson
- **Equipment:** a projector and one phone, tablet or laptop per person
- **Winning:** there is no score, ranking or house points

Two ideas stand behind it. Ned Block asked in 1978 whether a whole nation acting as neurons would have a mind. Valentino Braitenberg showed in 1984 that a few direct links from sensors to motors already look like fear or curiosity.

## 2. What a player sees and does

The phone shows a dark screen with one dot. Around the dot sit three or four **threads**, always in the same place. When a cell linked to you fires, its thread glows for 2 seconds. A strong link glows brightly, a weak one faintly.

| Action | Effect |
|---|---|
| **Tap** | Your cell fires and passes the signal to every cell it leads to |
| **Hold** | Your cell stays silent, even if a habit would make it fire |
| **Do nothing** | The signal ends with you |

**The real decision is which threads to answer.** Tapping at everything is easy and makes the animal useless: both of its sides pull at once and it runs straight into the wall. Someone has to learn to stay still.

Firing has a price:

- After firing, a cell is exhausted for 1 second.
- Each cell has 5 **sparks**, shown as a ring. Answering a glowing thread costs 1. Firing without a signal costs 2. Holding costs 1 per second. One spark returns every 2 seconds.
- A cell that answers everything runs dry, so it has to choose. Habits cost nothing.

## 3. The cells

Signals run in one direction: **sensors → middle cells → muscles**. There are no loops, so no signal can circle forever.

| Kind | What makes it glow | What its firing does |
|---|---|---|
| **Sensor** | The world, through two threads such as »still light« and »movement« | Passes the signal to middle cells |
| **Middle cell** | Two or three sensors | Passes it to muscles |
| **Quiet cell** (a quarter of the middle cells) | Two or three sensors | Blocks one or two muscles for 1.5 seconds; their screens show a closing ring |
| **Muscle** | Three or four middle or quiet cells | Moves one part of the body |

Players are not told their kind. A muscle can discover itself by watching the projector, but a middle cell can only find out by talking at night.

**Senses.** A sensor sends one pulse every 3 seconds while it perceives something.

| Sensor | Thread 1 | Thread 2 |
|---|---|---|
| Left eye | still light on the left | movement on the left |
| Right eye | still light on the right | movement on the right |
| Nose | sweet | bitter |
| Belly | hunger | touch |
| Left skin, right skin (from 24 cells) | touch | pain |

The worm has only two sensors, »light ahead« and »no light ahead«. In the full game, their second threads are movement and touch. For all larger animals, light straight ahead reaches both eyes. Hunger pulses whenever nothing else does, so the animal always has a reason to move.

**Body.** A muscle on the left turns the animal 30° to the left and pushes it half a body length forward. The right side mirrors this. If both sides pull within 1 second, it goes straight ahead by a full length. The animal eats by itself when it touches food.

## 4. The wiring

| Cells | Sensors | Middle cells (of which quiet) | Muscles | Body |
|---|---|---|---|---|
| 8 | 2 | 4 (1) | 2 | Worm: one eye, left and right side |
| 16 | 4 | 8 (2) | 4 | Four legs |
| 24 | 6 | 12 (3) | 6 | Plus neck left and right |
| 30 | 6 | 16 (4) | 8 | Plus tail and ears |

- **Sizes in between** use the next smaller row and add middle cells. From 31 to 36 cells, all extra cells are middle cells.
- **Who is linked:** every middle cell gets links from two or three sensors, every muscle from three or four middle cells. From 16 cells, each muscle receives at least one quiet link. The 8-cell worm is wired more simply (section 12).
- **Guarantee:** the generator only accepts a wiring in which every sensor can reach muscles on both sides. The rest is drawn at random, so no two animals are alike.
- **The tail and ears do nothing useful.** The people who turn out to be the tail usually enjoy it most, and in turn 3 the tail becomes a language.

### Small groups

| People | Cells per person | Animal |
|---|---|---|
| 1 to 3 | – | Not playable |
| 4 to 7 | 2 | 8 to 14 cells, worm body |
| 8 to 15 | 2 | 16 to 30 cells, full animal |
| 16 to 36 | 1 | 16 to 36 cells, full animal |

A person with two cells sees two dots, one for each thumb. Each dot has its own threads, sparks and exhaustion. Two cells may share a person only if:

1. They are not two ends of the same link.
2. They are not the left and right version of the same part.
3. They do not feed the same cell, where the group is large enough to avoid it.

Without these rules, one person could solve part of the puzzle alone.

### Joining late and dropping out

- **Late arrivals** become the twin of an existing cell: both phones show the same dot and either tap counts. At the next night, a twin gets its own middle cell while there are fewer than 36.
- **A lost connection** changes nothing for 20 seconds. After that the cell runs on its habits. Anyone who returns before night gets their cell back. A middle cell still missing at night counts as injured (turn 2). A sensor or muscle is too important for that, so it goes to a twin or stays on habit.
- **More than 36 people:** the extra people stay twins.

## 5. How it learns

Every learning link has a strength from 5 to 100 and starts at 30. The two threads from the world into a sensor count as links too, so sensors can also form habits. Turn 4 depends on that.

| Event | Change |
|---|---|
| Sender fires, receiver answers 0.2 to 2 seconds later | +3 |
| Sender fires, receiver does not answer | −2 |
| Link unused for 15 seconds | −1 |
| **Gold wave** (food): link used in the last 10 seconds | +8 |
| **Pain** (thorns, wall): link used in the last 5 seconds | −10 |

The gold wave runs across every phone as an opening ring. The 2-second window is wide on purpose, to leave room for reaction time and slow school Wi-Fi. Links from quiet cells have a fixed strength and do not learn.

**Habits.** From strength 70, a link fires its receiver by itself after 0.4 seconds, unless the player holds. The player's job changes from doing to preventing.

**What keeps it stable:**

- By day, no link rises past 60. Only a night can carry it over, so the first day has no habits at all. After that it can grow to 100.
- All links into one cell share a budget of 160. Beyond that, the other links shrink. At a threshold of 70, a cell can have two habits, never three.
- Exhaustion, one-way signals and quiet cells stop chain reactions.

**Overload.** If a third of all cells fire without any signal within 2 seconds, the picture slowly fades to white and the animal drops. All phones rest for 4 seconds and nothing is learned.

## 6. Day and night

**By day, no talking.** The room communicates only through the animal. The garden holds glowing fruit, thorns, bitter berries, walls and a pool.

**At night, talking is allowed.** A night lasts 3 minutes:

1. **Talk (2 minutes).** The projector is dark except for the sleeping animal. People find out who they are linked to: »I only glow when you tap.«
2. **Dream (1 minute).** Each phone replays its three most used links of the day, one after another, as a rhythm of four pulses.

| During the dream | Effect on the link |
|---|---|
| Tap along to at least three pulses | Keeps the day's growth, +15 |
| Do nothing | Loses half of the day's growth |
| Hold | −30: a bad habit is pushed away |

The projector shows the dream as a distorted garden, shaped by what the room is keeping.

## 7. The four turns

### Turn 1: Habit (days 1 and 2)

- **Day 1** is slapstick. The animal flops, spins and hits things. Fruit lies close by, so the first gold wave comes early.
- **Night 1** is the first time anyone may speak.
- **Day 2** brings the first habits. Some cells fire by themselves, and the animal gets faster because habits react more quickly than people do.
- **The sting:** mistakes become habits too. Players now need to hold, and holding is expensive.

### Turn 2: Injury (day 3)

- A storm passes at the start of the day. One middle cell in six dies, rounded up, and goes dark for good. Every sensor keeps a path to at least one muscle.
- New links of strength 30 grow between the neighbours of each dead cell, so the room can rewire around the gap.
- **The people affected are not out.** They become **witnesses**: they walk to a side screen or the teacher's device and see the whole wiring live, without names. They must stay silent until night. Then they are the only ones in the room who have seen the whole.
- Someone with two cells loses at most one and keeps playing instead.

### Turn 3: The other (day 4)

A second animal enters the garden. The room is split in two, and the halves sit apart.

| Option | Problem |
|---|---|
| Cut the wiring in half | Destroys everything the room has learned |
| Two animals from the start | Halves the group for the whole game and needs twice the learning time |
| **Copy the animal (chosen)** | Each animal has only half its people |

The chosen version turns its problem into the point. Both animals carry the full wiring. Each person keeps their cell in one of them, and in the other it runs on habit alone. So each animal is half awake and half habit. Witnesses return and take over cells nobody holds.

The two are told apart by shape and sound as well as glow. They see each other as movement, feel each other as touch, and share too little fruit. The game sets no goal and comments on nothing.

### Turn 4: Hands off

- **The last night** is short. The game announces that the animal is old, and old animals need less to follow a habit. The threshold drops from 70 to 50.
- Everyone lays their phone face down. The two animals live one more day on their own. Their senses still pulse, so they still react to the world.
- **If too little was learned,** an animal stays lying down and breathes. The light moves across it and the other animal may come by. This is a valid ending and is not presented as failure.
- At sunset both animals lie down to sleep. The game never says that they die.
- Then the wiring appears, with each person's name at their cell. For the first time everyone sees what they were.

**Closing questions:** Who played just now? Did it want the fruit? Did it know something that none of you knew?

## 8. Timetable

| Minute | Phase | Length |
|---|---|---|
| 0–4 | Join; the only instruction is »You are a part of it. Tap when you think it is right.« | 4 |
| 4–9 | Day 1 | 5 |
| 9–12 | Night 1 | 3 |
| 12–17 | Day 2 | 5 |
| 17–20 | Night 2 | 3 |
| 20–21 | Storm | 1 |
| 21–26 | Day 3 | 5 |
| 26–29 | Night 3 | 3 |
| 29–34 | Day 4, the other | 5 |
| 34–36 | Last night: 1 minute talk, 1 minute dream | 2 |
| 36–40 | Hands off | 4 |
| 40–45 | Wiring and discussion | 5 |

When time is short, leave out day 3 and night 3 along with the storm (9 minutes). Turn 4 should never be cut.

## 9. When someone plays against the group

Sabotage should be boring, harmless and never visible to the class. An audience is usually the reward.

| Behaviour | What the game does |
|---|---|
| **Hammering:** more than three taps without a signal in 10 seconds | The cell tires. Its exhaustion grows from 1 to 2 to 4 seconds, and its signals teach nothing. It recovers after 10 calm seconds. |
| **Idle:** no touch for 40 seconds | The phone asks for a touch. After 10 more seconds a weak autopilot answers the strongest thread only, and this teaches nothing. Any touch ends it. |
| **Several people cause overload on purpose** | Tired cells no longer count towards overload, so it cannot be repeated at will. |
| **Deliberately wrong answers** | They look like honest mistakes and are treated as such. Unrewarded links stay weak, and the night can push them away. |
| **Still disruptive** | The teacher mutes the cell. |

- **Muting** happens on the teacher's own device, never on the projector. The phone keeps glowing, but its taps reach nobody and the autopilot takes over. The teacher can undo it at any time.
- **Holding back is not idling.** Staying silent is often right, so the idle prompt asks only for a touch and never for a tap in the game.
- **The projector never shows** who tapped how often, who caused an overload, who was muted or who was replaced by autopilot. The final wiring shows names and links, and no judgement.
- **No free text** anywhere, so there is nothing to misuse. Guest names appear only at the end, and the teacher can hide any name beforehand.

## 10. Leading the game

The teacher starts, pauses and skips phases, mutes cells and hides names. They are not a cell themselves. Their device shows the wiring with names, so it must not be mirrored to the projector.

**Care for the class:**

- Nothing flashes more than three times a second. Overload is one slow fade, and is not called a seizure.
- Every signal differs in shape and position as well as colour.
- Injury can touch on real experiences, so the storm can be switched off. Day 3 then continues without it.

## 11. Fit with TT

- **Joining:** `beitreten` in `api/live_raum.py` already handles session codes, accounts and guests, and `Verbindungen` counts several tabs as one person. The frontend has `useLiveSocket`.
- **The server has to run the animal.** Wiring, learning and position live in one place, and phones only send tap and hold. The projector draws what it receives.
- **Saving:** live rooms exist only while someone is connected. The wiring is therefore saved at the start of every night, so a lost room can continue from there. It is deleted when the session ends.
- **Phone screens may go dark** by themselves. Browsers only allow a page to prevent that over HTTPS. Without it, people have to extend the screen timeout.
- **Interface:** join page, session list and host header follow `docs/styleguide.md`. The dark player screen is a deliberate exception.

## 12. First step: the worm test (built)

This tests the one thing that can sink the idea: whether a silent room gets past noise. It runs in TT as the simulation »Nobody« (slug `nobody`).

**Setup.** Up to eight people form one worm; a larger group plays several worms at once, up to six. With four to seven people in a worm, some hold two cells. The worm has one eye with two sensors: »light ahead« (within 60° to either side) and »no light ahead«. One of them always pulses, every 3 seconds. The light sits 7 body lengths away, out of sight where possible, and moves when reached. Left and right are swapped at random. There are no nights, so the daytime limit of 60 is lifted.

| From | To |
|---|---|
| Light ahead | Middle 1, Middle 2, Quiet cell |
| No light ahead | Middle 2, Middle 3, Quiet cell |
| Middle 1 | Left, Right |
| Middle 2 | Left |
| Middle 3 | Left, Right |
| Quiet cell | Right (blocks) |

**Why it can be solved.** With light ahead, both sides must pull. Without it, only one may pull, so the worm turns until it sees the light. One way: the quiet cell answers »no light« and ignores »light«. If everyone answers everything, the right side is always blocked and the worm circles forever.

**Changed from the first version**

- The quiet cell now listens to both sensors. When it only heard »no light«, answering everything solved the test by accident.
- **Loosened:** wider view (60° instead of 45°), light closer (7 instead of 8), threads glow longer (2.5 instead of 2 seconds), and two lights within five minutes are enough. They no longer have to come in a row within 75 seconds each.
- A habit waits 1 second instead of 0.4 before it fires, so a person has time to hold. Holding weakens a link by 10 instead of 2, so a room can get rid of a bad habit without a night.

**Simulated groups**, 100 runs each on the real rules, with 0.4 to 1.1 seconds of reaction time and delay. »Wrong« is the chance that a cell does the opposite of what is right. These players already know the solution, so this does not show whether people can find it.

| How the group plays | Two lights in five minutes |
|---|---|
| Always right | 100 % |
| 10 % wrong | 100 % |
| 20 % wrong | 88 % |
| Everyone answers everything | 0 % |
| Coin toss at each signal, or random tapping | 0 % |

**Passed** if two out of three worms reach two lights within five minutes, without talking.

**If it fails,** change one thing at a time, in this order: slower pulses, one minute of talking halfway through (use »Pause«), a wider field of view. If it still fails, the game should not be built in this form.

**Look.** The projector shows a night garden in three.js with custom shaders (`frontend/src/lib/nobody/shader.ts`): moss with a glowing nerve network that answers every move, grass that bends around the worm, and a wall of tall grass. Post-processing adds bloom, a golden shockwave for food, a closing dashed ring for pain and slow mist for overload. All worms share one renderer (`garten.ts`), and quality drops by itself on slow computers; `?guete=0` to `?guete=3` fixes it. Without WebGL there is a flat drawing. The phone's cell has its own small shader without three.js (`zellglut.ts`).

## 13. Order of work

1. Worm test, with plain shapes and no garden
2. Full animal with days, nights and habits (turn 1)
3. Injury and witnesses (turn 2), two cells per person, protection against disruption
4. Second animal and hands off (turns 3 and 4)
5. Garden, sound, dreams and the final wiring picture

Muting and tiredness are needed as soon as a whole class plays, so step 2 should not go into a lesson before step 3 is done.

## 14. Open decisions

- **Title:** »Nobody« or a German one such as »Niemand«
- **Subject:** a biology or computer science activity, or a game without a subject
- **Ending:** whether a class may keep its animal beyond the lesson. This design says no, because the farewell gives turn 4 its weight.
