#!/usr/bin/env node

/**
 * Split the public API snapshot into small Worker lookup assets.
 *
 * The static build copies public/offline into out/offline first. Run this
 * script from the repository root after that copy and before the offline
 * service-worker manifest is generated:
 *
 *   node scripts/api-archive.mjs
 *
 * A different output directory can be supplied for local verification:
 *
 *   node scripts/api-archive.mjs --out-dir /tmp/ark-nova-out
 */

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();

function parseArgs(argv) {
  if (argv.length === 0) return path.resolve(root, 'out');
  if (argv.length === 2 && argv[0] === '--out-dir') {
    return path.resolve(root, argv[1]);
  }
  throw new Error('Usage: node scripts/api-archive.mjs [--out-dir PATH]');
}

async function readJson(filename) {
  const value = JSON.parse(await readFile(filename, 'utf8'));
  return value;
}

function assertObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value;
}

function assertArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value;
}

function archiveKey(value, label) {
  if (
    typeof value !== 'string' ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,254}$/.test(value)
  ) {
    throw new Error(`${label} is not a safe archive key`);
  }
  return encodeURIComponent(value);
}

async function writeArchiveFile(directory, key, value) {
  await writeFile(path.join(directory, `${key}.json`), JSON.stringify(value));
}

async function main() {
  const outDir = parseArgs(process.argv.slice(2));
  const offlineDir = path.join(outDir, 'offline');
  const archiveDir = path.join(outDir, '_archive');

  const [comments, results, quizzes] = await Promise.all([
    readJson(path.join(offlineDir, 'comments.json')),
    readJson(path.join(offlineDir, 'results.json')),
    readJson(path.join(offlineDir, 'quizzes.json')),
  ]);
  const commentMap = assertObject(comments, 'offline/comments.json');
  const resultMap = assertObject(results, 'offline/results.json');
  const quizList = assertArray(quizzes, 'offline/quizzes.json');

  await rm(archiveDir, { recursive: true, force: true });
  const commentsDir = path.join(archiveDir, 'comments');
  const resultsDir = path.join(archiveDir, 'results');
  const quizzesDir = path.join(archiveDir, 'quizzes');
  await Promise.all([
    mkdir(commentsDir, { recursive: true }),
    mkdir(resultsDir, { recursive: true }),
    mkdir(quizzesDir, { recursive: true }),
  ]);

  let commentCount = 0;
  for (const [cardId, values] of Object.entries(commentMap)) {
    await writeArchiveFile(
      commentsDir,
      archiveKey(cardId, `comment card ${cardId}`),
      assertArray(values, `comments[${cardId}]`),
    );
    commentCount += values.length;
  }

  let resultCount = 0;
  for (const [seed, values] of Object.entries(resultMap)) {
    await writeArchiveFile(
      resultsDir,
      archiveKey(seed, `result seed ${seed}`),
      assertArray(values, `results[${seed}]`),
    );
    resultCount += values.length;
  }

  const quizSeeds = new Set();
  for (const [index, quiz] of quizList.entries()) {
    const value = assertObject(quiz, `quizzes[${index}]`);
    const seed = value.seed;
    const key = archiveKey(seed, `quiz seed ${seed}`);
    if (quizSeeds.has(seed)) throw new Error(`duplicate quiz seed ${seed}`);
    quizSeeds.add(seed);
    await writeArchiveFile(quizzesDir, key, value);
  }

  await writeFile(
    path.join(archiveDir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: 1,
      comments: Object.keys(commentMap).length,
      commentEntries: commentCount,
      results: Object.keys(resultMap).length,
      resultEntries: resultCount,
      quizzes: quizList.length,
    }),
  );
  process.stdout.write(
    `API archive generated in ${path.relative(root, archiveDir) || '.'}: ` +
      `${quizList.length} quizzes, ${Object.keys(commentMap).length} cards, ` +
      `${Object.keys(resultMap).length} result seeds.\n`,
  );
}

main().catch((error) => {
  process.stderr.write(
    `API archive generation failed: ${error instanceof Error ? error.message : error}\n`,
  );
  process.exitCode = 1;
});
