# Run 8: the base for everything that comes next

Quality is the goal. The studio is about to become the owner's home for all their work: case studies, live demos, short videos, written memos, and a library of what they have learned and taught (AI courses and teaching material, finance work such as LBO models). Each piece will be posted on its own, on LinkedIn and elsewhere, and each link must lead into the rest. This run builds the base that all of that stands on. It adds no new piece of content itself.

Read `CLAUDE.md`, `prompts/README.md`, `os/README.md` and `room/README.md` first, and work the way `prompts/README.md` says. This run is for Opus.

## Where things stand (11 December 2026)

- The room and the shelf with six readable objects are built (run 7).
- The site inside the monitor was redesigned on the owner's choice: a light paper website, statement first, then the list of work (`os/`, see `os/README.md`). Leaving the screen flies back to the whole room.
- None of this is committed yet. It is in the folder you start in.
- `plain/` does not exist yet (run 4 is open). Nothing is online: the site only runs on the owner's computer.

## Step 0: settle the open work and ask the owner

1. Review the uncommitted work with `prompts/review.md`. Report what you find. With the owner's yes, commit it as its own commit on its own branch before you change anything. Do not mix it with this run.
2. Ask the owner, in one round of questions:
   - Where to host. Recommend a free static host with headers and preview builds (Cloudflare Pages, or Netlify; GitHub Pages if they want the fewest accounts). Say what each needs from them.
   - Whether they have, or want, their own domain.
   - Whether they want visitor statistics. The rules allow no host but Google Fonts, so the default is none. A privacy-friendly option would change that rule, so it is their call, not yours.
   Account sign-ups, logins, domain purchases and DNS settings are theirs to do. Give them exact steps and wait. Never type a password, token or payment detail.

## What you build in this run

1. **One content model for every kind of work.** Today `content/projects.json` holds projects with case studies. Extend it so one entry can be a case study, a demo, a video, a memo, or a library item (course, notes, model), with the fields each kind needs. A video is a file or a link plus a transcript. A demo names its program in `os/apps/`. A library item has a topic (AI, finance, …), a level and a format. Keep contract 1: adding a piece means adding one entry and its files, never editing code. Keep the room's shelf working: only entries with an `object.slot` go on the shelf. Document the model at the top of the file or in `content/README.md`.

2. **A check for the content** (`tools/validate.mjs`, run by `npm run validate`): every entry has its required fields, every file it names exists, no empty profile field is shown, and nothing that the rules forbid appears anywhere in `content/` (email addresses, phone numbers, revenue or usage figures, live keys). It fails loudly and names the entry.

3. **A real address for every piece, ready to share.** A build step (`tools/build.mjs`, `npm run build`) writes a static page for each entry, for example `/work/<id>/`, into an output folder. Each page:
   - reads well with no JavaScript, on a phone, and for a model. It can become the plain page (run 4) or share its templates with it. Say which you chose and why.
   - has a proper title, description and preview image for link previews (Open Graph and Twitter cards). Make the images with headless Chrome from a template in the site's look (paper, Instrument Sans, the code and title of the piece).
   - has "Open in the studio", which loads the room and flies straight to that piece (the room already opens a case from the shelf card; reuse that path).
   - ends with "More work": the other pieces, so every shared link leads into the rest.
   Also: `sitemap.xml`, `robots.txt`, a plain `llms.txt` index for models, and a 404 page in the site's look.

4. **The library on the site.** A page in the site inside the monitor (a program in `os/apps/`, contract 5) that lists library items by topic, in the same calm style as the work list. It may be empty of real items: show the empty state well and add no invented items. A bookshelf object in the room is a later run for Fable (it touches the bake); leave a note in `room/README.md` for it.

5. **Secure by default.**
   - The site stays static. Headers for the host (`_headers` or the host's equivalent): a strict Content-Security-Policy that allows only the site itself and Google Fonts, plus `frame-ancestors 'self'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. Check in the browser that the room, the site in the monitor and the fonts still work under it, with no CSP errors in the console.
   - No secret ever reaches the repository or the browser. Add a check to `npm run validate` that scans the repository for key-shaped strings. Write down the rule for demos in `os/README.md`: a demo runs on recorded or synthetic data in the browser; if one ever needs a live model call, it goes through a small server function that holds the key and has a rate limit and a spending cap. Do not build that function in this run.
   - External links open with `rel="noopener noreferrer"`. Client and employer work stays anonymized and synthetic, as the rules say.

6. **Deploy, with a gate.** A GitHub Actions workflow that on every push runs `validate`, `build` and a headless check (the room loads, no console errors, only allowed hosts), and deploys `main` to the chosen host, with preview builds for other branches if the host offers them. It deploys only if every check passes. The owner connects the host to the repository; you give the exact steps.

## Rules

- `CLAUDE.md` holds in full: only confirmed facts, no email or phone or revenue, sentence case, no emoji as icons, 60 fps at 1920x1080, built-with-an-AI-agent said plainly.
- Do not restyle the room or the site in the monitor. New pages use the site's look (`os/os.css` tokens).
- The room, the site in the monitor and every built page keep working when opened locally with `npm run serve`.
- Work on a branch. Commit or push only with the owner's yes, and open a pull request for review rather than pushing to `main`.

## Process

1. Step 0 above. Then `npm run visit -- --tag before` and read the screenshots.
2. Build all six parts, then make them correct: `validate` passes, `build` runs clean, every built page opens, link previews show (check the tags and open the images), CSP gives no console errors, the visit passes with no errors and 60 fps.
3. Three improvement rounds: read the built pages at 1920x1080, 1366x768 and 390x844, a preview image of each kind, and the room visit. Name the three weakest things and fix them.
4. Update `prompts/README.md`, `content/README.md` (new), `os/README.md` and `room/README.md` for the next model: how to add a demo, a video, a memo, a library item, and how a piece goes online.
5. Report in five lines, flaws included, plus the steps the owner still has to take (accounts, domain, first deploy).

## Done when

- The owner can add a new piece by adding one entry and its files, run `npm run validate` and `npm run build`, push, and have a page with its own address and a good link preview, which leads to the rest of the work and into the room.
- The site is online at the host the owner chose, or every step that remains is the owner's (accounts, domain) and is written down for them.
