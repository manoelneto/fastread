"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { saveProgress } from "@/app/actions";
import { estimateMinutes, tokenDuration, tokenize } from "@/lib/rsvp";

const MIN_WPM = 100;
const MAX_WPM = 1200;
const SAVE_INTERVAL_MS = 3000;

type Props = {
  articleId: string;
  title: string;
  content: string;
  initialWordIndex: number;
  initialWpm: number;
};

export function RsvpReader({
  articleId,
  title,
  content,
  initialWordIndex,
  initialWpm,
}: Props) {
  const tokens = useMemo(() => tokenize(content), [content]);
  const [index, setIndex] = useState(() =>
    Math.min(initialWordIndex, Math.max(tokens.length - 1, 0)),
  );
  const [wpm, setWpm] = useState(initialWpm);
  const [playing, setPlaying] = useState(false);

  const atEnd = index >= tokens.length - 1;
  const token = tokens[index];

  // Advance one token at a time, re-scheduling with that token's own dwell time
  // so punctuation and long words get their extra pause.
  useEffect(() => {
    if (!playing || tokens.length === 0) return;

    if (atEnd) {
      setPlaying(false);
      return;
    }

    const timer = setTimeout(
      () => setIndex((i) => Math.min(i + 1, tokens.length - 1)),
      tokenDuration(tokens[index], wpm),
    );
    return () => clearTimeout(timer);
  }, [playing, index, wpm, tokens, atEnd]);

  const persist = useCallback(
    (completed: boolean) => {
      void saveProgress({ articleId, wordIndex: index, wpm, completed });
    },
    [articleId, index, wpm],
  );

  // Periodic autosave while reading, plus a final save on unmount/tab close.
  const persistRef = useRef(persist);
  persistRef.current = persist;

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
    if (atEnd && tokens.length > 0) persistRef.current(true);
  }, [atEnd, tokens.length]);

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
      setIndex((i) => Math.min(Math.max(i + delta, 0), tokens.length - 1));
    },
    [tokens.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea"))
        return;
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
  }, [toggle, seek]);

  const progress = tokens.length ? (index + 1) / tokens.length : 0;
  const remaining = useMemo(
    () => estimateMinutes(tokens.slice(index), wpm),
    [tokens, index, wpm],
  );

  if (!token) {
    return <p className="text-muted-foreground">This article has no words.</p>;
  }

  const before = token.word.slice(0, token.orp);
  const pivot = token.word.slice(token.orp, token.orp + 1);
  const after = token.word.slice(token.orp + 1);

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

      {/* Fixed focal point: the pivot letter never moves between words. */}
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="w-full max-w-3xl">
          <div className="relative select-none font-mono text-4xl tabular-nums sm:text-6xl">
            <div
              aria-hidden
              className="absolute inset-x-0 top-0 mx-auto h-3 w-px bg-border"
            />
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 mx-auto h-3 w-px bg-border"
            />
            <div className="grid grid-cols-[1fr_auto_1fr] items-baseline py-6">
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
              {index + 1} / {tokens.length} words
            </span>
            <span>~{Math.max(remaining, 0).toFixed(1)} min left</span>
          </div>

          <div className="flex items-center gap-3">
            <Button size="icon" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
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

          <div className="flex flex-1 items-center gap-3">
            <Slider
              value={[index]}
              min={0}
              max={Math.max(tokens.length - 1, 0)}
              step={1}
              onValueChange={([v]) => setIndex(v)}
            />
          </div>

          <p className="text-center text-xs text-muted-foreground">
            space play/pause · ←/→ step (shift = 25) · ↑/↓ speed
          </p>
        </div>
      </footer>
    </div>
  );
}
