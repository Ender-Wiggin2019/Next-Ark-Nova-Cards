'use client';

import { useQuery } from '@tanstack/react-query';
import { GetStaticProps } from 'next';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useMemo } from 'react';

import Layout from '@/components/layout/Layout';
import { Quiz } from '@/components/quiz/Quiz';
import { QuizResult } from '@/components/quiz/QuizResult';
import { useRuntimeMode } from '@/components/runtime/RuntimeModeProvider';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { fetchAllQuizzes } from '@/services/quiz';

import {
  BGA_CONFIG,
  DEFAULT_CONFIG,
  GameConfig,
  IQuizData,
} from '@/types/quiz';
import { GameSetup } from '@/utils/setup';

export default function Page() {
  const { t } = useTranslation('common');
  const searchParams = useSearchParams();
  const seed = searchParams.get('seed');
  const result = searchParams.get('result');
  const { isReady } = useRuntimeMode();
  const mode = seed?.[0] === 'a' ? 'arena' : 'default';
  const {
    data: quizzes = [],
    isLoading,
    isError,
    refetch,
  } = useQuery(['quiz-archive'], fetchAllQuizzes, {
    enabled: Boolean(seed) && isReady,
    networkMode: 'always',
    staleTime: 5 * 60 * 1000,
  });

  const archivedQuiz = useMemo(
    () => quizzes.find((quiz: IQuizData) => quiz.seed === seed),
    [quizzes, seed],
  );

  const gameConfig: GameConfig =
    (archivedQuiz?.gameconfig as unknown as GameConfig) ??
    (mode === 'arena' ? BGA_CONFIG : DEFAULT_CONFIG);
  const archivedSetup = archivedQuiz?.setup as unknown as GameSetup | undefined;
  const archiveSettled = isReady && !isLoading && !isError;

  return (
    <Layout>
      <Seo templateTitle='Daily Quiz' />

      <div className='rounded-xl bg-gradient-to-b from-background via-secondary/25 to-background px-3 py-4 ring-1 ring-border/60 md:px-5'>
        {!seed && (
          <p className='px-3 py-8 text-center text-sm text-muted-foreground'>
            {t('quiz.missing_seed')}
          </p>
        )}
        {seed && isError && (
          <div className='mb-3 flex flex-col items-center gap-2'>
            <p className='text-sm text-destructive' role='alert'>
              {t('quiz.load_error')}
            </p>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => refetch()}
            >
              {t('Retry')}
            </Button>
          </div>
        )}
        {seed && !isError && !archiveSettled && (
          <p className='mb-3 px-3 text-center text-sm text-muted-foreground'>
            {t('quiz.loading_archive')}
          </p>
        )}
        {seed && !isLoading && !isError && !archivedQuiz && (
          <p className='mb-3 px-3 text-center text-sm text-muted-foreground'>
            {t('quiz.archive_missing')}
          </p>
        )}
        {seed && archiveSettled && !result && (
          <Quiz
            seed={seed}
            gameConfig={gameConfig}
            archivedSetup={archivedSetup}
            isDailyQuiz={true}
          />
        )}
        {seed && archiveSettled && result && (
          <QuizResult
            seed={seed}
            gameConfig={gameConfig}
            archivedSetup={archivedSetup}
            isDailyQuiz={true}
          />
        )}
      </div>
    </Layout>
  );
}

type Props = {
  // Add custom props here
};

export const getStaticProps: GetStaticProps<Props> = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'zh-CN', ['common'])),
  },
});
