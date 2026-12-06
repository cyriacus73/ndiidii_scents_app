'use client';

import type { AccountOrder } from './types';

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

const METHOD_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  giftcard: 'Gift card',
  mixed: 'Paystack + gift card',
};

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}

/** Open a self-contained, print-ready receipt in a new window and print it. */
function printReceipt(o: AccountOrder) {
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) return;

  const rows = o.items
    .map(
      (it) => `
        <tr>
          <td class="l">${it.qty} × ${esc(it.name)}</td>
          <td class="r">${naira(it.qty * it.price)}</td>
        </tr>`,
    )
    .join('');

  const delivery = o.delivery
    ? [o.delivery.name, o.delivery.phone, o.delivery.address, o.delivery.city, o.delivery.state]
        .filter(Boolean)
        .join(' · ')
    : '';

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Receipt ${esc(o.ref)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0a0a0a; margin: 0; padding: 36px; }
  .brand { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: #a3223b; margin: 0 0 6px; }
  h1 { font-family: Georgia, "Times New Roman", serif; font-size: 26px; margin: 0 0 24px; font-weight: 600; }
  .meta { font-size: 13px; color: #5a5f63; margin: 0 0 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px; }
  td { padding: 8px 0; border-bottom: 1px solid #e8e6e3; vertical-align: top; }
  td.l { padding-right: 16px; }
  td.r { text-align: right; white-space: nowrap; }
  .totals { margin-left: auto; width: 260px; font-size: 14px; }
  .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
  .totals .grand { border-top: 2px solid #0a0a0a; margin-top: 6px; padding-top: 10px; font-weight: 700; font-size: 16px; }
  .box { border: 1px solid #e8e6e3; border-radius: 8px; padding: 12px 14px; font-size: 13px; margin-bottom: 12px; }
  .box b { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #a3223b; margin-bottom: 6px; }
  .foot { margin-top: 30px; font-size: 12px; color: #5a5f63; text-align: center; }
  @media print { body { padding: 0; } }
</style></head><body>
  <p class="brand">Ndiidii Scents</p>
  <h1>Receipt</h1>
  <p class="meta">${esc(o.displayDate)} · ${esc(o.ref)}</p>
  <table>${rows}</table>
  <div class="totals">
    <div><span>Subtotal</span><span>${naira(o.subtotal)}</span></div>
    <div><span>Shipping</span><span>${o.shipping === 0 ? 'Free' : naira(o.shipping)}</span></div>
    <div><span>VAT (7.5%)</span><span>${naira(o.vat)}</span></div>
    ${o.giftCard ? `<div><span>Gift card ${esc(o.giftCard.code)}</span><span>−${naira(o.giftCard.amount)}</span></div>` : ''}
    <div class="grand"><span>Total</span><span>${naira(o.total)}</span></div>
  </div>
  ${delivery ? `<div class="box"><b>Deliver to</b>${esc(delivery)}</div>` : ''}
  <div class="box"><b>Payment</b>${esc(METHOD_LABEL[o.method] ?? o.method)}</div>
  <p class="foot">Thank you for shopping with Ndiidii Scents.</p>
</body></html>`;

  w.document.write(html);
  w.document.close();
  w.focus();
  // Give the new document a tick to render before invoking the print dialog.
  setTimeout(() => w.print(), 150);
}

export default function OrdersSection({ orders }: { orders: AccountOrder[] }) {
  return (
    <section className="account__section">
      <h2>Order history</h2>
      {orders.length === 0 ? (
        <p className="account__empty">No orders yet.</p>
      ) : (
        <ul className="account__orders">
          {orders.map((o) => (
            <li key={o.ref} className="order">
              <div className="order__head">
                <div className="order__meta">
                  <span className="order__date">{o.displayDate}</span>
                  <span className="order__ref">{o.ref}</span>
                </div>
                <span className="order__total">{naira(o.total)}</span>
              </div>

              <ul className="order__items">
                {o.items.map((it, i) => (
                  <li key={i}>
                    <span>
                      {it.qty} × {it.name}
                    </span>
                    <span>{naira(it.qty * it.price)}</span>
                  </li>
                ))}
              </ul>

              <dl className="order__breakdown">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{naira(o.subtotal)}</dd>
                </div>
                <div>
                  <dt>Shipping</dt>
                  <dd>{o.shipping === 0 ? 'Free' : naira(o.shipping)}</dd>
                </div>
                <div>
                  <dt>VAT (7.5%)</dt>
                  <dd>{naira(o.vat)}</dd>
                </div>
                {o.giftCard && (
                  <div className="order__gift">
                    <dt>Gift card {o.giftCard.code}</dt>
                    <dd>−{naira(o.giftCard.amount)}</dd>
                  </div>
                )}
                <div className="order__grand">
                  <dt>Total</dt>
                  <dd>{naira(o.total)}</dd>
                </div>
              </dl>

              {o.delivery && (
                <p className="order__delivery">
                  Deliver to:{' '}
                  {[o.delivery.name, o.delivery.phone, o.delivery.address, o.delivery.city, o.delivery.state]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}

              <div className="order__foot">
                <span className="order__method">Paid via {METHOD_LABEL[o.method] ?? o.method}</span>
                <button className="btn btn--ghost-dark" onClick={() => printReceipt(o)}>
                  Print receipt
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
