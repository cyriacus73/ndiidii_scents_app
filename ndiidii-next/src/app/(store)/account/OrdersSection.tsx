import type { AccountOrder } from './types';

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
                <span className="order__date">{o.displayDate}</span>
                <span className="order__total">₦{o.total.toLocaleString('en-NG')}</span>
              </div>
              <ul className="order__items">
                {o.items.map((it, i) => (
                  <li key={i}>
                    <span>
                      {it.qty} × {it.name}
                    </span>
                    <span>₦{(it.qty * it.price).toLocaleString('en-NG')}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
