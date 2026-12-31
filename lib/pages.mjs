// The one HTML page, with the words and pictures a shared link shows.

import { facts, sentence } from '../public/js/facts.js';
import { OUTSIDE } from '../public/js/links.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** JSON that can sit inside a script tag. */
export const inline = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export const FIELD = `<form id="ask" autocomplete="off">
  <label for="name">GitHub username</label>
  <input id="name" name="name" type="text" inputmode="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" enterkeyhint="go" maxlength="80">
  <button id="go" type="submit">Start</button>
  <button id="sample" type="button"></button>
</form>`;

/** origin is where this site lives, like https://example.com; root is its path there, if any; base is where its files are. */
export function page({ year, origin = '', root = '', base = `${root}/_`, data = null, error = null, user = null, live = true, sample = null, comments = false, extra = '' }) {
  const f = data && facts(data);
  const title = f ? `${f.user}'s ${year} on GitHub, in pixels` : `Pixel Year: any GitHub name, all of ${year}, in pixels`;
  const about = f ? sentence(f) : `Type a GitHub name and watch its ${year} as a pixel art story: every day a lit window, every streak a sky full of lanterns.`;
  const url = `${origin}/${f ? encodeURIComponent(f.user) : ''}`, image = f ? `${origin}/${encodeURIComponent(f.user)}/link.png` : `${origin}/_/front.png`;
  const alt = f ? `Pixel art card: ${f.user}, ${about}` : `Pixel art title: Pixel Year ${year}, with two cat foxes and a volcano`;
  const meta = origin ? `
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Pixel Year"><meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(about)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(about)}"><meta name="twitter:image" content="${esc(image)}"><meta name="twitter:image:alt" content="${esc(alt)}">` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>${extra}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(about)}">
<meta name="theme-color" content="#241a4f">${f || user ? '\n<meta name="robots" content="noindex">' : ''}${meta}
<link rel="icon" type="image/png" href="${base}/icon.png">
<link rel="stylesheet" href="${base}/style.css">
</head>
<body>
<h1 class="quiet">${esc(title)}</h1>
<canvas id="view" aria-hidden="true"></canvas>
<canvas id="fine" aria-hidden="true" hidden></canvas>
<p id="say" class="quiet" role="status" aria-live="polite">${esc(about)}</p>
<div id="ui">
${FIELD}
<textarea id="line" rows="3" maxlength="140" autocomplete="off" enterkeyhint="send" hidden></textarea>
<nav id="nav" aria-label="Story"></nav>
<button id="cat" type="button" hidden>Change the cat and fox</button>
${OUTSIDE.map((s) => `<a id="${s.id}" href="${s.url}" target="_blank" rel="noopener" hidden>${s.label}</a>`).join('\n')}
<button id="sound" type="button" hidden>Music</button>
</div>
<ol id="wall" class="quiet" aria-label="Comments" hidden></ol>
<noscript><p>This page draws itself with JavaScript. ${esc(about)}</p></noscript>
<script type="application/json" id="boot">${inline({ year, live, comments, origin, root, user: data?.user ?? user, data, error, sample })}</script>
<script type="module" src="${base}/js/app.js"></script>
</body>
</html>
`;
}
