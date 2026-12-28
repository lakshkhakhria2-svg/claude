import type { Caption } from '@remotion/captions';
import cut from '../public/cut.json';

export const FPS = 30;
const toFrame = (sec: number) => Math.round(sec * FPS);

/** Kept stretches of the source, in frames, with where each starts in the cut. */
export const SEGMENTS = (() => {
  let outFrame = 0;
  return (cut.segments as [number, number][]).map(([from, to]) => {
    const srcStart = toFrame(from);
    const length = toFrame(to) - srcStart;
    const seg = { srcStart, length, outStart: outFrame };
    outFrame += length;
    return seg;
  });
})();

export const CUT_FRAMES = SEGMENTS.reduce((sum, s) => sum + s.length, 0);

/** Moves a time in the source clip onto the cut. A time inside a removed pause lands on the next kept frame. */
export const toCut = (sourceSec: number) => {
  const f = sourceSec * FPS;
  for (const s of SEGMENTS) {
    if (f < s.srcStart) return s.outStart / FPS;
    if (f < s.srcStart + s.length) return (s.outStart + f - s.srcStart) / FPS;
  }
  return CUT_FRAMES / FPS;
};

/** Whisper splits some words ("High" + "lighting") and punctuation into their own tokens; glue them back on. */
export const mergeWordPieces = (captions: Caption[]) =>
  captions.reduce<Caption[]>((words, c) => {
    const prev = words[words.length - 1];
    if (prev && !c.text.startsWith(' ')) {
      words[words.length - 1] = { ...prev, text: prev.text + c.text, endMs: Math.max(prev.endMs, c.endMs) };
    } else {
      words.push({ ...c });
    }
    return words;
  }, []);

const MIN_WORD_MS = 140;
const REMOVED_BY_HAND = cut.removedByHand as [number, number][];

/**
 * Captions moved onto the cut. Whisper often parks short words ("C", "in") inside a pause, so a word
 * squeezed to nothing by the cut gets a moment of screen time borrowed from the next word.
 * Only the stretches removed by hand lose their words.
 */
export const cutCaptions = (captions: Caption[]): Caption[] => {
  const words = mergeWordPieces(captions)
    .filter((c) => !REMOVED_BY_HAND.some(([a, b]) => c.startMs / 1000 >= a && c.startMs / 1000 < b))
    .map((c) => ({ ...c, startMs: toCut(c.startMs / 1000) * 1000, endMs: toCut(c.endMs / 1000) * 1000 }));
  words.forEach((w, i) => {
    if (w.endMs - w.startMs >= MIN_WORD_MS / 2) return;
    let end = w.startMs + MIN_WORD_MS;
    const next = words[i + 1];
    if (next && next.startMs < end) {
      next.startMs = Math.max(next.startMs, Math.min(end, next.endMs - 60));
      end = next.startMs;
    }
    w.endMs = Math.max(end, w.startMs + 1);
  });
  return words.map((w) => ({ ...w, timestampMs: (w.startMs + w.endMs) / 2 }));
};
