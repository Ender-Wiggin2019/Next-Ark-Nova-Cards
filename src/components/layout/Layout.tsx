import React from 'react';

import { Header } from '@/components/layout/Header';
import { QueryProvider } from '@/components/layout/QueryProvider';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className='app-backdrop' aria-hidden='true' />

      <div className='relative z-10 flex min-h-screen justify-center sm:px-8'>
        <div className='app-sheet flex min-h-screen w-full max-w-7xl flex-col text-foreground'>
          <Header />
          <QueryProvider>
            <main className='flex flex-1 flex-col items-center pb-10 pt-4'>
              <div className='w-full sm:px-8 sm:md:max-w-3xl md:max-w-4xl lg:max-w-4xl xl:max-w-6xl'>
                {children}
              </div>
            </main>
          </QueryProvider>
        </div>
      </div>
    </>
  );
}
