# Handover: sims as modules (one folder + one manifest)

**For:** a Fable 5.2 session picking this up cold.
**Written:** 2026-12-14 (Mon). Planned window: Mon 14 – Fri 18 Dec 2026, weekend as buffer.
**Status:** planned, nothing implemented. Start with Day 1.
**Updated 2026-12-16:** the user added server saves (decision 5, steps S1–S3).
With them the plan no longer fits the 14–18 Dec window; spill into week 2.

## Goal

TT should work as a framework: a new simulation (or ToolSession-based game)
is **one manifest file plus its own code**, with no edits in central registries.
Definition of done for the week: a pilot sim created by the scaffolder runs
everywhere (overview, page, QR/play, TaskCrawler station, availability grid,
subject filter, help) **without touching any file outside its own folders**.

## Decisions already made (do not reopen)

1. **Format: one JSON manifest per module**, read directly by both Python and
   TypeScript. No TS source of truth, no Python codegen.
2. **Location:** `frontend/src/module/<slug>/modul.json`. Component and lib
   files **stay where they are** (`components/<slug>/`, `lib/<slug>/`). No mass
   folder moves; that would add history noise and conflict with parallel sessions.
3. **Scope this week: ToolSession tools only** — everything in `SESSION_TOOLS`
   (`api/routers/tool_sessions.py`), i.e. all sims plus ToolSession-based
   activities/tools such as `tippen`, `maus`, `elemon`, `bestiarium`,
   `challenge`, `pixel`, `main-character`, `ruhe-safari`.
4. **Out of scope: games with their own tables** (Caputh, Bingo, TaskCrawler,
   Auction, Lückentext, Barometer, Exit-Ticket, Wettschreiben, Schreibraum,
   Fragmente, Curriculum). They are week 2: router/models/`JoinCodeTool`
   auto-discovery. Don't start it.
5. **Added by the user 2026-12-16:** saves that outlast a session live in the
   database, the Bestiarium gets server saves, and achievements persist. See
   "Server saves" below.

## Read first

- `docs/sim-integration.md`: every place a sim is registered today. This is
  the list you are collapsing.
- `docs/styleguide.md`: binding for any UI.
- Example sim registered everywhere: `dla`. `git grep -n '"dla"\|dla:'`.

## Facts about the current state (verified 2026-12-14)

- **14 or so registration points** per sim, across Python, TS and YAML. The
  title "Fraktales Wachstum" is hand-typed in about 10 files.
- Registries and their shape:
  | File | Shape |
  |---|---|
  | `api/tool_catalog.py` | `CatalogTool(slug, label, icon, surface, {"use": _cap(True, True)})`, label = icon + " " + title |
  | `api/routers/tool_sessions.py` | `SESSION_TOOLS` tuple; also `REF_TOOLS`, `OHNE_INHALT_MOEGLICH`, `OEFFENTLICHER_INHALT` (leave these three as they are) |
  | `api/exitgame_katalog.py` | `WERKZEUGE["dla"] = {"name", "config": {"reiter": "a\|b"}, "hinweis"?}` |
  | `frontend/src/app/play/simulation/[code]/page.tsx` | `TOOLS` map `{ title, icon, node }`, **~60 static imports** (every player downloads every sim) |
  | `frontend/src/app/simulationen/page.tsx` (+ `aktivitaeten/`, `tools/` pages) | cards `{ slug, href, icon, title, description, color }` |
  | `frontend/src/components/exitgame/SimStation.tsx` | `SIM_STATIONEN.<slug> = { name, icon, Komponente: laden(() => import(...)) }` |
  | `frontend/src/lib/gebaeude/exitgame.ts` | `OBJEKT_FUER_SIM.<slug> = "mikroskop"` etc. |
  | `frontend/src/lib/faecher.ts` | `STANDARD_FAECHER.<slug> = [...]` |
  | `frontend/src/lib/featureHelp.ts` | `FEATURE_HELP.<slug> = { title, intro, sections }` (1257 lines) |
  | `features.yml`, `README.md` | feature list; `id` = slug links the wiki |
  | `frontend/src/app/simulationen/<slug>/page.tsx` | ~60 thin pages: `RequireAccount` + component + `ToolSessionBar` |
- **slug ≠ path in places:** `bildformate` lives at `/simulationen/bilder`.
  The manifest needs an explicit `pfad`.
