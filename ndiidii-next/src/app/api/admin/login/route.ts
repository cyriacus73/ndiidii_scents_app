import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  verifyPassword,
  createSession,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from '@/lib/admin-auth';

export async function POST(request: Request) {
  let password = '';
  try {
    password = String((await request.json())?.password ?? '');
  } catch {
    /* non-JSON body → wrong password */
  }

  if (!verifyPassword(password)) {
    return NextResponse.json({ ok: false, error: 'Incorrect password' }, { status: 401 });
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });

  return NextResponse.json({ ok: true });
}
