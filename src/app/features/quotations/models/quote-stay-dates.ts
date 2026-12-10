export function formatQuoteStay(start: string, end: string, language: string): string {
  const arrival = new Date(`${start}T00:00:00Z`);
  const departure = new Date(`${end}T00:00:00Z`);
  if (language !== 'es') {
    return new Intl.DateTimeFormat(language, {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }).formatRange(arrival, departure);
  }

  const month = new Intl.DateTimeFormat('es-MX', {month: 'short', timeZone: 'UTC'});
  const dayAndMonth = (date: Date) => `${date.getUTCDate()} ${month.format(date).replace(/\.$/, '')}`;
  const year = arrival.getUTCFullYear();
  const endYear = departure.getUTCFullYear();
  if (year !== endYear) return `${dayAndMonth(arrival)} ${year} al ${dayAndMonth(departure)} ${endYear}`;

  const first = arrival.getUTCMonth() === departure.getUTCMonth() ? arrival.getUTCDate() : dayAndMonth(arrival);
  return `${first} al ${dayAndMonth(departure)} ${endYear}`;
}
