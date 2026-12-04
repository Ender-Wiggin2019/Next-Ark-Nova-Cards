import type { GetStaticProps } from 'next';
import dynamic from 'next/dynamic';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import React from 'react';
import { CardFontPreload } from '@/components/CardFontPreload';
import Layout from '@/components/layout/Layout';
import Seo from '@/components/Seo';
import { Skeleton } from '@/components/ui/skeleton';

const ArkNovaPackAtelier = dynamic(
  () => import('@/components/masadora/ArkNovaPackAtelier'),
  {
    ssr: false,
    loading: () => (
      <div className='mx-auto max-w-6xl space-y-6 py-8'>
        <Skeleton className='h-44 w-full rounded-3xl' />
        <Skeleton className='h-80 w-full rounded-3xl' />
      </div>
    ),
  },
);

export default function PacksPage() {
  return (
    <Layout>
      <Seo templateTitle='Alt-Art Packs · Sovereign Sanctuary' />
      <CardFontPreload />
      <ArkNovaPackAtelier />
    </Layout>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => {
  return {
    props: {
      ...(await serverSideTranslations(locale ?? 'zh-CN', ['common'])),
    },
  };
};
