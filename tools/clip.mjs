// A clip of someone's year, with the music: upright for stories and reels, or wide.
//   node tools/clip.mjs year.json out.mp4 [wide]
// year.json is what /_/year/<name>.json answers. Needs ffmpeg. The page makes the
// same film in the visitor's browser (public/js/video.js).

import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { Canvas } from '../public/js/canvas.js';
import { facts } from '../public/js/facts.js';
import { enlarged } from '../public/js/fine.js';
import { film } from '../public/js/pictures.js';
import { soundtrack } from '../public/js/song.js';

const [, , from, to, kind = 'story'] = process.argv, FPS = 30, RATE = 48000, SITE = process.env.SITE ?? 'git-wrapper-2026.lufria.tech';
const show = film(facts(JSON.parse(readFileSync(from))), kind, SITE.replace(/^https?:\/\//, '')), { w: W, h: H, scale } = show;

const [left, right] = soundtrack(show.music, RATE), both = new Float32Array(left.length * 2);
for (let i = 0; i < left.length; i++) { both[i * 2] = left[i]; both[i * 2 + 1] = right[i]; }
const dir = mkdtempSync(path.join(tmpdir(), 'pixel-year-')), song = path.join(dir, 'song.f32');
writeFileSync(song, Buffer.from(both.buffer));

const out = spawn('ffmpeg', ['-y', '-loglevel', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W * 2}x${H * 2}`, '-r', String(FPS), '-i', '-',
  '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', song,
  '-map', '0:v', '-map', '1:a', '-vf', `scale=${W * scale}:${H * scale}:flags=neighbor,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-tune', 'animation', '-color_range', 'tv',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', to], { stdio: ['pipe', 'inherit', 'inherit'] });
const closed = once(out, 'close');
const c = new Canvas(W, H);
for (let i = 0; i < Math.round(show.secs * FPS); i++) {
  show.paint(c, i / FPS);
  if (!out.stdin.write(Buffer.from(enlarged(c, 2).px.buffer))) await once(out.stdin, 'drain');
}
out.stdin.end();
const [code] = await closed;
rmSync(dir, { recursive: true });
if (code) process.exit(code);
console.log(to);
