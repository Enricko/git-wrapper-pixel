// A clip of someone's year for stories and reels, 1080 x 1920, with the song.
//   node tools/clip.mjs year.json out.mp4
// year.json is what /_/year/<name>.json answers. Needs ffmpeg.

import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { Canvas } from '../public/js/canvas.js';
import { facts } from '../public/js/facts.js';
import { stage } from '../public/js/pictures.js';
import { screens } from '../public/js/scenes.js';
import { soundtrack } from '../public/js/song.js';

const [, , from, to] = process.argv, FPS = 30, W = 180, H = 320, TURN = 0.3, RATE = 48000;
// whole bars of the song (2 seconds each), so every screen changes on the beat
const SECS = { cover: 4, days: 6, month: 6, streak: 4, day: 4, hours: 4, languages: 4, repo: 4, shelf: 4, card: 8, quiet: 8 };
const f = facts(JSON.parse(readFileSync(from))), list = screens(f);

const [left, right] = soundtrack(list.map((one) => [one.id, SECS[one.id] ?? 4]), RATE), both = new Float32Array(left.length * 2);
for (let i = 0; i < left.length; i++) { both[i * 2] = left[i]; both[i * 2 + 1] = right[i]; }
const dir = mkdtempSync(path.join(tmpdir(), 'pixel-year-')), song = path.join(dir, 'song.f32');
writeFileSync(song, Buffer.from(both.buffer));

const out = spawn('ffmpeg', ['-y', '-loglevel', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', song,
  '-map', '0:v', '-map', '1:a', '-vf', 'scale=1080:1920:flags=neighbor,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-tune', 'animation', '-color_range', 'tv',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', to], { stdio: ['pipe', 'inherit', 'inherit'] });
const closed = once(out, 'close');
let last = null;
for (const one of list) {
  const paint = one.make(stage(f, W, H, 40, 56)), secs = SECS[one.id] ?? 4, c = new Canvas(W, H);
  for (let i = 0; i < secs * FPS; i++) {
    const t = i / FPS;
    paint(c, t);
    if (last && t < TURN) c.dissolve(last, t / TURN);
    if (!out.stdin.write(Buffer.from(c.px.buffer.slice(0)))) await once(out.stdin, 'drain');
  }
  last = new Canvas(W, H).copy(c);
}
out.stdin.end();
const [code] = await closed;
rmSync(dir, { recursive: true });
if (code) process.exit(code);
console.log(to);
