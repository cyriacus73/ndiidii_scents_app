'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function AccountClient({ name, email }: { name: string; email: string }) {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="container auth">
      <div className="auth__card">
        <p className="eyebrow">Your account</p>
        <h1 className="serif">{name || 'Account'}</h1>
        <p className="auth__hint">{email}</p>
        <button className="btn btn--ghost-dark" onClick={signOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}
