#!/usr/bin/env node

/**
 * Capture the public, read-only Ark Nova archive used by offline mode.
 *
 * The production API does not expose a bulk endpoint for comments or quiz
 * results, so this script first takes the public list/aggregate responses and
 * then requests every known card and every known quiz seed.  Every write goes
 * to a staging directory and the completed directory is renamed into place,
 * which keeps a failed capture from leaving a half-written archive.
 *
 * This script deliberately does not use Prisma for export.  A local
 * DATABASE_URL may be useful during development, but a database connection
 * cannot prove that it is the same public deployment.  The public API is the
 * source of truth for this archive and is also the source recorded in
 * metadata.json.
 */

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DEFAULT_BASE_URL = 'https://arknova.ender-wiggin.com';
const DEFAULT_OUTPUT_DIR = path.resolve(process.cwd(), 'public/offline');
const DEFAULT_CONCURRENCY = 6;
const DEFAULT_RETRIES = 5;
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const CARD_SOURCE_FILES = [
  'src/data/Animals.ts',
  'src/data/Sponsors.ts',
  'src/data/Projects.ts',
  'src/data/EndGames.ts',
  'src/data/MapBoards.ts',
  'src/data/AlternativeMapBoards.ts',
  'src/data/prehistoric/Animals.ts',
  'src/data/prehistoric/Sponsors.ts',
  'src/data/prehistoric/Projects.ts',
];

const HELP = `Usage: node scripts/snapshot-capture.mjs [options]

Options:
  --base-url URL       Public deployment to capture (default: ${DEFAULT_BASE_URL})
  --output-dir PATH    Snapshot directory (default: public/offline)
  --concurrency N      Concurrent detail requests (default: ${DEFAULT_CONCURRENCY})
  --retries N          Retries for transient HTTP/network failures (default: ${DEFAULT_RETRIES})
  --timeout-ms N       Per-request timeout (default: ${DEFAULT_TIMEOUT_MS})
  --force              Replace an existing output directory after a successful capture
  --help               Show this help

The capture is read-only.  It never writes to the database.
`;

function parseArgs(argv) {
  const options = {
    baseUrl: DEFAULT_BASE_URL,
    outputDir: DEFAULT_OUTPUT_DIR,
    concurrency: DEFAULT_CONCURRENCY,
    retries: DEFAULT_RETRIES,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    force: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      console.log(HELP);
      process.exit(0);
    }
    if (arg === '--force') {
      options.force = true;
      continue;
    }
    const match = arg.match(
      /^--(base-url|output-dir|concurrency|retries|timeout-ms)=(.*)$/,
    );
    if (match) {
      options[optionKey(match[1])] =
        match[1] === 'base-url' || match[1] === 'output-dir'
          ? match[2]
          : Number(match[2]);
      continue;
    }
    if (arg.startsWith('--')) {
      throw new Error(`Unknown option: ${arg}`);
    }
    throw new Error(`Unexpected argument: ${arg}`);
  }

  if (
    !Number.isInteger(options.concurrency) ||
    options.concurrency < 1 ||
    options.concurrency > 16
  ) {
    throw new Error('--concurrency must be an integer from 1 through 16');
  }
  if (
    !Number.isInteger(options.retries) ||
    options.retries < 0 ||
    options.retries > 10
  ) {
    throw new Error('--retries must be an integer from 0 through 10');
  }
  if (
    !Number.isInteger(options.timeoutMs) ||
    options.timeoutMs < 1_000 ||
    options.timeoutMs > 120_000
  ) {
    throw new Error('--timeout-ms must be an integer from 1000 through 120000');
  }

  const parsedBase = new URL(options.baseUrl);
  if (
    parsedBase.protocol !== 'https:' &&
    parsedBase.hostname !== 'localhost' &&
    parsedBase.hostname !== '127.0.0.1'
  ) {
    throw new Error(
      '--base-url must use HTTPS (or localhost for a local test server)',
    );
  }
  options.baseUrl = parsedBase.toString().replace(/\/$/, '');
  options.outputDir = path.resolve(options.outputDir);
  return options;
}

function optionKey(name) {
  return name.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asPlainObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value;
}

function asString(value, label, { allowNull = false } = {}) {
  if (allowNull && value === null) return null;
  if (typeof value !== 'string') throw new Error(`${label} must be a string`);
  return value;
}

