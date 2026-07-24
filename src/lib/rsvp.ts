export type RsvpToken = {
  /** The word as displayed. */
  word: string;
  /** Index of the Optimal Recognition Point letter within `word`. */
  orp: number;
  /** Multiplier applied to the base word duration. */
  delay: number;
  /** True when this token ends a paragraph. */
  paragraphBreak: boolean;
};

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
      });
    });
  });

  return tokens;
}

/** Milliseconds a token should stay on screen at the given words-per-minute. */
export function tokenDuration(token: RsvpToken, wpm: number): number {
  return (60_000 / wpm) * token.delay;
}

export function countWords(content: string): number {
  return content.split(/\s+/).filter(Boolean).length;
}

/** Estimated reading time in minutes, accounting for pacing multipliers. */
export function estimateMinutes(tokens: RsvpToken[], wpm: number): number {
  const total = tokens.reduce((sum, t) => sum + tokenDuration(t, wpm), 0);
  return total / 60_000;
}
