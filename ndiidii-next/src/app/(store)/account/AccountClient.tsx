'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import ProfileSection from './ProfileSection';
import OrdersSection from './OrdersSection';
import AddressBook from './AddressBook';
import PasswordSection from './PasswordSection';
import SessionsSection from './SessionsSection';
import DeleteAccount from './DeleteAccount';
import type { AccountUser, AccountOrder, AccountAddress } from './types';

export default function AccountClient({
  user,
  orders,
  addresses,
}: {
  user: AccountUser;
  orders: AccountOrder[];
  addresses: AccountAddress[];
}) {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="container account">
      <header className="account__head">
        <div>
          <p className="eyebrow">Your account</p>
          <h1 className="serif">{user.name || 'Account'}</h1>
          <p className="account__email">{user.email}</p>
        </div>
        <button className="btn btn--ghost-dark" onClick={signOut}>
          Sign out
        </button>
      </header>
      <ProfileSection user={user} />
      <OrdersSection orders={orders} />
      <AddressBook addresses={addresses} />
      <PasswordSection />
      <SessionsSection />
      <DeleteAccount />
    </div>
  );
}
