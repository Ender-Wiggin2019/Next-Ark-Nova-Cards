/**
 * Cloudflare Worker entry point.
 *
 * The worker is intentionally independent of Next.js.  It serves the static
 * export through the ASSETS binding and adds the small, optional D1 API used
 * by the offline build.  A deployment without a DB binding remains useful:
 * ratings/quizzes are read from /offline/*.json, while card/result history and
 * quiz validation use the small generated /_archive lookups. Write endpoints
 * return a structured 503 instead of pretending that a submission was saved.
 */

type JsonRecord = Record<string, unknown>;

interface AssetBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface D1Result<T = JsonRecord> {
  results?: T[];
  success?: boolean;
  meta?: {
    changes?: number;
    last_row_id?: number;
    duration?: number;
    rows_read?: number;
    rows_written?: number;
  };
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = JsonRecord>(): Promise<D1Result<T>>;
  first<T = JsonRecord>(columnName?: string): Promise<T | null>;
  run(): Promise<D1Result>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = JsonRecord>(
    statements: D1PreparedStatement[],
  ): Promise<D1Result<T>[]>;
}

interface Env {
  ASSETS: AssetBinding;
  DB?: D1Database;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException?(): void;
}

interface SubmissionRow extends JsonRecord {
  id: number;
  seed: string;
  device_id: string;
  name: string;
  cards_json: string;
  content: string;
  created_at: string;
  updated_at: string;
}

class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const DEVICE_COOKIE = 'ark_nova_device';
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const SAFE_ARCHIVE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,254}$/;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalisePath(pathname: string): string {
  const withoutTrailingSlash = pathname.replace(/\/+$/, '');
  return withoutTrailingSlash || '/';
}

function getString(value: JsonRecord, key: string, fallback = ''): string {
  const candidate = value[key];
  return typeof candidate === 'string' ? candidate : fallback;
}

function getNumber(value: JsonRecord, key: string, fallback = 0): number {
  const candidate = value[key];
  if (typeof candidate === 'number' && Number.isFinite(candidate)) {
    return candidate;
  }
  if (typeof candidate === 'string' && candidate.trim() !== '') {
    const parsed = Number(candidate);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
  setCookie?: string,
): Response {
  const responseHeaders = new Headers({
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  });
  if (setCookie) responseHeaders.append('Set-Cookie', setCookie);

  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders,
  });
}

function errorResponse(error: ApiError): Response {
  return jsonResponse(
    {
      error: error.message,
      code: error.code,
    },
    error.status,
  );
}

function parseCookieHeader(request: Request): Map<string, string> {
  const cookies = new Map<string, string>();
  const header = request.headers.get('Cookie');
  if (!header) return cookies;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const key = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();
    try {
      cookies.set(key, decodeURIComponent(rawValue));
    } catch {
      // A malformed unrelated cookie should not make the API unavailable.
    }
  }
  return cookies;
}

function createDeviceToken(): string {
  // UUIDs are available in Workers and Node's Web Crypto implementation.  A
  // pair gives us enough entropy while keeping the cookie URL-safe.
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
}

function getDeviceToken(request: Request): {
  token: string;
  setCookie?: string;
} {
  const candidate = parseCookieHeader(request).get(DEVICE_COOKIE);
  if (candidate && /^[A-Za-z0-9_-]{32,128}$/.test(candidate)) {
    return { token: candidate };
  }

  const token = createDeviceToken();
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return {
    token,
    setCookie:
      `${DEVICE_COOKIE}=${token}; Max-Age=${DEVICE_COOKIE_MAX_AGE}; ` +
      `Path=/; HttpOnly; SameSite=Lax${secure}`,
  };
}

async function hashDeviceToken(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  );
  const hex = Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `anon_${hex}`;
}

function archiveKey(value: string): string | null {
  return SAFE_ARCHIVE_KEY.test(value) ? encodeURIComponent(value) : null;
}

async function readAsset(
  env: Env,
  request: Request,
  pathname: string,
  options: { allowMissing?: boolean; archive?: boolean } = {},
): Promise<unknown | null> {
  if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    throw new ApiError(
      503,
      options.archive ? 'ARCHIVE_UNAVAILABLE' : 'OFFLINE_DATA_UNAVAILABLE',
      'Static assets are not configured for this deployment',
    );
  }

  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = '';
  let response: Response;
  try {
    response = await env.ASSETS.fetch(
      new Request(url.toString(), {
        headers: { Accept: 'application/json' },
      }),
    );
  } catch {
    throw new ApiError(
      503,
      options.archive ? 'ARCHIVE_UNAVAILABLE' : 'OFFLINE_DATA_UNAVAILABLE',
      `Unable to read ${options.archive ? 'archive' : 'offline'} data`,
    );
  }

  if (!response.ok) {
    if (options.allowMissing && response.status === 404) return null;
    throw new ApiError(
      503,
      options.archive ? 'ARCHIVE_UNAVAILABLE' : 'OFFLINE_DATA_UNAVAILABLE',
      `${options.archive ? 'Archive' : 'Offline'} data is not available`,
    );
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError(
      503,
      options.archive ? 'ARCHIVE_INVALID' : 'OFFLINE_DATA_INVALID',
      `${options.archive ? 'Archive' : 'Offline'} data is not valid JSON`,
    );
  }
}

