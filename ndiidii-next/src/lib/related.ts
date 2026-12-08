import type { Perfume, Oil } from './catalog';

/**
 * Related/cross-sell scoring. Same brand ranks highest, then same tier
 * (perfumes) or category (oils), then same gender, with in-stock as a
 * tiebreak/fallback. Excludes the product itself and caps at `limit`.
 */

export function relatedPerfumes(current: Perfume, all: Perfume[], limit = 4): Perfume[] {
  return all
    .filter((p) => p.slug !== current.slug)
    .map((p) => {
      let s = 0;
      if (p.brand && current.brand && p.brand === current.brand) s += 4;
      if (p.tier != null && p.tier === current.tier) s += 3;
      if (p.gender && current.gender && p.gender === current.gender) s += 2;
      if (p.inStock) s += 1;
      return { p, s };
    })
    .sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name))
    .slice(0, limit)
    .map((x) => x.p);
}

export function relatedOils(current: Oil, all: Oil[], limit = 4): Oil[] {
  return all
    .filter((o) => o.slug !== current.slug)
    .map((o) => {
      let s = 0;
      if (o.brand && current.brand && o.brand === current.brand) s += 4;
      if (o.category != null && o.category === current.category) s += 3;
      if (o.inStock) s += 1;
      return { o, s };
    })
    .sort((a, b) => b.s - a.s || a.o.name.localeCompare(b.o.name))
    .slice(0, limit)
    .map((x) => x.o);
}
