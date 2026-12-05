import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { listOrdersByUser } from '@/lib/orders';
import { listAddresses } from '@/lib/addresses';
import AccountClient from './AccountClient';
import type { AccountAddress, AccountOrder } from './types';

export const metadata = { title: 'Account — Ndiidii Scents' };

// The account page reads the session (cookies) + per-user DB data, so it can't
// prerender — same `instant = false` the admin dashboard layout needs.
export const instant = false;

export default async function AccountPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');

  const [orders, addresses] = await Promise.all([
    listOrdersByUser(session.user.id),
    listAddresses(session.user.id),
  ]);

  const user = { id: session.user.id, name: session.user.name, email: session.user.email };
  const orderView: AccountOrder[] = orders.map((o) => ({
    ref: o.ref,
    at: o.at,
    displayDate: new Date(o.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }),
    email: o.email,
    items: o.items,
    amountCharged: o.amountCharged,
    giftCard: o.giftCard,
    total: o.total,
    method: o.method,
  }));
  const addressView: AccountAddress[] = addresses.map((a) => ({
    id: a.id,
    name: a.name,
    phone: a.phone,
    address: a.address,
    city: a.city,
    state: a.state,
    notes: a.notes,
    createdAt: a.createdAt.toISOString(),
  }));

  return <AccountClient user={user} orders={orderView} addresses={addressView} />;
}
