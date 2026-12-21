export function publicSlugs(rows: {id: number; name: string}[], fallback: string) {
  const bases = rows.map(({id, name}) => ({
    id,
    base: name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback,
  }));
  const counts = new Map<string, number>();
  for (const {base} of bases) counts.set(base, (counts.get(base) ?? 0) + 1);
  // Reserve numeric paths for legacy links and double hyphens for disambiguation.
  return bases.map(({id, base}) => ({
    id,
    slug: counts.get(base)! > 1 || /^\d+$/.test(base) ? `${base}--${id}` : base,
  }));
}
