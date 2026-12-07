import { getDatabase } from '@/lib/db';
import type { Comment } from '@/types';
import { getSession } from '@/lib/session';
import { CommentsList } from '@/components/comments/comments-list';
import { CommentsForm } from '@/components/comments/comments-form';

export const dynamic = 'force-dynamic';

function getPostId(): string | null {
  return null;
}

async function getPostTitle(postId: string | null): Promise<string> {
  if (!postId) return 'Comments';
  const conn = await getDatabase();
  try {
    const row = await conn.prepare('SELECT title FROM posts WHERE id = ?').get(postId) as { title: string } | undefined;
    return row?.title ?? 'Comments';
  } finally {
    conn.close();
  }
}

export default async function AdminCommentsPage() {
  const session = await getSession();
  if (!session?.userId) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center text-red-700">
          <p>You must be logged in to view comments.</p>
        </div>
      </div>
    );
  }

  const postId = getPostId();
  const postTitle = await getPostTitle(postId);

  const conn = await getDatabase();
  try {
    const comments = await conn.prepare('SELECT * FROM comments ORDER BY created_at DESC').all() as Comment[];
    const pendingCount = await conn.prepare('SELECT COUNT(*) as count FROM comments WHERE status = ?').get('pending') as { count: number };
    return (
      <div className="max-w-4xl m¶»§q«^