async function readSnapshotArray(
  env: Env,
  request: Request,
  name: 'ratings' | 'quizzes',
): Promise<unknown[]> {
  const value = await readAsset(env, request, `/offline/${name}.json`);
  if (!Array.isArray(value)) {
    throw new ApiError(
      503,
      'OFFLINE_DATA_INVALID',
      `Offline ${name} history must be an array`,
    );
  }
  return value;
}

async function readArchiveArray(
  env: Env,
  request: Request,
  name: 'comments' | 'results',
  key: string,
): Promise<unknown[]> {
  const encoded = archiveKey(key);
  if (!encoded) return [];
  const value = await readAsset(
    env,
    request,
    `/_archive/${name}/${encoded}.json`,
    { allowMissing: true, archive: true },
  );
  if (value === null) return [];
  if (!Array.isArray(value)) {
    throw new ApiError(
      503,
      'ARCHIVE_INVALID',
      `Archive ${name} data must be an array`,
    );
  }
  return value;
}

async function readQuizArchive(
  env: Env,
  request: Request,
  seed: string,
): Promise<JsonRecord | null> {
  const encoded = archiveKey(seed);
  if (!encoded) return null;
  const value = await readAsset(
    env,
    request,
    `/_archive/quizzes/${encoded}.json`,
    { allowMissing: true, archive: true },
  );
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new ApiError(
      503,
      'ARCHIVE_INVALID',
      'Archived quiz must be an object',
    );
  }
  return value;
}

async function parseBody(request: Request): Promise<JsonRecord> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON');
  }
  if (!isRecord(value)) {
    throw new ApiError(
      400,
      'INVALID_BODY',
      'Request body must be a JSON object',
    );
  }
  return value;
}

function requireDb(env: Env): D1Database {
  if (!env.DB) {
    throw new ApiError(
      503,
      'API_UNAVAILABLE',
      'Persistent API writes are disabled in static mode',
    );
  }
  return env.DB;
}

function apiMethodError(method: string): ApiError {
  return new ApiError(405, 'METHOD_NOT_ALLOWED', `${method} is not allowed`);
}

async function handleCapabilities(
  env: Env,
  request: Request,
): Promise<Response> {
  if (request.method !== 'GET') throw apiMethodError(request.method);
  const { setCookie } = getDeviceToken(request);
  const hybrid = Boolean(env.DB);
  const mode = hybrid ? 'hybrid' : 'static';
  return jsonResponse(
    {
      mode,
      apiAvailable: true,
      d1Available: hybrid,
      readOnly: !hybrid,
      writes: {
        quizSubmit: hybrid,
        comments: false,
        ratings: false,
      },
    },
    200,
    { Vary: 'Cookie' },
    setCookie,
  );
}

async function handleRatings(env: Env, request: Request): Promise<Response> {
  if (request.method !== 'GET') throw apiMethodError(request.method);
  return jsonResponse(await readSnapshotArray(env, request, 'ratings'));
}

async function handleComments(env: Env, request: Request): Promise<Response> {
  if (request.method !== 'GET') {
    throw new ApiError(
      405,
      'COMMENTS_READ_ONLY',
      'Comments are read-only in the static and hybrid API',
    );
  }
  const cardId = new URL(request.url).searchParams.get('cardId');
  if (!cardId) {
    throw new ApiError(400, 'MISSING_CARD_ID', 'cardId is required');
  }

  return jsonResponse(await readArchiveArray(env, request, 'comments', cardId));
}

async function getSubmissionCounts(
  db: D1Database,
): Promise<Map<string, number>> {
  const result = await db
    .prepare(
      `SELECT seed, COUNT(*) AS total
       FROM quiz_submissions
       GROUP BY seed`,
    )
    .all<{ seed: string; total: number | string }>();

  const counts = new Map<string, number>();
  for (const row of result.results ?? []) {
    counts.set(row.seed, getNumber(row, 'total'));
  }
  return counts;
}

function mergeQuizCounts(
  quizzes: unknown[],
  counts: Map<string, number>,
): unknown[] {
  return quizzes.map((quiz) => {
    if (!isRecord(quiz)) return quiz;
    const seed = getString(quiz, 'seed');
    const freshVotes = counts.get(seed) ?? 0;
    if (!freshVotes) return quiz;
    return {
      ...quiz,
      total: getNumber(quiz, 'total') + freshVotes,
    };
  });
}

