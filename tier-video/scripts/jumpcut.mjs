// Finds the pauses in a clip and writes the segments to keep. Remotion plays only those
// segments (src/jumpcut.ts), so the cut is frame-exact. Usage:
//   node scripts/jumpcut.mjs public/video.mp4 public/cut.json
import { execSync } from 'child_process';
import fs from 'fs';

const [input, cutFile] = process.argv.slice(2);
const MIN_PAUSE = 0.3; // seconds of silence worth cutting
const KEEP = 0.07; // breathing room left on each side of a cut
const START = 0.7;
const FPS = 30;
// Cut on frame boundaries so the cut's length is exactly the sum of its segments.
const snap = (t) => +(Math.round(t * FPS) / FPS).toFixed(4);
const END = 51.3;
// Removed by hand: "Now, checking." at about 44s isn't clear speech.
const REMOVE = [[43.95, 46.0]];

const log = execSync(`ffmpeg -hide_banner -i "${input}" -vn -af silencedetect=noise=-30dB:d=${MIN_PAUSE} -f null - 2>&1`).toString();
const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
const gaps = starts.map((s, i) => [s + KEEP, ends[i] - KEEP]).filter(([a, b]) => b > a).concat(REMOVE).sort((a, b) => a[0] - b[0]);

const segments = [];
let cursor = START;
for (const [a, b] of gaps) {
  if (b <= cursor) continue;
  if (a > cursor) segments.push([cursor, Math.min(a, END)]);
  cursor = Math.max(cursor, b);
  if (cursor >= END) break;
}
if (cursor < END) segments.push([cursor, END]);
const kept = segments.filter(([a, b]) => b - a > 0.05).map(([a, b]) => [snap(a), snap(b)]);

fs.writeFileSync(cutFile, JSON.stringify({ segments: kept, removedByHand: REMOVE }, null, 2));
const total = kept.reduce((s, [a, b]) => s + b - a, 0);
console.log(`${kept.length} segments, ${(END - START).toFixed(1)}s -> ${total.toFixed(1)}s`);
