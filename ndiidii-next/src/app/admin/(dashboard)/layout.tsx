import { redirect } from 'next/navigation';
import { verifySession } from '@/lib/admin-auth';
import AdminNav from './AdminNav';
import '@/styles/admin.css';

/**
 * Admin dashboard shell. Gates every `/admin/*` page behind the session cookie
 * (the login page lives OUTSIDE this group so it can't redirect-loop).
 *
 * `instant = false`: the auth read (`cookies()` via verifySession) is
 * request-time data, which under `cacheComponents: true` must not sit in a
 * prerendered static shell. The storefront checkout uses the same opt-out.
 */
export const instant = false;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!(await verifySession())) redirect('/admin/login');
  return (
    <div className="admin">
      <AdminNav />
      <main className="admin__main">{children}</main>
    </div>
  );
}
