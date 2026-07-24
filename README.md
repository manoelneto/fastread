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

## The red letter

The red letter is the **Optimal Recognition Point**. It is pinned to the same
horizontal column on every flash, so your eye parks there and never moves —
that is the whole trick, and everything else is arranged around it.

Which letter gets picked is purely a function of word length
(`orpIndex` in `src/lib/rsvp.ts`):

| Word length | Pivot index (0-based) |
| --- | --- |
| 1 | 0 |
| 2–5 | 1 |
| 6–9 | 2 |
| 10+ | 3 |

It sits slightly **left of centre**, not in the middle. Eye-movement research
finds recognition is fastest when the fovea lands around a third of the way
into a word, because the brain leans on the opening letters and the overall
word shape. The index is capped at 3 rather than scaling with length: at
`length / 3` a fifteen-letter word would pivot on the sixth letter, dragging
its leading letters far off to the left and making the line jitter.

The pinning is done with a three-column grid, `[1fr auto 1fr]`: the text before
the pivot is right-aligned in the first track, the pivot occupies the `auto`
track, the rest is left-aligned in the third. Equal flex tracks on both sides
keep the middle track dead-centre no matter how many letters flank it.

```
Cen[t]ral      length 7  → index 2
  t[h]e        length 3  → index 1
una[n]imously  length 11 → index 3
   ↑ this column never moves
```

### In chunk mode

The per-word table above is a rule for a word you are *fixating*. In a chunk you
fixate once and take the rest in peripherally, so the pivot is measured across
the whole group instead: 35% into the chunk text, stepped outwards to the
nearest letter if that lands on a space or a comma.

Anchoring on a member word's own ORP does not work here. For a two-word chunk it
lands a couple of letters into the first word — `be[n]chmark rate`, two
characters left of the column and eleven right of it — which throws the group
off to the right and undoes the fixed point.

```
Centra[l] bank holds       0.35 of the way in
benchma[r]k rate           0.35
keep th[e] benchmark rate  0.32
```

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
