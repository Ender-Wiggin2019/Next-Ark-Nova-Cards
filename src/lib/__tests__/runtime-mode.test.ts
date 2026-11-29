export {};

jest.mock('@/utils/setup', () => ({}));

const originalBuild = process.env.NEXT_PUBLIC_STATIC_SITE;
const originalFetch = global.fetch;

beforeEach(() => {
  jest.resetModules();
  localStorage.clear();
  process.env.NEXT_PUBLIC_STATIC_SITE = '1';
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalBuild === undefined) delete process.env.NEXT_PUBLIC_STATIC_SITE;
  else process.env.NEXT_PUBLIC_STATIC_SITE = originalBuild;
});

it('keeps an offline pick on the device when the player switches to API', async () => {
  const { getRuntimeMode, setStoredRuntimeMode } = await import(
    '../runtime-mode'
  );
  const { submitQuiz, getQuizResult, getOfflineQuizSubmission } = await import(
    '@/services/quiz'
  );
  const pick = {
    seed: 'archive-seed',
    cards: ['4', '3', '2', '1'],
    name: '',
    content: '',
  };
  expect(getRuntimeMode()).toBe('offline');
  await submitQuiz(pick);
  expect(getOfflineQuizSubmission(pick.seed)?.cards).toEqual([
    '1',
    '2',
    '3',
    '4',
  ]);
  expect(global.fetch).not.toHaveBeenCalled();

  setStoredRuntimeMode('api');
  const fetchMock = global.fetch as jest.Mock;
  fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
  expect(await getQuizResult(pick.seed)).toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/quiz/result?seed=archive-seed',
    expect.objectContaining({ method: 'GET' }),
  );
});

it('rejects a static host that returns HTML for the API route', async () => {
  const { checkApiCapabilities, getRuntimeMode } = await import(
    '../runtime-mode'
  );
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => {
      throw new SyntaxError();
    },
  });
  await expect(checkApiCapabilities()).rejects.toThrow();
  expect(getRuntimeMode()).toBe('offline');
});

it('uses the existing API on the regular Next server regardless of the stored preference', async () => {
  delete process.env.NEXT_PUBLIC_STATIC_SITE;
  const { getRuntimeMode, RUNTIME_MODE_STORAGE_KEY } = await import(
    '../runtime-mode'
  );
  localStorage.setItem(RUNTIME_MODE_STORAGE_KEY, 'offline');
  expect(getRuntimeMode()).toBe('api');
});
