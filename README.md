# Wardrobe Styling

[![CI](https://github.com/LidorPrototype/wardrobe-styling-app/actions/workflows/ci.yml/badge.svg)](https://github.com/LidorPrototype/wardrobe-styling-app/actions/workflows/ci.yml)

A collaborative styling app: you photograph your wardrobe, open a request
("what should I wear to Sarah's wedding?"), and share a link so friends can
put outfits together from your real clothes, vote, and comment — without
creating an account.

Bilingual from day one: English (LTR) and Hebrew (RTL).

> **Status:** in active development. The owner side (auth, wardrobe,
> styling requests, invite links), guest sign-in, outfit suggestions, the
> outfit preview, likes and comments, the outfit library and outfit groups
> work; polish and hardening is next. See [Milestones](#milestones).

## Features so far

- **Accounts** — email/password and Google sign-in; each owner gets a profile
  and a default wardrobe on first login.
- **Wardrobe** — upload photos of clothing items, describe them (category,
  color, season, formality, brand, size, free-text tags), filter, archive, delete.
- **Styling requests** — create a request with an occasion, date and notes;
  mark it finished (it becomes read-only) or reopen it.
- **Invite links** — share a private link to a request; turn it off or
  replace it at any time. Guests open it without an account and see whose
  request it is, never the owner's email.
- **Guests** — join with a nickname and passphrase, no account needed; come
  back later on any device as the same person. Repeated wrong passphrases
  lock the nickname for 15 minutes.
- **Outfit suggestions** — guests and the owner build outfits from the
  wardrobe in slots (top, bottom, shoes, outerwear, accessories, other) by
  tapping or dragging, then everyone sees them on the request.
- **Outfit preview** — every outfit is drawn under the owner's head photo
  (top, bottom and shoes down the figure, accessories at the side), live in
  the builder and on each suggestion.
- **Likes and comments** — like other people's outfits (one like each, never
  your own) and see who liked them; sort by newest or most liked. Comment on
  an outfit or on the request as a whole; edit or delete your own comments,
  and the owner can remove any comment on their request.
- **Outfit library** — mark any outfit chosen, worn, favorite or rejected.
  Chosen, worn and favorite save a new library entry every time, with its
  own date and notes, so wearing the same outfit twice is two entries.
  Entries keep their items even if the wardrobe changes later.
- **Outfit groups** — sort library entries into your own groups (a person,
  a place, a season); one entry can sit in many groups, and each group has
  its own page.
- **Two languages** — every screen in English and Hebrew, with correct
  right-to-left layout.

## Tech stack

| Area | Choice |
| --- | --- |
| App | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| i18n | next-intl — `/en` and `/he` routes |
| Backend | Supabase — Postgres, Auth, Storage |
| Validation | Zod |
| Tests / CI | Vitest, GitHub Actions |

## How it is built

- **Tenant isolation lives in the database.** Every table has Row Level
  Security policies scoped to the signed-in user, so isolation holds even
  for direct API calls, not just through the UI.
- **Private photo storage.** Images sit in a private bucket and are served
  through short-lived signed URLs, signed in one batch per page.
- **Language-neutral data.** Enum fields store codes (`smart_casual`), and
  labels are translated at render time, so the same wardrobe reads correctly
  in both languages.
- **Rules enforced at every layer.** A finished request is hidden from
  editing in the UI, refused by the server action, *and* rejected by a
  database trigger.

## Running locally

Requires Node 22+, pnpm, and a Supabase project.

```bash
pnpm install
cp .env.example .env.local   # then fill in your Supabase URL and keys
pnpm dev                     # http://localhost:3000
```

Apply the SQL files in [`supabase/migrations/`](supabase/migrations) in order,
with `supabase db push` or the Supabase dashboard's SQL editor.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm test` | Run unit tests |
| `pnpm lint` / `pnpm typecheck` | Lint / type-check |
| `pnpm build` | Production build |
| `pnpm sweep:storage` | List photos left behind by deleted accounts (`--apply` deletes them) |
| `pnpm thumbnails:backfill` | Count photos without a thumbnail (`--apply` creates them) |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the PR, commit and release conventions.

## Milestones

The full design and roadmap is in [docs/PLAN.md](docs/PLAN.md); open work is
tracked in [GitHub milestones](https://github.com/LidorPrototype/wardrobe-styling-app/milestones).

- [x] **0** — Project setup, English/Hebrew routing
- [x] **1** — Supabase auth, profiles, default wardrobe
- [x] **2** — Wardrobe items with photos
- [x] **3** — Styling requests
- [x] **4** — Invite links
- [x] **5** — Guest identity and session
- [x] **6** — Outfit builder and preview
- [x] **7** — Voting and comments
- [x] **8** — Outfit status and library
- [x] **9** — Outfit groups
- [x] **10a** — Hardening
- [ ] **10b** — Polish
- [ ] **11** — Deployment and Google sign-in
- [ ] **12** — Future work (backlog)
