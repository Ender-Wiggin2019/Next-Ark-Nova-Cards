import Link from 'next/link';

export default function ServerErrorPage() {
  return (
    <main className='flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center text-foreground'>
      <h1 className='text-2xl font-semibold'>Something went wrong</h1>
      <p className='text-sm text-muted-foreground'>Please try again.</p>
      <Link
        href='/'
        className='rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/20'
      >
        Return home
      </Link>
    </main>
  );
}
