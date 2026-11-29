#!/usr/bin/env node

import { promises as fs } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import process from 'node:process';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const DEFAULT_DIR = path.resolve(process.cwd(), 'public/offline');
const FILES = [
  'ratings.json',
  'quizzes.json',
  'comments.json',
  'results.json',
  'metadata.json',
];

function parseDir(argv) {
  if (argv.length === 0) return DEFAULT_DIR;
  if (argv.length === 2 && argv[0] === '--dir') return path.resolve(argv[1]);
  throw new Error('Usage: node scripts/snapshot-verify.mjs [--dir PATH]');
}

function fail(message) {
  throw new Error(message);
}

function visit(value, location = '$') {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => visit(entry, `${location}[${index}]`));
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (/^(userid|userId|email|user_id)$/i.test(key))
      fail(`private key ${location}.${key}`);
    if (key === 'userinfo') {
      if (!child || child.username !== null || child.imageUrl !== null)
        fail(`non-anonymous userinfo at ${location}`);
    }
    if (key === 'imageUrl' && child !== null) fail(`avatar URL at ${location}`);
    visit(child, `${location}.${key}`);
  }
}

async function main() {
  const directory = parseDir(process.argv.slice(2));
  const values = {};
  for (const filename of FILES) {
    const filenamePath = path.join(directory, filename);
    const stat = await fs.stat(filenamePath);
    if (stat.size > MAX_FILE_BYTES) fail(`${filename} exceeds 25 MiB`);
    values[filename] = JSON.parse(await fs.readFile(filenamePath, 'utf8'));
  }
  if (!Array.isArray(values['ratings.json']))
    fail('ratings.json must be an array');
  if (!Array.isArray(values['quizzes.json']))
    fail('quizzes.json must be an array');
  if (!values['comments.json'] || Array.isArray(values['comments.json']))
    fail('comments.json must be an object');
  if (!values['results.json'] || Array.isArray(values['results.json']))
    fail('results.json must be an object');
  const metadata = values['metadata.json'];
  if (!metadata || metadata.schemaVersion !== 1)
    fail('metadata.json schemaVersion must be 1');
  if (!metadata.files || typeof metadata.files !== 'object')
    fail('metadata.json files must be an object');
  for (const filename of [
    'ratings.json',
    'quizzes.json',
    'comments.json',
    'results.json',
  ]) {
    const body = await fs.readFile(path.join(directory, filename));
    const expected = metadata.files[filename];
    if (
      !expected ||
      typeof expected.bytes !== 'number' ||
      typeof expected.sha256 !== 'string'
    ) {
      fail(`metadata file digest missing for ${filename}`);
    }
    const actualHash = createHash('sha256').update(body).digest('hex');
    if (body.byteLength !== expected.bytes)
      fail(`metadata byte count mismatch for ${filename}`);
    if (actualHash !== expected.sha256)
      fail(`metadata sha256 mismatch for ${filename}`);
  }
  visit(values);
  const counts = {
    ratings: values['ratings.json'].length,
    quizzes: values['quizzes.json'].length,
    commentCards: Object.keys(values['comments.json']).length,
    comments: Object.values(values['comments.json']).reduce(
      (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
      0,
    ),
    resultSeeds: Object.keys(values['results.json']).length,
    results: Object.values(values['results.json']).reduce(
      (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
      0,
    ),
  };
  for (const [key, count] of Object.entries(counts))
    if (metadata.counts?.[key] !== count)
      fail(`metadata count mismatch for ${key}`);
  console.log(`Snapshot OK: ${directory}`);
  console.log(JSON.stringify(counts));
}

main().catch((error) => {
  console.error(`Snapshot verification failed: ${error.message}`);
  process.exitCode = 1;
});
