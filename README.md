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
- **Chunk mode**: 1–4 words per flash. Chunks never straddle a sentence or
  paragraph boundary, and the pivot sits on the middle word so the group stays
  balanced around the same fixed column.
- Progress + WPM + chunk size saved per article, autosaved every 3s, resumes
  where you left off. Position is stored as a word index, so changing chunk size
  re-anchors on the word you were reading instead of losing your place.

WPM always means words per minute, not flashes: a 3-word chunk holds the screen
three times as long, so raising chunk size buys you fewer eye events at the same
reading rate.

Keys: `space` play/pause · `←`/`→` step (shift = 25) · `↑`/`↓` speed ±25 wpm ·
`1`–`4` words per flash.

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
- `reading_progress` — one row per article: word_index, wpm, chunk_size, completed_at
