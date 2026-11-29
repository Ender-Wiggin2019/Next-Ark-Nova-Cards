import { isOfflineRuntime } from '@/lib/runtime-mode';
import { fetchSnapshot, request } from '@/services/base';
import { CommentDto } from '@/types/Comment';
import { IRating } from '@/types/IRating';

export const fetchCardRatings = async () => {
  if (isOfflineRuntime()) {
    return fetchSnapshot<IRating[]>('ratings.json');
  }

  const response = await request<IRating[]>('/api/cards/ratings');
  return response?.data;
};

export const fetchCardComments = async (
  cardId: string,
): Promise<CommentDto[]> => {
  if (isOfflineRuntime()) {
    const comments =
      await fetchSnapshot<Record<string, CommentDto[]>>('comments.json');
    return comments[cardId] ?? [];
  }

  const response = await request<CommentDto[]>(
    `/api/comments/lists?cardId=${encodeURIComponent(cardId)}`,
  );
  return response.data;
};

export type CommentInput = {
  cardId: string;
  rating: number;
  title: string;
  content: string;
};

export async function createCardComment(
  input: CommentInput,
): Promise<CommentDto> {
  const response = await request<CommentDto>('/api/comments/create', {
    method: 'POST',
    body: input,
  });
  return response.data;
}

export async function updateCardComment(
  input: CommentInput & { commentId: string | number },
): Promise<CommentDto> {
  const response = await request<CommentDto>('/api/comments/update', {
    method: 'PUT',
    body: input,
  });
  return response.data;
}
