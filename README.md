# fastread

Paste a news article, read it with RSVP (Rapid Serial Visual Presentation): words
flash one at a time at a fixed focal point, so your eyes never move.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind v4
- shadcn/ui components
- Postgres (Docker) + Drizzle ORM
- pnpm

## Setup

```bash
pnpm install
cp .env.example .env.local   # already present for local dev
pnpm db:up                   # postgres on localhost:5433
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000.

## Reader

- Word held at a fixed point; the red **pivot letter** (Optimal Recognition Point)
  stays in the same screen column for every word.
- Smart pacing: extra dwell on long words, commas, sentence ends, paragraph breaks.
- Progress + WPM saved per article, autosaved every 3s, resumes where you left off.

Keys: `space` play/pause · `←`/`→` step (shift = 25 words) · `↑`/`↓` speed ±25 wpm.

## Scripts

| Script | What |
|---|---|
| `pnpm dev` | dev server |
| `pnpm db:up` / `db:down` | Postgres container |
| `pnpm db:generate` | new migration from `src/db/schema.ts` |
| `pnpm db:migrate` | apply migrations |
| `pnpm db:studio` | Drizzle Studio |

## Schema

- `articles` — title, source, url, content, word_count
- `reading_progress` — one row per article: word_index, wpm, completed_at
