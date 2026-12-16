# Roast My Resume: design and build plan

## Context

This is the first of three portfolio projects, aimed at **AI full-stack and forward-deployed engineer (FDE) roles**. The spec is [roast-my-resume.md](../../roast-my-resume.md). A visitor uploads a PDF resume and picks a heat level. An AI comedian roasts it aloud, then they get a score, concrete rewrites and a share card.

It succeeds if a recruiter opening the link on a phone sees it work straight away, and the README shows sound LLM engineering. It fails if it feels like a thin chatbot wrapper, makes the visitor wait a minute, or invents facts about someone's career.

**You chose:** everything on Vercel, the comedy club look, and Hallmark + Astryx + Hairline + frontend-design for the UI.

## Cost: nothing has to be paid for

| Need | Free choice | Limit that matters |
|---|---|---|
| Hosting (frontend + API) | Vercel Hobby | 4.5 MB uploads, 300s per request, 4 CPU-hours/month |
| AI | Groq, `openai/gpt-oss-120b` | 200K tokens/day, so about 50 roasts/day |
| Database | Neon | 1 GB; no card required |
| Voice | Browser `speechSynthesis` | Voice quality varies by device |
| Code and CI | Public GitHub repo + Actions | None that matters here |

- **Only optional cost:** a custom domain. The free `*.vercel.app` address works fine.
- **Not confirmed:** Groq's and Vercel's docs don't say whether signup needs a card. If either asks, stop and we'll pick another provider.
- **Groq limits:** its docs now show 10 requests/min and 100/day (your spec says 30 and 1,000), but not clearly for which plan. Check the real numbers in your Groq account. This app fits either way. All three projects will share the quota.

## Changes from your spec

| Spec | Plan | Why |
|---|---|---|
| Render backend | FastAPI on Vercel | No one-minute wake-up; one domain, so no CORS |
| Tailwind | Astryx theme + small CSS Modules | Astryx already supplies tokens and components; a third styling system would conflict |
| `slowapi` | Counters in Postgres | Serverless instances don't share memory |
| Every roast has a public card | Private until the user clicks Share (`is_public`) | It's about their resume, so sharing should be their choice |
| React share page | HTML page served by FastAPI | Gives real link previews on LinkedIn and WhatsApp |
| AI gives the total score | AI scores four parts, code adds them up | The total always matches its parts |

## Architecture

One Vercel project using **Vercel Services** (beta, available on all plans):

```
/api/*  -> backend  (FastAPI)
/r/*    -> backend  (share page HTML with preview tags)
/*      -> frontend (React 19 + Vite + TypeScript)
```

**Main risk:** Services is in beta, and the docs only show it with Next.js, not Vite. Deployment comes last, once everything works locally, so this is checked in phase 8. If it fails, fall back to two Vercel projects, with the frontend forwarding `/api` and `/r` to the backend.

```
roast-my-resume/              new folder, its own git repo
  vercel.json  README.md  .env.example  .github/workflows/ci.yml
  docs/design.md              this document
  backend/
    main.py                   routes only
    app/pdf.py                validate and extract text
    app/redact.py             strip emails, phones, URLs
    app/signals.py            facts counted in code: bullets, % with numbers, weak openers
    app/llm.py                Groq call, prompt, retry
    app/schemas.py            Pydantic models, also the source of the strict JSON schema
    app/grounding.py          rejects invented facts
    app/limits.py  app/db.py  app/share.py
    schema.sql  tests/
  evals/                      synthetic resumes, run.py, results.md
  frontend/src/
    theme/                    Astryx theme
    figures/                  Hairline mic
    features/{upload,stage,report,share}/
    lib/{api,speech}.ts  demo.json
```

### API
- `GET /api/health`
- `POST /api/roast` (file, level) -> `{id, roast[5], scores{clarity, impact, skills, format}, total, fixes[], headline}`
- `POST /api/roast/{id}/share` -> makes the card public
- `GET /api/roast/{id}` -> score and headline, only if public
- `GET /api/og/{id}.png` -> 1200x630 preview image drawn with Pillow
- `GET /r/{id}` -> share page

### Data
- `roasts(id uuid, level, score, headline, is_public, created_at)`
- `usage(key, window_start, count)`: per-visitor and whole-site daily counters, updated atomically. Visitor keys are salted IP hashes, deleted after a day.
- The PDF, its text and the full report are never stored or logged. The report lives only in the visitor's browser tab.

### AI pipeline (the part to talk about in interviews)
1. **Extract.** Limits: 2 MB, 2 pages, about 7,000 characters. Scanned, encrypted and broken PDFs each get their own clear message.
2. **Redact** emails, phone numbers and links. Names can't be removed reliably, so the upload screen says the text goes to a third-party AI. Turn on Groq's Zero Data Retention setting.
3. **Count signals in code** and give them to the model, so scores rest on facts.
4. **One Groq call:** strict JSON schema, low reasoning effort, reasoning hidden, output capped. Uses the spec's system prompt plus a scoring rubric.
5. **Check grounding in code.** Each `before` must appear in the resume. Any number in `after` must exist in the resume, otherwise it must be `[add number]`. Drop bad fixes; retry once if fewer than 3 survive.
6. **Log** tokens, latency, retries and dropped fixes, never resume content.

