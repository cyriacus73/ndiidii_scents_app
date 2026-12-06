'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type AdminOrder = {
  ref: string;
  at: string;
  email: string;
  status: string;
  items: { name: string; qty: number; price: number }[];
  delivery?: { name?: string; phone?: string; address?: string; city?: string; state?: string; notes?: string };
  subtotal: number;
  shipping: number;
  vat: number;
  amountCharged: number;
  giftCard?: { code: string; amount: number };
  total: number;
  method: string;
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  refunded: 'Refunded',
};

const FILTERS = ['all', 'pending', 'paid', 'shipped', 'refunded'] as const;

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function OrdersAdmin() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/orders');
      if (res.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(`Failed to load orders (${res.status})`);
      const data = await res.json();
      setOrders(data.orders ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== 'all' && o.status !== filter) return false;
      if (!q) return true;
      const hay = `${o.ref} ${o.email} ${o.delivery?.name ?? ''} ${o.delivery?.phone ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, filter, search]);

  async function setStatus(o: AdminOrder, status: string) {
    setBusyRef(o.ref);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: o.ref, status }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Update failed');
      setNotice(`${o.ref} → ${STATUS_LABEL[status] ?? status}.`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyRef(null);
    }
  }

  function refund(o: AdminOrder) {
    if (
      window.confirm(
        `Mark ${o.ref} as refunded? This only updates the order status — it does not process a Paystack refund.`,
      )
    ) {
      setStatus(o, 'refunded');
    }
  }

  return (
    <div className="admin-orders">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Fulfilment</p>
          <h1 className="serif">Orders</h1>
          <p className="admin-prod__meta">{orders.length.toLocaleString()} orders · most recent first</p>
        </div>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      <div className="admin-prod__tabs">
        {FILTERS.map((f) => (
          <button key={f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : STATUS_LABEL[f]} <span className="admin-prod__tabcount">{counts[f] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="admin-prod__toolbar">
        <input
          className="admin-prod__search"
          type="search"
          placeholder="Search ref, email, name, or phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="admin-prod__result">
          {filtered.length.toLocaleString()} {filtered.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      {loading && orders.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="admin-prod__empty">
          No orders{filter !== 'all' ? ` with status "${STATUS_LABEL[filter]}"` : ''}.
        </div>
      ) : (
        <ul className="admin-orders__list">
          {filtered.map((o) => (
            <li key={o.ref} className="admin-order">
              <div className="admin-order__head">
                <div className="admin-order__idline">
                  <span className={`admin-order__status admin-order__status--${o.status}`}>
                    {STATUS_LABEL[o.status] ?? o.status}
                  </span>
                  <span className="admin-order__ref">{o.ref}</span>
                  <span className="admin-order__date">{fmtDate(o.at)}</span>
                </div>
                <span className="admin-order__total">{naira(o.total)}</span>
              </div>

              <div className="admin-order__customer">
                <strong>{o.delivery?.name ?? '—'}</strong>
                {o.delivery?.phone && <span> · {o.delivery.phone}</span>}
                <span> · {o.email}</span>
              </div>

              <ul className="admin-order__items">
                {o.items.map((it, i) => (
                  <li key={i}>
                    <span>
                      {it.qty} × {it.name}
                    </span>
                    <span>{naira(it.qty * it.price)}</span>
                  </li>
                ))}
              </ul>

              {(o.delivery?.address || o.delivery?.city || o.delivery?.state) && (
                <p className="admin-order__delivery">
                  {[o.delivery.address, o.delivery.city, o.delivery.state].filter(Boolean).join(', ')}
                  {o.delivery.notes ? ` — ${o.delivery.notes}` : ''}
                </p>
              )}

              <div className="admin-order__foot">
                <span className="admin-order__method">
                  {o.method === 'paystack' ? 'Paystack' : o.method === 'giftcard' ? 'Gift card' : 'Paystack + gift card'}
                  {o.giftCard ? ` · gift ${naira(o.giftCard.amount)}` : ''}
                </span>
                <div className="admin-order__actions">
                  {o.status === 'paid' && (
                    <button
                      className="btn btn--ghost-dark"
                      disabled={busyRef === o.ref}
                      onClick={() => setStatus(o, 'shipped')}
                    >
                      {busyRef === o.ref ? '…' : 'Mark shipped'}
                    </button>
                  )}
                  {(o.status === 'paid' || o.status === 'shipped') && (
                    <button
                      className="admin-order__link admin-order__link--danger"
                      disabled={busyRef === o.ref}
                      onClick={() => refund(o)}
                    >
                      Refund
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
