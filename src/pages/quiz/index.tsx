/** biome-ignore-all lint/suspicious/noConsole: <> */
'use client';

import { GetStaticProps, InferGetStaticPropsType } from 'next';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useState } from 'react';

import Layout from '@/components/layout/Layout';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { createQuiz } from '@/services/quiz';

import { CardSource } from '@/types/CardSource';

export default function Page(
  _props: InferGetStaticPropsType<typeof getStaticProps>,
) {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setIsCreating(true);
    setError(null);

    try {
      const result = await createQuiz({
        gameConfig: {
          cardSources: [
            CardSource.BASE,
            CardSource.MARINE_WORLD,
            CardSource.PROMO,
          ],
          mapSources: [
            CardSource.BASE,
            CardSource.ALTERNATIVE,
            CardSource.PROMO,
          ],
          mode: 'default',
          players: 4,
        },
      });
      await router.push(`/daily-quiz?seed=${encodeURIComponent(result.seed)}`);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Failed to create quiz',
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Layout>
      <Seo
        templateTitle='Daily Quiz'
        description='Sharpen your gaming skills and deepen your understanding with Daily Quiz! Dive into fresh challenges every day, answer questions, and compare your stats with fellow quiz enthusiasts. Perfect for gamers looking to level up their strategy and knowledge in a fun, engaging way.'
      />

      <div className='flex flex-col items-center px-3 py-8 md:px-6'>
        <Button
          onClick={handleSubmit}
          variant='nature'
          size='lg'
          disabled={isCreating}
        >
          {isCreating ? 'Creating…' : 'Create Quiz'}
        </Button>
        {error && (
          <p className='text-sm text-destructive' role='alert'>
            {error}
          </p>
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
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