function asStringArray(value, label) {
  if (
    !Array.isArray(value) ||
    value.some((entry) => typeof entry !== 'string')
  ) {
    throw new Error(`${label} must be an array of strings`);
  }
  return value.slice();
}

function asInteger(value, label, { allowNull = false, fallback = 0 } = {}) {
  if (value === null && allowNull) return null;
  if (value === undefined && fallback !== undefined) return fallback;
  if (!Number.isInteger(value)) throw new Error(`${label} must be an integer`);
  return value;
}

function canonicalTimestamp(value, label) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new Error(`${label} must be a valid timestamp`);
  return date.toISOString();
}

function normalizeId(value, label) {
  if (typeof value === 'string' && value.length > 0) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value))
    return String(value);
  throw new Error(`${label} must be a non-empty id`);
}

function stableDigest(value) {
  return createHash('sha256')
    .update(JSON.stringify(value))
    .digest('hex')
    .slice(0, 16);
}

function sanitizeUserInfo() {
  // Never copy username, user id, email, or imageUrl from the public response.
  // The null fields keep the response shape compatible with the read UI while
  // preventing the archive from becoming a directory of user profiles.
  return { username: null, imageUrl: null };
}

function sanitizePublicText(value) {
  return (
    String(value)
      // Public comments/results remain readable, but do not carry credentials or
      // contact/user identifiers into a checked-in archive.
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted email]')
      .replace(/\b(?:user|usr|clerk)_[A-Z0-9_-]{6,}\b/gi, '[redacted user id]')
      .replace(/https?:\/\/[^\s)]+/gi, '[redacted link]')
  );
}

function sanitizeComment(raw, cardId, index) {
  const source = asPlainObject(raw, `comment ${cardId}/${index}`);
  return {
    id: `offline-comment-${stableDigest({ cardId, index, createdat: source.createdat, title: source.title })}`,
    cardid: normalizeId(
      source.cardid ?? cardId,
      `comment ${cardId}/${index}.cardid`,
    ),
    createdat: canonicalTimestamp(
      source.createdat,
      `comment ${cardId}/${index}.createdat`,
    ),
    updatedat: canonicalTimestamp(
      source.updatedat ?? source.createdat,
      `comment ${cardId}/${index}.updatedat`,
    ),
    rating: asInteger(source.rating, `comment ${cardId}/${index}.rating`),
    title:
      typeof source.title === 'string' ? sanitizePublicText(source.title) : '',
    content:
      source.content === null || source.content === undefined
        ? ''
        : sanitizePublicText(source.content),
    userinfo: sanitizeUserInfo(),
    likes: asInteger(source.likes, `comment ${cardId}/${index}.likes`, {
      fallback: 0,
    }),
  };
}

function sanitizeResult(raw, seed, index) {
  const source = asPlainObject(raw, `result ${seed}/${index}`);
  const data = asPlainObject(source.data ?? {}, `result ${seed}/${index}.data`);
  return {
    id: `offline-result-${stableDigest({ seed, index, createdat: source.createdat, cards: data.cards })}`,
    seed: normalizeId(source.seed ?? seed, `result ${seed}/${index}.seed`),
    createdat: canonicalTimestamp(
      source.createdat,
      `result ${seed}/${index}.createdat`,
    ),
    updatedat: canonicalTimestamp(
      source.updatedat ?? source.createdat,
      `result ${seed}/${index}.updatedat`,
    ),
    rating: asInteger(source.rating, `result ${seed}/${index}.rating`),
    title:
      typeof source.title === 'string' ? sanitizePublicText(source.title) : '',
    content:
      source.content === null || source.content === undefined
        ? ''
        : sanitizePublicText(source.content),
    userinfo: sanitizeUserInfo(),
    likes: asInteger(source.likes, `result ${seed}/${index}.likes`, {
      fallback: 0,
    }),
    data: {
      cards: asStringArray(
        data.cards ?? [],
        `result ${seed}/${index}.data.cards`,
      ),
    },
  };
}

function sanitizeGameConfig(raw, seed) {
  const source = asPlainObject(raw ?? {}, `quiz ${seed}.gameconfig`);
  const mode = source.mode === 'arena' ? 'arena' : 'default';
  return {
    mode,
    players: asInteger(source.players, `quiz ${seed}.gameconfig.players`, {
      fallback: 2,
    }),
    mapSources: asStringArray(
      source.mapSources ?? [],
      `quiz ${seed}.gameconfig.mapSources`,
    ),
    cardSources: asStringArray(
      source.cardSources ?? [],
      `quiz ${seed}.gameconfig.cardSources`,
    ),
  };
}

