'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const SOON = [
  { label: 'Blogs' },
  { label: 'Orders' },
  { label: 'Discounts' },
];

export default function AdminNav() {
  const router = useRouter();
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
      <div className="admin-side__brand">
        <span className="admin-side__mark">N</span>
        <span className="admin-side__name">Ndiidii Admin</span>
      </div>

      <nav className="admin-side__nav">
        <Link href="/admin/products" className="is-active">
          Products
        </Link>
        {SOON.map((s) => (
          <span key={s.label} className="is-soon">
            {s.label} <em>soon</em>
          </span>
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
