import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { verifySession } from '@/lib/admin-auth';
import {
  createOil,
  createPerfume,
  deleteOil,
  deletePerfume,
  updateOil,
  updatePerfume,
} from '@/lib/admin-db';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const bad = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

const PERFUME_TEXT = ['name', 'brand', 'gender', 'imageUrl', 'scentProfile', 'inspiredBy', 'topNotes', 'heartNotes', 'baseNotes', 'season', 'occasion', 'description'] as const;
const PERFUME_INT = ['tier', 'bottlePrice'] as const;
const OIL_TEXT = ['name', 'brand', 'gender', 'category'] as const;

const toStr = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
const toName = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const toInt = (v: unknown): number | null =>
  v === '' || v === null || v === undefined ? null : Math.round(Number(v));
const toStock = (v: unknown): number =>
  v === '' || v === null || v === undefined ? 0 : Math.max(0, Math.round(Number(v) || 0));

/** Whitelist + coerce a perfume fields object from an untrusted JSON body. */
function coercePerfume(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of PERFUME_TEXT) {
    if (k in raw) out[k] = k === 'name' ? toName(raw[k]) : toStr(raw[k]);
  }
  for (const k of PERFUME_INT) {
    if (k in raw) out[k] = toInt(raw[k]);
  }
  if ('stock' in raw) out.stock = toStock(raw.stock);
  return out;
}

function coerceOil(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of OIL_TEXT) {
    if (k in raw) out[k] = k === 'name' ? toName(raw[k]) : toStr(raw[k]);
  }
  if ('stock' in raw) out.stock = toStock(raw.stock);
  return out;
}

const revalidate = () => revalidateTag('catalog', { expire: 0 });

/** Update an existing product. Body: `{ kind, id, fields }`. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Bad id');
  if (!body?.fields || typeof body.fields !== 'object') return bad('Bad fields');

  try {
    if (kind === 'perfume') await updatePerfume(id, coercePerfume(body.fields));
    else if (kind === 'oil') await updateOil(id, coerceOil(body.fields));
    else return bad('Bad kind');
    revalidate();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** Create a product. Body: `{ kind, fields }`. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  if (!body?.fields || typeof body.fields !== 'object') return bad('Bad fields');

  try {
    if (kind === 'perfume') {
      const f = coercePerfume(body.fields);
      if (!f.name) return bad('Name is required');
      const id = await createPerfume(f as Parameters<typeof createPerfume>[0]);
      revalidate();
      return NextResponse.json({ ok: true, id });
    }
    if (kind === 'oil') {
      const f = coerceOil(body.fields);
      if (!f.name) return bad('Name is required');
      const id = await createOil(f as Parameters<typeof createOil>[0]);
      revalidate();
      return NextResponse.json({ ok: true, id });
    }
    return bad('Bad kind');
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** Delete a product. Body: `{ kind, id }`. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Bad id');

  try {
    if (kind === 'perfume') await deletePerfume(id);
    else if (kind === 'oil') await deleteOil(id);
    else return bad('Bad kind');
    revalidate();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