function sanitizeSetup(raw, seed) {
  const source = asPlainObject(raw ?? {}, `quiz ${seed}.setup`);
  const playersData = Array.isArray(source.playersData)
    ? source.playersData
    : [];
  return {
    display: asStringArray(source.display ?? [], `quiz ${seed}.setup.display`),
    playersData: playersData.map((player, index) => {
      const value = asPlainObject(
        player,
        `quiz ${seed}.setup.playersData[${index}]`,
      );
      return {
        cards: asStringArray(
          value.cards ?? [],
          `quiz ${seed}.setup.playersData[${index}].cards`,
        ),
        maps: asStringArray(
          value.maps ?? [],
          `quiz ${seed}.setup.playersData[${index}].maps`,
        ),
        actionCards: asStringArray(
          value.actionCards ?? [],
          `quiz ${seed}.setup.playersData[${index}].actionCards`,
        ),
        finalScoring: asStringArray(
          value.finalScoring ?? [],
          `quiz ${seed}.setup.playersData[${index}].finalScoring`,
        ),
        isMainPlayer: Boolean(value.isMainPlayer),
      };
    }),
    conservations: asStringArray(
      source.conservations ?? [],
      `quiz ${seed}.setup.conservations`,
    ),
  };
}

function sanitizeQuiz(raw, index) {
  const source = asPlainObject(raw, `quiz ${index}`);
  const seed = normalizeId(source.seed, `quiz ${index}.seed`);
  return {
    id: asInteger(source.id, `quiz ${seed}.id`),
    createdat: canonicalTimestamp(source.createdat, `quiz ${seed}.createdat`),
    updatedat: canonicalTimestamp(
      source.updatedat ?? source.createdat,
      `quiz ${seed}.updatedat`,
    ),
    total: asInteger(source.total, `quiz ${seed}.total`, { fallback: 0 }),
    seed,
    gameconfig: sanitizeGameConfig(source.gameconfig, seed),
    setup: sanitizeSetup(source.setup, seed),
    title: typeof source.title === 'string' ? source.title : '',
    content:
      source.content === null || source.content === undefined
        ? ''
        : String(source.content),
    likes: asInteger(source.likes, `quiz ${seed}.likes`, { fallback: 0 }),
  };
}

function sanitizeRatings(raw) {
  if (!Array.isArray(raw)) throw new Error('ratings response must be an array');
  return raw.map((entry, index) => {
    const source = asPlainObject(entry, `ratings[${index}]`);
    const average = asPlainObject(source._avg ?? {}, `ratings[${index}]._avg`);
    return {
      _avg: {
        rating: typeof average.rating === 'number' ? average.rating : null,
      },
      _count: asInteger(source._count, `ratings[${index}]._count`, {
        fallback: 0,
      }),
      cardid: normalizeId(source.cardid, `ratings[${index}].cardid`),
    };
  });
}