async function handleQuizLists(env: Env, request: Request): Promise<Response> {
  if (request.method !== 'GET') throw apiMethodError(request.method);
  const quizzes = await readSnapshotArray(env, request, 'quizzes');
  if (!env.DB) return jsonResponse(quizzes);

  let counts: Map<string, number>;
  try {
    counts = await getSubmissionCounts(env.DB);
  } catch {
    throw new ApiError(
      503,
      'D1_UNAVAILABLE',
      'D1 is configured but quiz history could not be read',
    );
  }
  return jsonResponse(mergeQuizCounts(quizzes, counts));
}

function parseCards(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((card) => typeof card !== 'string')) {
    throw new ApiError(
      400,
      'INVALID_CARDS',
      'cards must be an array of strings',
    );
  }
  const cards = value.map((card) => card.trim());
  if (
    cards.length !== 4 ||
    cards.some((card) => !card) ||
    new Set(cards).size !== 4
  ) {
    throw new ApiError(
      400,
      'INVALID_CARDS',
      'cards must contain four distinct card ids',
    );
  }
  return cards;
}

function parseSubmission(body: JsonRecord): {
  seed: string;
  name: string;
  content: string;
  cards: string[];
} {
  const seed = typeof body.seed === 'string' ? body.seed.trim() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!seed || !SAFE_ARCHIVE_KEY.test(seed)) {
    throw new ApiError(400, 'INVALID_SEED', 'seed is required');
  }
  if (!name || name.length > 80) {
    throw new ApiError(
      400,
      'INVALID_NAME',
      'name is required for anonymous submissions',
    );
  }
  if (content.length > 2_000) {
    throw new ApiError(400, 'INVALID_CONTENT', 'content is too long');
  }
  return { seed, name, content, cards: parseCards(body.cards) };
}

function validateCardsAgainstQuiz(quiz: JsonRecord, cards: string[]): void {
  const setup = quiz.setup;
  const players = isRecord(setup) ? setup.playersData : null;
  if (!Array.isArray(players)) {
    throw new ApiError(
      503,
      'ARCHIVE_INVALID',
      'Archived quiz does not contain player hands',
    );
  }
  const mainPlayer = players.find(
    (player) => isRecord(player) && player.isMainPlayer === true,
  );
  const offered = isRecord(mainPlayer) ? mainPlayer.cards : null;
  if (
    !Array.isArray(offered) ||
    offered.some((card) => typeof card !== 'string')
  ) {
    throw new ApiError(
      503,
      'ARCHIVE_INVALID',
      'Archived quiz does not contain a valid offered hand',
    );
  }
  const offeredCards = new Set(offered);
  if (cards.some((card) => !offeredCards.has(card))) {
    throw new ApiError(
      400,
      'CARD_NOT_OFFERED',
      'cards must be four distinct cards from the offered hand',
    );
  }
}

function submissionToUserSetUp(row: SubmissionRow): JsonRecord {
  let cards: string[] = [];
  try {
    const decoded: unknown = JSON.parse(row.cards_json);
    if (Array.isArray(decoded)) {
      cards = decoded.filter(
        (card): card is string => typeof card === 'string',
      );
    }
  } catch {
    // The migration only writes JSON arrays, but a malformed legacy row should
    // still be represented instead of taking down the whole result list.
  }

  return {
    // Negative ids cannot collide with ids from the exported historical data.
    id: -Math.abs(row.id),
    seed: row.seed,
    createdat: row.created_at,
    updatedat: row.updated_at,
    rating: 5,
    title: '',
    content: row.content,
    userid: '',
    userinfo: {
      username: row.name,
      imageUrl: '',
    },
    likes: 0,
    data: { cards },
  };
}

async function getSubmissionRows(
  db: D1Database,
  seed: string,
): Promise<SubmissionRow[]> {
  const result = await db
    .prepare(
      `SELECT id, seed, device_id, name, cards_json, content,
              created_at, updated_at
       FROM quiz_submissions
       WHERE seed = ?
       ORDER BY created_at ASC, id ASC`,
    )
    .bind(seed)
    .all<SubmissionRow>();
  return result.results ?? [];
}

async function handleQuizResult(env: Env, request: Request): Promise<Response> {
  if (request.method !== 'GET') throw apiMethodError(request.method);
  const url = new URL(request.url);
  const seed = url.searchParams.get('seed')?.trim() ?? '';
  if (!seed) throw new ApiError(400, 'MISSING_SEED', 'seed is required');

  const results = await readArchiveArray(env, request, 'results', seed);
  if (!env.DB) return jsonResponse(results);

  let rows: SubmissionRow[];
  try {
    rows = await getSubmissionRows(env.DB, seed);
  } catch {
    throw new ApiError(
      503,
      'D1_UNAVAILABLE',
      'D1 is configured but quiz results could not be read',
    );
  }
  return jsonResponse([
    ...results,
    ...rows.map((row) => submissionToUserSetUp(row)),
  ]);
}

