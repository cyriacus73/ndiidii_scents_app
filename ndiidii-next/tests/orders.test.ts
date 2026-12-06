import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';
import { savePendingOrder, finalizeOrder, getOrder, listOrders, setOrderStatus } from '../src/lib/orders';
import { totalsOf } from '../src/lib/quote';

// Point at the test DB (getDb is lazy).
process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');
// Force mock mode so finalizeOrder never calls the real Paystack API.
process.env.PAYSTACK_SECRET_KEY = '';

const lines = [{ label: 'Perfume set', detail: 'Tier 1', qty: 1, price: 50000 }];
const grandTotal = totalsOf(lines).grandTotal; // 56438

const pending = (over: Partial<Parameters<typeof savePendingOrder>[0]> = {}) => ({
  ref: 'ndiidii-test-1',
  at: new Date().toISOString(),
  email: 'a@b.com',
  lines,
  total: grandTotal,
  grandTotal,
  method: 'paystack' as const,
  ...over,
});

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE orders, order_items RESTART IDENTITY CASCADE`);
});

after(async () => {
  await closeDb();
});

test('savePendingOrder + finalizeOrder (mock mode) records a paid order', async () => {
  await savePendingOrder(pending());
  const out = await finalizeOrder('ndiidii-test-1');
  assert.equal(out.ok, true);
  assert.equal(out.recorded, true);

  const rec = await getOrder('ndiidii-test-1');
  assert.ok(rec);
  assert.equal(rec.method, 'paystack');
  assert.equal(rec.total, grandTotal);
  assert.equal(rec.email, 'a@b.com');
  assert.equal(rec.items.length, 1);
  assert.equal(rec.items[0].qty, 1);
  assert.equal(rec.items[0].price, 50000);
});

test('finalizeOrder is idempotent (re-finalising is a duplicate no-op)', async () => {
  await savePendingOrder(pending());
  await finalizeOrder('ndiidii-test-1');
  const again = await finalizeOrder('ndiidii-test-1');
  assert.equal(again.ok, true);
  assert.equal(again.duplicate, true);
  assert.equal(again.recorded, false);
});

test('finalizeOrder unknown ref -> error 400', async () => {
  const out = await finalizeOrder('does-not-exist');
  assert.equal(out.ok, false);
  assert.equal(out.status, 400);
});

test('finalizeOrder amount mismatch -> error, order stays pending', async () => {
  await savePendingOrder(pending());
  const bad = await finalizeOrder('ndiidii-test-1', { status: 'success', amountNaira: 99999 });
  assert.equal(bad.ok, false);
  assert.match(bad.error!, /does not match/);
  // The failed finalize must not consume the order — a correct amount still works.
  const good = await finalizeOrder('ndiidii-test-1', { status: 'success', amountNaira: grandTotal });
  assert.equal(good.recorded, true);
});

test('finalizeOrder non-success status -> error', async () => {
  await savePendingOrder(pending());
  const out = await finalizeOrder('ndiidii-test-1', { status: 'failed', amountNaira: grandTotal });
  assert.equal(out.ok, false);
  assert.match(out.error!, /not successful/);
});

test('finalizeOrder giftcard method skips payment verification', async () => {
  await savePendingOrder(pending({ method: 'giftcard', giftCard: { code: 'NDII-ABCD-2345', amount: grandTotal } }));
  const out = await finalizeOrder('ndiidii-test-1');
  assert.equal(out.ok, true);
  assert.equal(out.recorded, true);
  const rec = await getOrder('ndiidii-test-1');
  assert.equal(rec!.method, 'giftcard');
  assert.equal(rec!.amountCharged, 0);
  assert.equal(rec!.giftCard!.amount, grandTotal);
});

test('listOrders returns all recorded orders', async () => {
  await savePendingOrder(pending({ ref: 'ndiidii-test-1' }));
  await finalizeOrder('ndiidii-test-1');
  await savePendingOrder(pending({ ref: 'ndiidii-test-2', email: 'b@c.com' }));
  await finalizeOrder('ndiidii-test-2');
  const list = await listOrders();
  assert.equal(list.length, 2);
  assert.deepEqual(list.map((r) => r.ref).sort(), ['ndiidii-test-1', 'ndiidii-test-2']);
});

test('setOrderStatus moves an order through the lifecycle', async () => {
  await savePendingOrder(pending());
  await finalizeOrder('ndiidii-test-1');
  assert.equal((await getOrder('ndiidii-test-1'))!.status, 'paid');

  assert.equal(await setOrderStatus('ndiidii-test-1', 'shipped'), true);
  assert.equal((await getOrder('ndiidii-test-1'))!.status, 'shipped');

  assert.equal(await setOrderStatus('ndiidii-test-1', 'refunded'), true);
  assert.equal((await getOrder('ndiidii-test-1'))!.status, 'refunded');
});

test('setOrderStatus unknown ref -> false', async () => {
  assert.equal(await setOrderStatus('does-not-exist', 'shipped'), false);
});

test('setOrderStatus rejects an invalid status and leaves the order untouched', async () => {
  await savePendingOrder(pending());
  await finalizeOrder('ndiidii-test-1');
  assert.equal(await setOrderStatus('ndiidii-test-1', 'nonsense' as never), false);
  assert.equal((await getOrder('ndiidii-test-1'))!.status, 'paid');
});

test('listOrders exposes each order status', async () => {
  await savePendingOrder(pending());
  await finalizeOrder('ndiidii-test-1');
  assert.equal((await listOrders())[0].status, 'paid');
});
