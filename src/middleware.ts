import { clerkMiddleware } from '@clerk/nextjs/server';

export default clerkMiddleware();

/**
 * Only API routes call `getAuth()`, so only they need Clerk's middleware.
 * Pages are statically generated and authenticate client-side via
 * <ClerkProvider>; keeping them out of the matcher lets the CDN serve them
 * directly — no edge function hop and no auth "handshake" redirect before
 * first paint.
 */
export const config = {
  matcher: ['/(api|trpc)(.*)'],
};
