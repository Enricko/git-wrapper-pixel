# Put Pixel Year on your own server

It is one small program. It needs Node 20 or newer and nothing else, and writes nothing to disk.

## With RAST

The repository has a `rast.toml`, so RAST knows how to run it: port `$PORT`, health check `/_/health`, no image to build, a heap of 192 MB at most, everything kept in memory only.

1. Get the code into a folder that RAST can read: `git clone <this repository>`. RAST itself only fetches public repositories, so a private one comes as a folder. The server needs a GitHub sign-in for that; if it has none, a read-only key under the repository's **Settings, Deploy keys** is enough.
2. **New web app**, choose the folder, name it `pixel-year`, and set **Who can open it** to **Everyone with the address**. A domain only answers then.
3. **Deploy.** RAST runs the tests, starts it and asks the health check. Without a token the front page and Enricko's year already work.
4. **Domains:** connect `git-wrapper-2026.lufria.tech`. For another name, also add the variable `SITE` with it, like `https://pixels.example.com`.
5. **Variables, Only in RAST:** add `GITHUB_TOKEN` with [a token that can only read public data](#the-github-token), then **Deploy changes**. RAST keeps it encrypted. It belongs nowhere else, not in a file of the project either.
6. Open `/_/health` on the domain. It should say `"ok":true,"lookups":true`. Then try a few names.

To update: `git pull` in the folder, then **Deploy**.

| Variable | |
|---|---|
| `GITHUB_TOKEN` | needed to look anyone up |
| `SITE` | the public address, `https://git-wrapper-2026.lufria.tech` unless set |
| `HIDDEN` | names that asked not to be shown, with commas between them |
| `NAMES_PER_HOUR` | new names everyone together can look up in an hour, `400` unless set |

## The GitHub token

On GitHub: Settings, Developer settings, Personal access tokens, **Fine-grained tokens**, Generate new token. Choose **Public repositories** (read-only) and add no permissions. It can then only see what everyone sees. Should GitHub turn lookups down with it, a classic token with no boxes ticked can do the same and no more.

## Without RAST, as a systemd service

All commands are for root.

### 1. Check Node

    node -v            # v20 or newer
    command -v node    # if this isn't /usr/bin/node, change ExecStart in step 4

### 2. Put the code in place

    git clone <the repository> /opt/pixel-year

### 3. Settings and the GitHub token

    install -d -m 755 /etc/pixel-year
    cp /opt/pixel-year/deploy/settings.example /etc/pixel-year/settings
    nano /etc/pixel-year/settings      # SITE is the one to change

Enter [the token](#the-github-token) here. It isn't shown while you paste, and it doesn't end up in the shell's history:

    install -m 600 /dev/null /etc/pixel-year/github-token
    systemd-ask-password "GitHub token:" > /etc/pixel-year/github-token

### 4. Start it

    cp /opt/pixel-year/deploy/pixel-year.service /etc/systemd/system/
    systemctl daemon-reload
    systemctl enable --now pixel-year

### 5. Try it before anyone else can

    curl -s http://127.0.0.1:8090/_/health
    curl -s http://127.0.0.1:8090/_/year/torvalds.json | head -c 200

The first should say `"ok":true,"lookups":true`. The second should start with a name and a year. If it says `busy` or `unavailable`, look at `journalctl -u pixel-year`.

### 6. Give it an address

Whatever already serves the domain passes the address on to `http://127.0.0.1:8090`.

**Cloudflare Tunnel:** add a public hostname with the service `http://localhost:8090`, and keep `PROXY_HEADER=cf-connecting-ip`.

**nginx**, with `PROXY_HEADER=x-real-ip` in the settings:

    location / {
      proxy_pass http://127.0.0.1:8090;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }

**Under a path** of a site you already have, like `https://example.com/pixel-year`: put that whole address in `SITE`. The proxy may take the path off or leave it on, both work.

`PROXY_HEADER` matters: without it there is no limit for one visitor, only the one for everyone together. Name only a header that your own proxy sets.

## What it may use

As a systemd service it may have half of one processor core at most, and only what other programs leave over, and 300 MB of memory. If it ever wants more it is slowed or restarted, and the rest of the machine doesn't notice.

It also holds itself back: 4 lookups at GitHub at a time with 40 waiting, 400 new names an hour for everyone together, 30 new names and 90 new pictures in 10 minutes for one visitor. Years are kept for 6 hours, so a link that many people open is looked up once.

## Later

    cd /opt/pixel-year && git pull && systemctl restart pixel-year      # update the systemd service
    systemctl disable --now pixel-year                                  # stop it for good
