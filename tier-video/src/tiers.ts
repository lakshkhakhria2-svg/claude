export type TierId = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export const TIERS: { id: TierId; color: string }[] = [
  { id: 'S', color: '#FF7F7F' },
  { id: 'A', color: '#FFBF7F' },
  { id: 'B', color: '#FFDF7F' },
  { id: 'C', color: '#FFFF7F' },
  { id: 'D', color: '#BFFF7F' },
  { id: 'F', color: '#7FBFFF' },
];

export type RankedMethod = {
  label: string;
  tier: TierId;
  /** Seconds into the clip when the method is first named. */
  announce: number;
  /** Seconds into the clip when the verdict is given. */
  verdict: number;
};

// Timings come from the word timestamps in public/captions.json.
export const METHODS: RankedMethod[] = [
  { label: 'Highlighting', tier: 'F', announce: 3.1, verdict: 4.9 },
  { label: 'Re-reading', tier: 'F', announce: 6.8, verdict: 8.5 },
  { label: 'Summarising', tier: 'C', announce: 11.0, verdict: 12.9 },
  { label: 'Cramming', tier: 'F', announce: 14.7, verdict: 15.8 },
  { label: 'Explaining aloud', tier: 'B', announce: 19.1, verdict: 23.3 },
  { label: 'Asking why', tier: 'A', announce: 26.5, verdict: 28.6 },
  { label: 'Mixing topics', tier: 'A', announce: 31.6, verdict: 33.6 },
  { label: 'Testing yourself', tier: 'S', announce: 35.0, verdict: 37.6 },
  { label: 'Spacing it out', tier: 'S', announce: 40.6, verdict: 43.3 },
];

export const OUTRO_START = 44.2;
export const CTA_START = 49.4;
export const tierColor = (id: TierId) => TIERS.find((t) => t.id === id)?.color ?? '#fff';
