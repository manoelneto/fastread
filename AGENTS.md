<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# fastread

RSVP speed reader. Paste an article, read it one flash at a time at a fixed
focal point. Single user, local only — there is no auth and no multi-tenancy;
do not add either without being asked.

## Stack

Next.js 16 App Router · TypeScript · Tailwind v4 · shadcn/ui · Postgres via
Docker Compose · Drizzle ORM · pnpm. Use pnpm, never npm or yarn.

## Layout

| Path | What lives there |
| --- | --- |
| `src/lib/rsvp.ts` | Tokenising, chunking, pivot, pacing. Pure functions, no React. |
| `src/components/rsvp-reader.tsx` | The reader. The only client component of substance. |
| `src/app/actions.ts` | Server actions: create, delete, save progress. |
| `src/lib/articles.ts` | Read queries for the library and reader pages. |
| `src/db/schema.ts` | Drizzle schema. Source of truth for the database. |
| `scripts/browser-check.mjs` | Playwright end-to-end check of the real UI. |

Keep reading logic in `src/lib/rsvp.ts` as pure functions. It is the part worth
testing directly, and pulling it into the component makes it unreachable.

## Invariants

These are the product, not implementation details. Breaking one silently makes
the reader worse in a way that is hard to notice:

- **The pivot letter never moves horizontally.** It is pinned by a
  `grid-cols-[1fr_auto_1fr]` layout with the flanking text right- and
  left-aligned. Any change to the flash markup must preserve this.
- **A chunk never straddles a sentence or paragraph boundary.** A flash must not
  mix the tail of one thought with the head of the next.
- **WPM means words per minute, not flashes per minute.** A chunk's duration is
  the sum of its words' pacing multipliers, so raising chunk size buys fewer eye
  events at the same reading rate — it does not speed up or slow down reading.
- **Progress is stored as a word index, never a chunk index.** Chunk boundaries
  move when the size changes; word positions do not. Changing chunk size must
  re-anchor via `chunkIndexForWord`, not reset the position.
- Single-word pivots use the length-based ORP table; multi-word chunks measure
  35% across the whole group. Do not unify these — they answer different
  questions. See the README section on the red letter.

## Commands

```bash
pnpm db:up          # postgres on localhost:5433, must be running for anything
pnpm dev
pnpm lint           # react-hooks rules are errors here, not warnings
pnpm build
pnpm check:browser  # needs pnpm dev already running
```

## Working on this

- Run `pnpm lint` before committing. The `react-hooks` rules in this config
  reject `setState` called synchronously in an effect body and refs written
  during render; both are real bugs, so fix the code rather than the rule.
- Verify reader changes with `pnpm check:browser` against a running dev server.
  Assert on geometry and DOM state, not screenshots — screenshots fail in this
  headless environment.
- `innerText` on the flash element inserts newlines around the pivot span
  because the three spans are grid items. Use `textContent` to read the word.
- Schema changes go through `pnpm db:generate` then `pnpm db:migrate`. Commit
  the generated files in `drizzle/`. Never hand-edit an applied migration.
- `.env.local` is gitignored; `.env.example` is tracked. Keep them in step.
