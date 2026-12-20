// Transcribes public/video.mp4 to public/captions.json with word timings.
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';
import { downloadWhisperModel, installWhisperCpp, transcribe, toCaptions } from '@remotion/install-whisper-cpp';

const MODEL = 'medium.en';
const VERSION = '1.5.5';
const to = path.join(process.cwd(), 'whisper.cpp');
const wav = path.join(process.cwd(), 'whisper.cpp', 'audio16k.wav');

await installWhisperCpp({ to, version: VERSION });
if (process.argv.includes('--install-only')) process.exit(0);
await downloadWhisperModel({ model: MODEL, folder: to });

execSync(`ffmpeg -v error -y -i public/video.mp4 -vn -ac 1 -ar 16000 "${wav}"`);
const whisperCppOutput = await transcribe({
  model: MODEL, whisperPath: to, whisperCppVersion: VERSION,
  inputPath: wav, tokenLevelTimestamps: true,
});
const { captions } = toCaptions({ whisperCppOutput });
fs.writeFileSync('public/captions.json', JSON.stringify(captions, null, 2));
console.log(captions.map((c) => c.text).join(''));
