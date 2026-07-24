"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { saveProgress } from "@/app/actions";
import {
  CHUNK_SIZES,
  chunkDuration,
  chunkIndexForWord,
  chunkTokens,
  estimateMinutes,
  tokenize,
} from "@/lib/rsvp";

const MIN_WPM = 100;
const MAX_WPM = 1200;
const SAVE_INTERVAL_MS = 3000;

type Props = {
  articleId: string;
  title: string;
  content: string;
  initialWordIndex: number;
  initialWpm: number;
  initialChunkSize: number;
};

export function RsvpReader({
  articleId,
  title,
  content,
  initialWordIndex,
  initialWpm,
  initialChunkSize,
}: Props) {
  const tokens = useMemo(() => tokenize(content), [content]);
  const [chunkSize, setChunkSize] = useState(initialChunkSize);
  const chunks = useMemo(
    () => chunkTokens(tokens, chunkSize),
    [tokens, chunkSize],
  );

  const [index, setIndex] = useState(() =>
    chunkIndexForWord(chunkTokens(tokens, initialChunkSize), initialWordIndex),
  );
  const [wpm, setWpm] = useState(initialWpm);
  const [playing, setPlaying] = useState(false);

  const safeIndex = Math.min(index, Math.max(chunks.length - 1, 0));
  const chunk = chunks[safeIndex];
  const atEnd = safeIndex >= chunks.length - 1;
  const wordIndex = chunk ? chunk.start : 0;

  // Changing chunk size re-groups the words, so re-anchor on the word we were
  // showing rather than keeping the now-meaningless chunk index.
  const changeChunkSize = useCallback(
    (size: number) => {
      const anchor = chunks[safeIndex]?.start ?? 0;
      setChunkSize(size);
      setIndex(chunkIndexForWord(chunkTokens(tokens, size), anchor));
    },
    [chunks, safeIndex, tokens],
  );

  // Advance one chunk at a time, re-scheduling with that chunk's own dwell time
  // so punctuation and long words get their extra pause.
  useEffect(() => {
    if (!playing || atEnd || chunks.length === 0) return;

    const timer = setTimeout(() => {
      const next = Math.min(safeIndex + 1, chunks.length - 1);
      setIndex(next);
      if (next >= chunks.length - 1) setPlaying(false);
    }, chunkDuration(chunks[safeIndex], wpm));

    return () => clearTimeout(timer);
  }, [playing, safeIndex, wpm, chunks, atEnd]);

  const persist = useCallback(
    (completed: boolean) => {
      void saveProgress({ articleId, wordIndex, wpm, chunkSize, completed });
    },
    [articleId, wordIndex, wpm, chunkSize],
  );

  // Periodic autosave while reading, plus a final save on unmount/tab close.
  const persistRef = useRef(persist);

  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);

  useEffect(() => {
    const timer = setInterval(() => persistRef.current(false), SAVE_INTERVAL_MS);
    const onHide = () => persistRef.current(false);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      persistRef.current(false);
    };
  }, []);

  useEffect(() => {
    if (atEnd && chunks.length > 0) persistRef.current(true);
  }, [atEnd, chunks.length]);

  const restart = useCallback(() => {
    setIndex(0);
    setPlaying(true);
  }, []);

  const toggle = useCallback(() => {
    if (atEnd) {
      restart();
      return;
    }
    setPlaying((p) => !p);
  }, [atEnd, restart]);

  const seek = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(Math.max(i + delta, 0), chunks.length - 1));
    },
    [chunks.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea"))
        return;
      if (e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        changeChunkSize(Number(e.key));
        return;
      }
      switch (e.key) {
        case " ":
          e.preventDefault();
          toggle();
          break;
        case "ArrowLeft":
          e.preventDefault();
          seek(e.shiftKey ? -25 : -1);
          break;
        case "ArrowRight":
          e.preventDefault();
          seek(e.shiftKey ? 25 : 1);
          break;
        case "ArrowUp":
          e.preventDefault();
          setWpm((w) => Math.min(w + 25, MAX_WPM));
          break;
        case "ArrowDown":
          e.preventDefault();
          setWpm((w) => Math.max(w - 25, MIN_WPM));
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, seek, changeChunkSize]);

  const progress = tokens.length ? (wordIndex + (chunk?.length ?? 0)) / tokens.length : 0;
  const remaining = useMemo(
    () => estimateMinutes(chunks.slice(safeIndex), wpm),
    [chunks, safeIndex, wpm],
  );

  if (!chunk) {
    return <p className="text-muted-foreground">This article has no words.</p>;
  }

  const before = chunk.text.slice(0, chunk.orp);
  const pivot = chunk.text.slice(chunk.orp, chunk.orp + 1);
  const after = chunk.text.slice(chunk.orp + 1);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/" aria-label="Back to library">
            <ArrowLeft />
          </Link>
        </Button>
        <h1 className="truncate text-sm font-medium">{title}</h1>
      </header>

      {/* Fixed focal point: the pivot letter never moves between flashes. */}
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="w-full max-w-5xl">
          <div className="relative select-none font-mono text-3xl tabular-nums sm:text-5xl">
            <div
              aria-hidden
              className="absolute inset-x-0 top-0 mx-auto h-3 w-px bg-border"
            />
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 mx-auto h-3 w-px bg-border"
            />
            <div
              data-testid="flash"
              className="grid grid-cols-[1fr_auto_1fr] items-baseline py-6"
            >
              <span className="text-right whitespace-pre">{before}</span>
              <span className="text-red-500">{pivot}</span>
              <span className="text-left whitespace-pre">{after}</span>
            </div>
          </div>
        </div>
      </div>

      <footer className="space-y-4 border-t px-4 py-5">
        <div className="mx-auto w-full max-w-3xl space-y-4">
          <div className="h-1 w-full overflow-hidden rounded bg-muted">
            <div
              className="h-full bg-primary transition-[width] duration-100"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {wordIndex + chunk.length} / {tokens.length} words
            </span>
            <span>~{Math.max(remaining, 0).toFixed(1)} min left</span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              size="icon"
              onClick={toggle}
              aria-label={playing ? "Pause" : "Play"}
            >
              {atEnd ? <RotateCcw /> : playing ? <Pause /> : <Play />}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIndex(0)}
              aria-label="Restart"
            >
              <RotateCcw />
            </Button>
            <div className="flex flex-1 items-center gap-3">
              <Slider
                value={[wpm]}
                min={MIN_WPM}
                max={MAX_WPM}
                step={25}
                onValueChange={([v]) => setWpm(v)}
              />
              <span className="w-20 shrink-0 text-right text-sm tabular-nums">
                {wpm} wpm
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Slider
              value={[safeIndex]}
              min={0}
              max={Math.max(chunks.length - 1, 0)}
              step={1}
              onValueChange={([v]) => setIndex(v)}
            />
          </div>

          <div className="flex items-center justify-center gap-2">
            <span className="text-xs text-muted-foreground">Words per flash</span>
            {CHUNK_SIZES.map((size) => (
              <Button
                key={size}
                size="sm"
                variant={size === chunkSize ? "default" : "outline"}
                aria-pressed={size === chunkSize}
                aria-label={`${size} words per flash`}
                onClick={() => changeChunkSize(size)}
              >
                {size}
              </Button>
            ))}
          </div>

          <p className="text-center text-xs text-muted-foreground">
            space play/pause · ←/→ step (shift = 25) · ↑/↓ speed · 1–4 chunk size
          </p>
        </div>
      </footer>
    </div>
  );
}
