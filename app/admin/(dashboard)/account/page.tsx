import { redirect } from 'next/navigation';
import { getSession, isAuthenticated, SESSION_MAX_AGE, formatSessionDuration } from '@/lib/session';
import { getUserById } from '@/lib/auth';
import { SignOutButton } from '@/components/admin/sign-out-button';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Account security' };

export default async function AccountSecurityPage() {
  if (!isAuthenticated()) {
    redirect('/admin/login');
  }

  const session = await getSession();
  const user = session ? await getUserById(session.userId) : null;

  const sessionLifetime = formatSessionDuration(SESSION_MAX_AGE);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Account security</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your administrator session and account access.
        </p>
      </div>

      <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <h2 className="font-display text-lg font-semibold tracking-tight">Signed-in account</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{user?.email ?? 'Unknown'}</dd>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:jus¶»§q«^