- **Special cases in the play page** that won't fit a plain `node`:
  `medien` (props `speicher`, `live`, `sitzungFrei={sitzungAllesFrei(session)}`)
  and `playalong` (`PlayAlongSpieler` with `zugang`). `SimStation` wraps
  `medien` in `MedienMitRaum`. Keep these in a small hand-written
  `SONDERFAELLE` map; don't bend the schema around them. Search for others.
- **Containers see different folders.** The `api` container mounts only
  `./api`, `./data` and `./features.yml` (as `/workspace/...`). The API finds
  `features.yml` via `Path(__file__).parent.parent.parent` (see
  `api/routers/ueberblick.py`). So add to `docker-compose.yml` for `api`:
  `- ./frontend/src/module:/workspace/frontend/src/module:ro`. With the same
  relative path, the no-Docker install (`install --no-docker`, API runs from
  the repo) works unchanged. Check `docker-compose.dev.yml` and
  `desktop/`/`build.bat` (Electron build) for the same need.
- `frontend/tsconfig.json` already has `resolveJsonModule: true`.

## Target design

### `frontend/src/module/<slug>/modul.json`

```json
{
  "slug": "dla",
  "titel": "Fraktales Wachstum",
  "icon": "🪸",
  "bereich": "simulationen",
  "pfad": "/simulationen/dla",
  "beschreibung": "Wandern, dann haften: …",
  "farbe": "#14b8a6",
  "faecher": ["Physik", "Chemie", "Mathematik", "Biologie", "Informatik"],
  "komponente": "@/components/dla/Wachstum",
  "ansicht": "@/lib/dla/sitzung#dlaAnsicht",
  "rechte": { "use": { "teacher": true, "student": true } },
  "station": {
    "config": { "reiter": "flaeche|raum|erklaerung" },
    "hinweis": null,
    "objekt": "mikroskop"
  },
  "standalone": false,
  "speicher": { "maxKB": 64 }
}
```

- `speicher` is optional: omit it and nothing is saved per account (step S1).
  Put it in the schema on Day 1.
- `station` is optional (no TaskCrawler station = omit it).
- `rechte` mirrors `CatalogTool.capabilities` exactly.
- Write a JSON Schema at `frontend/src/module/modul.schema.json`, and validate
  it in both test suites.
- Help text: Day 4 moves `FEATURE_HELP[slug]` into `"hilfe"` in the manifest.
  Until then it stays in `featureHelp.ts`.

### Readers

- **Python:** `api/module.py` globs `frontend/src/module/*/modul.json` once at
  import and exposes `MODULE: dict[str, dict]`. `tool_catalog.py`,
  `SESSION_TOOLS` and `exitgame_katalog.WERKZEUGE` add those entries to their
  hand-written non-module entries. They are not replaced wholesale.
- **Frontend:** `frontend/scripts/module-index.mjs` writes
  `frontend/src/module/index.gen.ts`: manifest data plus
  `lazy(() => import("<komponente>"))` per module. Turbopack can't glob at
  runtime, so the generated file is committed. Hook it into `predev`/`prebuild`,
  and add a vitest that fails if `index.gen.ts` is stale.

## Day plan (each step has its check)

### Day 1 (Mon): manifests exist, nothing reads them yet
1. Schema + `scripts/module-extract.mjs` (or `.py`). It reads today's
   registries and writes one `modul.json` per `SESSION_TOOLS` slug. **Generate,
   don't hand-type.** Descriptions/colours come from the overview pages,
   subjects from `faecher.ts`, station data from `exitgame_katalog.py` +
   `OBJEKT_FUER_SIM`, component path from `SimStation.tsx` / play page imports.
2. Report slugs the script couldn't fill completely (missing card, no
   component import). Fix them by hand, then list them in the commit message.
3. `api/module.py` + an equality test in `api/tests/test_module.py`: for every
   manifest, `tool_catalog`, `SESSION_TOOLS` and `WERKZEUGE` hold the same
   data. Same idea in vitest for `faecher`, `SIM_STATIONEN`, `OBJEKT_FUER_SIM`
   and the cards.
**Check:** both equality tests are green; `git diff` touches no existing behaviour.

### Day 2 (Tue): frontend reads the manifests
1. `index.gen.ts` + generator + staleness test.
2. Switch consumers to the index: overview cards (`simulationen`, plus
   `aktivitaeten`/`tools` for their module entries), play `TOOLS` map (now
   lazy, with `SONDERFAELLE`), `SIM_STATIONEN`, `OBJEKT_FUER_SIM`,
   `STANDARD_FAECHER`.
