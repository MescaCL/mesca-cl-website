import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import {
  getCommentsByPost,
  getPendingComments,
  getApprovedComments,
  updateCommentStatus,
  deleteComment,
} from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const postId = searchParams.get('post_id');
  const status = searchParams.get('status');

  try {
    let comments;
    if (status === 'pending') {
      comments = postId ? (await getCommentsByPost(postId, false)).filter((comment) => comment.status === 'pending') : await getPendingComments();
    } else if (status === 'approved') {
      comments = await getApprovedComments(postId ?? undefined);
    } else if (postId) {
      comments = await getCommentsByPost(postId, false);
    } else {
      comments = await getCommentsByPost('', false);
    }
    return NextResponse.json({ data: comments });
  } catch (error) {
    console.error('[admin:comments] list failed', error);
    return NextResponse.json({ message: 'Could not load comments.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const una¶»§q«^