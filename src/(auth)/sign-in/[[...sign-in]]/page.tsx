import { SignIn } from '@clerk/nextjs';
import { isStaticSiteBuild } from '@/lib/runtime-mode';

export default function Page() {
  if (isStaticSiteBuild) {
    return (
      <main className='mx-auto flex min-h-screen max-w-lg items-center justify-center p-6 text-center text-muted-foreground'>
        Sign-in is available only when API mode is connected.
      </main>
    );
  }

  return (
    <SignIn
      appearance={{
        elements: {
          formButtonPrimary:
            'bg-lime-500 hover:bg-slate-400 text-sm normal-case',
        },
      }}
    />
  );
}
