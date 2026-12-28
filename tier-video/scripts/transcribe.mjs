// Transcribes a clip to a captions JSON with word timings.
// Usage: node scripts/transcribe.mjs [public/video.mp4] [public/captions.json]
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';
import { downloadWhisperModel, installWhisperCpp, transcribe, toCaptions } from '@remotion/install-whisper-cpp';

const MODEL = 'medium.en';
const VERSION = '1.5.5';
const to = path.join(process.cwd(), 'whisper.cpp');
const wav = path.join(process.cwd(), 'whisper.cpp', 'audio16k.wav');
const [input = 'public/video.mp4', output = 'public/captions.json'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));

await installWhisperCpp({ to, version: VERSION });
if (process.argv.includes('--install-only')) process.exit(0);
await downloadWhisperModel({ model: MODEL, folder: to });

execSync(`ffmpeg -v error -y -i "${input}" -vn -ac 1 -ar 16000 "${wav}"`);
const whisperCppOutput = await transcribe({
  model: MODEL, whisperPath: to, whisperCppVersion: VERSION,
  inputPath: wav, tokenLevelTimestamps: true,
});
const { captions } = toCaptions({ whisperCppOutput });
fs.writeFileSync(output, JSON.stringify(captions, null, 2));
console.log(captions.map((c) => c.text).join(''));