async function fetchJson(baseUrl, endpoint, options) {
  let lastError;
  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      const response = await fetch(`${baseUrl}${endpoint}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.ok) return await response.json();
      const retryable =
        response.status === 408 ||
        response.status === 425 ||
        response.status === 429 ||
        response.status >= 500;
      const retryAfterHeader = response.headers.get('retry-after');
      if (!retryable || attempt >= options.retries) {
        throw new Error(`${endpoint} returned HTTP ${response.status}`);
      }
      const retryAfter =
        retryAfterHeader && Number.isFinite(Number(retryAfterHeader))
          ? Math.min(30_000, Math.max(0, Number(retryAfterHeader) * 1_000))
          : 0;
      await sleep(
        Math.max(
          retryAfter,
          250 * 2 ** attempt + Math.floor(Math.random() * 150),
        ),
      );
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (attempt >= options.retries) break;
      await sleep(250 * 2 ** attempt + Math.floor(Math.random() * 150));
    }
  }
  throw new Error(
    `Failed to fetch ${endpoint}: ${lastError?.message ?? 'unknown error'}`,
  );
}

async function mapWithConcurrency(items, concurrency, worker) {
  const result = new Array(items.length);
  let nextIndex = 0;
  let completed = 0;
  async function runWorker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      result[index] = await worker(items[index], index);
      completed += 1;
      if (completed % 100 === 0 || completed === items.length) {
        console.log(`Fetched ${completed}/${items.length} detail responses`);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length || 1) }, runWorker),
  );
  return result;
}

async function readCardIds() {
  const ids = new Set();
  for (const relativeFile of CARD_SOURCE_FILES) {
    try {
      const source = await fs.readFile(
        path.resolve(process.cwd(), relativeFile),
        'utf8',
      );
      for (const match of source.matchAll(/\bid\s*:\s*['"]([^'"]+)['"]/g))
        ids.add(match[1]);
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }
  return [...ids].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

function sortByHistory(a, b) {
  const dateOrder = String(a.createdat).localeCompare(String(b.createdat));
  if (dateOrder !== 0) return dateOrder;
  return Number(a.id) - Number(b.id);
}

function makeConsistencyReport(ratings, commentsByCard) {
  let compared = 0;
  let mismatches = 0;
  const mismatchCards = [];
  for (const rating of ratings) {
    const comments = commentsByCard[rating.cardid] ?? [];
    const ratedComments = comments.filter((comment) => comment.rating >= 1);
    const countMatches = ratedComments.length === rating._count;
    const total = ratedComments.reduce(
      (sum, comment) => sum + comment.rating,
      0,
    );
    const average =
      ratedComments.length === 0 ? null : total / ratedComments.length;
    const averageMatches =
      (average === null && rating._avg.rating === null) ||
      (average !== null &&
        rating._avg.rating !== null &&
        Math.abs(average - rating._avg.rating) < 1e-9);
    compared += 1;
    if (!countMatches || !averageMatches) {
      mismatches += 1;
      if (mismatchCards.length < 20) mismatchCards.push(rating.cardid);
    }
  }
  return { compared, mismatches, mismatchCards };
}

function validateNoPrivateFields(value, pathName = '$') {
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      validateNoPrivateFields(entry, `${pathName}[${index}]`),
    );
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value)) {
    if (/^(userid|userId|email|user_id)$/i.test(key)) {
      throw new Error(`private field ${pathName}.${key} was exported`);
    }
    if (key === 'userinfo') {
      if (
        !entry ||
        typeof entry !== 'object' ||
        entry.username !== null ||
        entry.imageUrl !== null
      ) {
        throw new Error(`userinfo at ${pathName} is not anonymized`);
      }
    }
    validateNoPrivateFields(entry, `${pathName}.${key}`);
  }
}

async function writeJsonAtomic(directory, filename, value) {
  const body = `${JSON.stringify(value)}\n`;
  const bytes = Buffer.byteLength(body);
  if (bytes > MAX_FILE_BYTES)
    throw new Error(
      `${filename} would be ${bytes} bytes, over the 25 MiB limit`,
    );
  await fs.writeFile(path.join(directory, filename), body, {
    encoding: 'utf8',
    flag: 'wx',
  });
  return { bytes, sha256: createHash('sha256').update(body).digest('hex') };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const startedAt = new Date();
  const [cardIds, ratingsRaw, quizzesRaw] = await Promise.all([
    readCardIds(),
    fetchJson(options.baseUrl, '/api/cards/ratings', options),
    fetchJson(options.baseUrl, '/api/quiz/lists', options),
  ]);
  const ratings = sanitizeRatings(ratingsRaw);
  const allCardIds = [
    ...new Set([...cardIds, ...ratings.map((entry) => entry.cardid)]),
  ].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const quizzes = quizzesRaw.map(sanitizeQuiz);
  const seeds = quizzes.map((quiz) => quiz.seed);
  if (new Set(seeds).size !== seeds.length)
    throw new Error('quiz list contains duplicate seeds');

  console.log(
    `Capturing ${ratings.length} ratings, ${quizzes.length} quizzes, ${allCardIds.length} card/comment lists, and ${seeds.length} result lists from ${options.baseUrl}`,
  );
  const [commentLists, resultLists] = await Promise.all([
    mapWithConcurrency(allCardIds, options.concurrency, async (cardId) =>
      fetchJson(
        options.baseUrl,
        `/api/comments/lists?cardId=${encodeURIComponent(cardId)}`,
        options,
      ),
    ),
    mapWithConcurrency(seeds, options.concurrency, async (seed) =>
      fetchJson(
        options.baseUrl,
        `/api/quiz/result?seed=${encodeURIComponent(seed)}`,
        options,
      ),
    ),
  ]);

  const comments = Object.fromEntries(
    allCardIds.map((cardId, index) => {
      const rawComments = commentLists[index];
      if (!Array.isArray(rawComments))
        throw new Error(`comments response for ${cardId} must be an array`);
      const sanitized = rawComments.map((comment, commentIndex) =>
        sanitizeComment(comment, cardId, commentIndex),
      );
      sanitized.sort(sortByHistory);
      return [cardId, sanitized];
    }),
  );
  const results = Object.fromEntries(
    seeds.map((seed, index) => {
      const rawResults = resultLists[index];
      if (!Array.isArray(rawResults))
        throw new Error(`results response for ${seed} must be an array`);
      const sanitized = rawResults.map((result, resultIndex) =>
        sanitizeResult(result, seed, resultIndex),
      );
      sanitized.sort(sortByHistory);
      return [seed, sanitized];
    }),
  );
  const consistency = makeConsistencyReport(ratings, comments);
  if (consistency.mismatches > 0) {
    console.warn(
      `Warning: ${consistency.mismatches}/${consistency.compared} rating aggregates changed while detail lists were captured`,
    );
  }

  const files = {
    'ratings.json': ratings,
    'quizzes.json': quizzes,
    'comments.json': comments,
    'results.json': results,
  };
  validateNoPrivateFields(files);
  const stagingDir = `${options.outputDir}.staging-${process.pid}-${Date.now()}`;
  await fs.mkdir(stagingDir, { recursive: false });
  try {
    const fileInfo = {};
    for (const [filename, value] of Object.entries(files))
      fileInfo[filename] = await writeJsonAtomic(stagingDir, filename, value);
    const metadata = {
      schemaVersion: 1,
      capturedAt: startedAt.toISOString(),
      completedAt: new Date().toISOString(),
      source: {
        kind: 'public-api',
        baseUrl: options.baseUrl,
        endpoints: {
          ratings: '/api/cards/ratings',
          quizzes: '/api/quiz/lists',
          comments: '/api/comments/lists?cardId={cardid}',
          results: '/api/quiz/result?seed={seed}',
        },
        database: 'not-used',
      },
      counts: {
        ratings: ratings.length,
        quizzes: quizzes.length,
        commentCards: Object.keys(comments).length,
        comments: Object.values(comments).reduce(
          (sum, list) => sum + list.length,
          0,
        ),
        resultSeeds: Object.keys(results).length,
        results: Object.values(results).reduce(
          (sum, list) => sum + list.length,
          0,
        ),
      },
      consistency,
      cardSourceFiles: CARD_SOURCE_FILES,
      files: fileInfo,
    };
    validateNoPrivateFields(metadata);
    fileInfo['metadata.json'] = await writeJsonAtomic(
      stagingDir,
      'metadata.json',
      metadata,
    );
    const stagingEntries = await fs.readdir(stagingDir);
    if (stagingEntries.length !== 5)
      throw new Error(
        `staging directory contains ${stagingEntries.length} files, expected 5`,
      );
    try {
      await fs.access(options.outputDir);
      if (!options.force)
        throw new Error(
          `output directory exists: ${options.outputDir}; pass --force after reviewing it`,
        );
      const backupDir = `${options.outputDir}.previous-${Date.now()}`;
      await fs.rename(options.outputDir, backupDir);
      try {
        await fs.rename(stagingDir, options.outputDir);
        await fs.rm(backupDir, { recursive: true, force: true });
      } catch (error) {
        await fs.rename(backupDir, options.outputDir).catch(() => {});
        throw error;
      }
    } catch (error) {
      if (error?.code === 'ENOENT')
        await fs.rename(stagingDir, options.outputDir);
      else throw error;
    }
    console.log(`Wrote ${options.outputDir} atomically`);
    for (const [filename, info] of Object.entries(fileInfo))
      console.log(`${filename}: ${info.bytes} bytes, sha256 ${info.sha256}`);
  } catch (error) {
    await fs.rm(stagingDir, { recursive: true, force: true });
    throw error;
  }
}

main().catch((error) => {
  console.error(`Snapshot capture failed: ${error.message}`);
  process.exitCode = 1;
});
