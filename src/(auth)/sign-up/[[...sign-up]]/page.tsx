import { SignUp } from '@clerk/nextjs';
import { isStaticSiteBuild } from '@/lib/runtime-mode';

export default function Page() {
  if (isStaticSiteBuild) {
    return (
      <main className='mx-auto flex min-h-screen max-w-lg items-center justify-center p-6 text-center text-muted-foreground'>
        Sign-up is available only when API mode is connected.
      </main>
    );
  }

  return <SignUp />;
}
