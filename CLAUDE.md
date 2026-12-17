## UI-Styleguide

Before building or changing any page, sim, game or activity UI, follow docs/styleguide.md. It defines the shared building blocks: SimKopf, ToolSessionBar, SitzungListe, SitzungKopf, SitzungDashboard and the tokens. Do not hand-roll headers, session lists, host headers or participant tables.

## Adding or changing a simulation

Read docs/sim-integration.md first. A sim is one folder and one manifest (`frontend/src/module/<slug>/modul.json`); start a new one with `npm run neu-sim <slug>` in frontend/. No central registry is edited. The doc also covers how a sim is structured and known pitfalls. Section 10 covers what Lexi (the helper) can do for a sim: tips, help offers, voice-over and guided tours (`lexi.json`).

## Activities with their own data

Sets of questions, cards or templates follow one flow (library → session → host page) and live in a package `api/aktivitaeten/<slug>/` with their own tables, removable from Admin → Module. Read docs/aktivitaeten-pakete.md before adding or changing one.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules (since 2026-11-24, on demand only):
- Use the graph only when the user asks for it (e.g. »frag den Graphen«, `/graphify`). Otherwise work with Read, Grep and Glob as usual, and ignore hook hints that suggest a graph query.
- When asked, query with exact symbol or file names (`graphify query "Walze DrehZaehlwerk Rechenblatt"`), not with prose sentences. The start node is matched by label, and ambiguous names such as `walze()` (four functions) otherwise pick an unrelated one. `graphify explain "<Symbol>"` and `graphify path "<A>" "<B>"` work the same way.
- No graph query is needed for files you just wrote or already know. Read or grep them directly.
- Do not run `graphify update .` by hand. It takes about 3 minutes, and the git hook rebuilds the graph in the background after every commit.
- `.graphifyignore` keeps data, assets and vendor files (frontend/public, data, presentations, package lists) out of the graph.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review.
- graphify-out/ is gitignored and local to each machine. On a fresh clone, run `graphify update .` once to build it.
- Subagents do not use the graph unless the user asked for it.
