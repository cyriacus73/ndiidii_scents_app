'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';

const LINKS = [
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/import', label: 'Import' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/discounts', label: 'Discounts' },
  { href: '/admin/gift-cards', label: 'Gift cards' },
  { href: '/admin/blog', label: 'Blog' },
  { href: '/admin/newsletter', label: 'Newsletter' },
  { href: '/admin/requests', label: 'Requests' },
];

export default function AdminNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  }

  return (
    <aside className="admin-side">
      <Link href="/admin" className="admin-side__brand" aria-label="Admin dashboard">
        <span className="admin-side__mark">N</span>
        <span className="admin-side__name">Ndiidii Admin</span>
      </Link>

      <nav className="admin-side__nav">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={pathname.startsWith(l.href) ? 'is-active' : ''}>
            {l.label}
          </Link>
        ))}
      </nav>

      <div className="admin-side__foot">
        <a href="/" target="_blank" rel="noopener noreferrer">
          View store ↗
        </a>
        <button className="admin-side__logout" onClick={logout} disabled={busy}>
          {busy ? '…' : 'Log out'}
        </button>
      </div>
    </aside>
  );
}
