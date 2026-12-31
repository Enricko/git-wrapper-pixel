# Pixel Year

Type a GitHub name and get its year as a pixel art story: every day a lit window, the biggest month as the tallest stone, the longest streak as sky lanterns, the busiest day as a volcano, the hours, the languages, the top repository, and one card to share.

The card has the person's GitHub profile photo as pixel art. A cat and fox walks through the story: it looks different on every visit, and a click on it brings another one.

## Run it

Node 20 or newer, nothing to install.

    GITHUB_TOKEN=... node server.mjs      # http://127.0.0.1:8080
    node --test                           # the tests

| Setting | What it does |
|---|---|
| `GITHUB_TOKEN` | Needed to look anyone up. Make a **fine-grained** token with public, read-only access and no permissions, so the site can only see what everyone sees. |
| `GITHUB_TOKEN_FILE` | A file that holds the token, instead of `GITHUB_TOKEN`. |
| `SITE` | The site's own address, for links in previews. It may have a path, like `https://example.com/pixel-year`. Without it the address of each request is used. |
| `HIDDEN` | Names that asked not to be shown, with commas between them. They are not looked up at all. |
| `SAMPLE` | The name on the "See ...'s" button. `Enricko` unless set. |
| `YEAR` | `2026` unless set. |
| `NAMES_PER_HOUR` | New names everyone together can look up in an hour, `400` unless set. |
| `PORT`, `HOST` | `8080` and `127.0.0.1` unless set. |
| `PROXY_HEADER` | Behind a proxy, the header that carries the visitor's address, like `cf-connecting-ip` for a Cloudflare Tunnel or `x-real-ip` for RAST. The limit per visitor needs it. |
| `PREFIX_HEADER` | The header that says which path the proxy took off, like `x-forwarded-prefix` for RAST. |

## Put it online

On your own server, as a web app in RAST or as a service with limits of its own: see [deploy/INSTALL.md](deploy/INSTALL.md).

## Addresses

- `/_/health` says whether it runs, and whether it has a token
- `/name` the story, with a link preview made for that person
- `/name/story.png` 1080 x 1920, `/name/post.png` 1080 x 1350, `/name/link.png` 1200 x 630
- `/name/story.png?screen=streak` one screen: `cover`, `days`, `month`, `streak`, `day`, `hours`, `languages`, `repo`, `shelf`, `card`
- `node tools/clip.mjs year.json out.mp4` makes the 1080 x 1920 clip, with the song (needs ffmpeg)

## What the numbers count

- **Contributions, months, days, streak**: the public contribution graph of the profile. It holds commits, pull requests, issues and reviews, and work in private repositories as a bare number when the person shows that.
- **Hours**: public commits, on the clock each commit carries. Commits stamped in UTC, as cloud tools do, take the offset most of that person's other commits have.
- **Languages and top repository**: public commits, by each repository's main language. The same commit in a copy of a repository counts once.
- **Shelf**: days with a contribution, and pull requests, issues, reviews and public repositories made in the year.

A fact that can't be had leaves its screen out. In a very busy year commit times are read in part, and the screen says so with a "+".

## Whose numbers they are

Anyone can type anyone's name, so the site shows only what GitHub shows everyone, and less: no real name, bio, place, email or commit message. The profile photo is fetched by the server and shown only as a drawing of 96 x 96 pixels in at most 22 colors; the photo itself and its address are never sent to visitors. Private repositories are dropped twice. People's pages ask search engines to stay away, looked-up names are not logged, and years are forgotten after 6 hours. To take someone off, add the name to `HIDDEN`.

A lookup takes 2 to 9 requests to GitHub, and one for the photo, which goes without the token. One visitor can ask for 30 new names in 10 minutes.

## The song

An original chiptune, written as notes in `public/js/song.js` and played by the small synthesizer in the same file. There are no recordings and no samples in it. It is eight bars that go round, in ten parts of the same length, and each screen sets how loud the parts are, so the music changes with the screens and never breaks off. It starts at the first tap, because browsers allow no sound before one. The button at the top right, or the M key, turns it off, and that is remembered on the device.

## How it is made

`public/js` draws everything on a small canvas of whole pixels, in the browser and on the server alike: `canvas.js` (drawing and letters), `scenery.js` (sky, volcano, village), `scenes.js` (the screens), `coats.js` (the looks of the cat and fox), `pictures.js` (share pictures), `song.js` and `sound.js` (the music), `ui.js` and `app.js` (the page). `lib/github.mjs` asks GitHub, `lib/photo.mjs` reads a JPEG or PNG and `lib/face.mjs` draws it in pixels. A photo that can't be read leaves the big cat and fox on the card.

The page's files have a `v-...` in their address that changes with them, so browsers and proxies can keep them and still get an update whole.

Not connected to GitHub.
