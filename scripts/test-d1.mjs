#!/usr/bin/env node

/**
 * Smoke-test the real local D1 engine used by Wrangler. This intentionally
 * does not create or mutate a remote database. Run with:
 *
 *   node scripts/test-d1.mjs
 *
 * Wrangler is invoked through npx so the repository does not need to carry a
 * second copy of its CLI as an application dependency.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const persist = mkdtempSync(join(tmpdir(), 'ark-nova-d1-'));
const database = `ark-nova-d1-test-${process.pid}`;
const config = join(persist, 'wrangler.jsonc');
writeFileSync(
  config,
  JSON.stringify({
    name: 'ark-nova-d1-smoke',
    compatibility_date: '2025-01-01',
    d1_databases: [
      {
        binding: 'DB',
        database_name: database,
        database_id: '00000000-0000-0000-0000-000000000000',
      },
    ],
  }),
);

function wrangler(args) {
  return execFileSync(
    'npx',
    [
      '--yes',
      'wrangler',
      'd1',
      'execute',
      database,
      '--local',
      '--persist-to',
      persist,
      '--config',
      config,
      ...args,
    ],
    {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
}

function sql(command) {
  return wrangler(['--command', command, '--json']);
}

try {
  wrangler(['--file', 'migrations/0001_quiz_submissions.sql']);
  sql(
    "INSERT INTO quiz_submissions (seed, device_id, name, cards_json, content, created_at, updated_at) VALUES ('test-seed', 'device-a', 'A', '[\\\"A1\\\",\\\"A2\\\",\\\"A3\\\",\\\"A4\\\"]', '', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')",
  );
  sql(
    "INSERT INTO quiz_submissions (seed, device_id, name, cards_json, content, created_at, updated_at) VALUES ('test-seed', 'device-a', 'A', '[\\\"A1\\\",\\\"A2\\\",\\\"A3\\\",\\\"A4\\\"]', '', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z') ON CONFLICT (seed, device_id) DO NOTHING",
  );
  const result = JSON.parse(
    sql('SELECT seed, COUNT(*) AS total FROM quiz_submissions GROUP BY seed'),
  );
  const row = result?.[0]?.results?.[0] ?? result?.results?.[0];
  if (!row || Number(row.total) !== 1) {
    throw new Error(
      `Expected one idempotent vote, got ${JSON.stringify(result)}`,
    );
  }
  process.stdout.write(
    'D1 smoke test passed: duplicate submission remains one vote.\n',
  );
} finally {
  rmSync(persist, { recursive: true, force: true });
}
