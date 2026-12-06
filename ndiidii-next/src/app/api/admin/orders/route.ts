import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listOrders, setOrderStatus, ORDER_STATUSES, type OrderStatus } from '@/lib/orders';

/**
 * Admin order management.
 * GET   /api/admin/orders — all orders, most recent first (status + delivery + items).
 * PATCH /api/admin/orders — { ref, status } to move an order through the lifecycle.
 */
export async function GET() {
  if (!(await verifySession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const orders = await listOrders(200);
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

export async function PATCH(request: Request) {
  if (!(await verifySession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const ref = typeof body?.ref === 'string' ? body.ref : '';
  const status = body?.status as OrderStatus;
  if (!ref || !ORDER_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Bad ref or status' }, { status: 400 });
  }
  try {
    const ok = await setOrderStatus(ref, status);
    if (!ok) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
