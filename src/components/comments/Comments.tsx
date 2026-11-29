'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'next-i18next';
import React from 'react';

import {
  RuntimeSignedIn,
  RuntimeSignedOut,
  RuntimeSignInButton,
  useRuntimeAuth,
} from '@/components/auth/RuntimeAuth';
import { CommentFeeds } from '@/components/comments/CommentFeeds';
import CommentInput from '@/components/comments/CommentInput';
import { useRuntimeMode } from '@/components/runtime/RuntimeModeProvider';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { isStaticSiteBuild } from '@/lib/runtime-mode';
import { fetchCardComments } from '@/services/card';
import { CommentDto } from '@/types/Comment';
import { UserArrowLeftIcon } from '../../../public';

// import { commentState, setComments } from '@/components/comments/comments.state';

type CommentProps = {
  cardId: string;
  initialComments?: CommentDto[];
};

export function Comments({ cardId, initialComments }: CommentProps) {
  const { t } = useTranslation('common');
  const { mode, isReady } = useRuntimeMode();
  const { user } = useRuntimeAuth();
  const pathname = usePathname();
  const canUseClerk = !isStaticSiteBuild && mode === 'api';

  const { data: commentsFromAPI = [] } = useQuery(
    ['comments', cardId],
    () => fetchCardComments(cardId),
    {
      enabled: isReady,
      networkMode: 'always',
      refetchInterval: canUseClerk ? 30000 : false,
      initialData: initialComments ?? [],
    },
  );

  // 查找当前用户的评论
  const userComment = React.useMemo(() => {
    if (user && commentsFromAPI) {
      return commentsFromAPI.find(
        (comment) =>
          comment.userid === user.id && comment.cardid.toString() === cardId,
      );
    }
    return null;
  }, [user, commentsFromAPI, cardId]);
  return (
    <section className='flex flex-col gap-4 rounded-lg border border-border/70 bg-gradient-to-b from-card/85 to-secondary/40 p-4 shadow-sm shadow-primary/5 ring-1 ring-border/50'>
      {canUseClerk && (
        <RuntimeSignedOut>
          <RuntimeSignInButton mode='modal' forceRedirectUrl={pathname}>
            <Button type='button'>
              <UserArrowLeftIcon className='mr-1.5 h-4 w-4' />
              {t('comment.login_to_comment')}
            </Button>
          </RuntimeSignInButton>
        </RuntimeSignedOut>
      )}

      {canUseClerk && (
        <RuntimeSignedIn>
          <CommentInput cardId={cardId} comment={userComment} />
        </RuntimeSignedIn>
      )}
      {canUseClerk && <Separator />}
      <CommentFeeds cardId={cardId} comments={commentsFromAPI} />
    </section>
  );
}
