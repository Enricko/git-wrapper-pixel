// Reads the comments, or takes some away. The site shows it at once.
//   node tools/comments.mjs <data folder>
//   node tools/comments.mjs <data folder> remove <id> [<id> ...]

import { chownSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

import { Comments } from '../lib/comments.mjs';

const [, , dir, what, ...ids] = process.argv;
if (!dir || !existsSync(dir) || (what && (what !== 'remove' || !ids.length))) { console.error('node tools/comments.mjs <data folder> [remove <id> ...]'); process.exit(1); }
const comments = new Comments(path.resolve(dir));
if (what) {
  const { file } = comments, owner = existsSync(file) ? statSync(file) : null, gone = comments.remove(ids);
  if (gone && process.getuid?.() === 0) chownSync(file, owner.uid, owner.gid); // still the site's own file
  console.log(`${gone} removed`);
} else for (const c of comments.all()) console.log(`${c.id}  ${new Date(c.at).toISOString().slice(0, 16)}  ${c.user}: ${c.text}`);
