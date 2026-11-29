import type { SetUp } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { isOfflineRuntime, isStaticSiteBuild } from '@/lib/runtime-mode';
import { fetchSnapshot, request } from '@/services/base';

import { IQuizComment, IQuizData, ISubmitQuizDataReq } from '@/types/quiz';
import { GameSetup, GameSetupGenerator } from '@/utils/setup';

const OFFLINE_SUBMISSIONS_STORAGE_KEY = 'ark-nova-offline-quiz-submissions';
const OFFLINE_SETUPS_STORAGE_KEY = 'ark-nova-offline-quiz-setups';

export type OfflineQuizSubmission = {
  seed: string;
  name: string;
  content: string;
  cards: string[];
  userid: string;
  createdat: string;
};

type OfflineQuizSetup = {
  seed: string;
  gameconfig: IQuizData['gameconfig'];
  setup: GameSetup;
  createdat: string;
  updatedat: string;
  total: number;
  title: string;
  content: string;
  likes: number;
};

function getOfflineSubmissions(): Record<string, OfflineQuizSubmission> {
  if (typeof window === 'undefined') return {};

  try {
    const value = window.localStorage.getItem(OFFLINE_SUBMISSIONS_STORAGE_KEY);
    if (!value) return {};
    const parsed = JSON.parse(value) as Record<string, OfflineQuizSubmission>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveOfflineSubmissions(
  submissions: Record<string, OfflineQuizSubmission>,
): boolean {
  if (typeof window === 'undefined') return false;

  try {
    window.localStorage.setItem(
      OFFLINE_SUBMISSIONS_STORAGE_KEY,
      JSON.stringify(submissions),
    );
    return true;
  } catch {
    return false;
  }
}

function getOfflineSetups(): OfflineQuizSetup[] {
  if (typeof window === 'undefined') return [];

  try {
    const value = window.localStorage.getItem(OFFLINE_SETUPS_STORAGE_KEY);
    if (!value) return [];
    const parsed = JSON.parse(value) as OfflineQuizSetup[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineSetup(setup: OfflineQuizSetup): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const setups = getOfflineSetups().filter(
      (item) => item.seed !== setup.seed,
    );
    window.localStorage.setItem(
      OFFLINE_SETUPS_STORAGE_KEY,
      JSON.stringify([setup, ...setups]),
    );
    return true;
  } catch {
    return false;
  }
}

export function getOfflineQuizSubmission(
  seed: string,
): OfflineQuizSubmission | null {
  return getOfflineSubmissions()[seed] ?? null;
}

export function hasOfflineQuizSetup(seed: string): boolean {
  return getOfflineSetups().some((setup) => setup.seed === seed);
}

function createClientSeed(gameMode: 'default' | 'arena'): string {
  const seed = `${new Date().toISOString().slice(0, 10)}-${uuidv4().slice(0, 4)}`;
  return gameMode === 'arena' ? `a-${seed}` : seed;
}

/**
 * 获取quiz结果数据
 */
export async function getQuizResult(seed: string): Promise<IQuizComment[]> {
  if (isOfflineRuntime() || (isStaticSiteBuild && hasOfflineQuizSetup(seed))) {
    const results =
      await fetchSnapshot<Record<string, IQuizComment[]>>('results.json');
    return results[seed] ?? [];
  }

  const response = await request<IQuizComment[]>(
    `/api/quiz/result?seed=${encodeURIComponent(seed)}`,
  );
  return response?.data;
}

/**
 * 创建quiz
 */

// biome-ignore lint/suspicious/noExplicitAny: <>
export async function createQuiz(quizData: any): Promise<SetUp> {
  if (isOfflineRuntime() || isStaticSiteBuild) {
    const gameConfig = quizData?.gameConfig;
    if (!gameConfig) {
      throw new Error('Need to provide game config');
    }

    const seed = quizData.seed ?? createClientSeed(gameConfig.mode);
    const setup = new GameSetupGenerator(seed, gameConfig).generateGameSetup();
    const now = new Date();

    const saved = saveOfflineSetup({
      seed,
      gameconfig: gameConfig,
      setup,
      createdat: now.toISOString(),
      updatedat: now.toISOString(),
      total: 0,
      title: '',
      content: '',
      likes: 0,
    });
    if (!saved) {
      throw new Error('This browser could not save the quiz on this device.');
    }

    return {
      id: 0,
      createdat: now,
      updatedat: now,
      total: 0,
      seed,
      gameconfig: gameConfig,
      setup,
      title: '',
      content: '',
      likes: 0,
    } as unknown as SetUp;
  }

  const response = await request('/api/quiz/create', {
    method: 'POST',
    body: quizData,
  });
  return response.data;
}

/**
 * 获取quiz列表
 */
export const fetchAllQuizzes = async (): Promise<IQuizData[]> => {
  if (isOfflineRuntime()) {
    return mergeLocalSetups(await fetchSnapshot<IQuizData[]>('quizzes.json'));
  }

  const response = await request<IQuizData[]>('/api/quiz/lists');
  return isStaticSiteBuild ? mergeLocalSetups(response.data) : response.data;
};

function mergeLocalSetups(quizzes: IQuizData[]): IQuizData[] {
  const localSetups = getOfflineSetups() as unknown as IQuizData[];
  const bySeed = new Map<string, IQuizData>();

  for (const quiz of quizzes) bySeed.set(quiz.seed, quiz);
  for (const quiz of localSetups) bySeed.set(quiz.seed, quiz);

  return Array.from(bySeed.values()).sort(
    (left, right) =>
      new Date(right.createdat).getTime() - new Date(left.createdat).getTime(),
  );
}

/**
 * 提交quiz数据
 */
export async function submitQuiz(
  submitData: ISubmitQuizDataReq,
): Promise<void> {
  const { seed, name, content, cards } = submitData;
  const sortedCards = [...cards].sort();

  if (isOfflineRuntime() || (isStaticSiteBuild && hasOfflineQuizSetup(seed))) {
    const submissions = getOfflineSubmissions();
    const userid = submissions[seed]?.userid ?? `local-${uuidv4()}`;
    submissions[seed] = {
      seed,
      name: name.trim() || 'Anonymous',
      content,
      cards: sortedCards,
      userid,
      createdat: new Date().toISOString(),
    };
    if (!saveOfflineSubmissions(submissions)) {
      throw new Error('This browser could not save the quiz on this device.');
    }
    return;
  }

  const response = await request('/api/quiz/submit', {
    method: 'POST',
    body: {
      seed,
      name,
      content,
      cards: sortedCards,
    },
  });

  if (!response.ok && name) {
    throw new Error('Name is duplicated. Please change a name.');
  }

  return response.data;
}
