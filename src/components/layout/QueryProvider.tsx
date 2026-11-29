import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Snapshot reads must continue to resolve when the browser reports no
      // network. API mode is still allowed to opt into the normal retry flow.
      networkMode: 'always',
    },
    mutations: {
      networkMode: 'always',
    },
  },
});

export function QueryProvider({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
