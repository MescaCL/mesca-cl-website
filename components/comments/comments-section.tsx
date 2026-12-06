'use client';

import { useState } from 'react';
import type { Comment } from '@/types';
type CommentDisplay = Pick<Comment, 'id' | 'author_name' | 'content' | 'status' | 'created_at'>;
import { CommentsForm } from '@/components/comments/comments-form';
import { CommentsList } from '@/components/comments/comments-list';

interface Props {
  postId: string;
  initialComments: CommentDisplay[];
}

export function CommentsSection({ postId, initialComments }: Props) {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <section className="mt-16 border-t border-border/70 pt-10">
      <div className="grid gap-10 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <CommentsList
            key={refreshKey}
            postId={postId}
            initialComments={initialComments}
            approvedOnly
            publicMode
          />
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight">Join the conversation</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Share a thoughtful response. Comments are reviewed before they appear publicly.
          </p>
          <div className="mt-5">
            <CommentsForm postId={postId} onSubmitted={() => setRefreshKey((value) => value + 1)} />
          </div>
        </div>
      </div>
    </section>
  );
}
