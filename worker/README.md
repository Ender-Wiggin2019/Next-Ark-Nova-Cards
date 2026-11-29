# Static and hybrid Worker deployments

`worker/index.ts` is the single entry point for both deployment modes.

- `wrangler.jsonc` has only the `ASSETS` binding. It serves `out/` and reads
  ratings/quizzes from `out/offline/{ratings,quizzes}.json` and individual
  comments/results from the generated `out/_archive/{comments,results}/`
  lookups. No database is required.
- `wrangler.hybrid.example.jsonc` is a template for a same-origin deployment
  with a D1 `DB` binding. Copy it to a local config, replace the placeholder
  database id, and apply `migrations/0001_quiz_submissions.sql` through
  Wrangler. It does not create a remote database by itself.

Build and deploy the static variant with Wrangler.

```sh
pnpm build:static
npx wrangler@4 deploy --config wrangler.jsonc
```

The build generates per-card and per-quiz lookup files for the API. The offline
pack uses the same data in bundled JSON files.

For hybrid mode, use an existing D1 database named `ark-nova-cards` or create
one with `npx wrangler@4 d1 create ark-nova-cards`. Copy the template and set
`database_id` to the ID of that database before applying the migrations.

```sh
cp wrangler.hybrid.example.jsonc wrangler.hybrid.jsonc
# Set database_id in wrangler.hybrid.jsonc.
npx wrangler@4 d1 migrations apply ark-nova-cards --local --config wrangler.hybrid.jsonc
npx wrangler@4 d1 migrations apply ark-nova-cards --remote --config wrangler.hybrid.jsonc
pnpm build:static
npx wrangler@4 deploy --config wrangler.hybrid.jsonc
```

The worker never creates quizzes or comments. `/api/quiz/create` is disabled,
comments and ratings are historical read-only data, and only anonymous
`POST /api/quiz/submit` is supported when D1 is bound. The worker sets an
HttpOnly per-device cookie and hashes it before storage. `(seed, device_id)` is
unique, so a repeat submission updates the device’s existing vote.

`GET /api/capabilities` reports `mode: "static"` or `mode: "hybrid"` and
whether quiz writes are available. Missing D1 returns a JSON `503` with
`code: "API_UNAVAILABLE"`; it is never reported as a successful write.

## Offline asset contract

The snapshot contract used by the frontend is `ratings.json` and
`quizzes.json` as arrays, `comments.json` as `{ [cardId]: CommentDto[] }`, and
`results.json` as `{ [seed]: UserSetUp[] }`. `api-archive.mjs` converts the
latter two maps into one JSON array per card or seed under `_archive/`; quiz
records are also copied per seed so submit validation does not parse the full
quiz list. Items retain the existing Prisma-shaped API fields. Hybrid quiz
list totals are the exported total plus the count of unique D1 submissions
for that seed.