3. One dynamic route `app/simulationen/[slug]/page.tsx` for the **thin**
   pages only. A page is thin if it is exactly `RequireAccount` + component +
   `ToolSessionBar` + `ansicht`. Delete only those; keep every page with extras.
   The URLs must not change.
**Check:** `npx tsc --noEmit -p tsconfig.json` and `CI=1 npx vitest run --no-color`
in `frontend/` (specifically `faecher.test.tsx`, `SimVorgaben.test.tsx`,
`vorlageDialog.test.tsx`). Then `docker restart hauspokal-frontend` (prod build,
several minutes; restarting without asking is allowed). In the browser, check 5
sims, including `bildformate`, `medien` and `playalong`: overview, direct URL,
QR/play code, TaskCrawler station. Compare play page bundle size before and after.

### Day 3 (Wed): backend reads the manifests
1. `tool_catalog.py`, `SESSION_TOOLS` and `exitgame_katalog.WERKZEUGE` take
   module entries from `api/module.py`; hand-written entries for non-module
   tools stay.
2. Docker compose mount (see facts). Recreate the api container.
3. Delete the Day 1 equality tests that now compare a thing with itself, and
   keep the schema validation.
4. `PRUEFUNGEN` (`api/routers/sitzungen.py`, 4 entries) stays as it is.
   It isn't worth a plugin mechanism.
**Check:** the full backend suite in the container (command below), especially
`test_tool_sessions.py::test_every_joinable_tool_can_open_a_session`. Then the
admin availability grid and `/availability/me` in the browser.

### Server saves (added 2026-12-16): after Day 3

Today only session-bound state reaches the database (`sitzung_staende`, via
`useSimStand`, 16 kB). It stays as it is. Everything below is new.

#### S1: the store
1. Table `modul_staende`: `slug`, `student_id` / `teacher_id` (cascade on
   delete, unique with `slug`), `daten` (JSON), `version`, `aktualisiert_am`.
   Accounts only: guests stay in the browser.
2. `GET` / `PUT /api/speicher/{slug}`. Only slugs with `speicher` in the
   manifest; size cap from `speicher.maxKB`; a `PUT` with an old `version` gets
   409.
3. Frontend: `localStorage` under `personSchluessel` stays the working copy and
   is mirrored to the server (pull on login, push throttled after writes), so
   synchronous readers keep working. `medien` already mirrors this way
   (`hp_medien_spiegel:`). Offer it as `useModulSpeicher(slug, start)`.
4. First sync: never push before the server has answered (same trap as in
   `useSimStand`). Only a local save under the person key: upload it. Server
   save exists and the local copy has no unsent changes: take the server's.
   Both changed: ask the person. Never adopt a key without person suffix
   silently; on a shared PC its owner is unknown.
5. Retention: `retention.py` only walks `JOIN_CODE_TOOLS`, so add a separate
   purge (proposed: untouched for 12 months), called from
   `_purge_last_school_year`.
**Check:** backend tests for cap, 409, account deletion and purge; a frontend
test for two people on one browser.

#### S2: Bestiarium
1. Move the `hp_bestiarium` stand to the store. Language, style, camera and the
   other `hp_bestiarium_*` settings stay on the device.
2. Run a stand from the server through the cleanup in
   `lib/bestiarium/speicher.ts` (`importiere`), and test that every `Stand`
   field survives the round trip.
3. 64 kB is a guess. `entdeckt`, `gesichtet` and `begegnet` grow and `platz`
   changes while walking: measure a late-game save before setting the cap and
   the push interval.
4. No automatic merge (`tasche` and `taler` go down as well as up).
**Check:** play on one browser profile, sign in on another, and the cards, bag
and Bestiarium achievements are there. The session report to the dashboard
still works.

#### S3: achievements
1. Bestiarium's own achievements are in `Stand.erfolge`, so S2 covers them. Add
   the Bestiarium to `lib/erfolge/register.ts`, where it is missing.
2. Before anything uploads, every store that `register.ts` reads must be per
   person. Most use fixed keys today (for example `hp_pse_rallye`,
   `hp_hacking_stand`, `hp_klikk_stand`), and `lies()` takes the best value
   across all profiles on the device. Uploading that view would give one
   pupil another's achievements.
3. Table of reached achievements (person, tool, id, value, date). A `PUT` only
   adds: highest value, earliest date. `/erfolge` shows server and local
   together. Values come from the client, so they never award house points.
4. This keeps the record on `/erfolge`. A tool's own progress screen only comes
   back on another device once that tool's stand uses S1.
5. Not covered: `ruhe-safari` (per device by design) and `taskcrawler` (week 2).
**Check:** two accounts on one browser see only their own; the same account on a
second browser sees its achievements.