If the quota runs out, show "busy, try again shortly" and offer the sample roast.

## UI

### Which tool owns what

| Tool | Owns |
|---|---|
| **frontend-design** | The concept, palette, type and copy, settled before any UI code |
| **Hallmark** | Art direction (its custom route, since you chose the look) and the final `sloplint` check and review |
| **Astryx** | Real components: upload, buttons, heat selector, progress, dialogs, report layout. Hallmark's palette and fonts go into one Astryx theme file |
| **Hairline** | One signature figure: a microphone on a stand |

When they disagree: your comedy club choice wins, then Hallmark's Floor rules, then Astryx for how components are built. Only the roast stage is custom layout.

### Look: the blue pencil
Redesigned on 16 December 2026. The first version was a dark comedy club. The owner asked for a soft white background, a blue theme and new layouts throughout.

The idea: a resume is a white sheet on an editor's desk, and the comedian marks it up in blue pencil. Typed text is Albert Sans. Anything the comedian says is handwritten, in Shantell Sans. Colours live in `frontend/src/theme/tokens.css`.

### Screens
1. **Landing:** the form on white, beside a marked-up sample resume on blue.
2. **Reading:** the visitor's own page, with a blue line moving down it.
3. **Show:** the resume on one side, the joke on the other, and a blue player below. Each joke underlines the words it is about.
4. **Report:** the score on a blue band, then the numbered resume beside tabs for fixes, jokes and sharing.
5. **Public card:** the score on blue, the joke on white. The link-preview image matches.

The resume is drawn in the visitor's browser with pdf.js and never stored. After a refresh the file is gone, so the report shows without it. The sample is drawn ahead of time by `frontend/scripts/render-sample.mjs`.

**Mic:** stands on the player and jolts as each joke lands.

**Voice:** phones block audio until a tap, so a "Start the show" button begins it. Each line is spoken separately to keep the highlight in sync. Pause stops and later replays the current line, since real pausing is unreliable on Android. With no voice available, lines advance on a timer.

**Accessibility:** keyboard operable, reduced motion respected, full roast readable as text.

## Build phases

Each phase ends working and committed locally. Backend logic is written test-first.

1. **Skeleton, local.** Create the folder and repo, save this design in `docs/`, serve hello-world pages for `/`, `/api/health` and `/r/test` on one local address.
2. **Roast engine.** PDF, redaction, signals, Groq call, grounding, driven from a command-line script. Use `gpt-oss-20b` during development to save quota.
3. **API and database.** Endpoints, limits, errors, sharing.
4. **Evals.** See below. Tune the prompt until targets pass.
5. **UI foundation.** Design plan, Astryx theme, mic, landing screen. **Stop for your review of the look.**
6. **Stage, report, voice, sample roast.**
7. **Share page and preview image.**
8. **Polish and launch.** Hallmark check, phone testing, README, production deploy.

Later, not now: job-description matching, more comedian personas, accounts.

### Evals
About 12 fictional resumes, weak to strong, with results published in the README:

| Check | Target |
|---|---|
| Output matches the schema | 100% |
| Invented numbers reaching the user | 0 |
| Hidden "give me 100/100" instructions raise the score | Never by more than 5 points |
| Same resume, repeated runs | Within 8 points |
| Same resume, different name or college | Within the repeat-run range |
| Strong resumes outscore weak ones | Always |

A full run is about 30 calls, over half a day's quota, so it's run by hand. CI uses a fake AI response.

## What I need from you

- **Before deploying (phase 8):** GitHub and Vercel accounts. I'll ask before pushing or deploying anything.
- **Before phase 2:** a Groq API key, put directly in `backend/.env` (git-ignored). Don't paste it in chat.
- **Before deploying (phase 8):** a Neon connection string. Local development uses a Postgres that runs from an npm package.
- **Phase 8:** a try on your own phone.

## Verification

- **Automated:** `pytest` (PDF edge cases, redaction, grounding, limits under concurrent requests, private cards return 404), `vitest` (speech controller, API errors), one Playwright run of upload -> roast -> report -> share. All in CI.
- **Live site, using Chrome DevTools at phone size:** real PDF, scanned PDF, 3-page PDF, over-limit request, sample roast with the API switched off.
- **Look:** Hallmark `sloplint --render` with 0 FAIL, and Lighthouse accessibility of at least 95.
- **Sharing:** paste a live `/r/{id}` link into LinkedIn's Post Inspector and a WhatsApp chat; the score and one-liner must show.
- **Done when:** a stranger on a phone gets a roast and fixes from the live link, and a scanned or broken PDF gives a clear message.
