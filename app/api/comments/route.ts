import { NextResponse, type NextRequest } from 'next/server';
import { requireCsrf, getClientIp } from '@/lib/api-guard';
import { createComment, getCommentsByPost } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const postId = request.nextUrl.searchParams.get('post_id');
  if (!postId) {
    return NextResponse.json({ message: 'A post_id is required.' }, { status: 400 });
  }
  try {
    const comments = await getCommentsByPost(postId, true);
    const publicComments = comments.map(({ id, post_id, author_name, content, status, created_at }) => ({
      id, post_id, author_name, content, status, created_at,
    }));
    return NextResponse.json({ data: publicComments });
  } catch (error) {
    console.error('[comments] public list failed', error);
    return NextResponse.json({ message: 'Could not load comments.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let body: {
    post_id?: string;
    author_name?: string;
    author_email?: string;
    content?: string;
  };

  try {
    body = (await request.json()) as {
      post_id?: string;
      author_name?: string;
      author_email?: string;
      content?: string;
    };
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }

  const authorName = body.author_name?.trim() ?? '';
  const authorEmail = body.author_email?.trim().toLowerCase() ?? '';
  const content = body.content?.trim() ?? '';
  if (!body.post_id || !authorName || !authorEmail || !content) {
    return NextResponse.json(
      { message: 'post_id, author_name, author_email and content are required.' },
      { status: 400 }
    );
  }
  if (authorName.length > 100) {
    return NextResponse.json({ message: 'Name too long.' }, { status: 400 });
  }
  if (authorEmail.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorEmail)) {
    return NextResponse.json({ message: 'A valid email address is required.' }, { status: 400 });
  }
  if (content.length > 5000) {
    return NextResponse.json({ message: 'Comment too long.' }, { status: 400 });
  }

  try {
    const comment = await createComment({
      post_id: body.post_id,
      author_name: authorName,
      author_email: authorEmail,
      content,
      ip_address: getClientIp(request),
      user_agent: request.headers.get('user-agent') ?? null,
    });

    return NextResponse.json(
      { message: 'Comment submitted. It will appear after approval.', comment: { id: comment.id, status: comment.status, created_at: comment.created_at } },
      { status: 201 }
    );
  } catch (error) {
    console.error('[comments] create failed', error);
    return NextResponse.json({ message: 'Could not submit comment.' }, { status: 500 });
  }
}
