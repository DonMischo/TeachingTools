# Plan: lesson lock (lock a class to the tools in use)

**Written:** 2026-12-16. **Status:** plan only, nothing implemented.

## What the teacher wants

1. Open a session, pick a pool of pupils (for example a class).
2. Logged-in pupils in that pool cannot switch to other tools or sims.
3. Allow more tools on the fly during the lesson.
4. A blackscreen.

## What exists (read in the code, not run)

- Sessions can carry `class_id` / `group_id`; `api/scoping.py` validates them.
- `GET /api/tool-sessions/fuer-mich` (`routers/tool_sessions.py`) finds a
  pupil's class and group sessions, and `SimSitzungAuto` puts them into one.
- `api/availability.py` (`is_allowed`, `resolve_user`) already decides per
  pupil which tools show up.
- No single sim page checks availability, and `RequireAccount` doesn't either,
  so a direct URL opens a hidden sim.
- `useAvailability` caches for 5 minutes.
- `ws_identity` (`api/ws_auth.py`) identifies a pupil on a WebSocket.

## Design

### Data
One table `unterricht`: `teacher_id`, `class_id` or `group_id` (exactly one),
`werkzeuge` (list of `{slug, code?}`), `aktiv` (slug), `schwarz` (bool),
`schwarz_text`, `beginn`, `bis`, `beendet_am`.

Not `LessonSession`: that name is the Stundenplaner's teacher guide.

### API (`/api/unterricht`)
- Teacher: start, add / remove a tool, set `aktiv`, blackscreen on / off,
  extend, end.
- Pupil: `GET /mein` returns the lock that applies, or nothing.

### Server enforcement
While a pupil is locked, `is_allowed` and `resolve_user` return false for every
tool not in the lock. Cards disappear and gated endpoints answer 403. Teachers
and admins are never narrowed.

### Pupil side: one gate in `AppShell`
- Covers both branches, including the fullscreen `/play/` pages.
- **Default deny by path.** Allowed: the pages of the allowed tools, the
  `/play/…` page of the lock's codes, and logging out. Everything else goes to
  the `aktiv` tool. This needs a slug to path map for the allowed tools only
  (`bildformate` lives at `/simulationen/bilder`; a module manifest's `pfad`
  replaces the map later).
- The sidebar shows only the allowed tools, so pupils can switch between them.
- A tool with a session code puts the pupil into that session (the same
  `sessionStorage` key `SimSitzungAuto` reads).
- Blackscreen: a full-screen black layer above everything, with an optional
  line of text. A freshly loaded page asks for the state before showing content.
- On a change, invalidate the `availability-me` query.

### Delivery
Poll `GET /mein` every 3 seconds. A socket through `ws_identity` can replace it
if that feels slow. The poll also tells the server who is connected.

### Teacher side
- A button in the session host header: »Klasse binden«, then pick the pool.
- While a lock runs, a bar on every teacher page (per `docs/styleguide.md`):
  allowed tools and »＋ Werkzeug«, »Alle hierher«, »Bildschirm aus«, time left,
  »Beenden«, and »24 von 28 verbunden«.

## Proposed defaults (change freely)

| Question | Proposal |
|---|---|
| Who may lock a class | any teacher; admins may end any lock |
| It must end by itself | after 90 minutes, extendable; also when its session closes |
| Pupil sees | »Gesperrt von <Lehrkraft> bis hh:mm« |
| Pupil is in two locked pools | union of the allowed tools; newest blackscreen wins |
| Second teacher locks the same pool | ask to take over |
| Server unreachable | keep the last state until `bis`; lift a blackscreen after 2 minutes |

The expiry matters: with a school server reachable from home, a forgotten lock
must not follow pupils into the evening.

## Limits

- This locks TT, not the device. Other browser tabs and apps keep working, and
  closing the tab ends the blackscreen. Real lockdown needs device management or
  a kiosk browser.
- QR guests belong to no class: they are neither locked nor blacked out.
- A pupil who logs out leaves the lock and gets what is reachable logged out.

## Steps

1. **Gate.** One shared component in `AppShell` that blocks a tool page by URL
   when availability says no. Check: a test, and a disabled sim in the browser.
2. **Lock.** Table, API, enforcement in `availability.py`. Check: backend tests
   for class, group, union, expiry, and teachers not being narrowed.
3. **Pupil side.** Poll, path lock, sidebar, session join. Check: two browsers
   (teacher and pupil), tool added on the fly appears within seconds.
4. **Teacher side.** Button and bar.
5. **Blackscreen.** Layer, text, the unreachable-server rule.

No dependency on the module framework
(`docs/handover-modularisierung.md`).
