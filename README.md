# Portfolio studio

A portfolio you can walk into: a studio at dusk in three.js, with a website on the screen of its computer and a plain page for every piece of work. Built with an AI agent. `CLAUDE.md` holds the contracts and rules, `content/README.md` how to add a piece.

## Commands

| Command | What it does |
| --- | --- |
| `npm run serve` | The working folder at http://127.0.0.1:4173, as you edit it. |
| `npm run validate` | Checks `content/` and scans the repository for keys. Fails and names the entry. |
| `npm run build` | Writes the site that goes online to `dist/` (pages, preview images, headers). |
| `npm run preview` | `dist/` at http://127.0.0.1:4174, with its security headers, as the host serves it. |
| `npm run smoke` | Opens `dist/` in headless Chrome: the room, the site, a shared link, every page. No errors, no host but Google Fonts. |
| `npm run visit` | The scripted visit with screenshots and frame rate, on the real graphics card (`prompts/README.md`). |

## What goes online

`npm run build` copies only `index.html`, `room/`, `os/`, `content/` (without READMEs) and the files of `vendor/three/` that are imported, and adds:

- `/work/<id>/` and `/library/<id>/`: one page per piece. They read without JavaScript, carry a title, description and preview image for link previews, open the piece in the studio (`/?open=<id>`) and end with the other pieces.
- `/work/`: the list of all work. `/plain/` leads here until run 4 builds the plain page.
- `/og/<id>.png`: the preview images, 1200 x 630, made with headless Chrome.
- `sitemap.xml`, `robots.txt`, `llms.txt` (an index for language models), `404.html`.
- `_headers`: a Content-Security-Policy that allows only the site and Google Fonts, and `frame-ancestors 'self'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.

Nothing else: not `tools/`, `prompts/`, `blender/`, `mockups/`, `AUDIT.md` or any dot file.

## Going online

The host is Cloudflare Pages, on its free address `https://portfolio-studio.pages.dev` (chosen 11 December 2026). GitHub Actions (`.github/workflows/site.yml`) runs `validate`, `build` and `smoke` on every push and deploys only when all three pass: `main` to the live site, every other branch to a preview address of its own.

Steps for the owner, once. Claude does not do these: they are accounts, tokens and settings.

1. **Cloudflare account.** Sign up at dash.cloudflare.com (free plan). Note the **Account ID**: it is on the right of the account's home page ("Account details"), or in the address bar after `dash.cloudflare.com/`.
2. **The Pages project.** In the dashboard: Workers & Pages, Create, Pages, "Use direct upload" (not "Connect to Git": GitHub Actions does the uploading, so the checks gate every deploy). Name it `portfolio-studio`. If that name is taken, pick another and change two places: `--project-name=` in `.github/workflows/site.yml` and `url` in `content/site.json`. Upload any small folder once to finish creating it (the first real deploy replaces it). Set the production branch to `main` (Settings, Builds & deployments) if it asks.
3. **An API token.** My Profile, API Tokens, Create Token, "Create Custom Token": permission Account, Cloudflare Pages, Edit; account resources: your account only. Copy it once.
4. **Two secrets on GitHub.** In the repository `suhrckemanuel-del/portfolio-studio`: Settings, Secrets and variables, Actions, New repository secret. `CLOUDFLARE_API_TOKEN` = the token, `CLOUDFLARE_ACCOUNT_ID` = the Account ID. Never paste the token anywhere else.
5. **First deploy.** Merge the pull request into `main` (or run the workflow by hand: Actions, site, Run workflow). When it is green the site is at the address above. Check a link preview by pasting a `/work/<id>/` address into LinkedIn's Post Inspector (linkedin.com/post-inspector).

Until step 4 is done, the workflow still runs every check and says "No deploy" instead of failing.

**A domain later.** Buy it (Cloudflare Registrar sells at cost), then in the Pages project: Custom domains, Set up a custom domain. Change `url` in `content/site.json` to the new address and push: the previews, sitemap and `llms.txt` follow.

**Statistics.** None, by the owner's choice: the site makes no request to any host but Google Fonts. Cloudflare's dashboard shows rough request counts without any script on the page.
