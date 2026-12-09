export function parseCircuitDepartures(value: string): string[] {
  const dates = value.split(/[\s,]+/).filter(Boolean);
  for (const date of dates) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000') ||
        !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new Error('Escribe las fechas de salida en formato AAAA-MM-DD, una por línea.');
    }
  }
  return [...new Set(dates)].sort();
}
