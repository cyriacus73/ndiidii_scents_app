'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Saved-for-later list. Like the cart, it's localStorage-backed (no backend),
 * keyed separately so a cart clear never wipes the wishlist. Stores only
 * `kind` + `slug` + `name` — the wishlist page resolves the full card from the
 * catalog so prices and stock stay live.
 */

export type WishlistKind = 'perfume' | 'oil';

export interface WishlistItem {
  kind: WishlistKind;
  slug: string;
  name: string;
}

const STORAGE_KEY = 'ndiidii-wishlist-v1';

function load(): WishlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is WishlistItem =>
        !!i &&
        typeof i === 'object' &&
        (i.kind === 'perfume' || i.kind === 'oil') &&
        typeof i.slug === 'string' &&
        typeof i.name === 'string',
    );
  } catch {
    return [];
  }
}

export interface WishlistApi {
  items: WishlistItem[];
  has: (kind: WishlistKind, slug: string) => boolean;
  toggle: (item: WishlistItem) => void;
  remove: (kind: WishlistKind, slug: string) => void;
  clear: () => void;
  count: number;
}

const WishlistContext = createContext<WishlistApi | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setItems(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage full/blocked — non-fatal */
    }
    window.dispatchEvent(new Event('ndiidii-wishlist-change'));
  }, [items, hydrated]);

  const toggle = useCallback((item: WishlistItem) => {
    setItems((s) => {
      const exists = s.some((i) => i.kind === item.kind && i.slug === item.slug);
      return exists
        ? s.filter((i) => !(i.kind === item.kind && i.slug === item.slug))
        : [...s, item];
    });
  }, []);

  const remove = useCallback((kind: WishlistKind, slug: string) => {
    setItems((s) => s.filter((i) => !(i.kind === kind && i.slug === slug)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const has = useCallback(
    (kind: WishlistKind, slug: string) => items.some((i) => i.kind === kind && i.slug === slug),
    [items],
  );

  const api = useMemo<WishlistApi>(
    () => ({ items, has, toggle, remove, clear, count: items.length }),
    [items, has, toggle, remove, clear],
  );

  return <WishlistContext.Provider value={api}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistApi {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within <WishlistProvider>');
  return ctx;
}
