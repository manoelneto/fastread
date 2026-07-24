export type RsvpToken = {
  /** The word as displayed. */
  word: string;
  /** Index of the Optimal Recognition Point letter within `word`. */
  orp: number;
  /** Multiplier applied to the base word duration. */
  delay: number;
  /** True when this token ends a paragraph. */
  paragraphBreak: boolean;
  /** True when this token ends a sentence. */
  sentenceEnd: boolean;
};

/** One flash on screen: a single word, or a group of them in chunk mode. */
export type RsvpChunk = {
  /** The words joined by spaces, as displayed. */
  text: string;
  /** Index of the pivot letter within `text`. */
  orp: number;
  /** Combined duration multiplier for every word in the chunk. */
  delay: number;
  /** Index of this chunk's first word in the token list. */
  start: number;
  /** How many words this chunk holds. */
  length: number;
};

export const CHUNK_SIZES = [1, 2, 3, 4] as const;
export type ChunkSize = (typeof CHUNK_SIZES)[number];

/** Optimal Recognition Point: slightly left of centre, capped for long words. */
export function orpIndex(word: string): number {
  const len = word.length;
  if (len <= 1) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  return 3;
}

const SENTENCE_END = /[.!?]["')\]]?$/;
const CLAUSE_END = /[,;:—–]["')\]]?$/;

/**
 * Extra dwell time for a word, as a multiplier of the base duration.
 * Long words and punctuation get more time — this is what keeps a fixed-point
 * reader from feeling like it stumbles at the end of every sentence.
 */
export function delayFor(word: string, paragraphBreak: boolean): number {
  let delay = 1;

  const letters = word.replace(/[^\p{L}\p{N}]/gu, "").length;
  if (letters > 8) delay += 0.25;
  if (letters > 12) delay += 0.25;

  if (SENTENCE_END.test(word)) delay += 0.9;
  else if (CLAUSE_END.test(word)) delay += 0.45;

  if (paragraphBreak) delay += 1.2;

  return delay;
}

/** Split raw article text into display tokens, preserving paragraph boundaries. */
export function tokenize(content: string): RsvpToken[] {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const tokens: RsvpToken[] = [];

  paragraphs.forEach((paragraph, pIndex) => {
    const words = paragraph.split(" ").filter(Boolean);
    words.forEach((word, wIndex) => {
      const paragraphBreak =
        wIndex === words.length - 1 && pIndex < paragraphs.length - 1;
      tokens.push({
        word,
        orp: orpIndex(word),
        delay: delayFor(word, paragraphBreak),
        paragraphBreak,
        sentenceEnd: SENTENCE_END.test(word),
      });
    });
  });

  return tokens;
}

/**
 * Group tokens into chunks of at most `size` words.
 *
 * A chunk never straddles a sentence or paragraph boundary — a group that ran
 * past a full stop would put the start of a new thought on screen next to the
 * end of the old one, which is exactly what the fixed focal point is meant to
 * avoid. Both boundaries close the chunk early, so chunks are often shorter
 * than `size`.
 */
export function chunkTokens(tokens: RsvpToken[], size: number): RsvpChunk[] {
  const width = Math.max(1, Math.floor(size));
  const chunks: RsvpChunk[] = [];
  let group: RsvpToken[] = [];
  let start = 0;

  const flush = () => {
    if (group.length === 0) return;
    chunks.push(buildChunk(group, start));
    group = [];
  };

  tokens.forEach((token, i) => {
    if (group.length === 0) start = i;
    group.push(token);
    if (
      group.length === width ||
      token.sentenceEnd ||
      token.paragraphBreak ||
      i === tokens.length - 1
    ) {
      flush();
    }
  });

  flush();
  return chunks;
}

function buildChunk(group: RsvpToken[], start: number): RsvpChunk {
  const text = group.map((t) => t.word).join(" ");

  // Pivot on the middle word so the chunk stays visually balanced around the
  // fixed point, rather than hanging off to one side as it grows.
  const mid = Math.floor((group.length - 1) / 2);
  const offset = group
    .slice(0, mid)
    .reduce((sum, t) => sum + t.word.length + 1, 0);

  return {
    text,
    orp: offset + group[mid].orp,
    delay: group.reduce((sum, t) => sum + t.delay, 0),
    start,
    length: group.length,
  };
}

/** Index of the chunk containing a given word, for resuming across size changes. */
export function chunkIndexForWord(chunks: RsvpChunk[], wordIndex: number): number {
  for (let i = chunks.length - 1; i >= 0; i--) {
    if (chunks[i].start <= wordIndex) return i;
  }
  return 0;
}

/** Milliseconds a token should stay on screen at the given words-per-minute. */
export function tokenDuration(token: RsvpToken, wpm: number): number {
  return (60_000 / wpm) * token.delay;
}

/** Milliseconds a chunk should stay on screen at the given words-per-minute. */
export function chunkDuration(chunk: RsvpChunk, wpm: number): number {
  return (60_000 / wpm) * chunk.delay;
}

export function countWords(content: string): number {
  return content.split(/\s+/).filter(Boolean).length;
}

/** Estimated reading time in minutes, accounting for pacing multipliers. */
export function estimateMinutes(chunks: RsvpChunk[], wpm: number): number {
  const total = chunks.reduce((sum, c) => sum + chunkDuration(c, wpm), 0);
  return total / 60_000;
}