### Day 4 (Thu): docs, help, extras
1. Move `FEATURE_HELP` entries for modules into `"hilfe"` (by script). The
   lookup reads the manifest first, then `featureHelp.ts`.
2. `features.yml`: add a test (or generator) that every module has an entry
   with `id: <slug>` and matching title. Keep `features.yml` as the
   wiki/README source; don't generate the whole file.
3. `standalone: true` flag replaces the hand list in `frontend/standalone/main.tsx`
   if that is clean; otherwise leave it and note why.
4. `lib/quellen/register.ts` and `lib/erfolge/register.ts`: leave central
   unless a module-owned file is trivial. Don't force it.
**Check:** `python scripts/wiki/wiki_inhalt.py` gives no unexpected diff
in `data/wiki/tt-wiki.json`; `/erfolge` and Lexi help still show everything.

### Day 5 (Fri): scaffolder, conformance, pilot
1. `npm run neu-sim <slug>` writes `modul.json`, the component with `SimKopf`
   + tabs, `lib/<slug>/sitzung.ts`, a vitest, and a `features.yml` stub.
   Follow `docs/styleguide.md`.
2. One conformance test over all modules: the schema is valid, the component
   renders without `vorgabe`, help exists, at least one subject, the `station.config`
   keys are accepted by the component, and the `features.yml` id exists.
3. Rewrite `docs/sim-integration.md` to "one folder, one manifest"; keep
   §8 (pitfalls).
4. **Pilot:** create a tiny new sim with the scaffolder alone. It must appear
   everywhere with zero edits outside its own files. If anything needs a
   central edit, that's a bug in the framework; fix the framework. Give it
   `speicher` and check that its save follows the account to a second browser.
**Check:** pilot visible in overview, QR/play, TaskCrawler station, availability
grid, subject filter, Lexi help. Remove the pilot afterwards or keep it as the
reference example; ask the user which.

## Commands

```bash
# Backend tests (only in the container; local Python lacks `cryptography`)
MSYS_NO_PATHCONV=1 docker exec -e DATABASE_URL="sqlite:///:memory:" hauspokal-api sh -c \
  "cd /workspace && python -m pytest api/tests -p no:cacheprovider -o addopts='-n 4' -q --timeout=90"

# Frontend (in frontend/)
npx tsc --noEmit -p tsconfig.json
CI=1 npx vitest run --no-color
```

- Known flaky under load (pass when run alone): `SchreibraumList`,
  `MausFenster`, `PlayGame`, `PlayHandoff`, `Tippen`, `AdminQuellen`,
  `Periodensystem`, `bossEinbettung`; backend `test_seating.py` PDF export.
  Re-run the single file before debugging.
- `npx vitest run | tail` swallows vitest's exit code. Never chain `&& git commit`.
- After the compose change, the api container must be recreated
  (`docker compose up -d api`), not just restarted.

## House rules (from the user's memory, binding)

- **`feat/module-framework` is merged into `main`** (2026-12-16) and deleted.
  Everyday work goes on `main`, large rebuilds in their own branch;
  **never push** unless asked.
- **Stage files explicitly** (`git add <file>`), never whole folders. Other
  sessions often work in the same checkout. The registry files are hot spots,
  so commit each day's step in small commits.
- **Subagents:** forbid `git stash/checkout/restore/reset` and nested subagents
  in every worker prompt. One worker wiped unsaved work this way before.
- **No real data** (names, logins) in tests, examples or commits.
- **No typed `\u` escapes.** They end up as invisible characters. Build them
  with `String.fromCharCode` and check with `od -c`.
- **LaTeX in TS template literals:** `\\frac`, not `\frac`. Write such files
  with the Write tool, not a Bash heredoc.
- **Colours only as tokens** (`bg-surface`, `.card`, …); SVG attributes
  don't understand `var(--…)`.
- **Update README.md + features.yml** in the same change when features change.
- graphify: only when the user asks.
- The user writes German in the app; UI text and identifiers stay German.

## Risks / watch for

- Tue and Wed rewrite the files other sessions touch. Check `git status`
  before starting, and keep those days free of parallel sim work.
- Bundle splitting the play page: check that guests (token, no account)
  still load lazily imported sims. `SimZugangGeben` and context providers must
  wrap the lazy component, inside `Suspense`.
- Manifests generated on Day 1 are only as good as today's registries. Where
  registries disagree (titles that differ between card and catalog), the card
  wins, and the difference is listed in the commit message.
