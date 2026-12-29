# Akte Schulfest: design

**As of:** 2026-12-29. Covers "Databases" (number 9) from [lehrplan-offene-themen.md](lehrplan-offene-themen.md): MBI 78-daten-09, 12, 13, 14 and 15 (Gymnasium). It only touches "Large amounts of data" (910-daten-01, 02), so those goals are not linked.

The golden rubber boot is gone from the winners' podium. Sixty guests stand in the school yard, and every query makes them walk. At the end the same filters find the student in a list without names.

## 1. What a student should take away

1. A table holds records, a record has fields, a key makes it unmistakable.
2. A query is a question about the data. AND narrows, OR widens, NOT turns round, brackets decide.
3. Data is split into several tables so that each fact stands in one place. Keys join them again.
4. Harmless details are enough to single out one person. Leaving out the name does not make data anonymous.
5. What helps: collect less, make it coarser, drop columns, check the smallest group.
6. Data says who was there. It does not say why.

## 2. What exists already

»Lebende Tabelle« covers cells and formulas, »Klikk« covers tracking inside an app, »Suchwerkstatt« covers web search. None has records, keys, joins or queries, and none lets anyone re-identify a person.

## 3. Four sheets

| Sheet | Content |
|---|---|
| 🕵️ Der Fall | Seven clues, one query each, then the accusation. Blocks with SQL beside them, or typed SQL |
| 🗂️ Drei Kästen | One long list and its contradictions, keys and joins, an own data model, INSERT / UPDATE / DELETE |
| ⌨️ SQL | Eight tasks written by hand, plus a free console |
| 👤 Anonym? | Find yourself among 240 people without names, then protect the list |

### The case

| Clue | Teaches | Left |
|---|---|---|
| Wore a cap | `=` | 60 → 23 |
| Shirt blue or green, against the light | AND with OR in brackets | 12 |
| Year 10 was on stage | NOT | 8 |
| Reached the top of the podium | comparison, ORDER BY | 6 |
| Wristband scanner at the podium | second table: only numbers, no people | |
| Whose numbers? | JOIN | 3 |
| Five waffle plates | COUNT, GROUP BY, ORDER BY | 1 |

The culprit had seen that the heel was loose and wanted to glue it before the ceremony. The database could not know that.

## 4. The crowd is the result

- **Gates** (standard): each AND part is a line painted on the yard. Whoever fails stays in front of it. OR is one line with several doors. The number that got through is painted on the ground.
- **Circles**: with two or three conditions, overlapping rings instead. AND is the lens, OR the whole shape.
- **ORDER BY**: a line-up. **GROUP BY**: queues form a bar chart made of people.
- **JOIN**: each matching visit becomes a ticket on the person's head. Three tickets are three rows.
- A table without people (only visits) puts bare number cards on the yard, and nobody reacts.

Whoever is in the result is printed in colour. Everyone else is only an outline.

`lib/akte/choreo.ts` turns query and result into places, lines and numbers. The 3D yard and the flat plan (fallback without WebGL, and a switch) draw the same choreography. The table below the yard is the keyboard and screen reader way to the same people.

**Look:** risograph print. Flat inks on cream paper, blue key ink with halftone shadows, colours slightly out of register, road-marking type on the ground. Own small renderer (`lib/akte/hof.ts`), because the shared stage in `lib/blockbild` brings sky, fog and tone mapping. `?takt` and `?guete=0|1|2` work as there.

## 5. Query engine

`lib/akte/sql/`: tokens → tree → result, written for this sim, no package. It interprets the tree; nothing a student types is ever run as code.

- SELECT with `*`, columns, COUNT, MIN, MAX, AVG, SUM, AS, DISTINCT; JOIN … ON; WHERE with AND, OR, NOT, brackets, BETWEEN, IN, LIKE; GROUP BY, HAVING, ORDER BY, LIMIT; INSERT, UPDATE, DELETE.
- Every result row remembers which records it came from. The crowd and the checks both use that.
- Blocks produce SQL text and go through the same engine.
- Errors are German sentences with a position.

**Checking:** a query is compared with a reference on the real data and on a second set of guests. A query that only happens to hit the right people fails on the second set.

## 6. Privacy in »Anonym?«

- The student picks six harmless details on the spot (way to school, minutes, birth month, ice cream, pet, writing hand). Making them up is fine and the sheet says so.
- They live in component state only: not in the account, not in browser storage, not in the session report, not in Lexi's events. A test holds this.
- The 239 others are generated. The one delicate column (»beim Weitwurf geschummelt?«) is rolled by the computer for everyone, the student included, and says so.
- Nothing is rigged: if six details do not single the student out, the sheet says that.
- Protection: each column exact, coarser or gone. Goal: smallest group of at least five, while the bike-rack question can still be answered. The sheet also names the limit: if a whole group gave the same answer, it is still exposed.

## 7. Not in it

- No live round with a class. Session dashboard only.
- No normal forms by name, no subqueries, no outer joins.
- No sound.