async function handleQuizSubmit(env: Env, request: Request): Promise<Response> {
  if (request.method !== 'POST') throw apiMethodError(request.method);
  const db = requireDb(env);
  const body = await parseBody(request);
  const submission = parseSubmission(body);
  const quiz = await readQuizArchive(env, request, submission.seed);
  if (!quiz) {
    throw new ApiError(
      400,
      'UNKNOWN_SEED',
      'seed does not identify an archived quiz',
    );
  }
  validateCardsAgainstQuiz(quiz, submission.cards);
  const { token, setCookie } = getDeviceToken(request);
  const deviceId = await hashDeviceToken(token);
  const now = new Date().toISOString();
  const cardsJson = JSON.stringify(submission.cards);

  let insertResult: D1Result;
  try {
    insertResult = await db
      .prepare(
        `INSERT INTO quiz_submissions
           (seed, device_id, name, cards_json, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (seed, device_id) DO NOTHING`,
      )
      .bind(
        submission.seed,
        deviceId,
        submission.name,
        cardsJson,
        submission.content,
        now,
        now,
      )
      .run();

    const created = (insertResult.meta?.changes ?? 0) > 0;
    if (!created) {
      // A retry (or a deliberate edit from the same device) updates the row,
      // but the UNIQUE key means it never creates a second vote.
      await db
        .prepare(
          `UPDATE quiz_submissions
           SET name = ?, cards_json = ?, content = ?, updated_at = ?
           WHERE seed = ? AND device_id = ?`,
        )
        .bind(
          submission.name,
          cardsJson,
          submission.content,
          now,
          submission.seed,
          deviceId,
        )
        .run();
    }

    const row = await db
      .prepare(
        `SELECT id, seed, device_id, name, cards_json, content,
                created_at, updated_at
         FROM quiz_submissions
         WHERE seed = ? AND device_id = ?`,
      )
      .bind(submission.seed, deviceId)
      .first<SubmissionRow>();
    if (!row) {
      throw new ApiError(
        503,
        'D1_UNAVAILABLE',
        'D1 did not return the saved submission',
      );
    }

    const replay = (insertResult.meta?.changes ?? 0) === 0;
    return jsonResponse(
      submissionToUserSetUp(row),
      replay ? 200 : 201,
      {
        Vary: 'Cookie',
        ...(replay ? { 'X-Idempotent-Replay': 'true' } : {}),
      },
      setCookie,
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      503,
      'D1_UNAVAILABLE',
      'D1 is configured but the quiz submission could not be saved',
    );
  }
}

function disabledWrite(pathname: string): ApiError {
  if (pathname.startsWith('/api/comments/')) {
    return new ApiError(
      405,
      'COMMENTS_READ_ONLY',
      'Comments and ratings are read-only in this deployment',
    );
  }
  if (pathname === '/api/quiz/create') {
    return new ApiError(
      501,
      'QUIZ_CREATE_DISABLED',
      'Quiz generation is part of the static export and cannot be created by this API',
    );
  }
  return new ApiError(404, 'NOT_FOUND', 'API endpoint not found');
}

async function handleApi(env: Env, request: Request): Promise<Response> {
  const path = normalisePath(new URL(request.url).pathname);
  if (path === '/api/capabilities') return handleCapabilities(env, request);
  if (path === '/api/cards/ratings' || path === '/api/ratings') {
    return handleRatings(env, request);
  }
  if (path === '/api/comments/lists') return handleComments(env, request);
  if (path === '/api/quiz/lists') return handleQuizLists(env, request);
  if (path === '/api/quiz/result') return handleQuizResult(env, request);
  if (path === '/api/quiz/submit') return handleQuizSubmit(env, request);
  if (
    path === '/api/cards/myRatings' ||
    path === '/api/comments/create' ||
    path === '/api/comments/update' ||
    path === '/api/quiz/create'
  ) {
    throw disabledWrite(path);
  }
  throw new ApiError(404, 'NOT_FOUND', 'API endpoint not found');
}

const worker = {
  async fetch(
    request: Request,
    env: Env,
    _ctx: WorkerExecutionContext,
  ): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      try {
        return await handleApi(env, request);
      } catch (error) {
        if (error instanceof ApiError) return errorResponse(error);
        return errorResponse(
          new ApiError(500, 'INTERNAL_ERROR', 'The API request failed'),
        );
      }
    }

    if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
      return errorResponse(
        new ApiError(
          500,
          'ASSETS_UNAVAILABLE',
          'Static assets are not configured',
        ),
      );
    }
    return env.ASSETS.fetch(request);
  },
};

export default worker;
