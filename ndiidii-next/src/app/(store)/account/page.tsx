import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import AccountClient from './AccountClient';

export const metadata = { title: 'Account — Ndiidii Scents' };

export default async function AccountPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  return <AccountClient name={session.user.name} email={session.user.email} />;
}
