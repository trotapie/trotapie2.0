export interface DestinationHeadingRecord {
  id: number;
  nombre: string;
  slug: string;
  imagen_destino: string | null;
  division: {
    nombre: string;
    slug: string;
    pais: {nombre: string; iso2: string; region: {nombre: string} | null} | null;
  } | null;
  tipo: {slug: string} | null;
}

type Label = readonly [spanish: string, english?: string];
const pacific: Label = ['Pacífico', 'Pacific'];
const caribbean: Label = ['Caribe', 'Caribbean'];
const banderasBay: Label = ['Bahía de Banderas', 'Banderas Bay'];
const bajio: Label = ['Bajío', 'Bajío'];
const worldHeritage: Label = ['Patrimonio de la Humanidad', 'World Heritage'];
const coffeeRegion: Label = ['Eje Cafetero', 'Coffee Region'];
const nearCancun: Label = ['Hoteles cerca de Cancún', 'Hotels near Cancún'];

interface HeadingCopy {
  group?: 'playa' | 'ciudades-coloniales';
  place?: string;
  region?: Label;
  hotels?: Label;
}

// The destinations in the brief use tourism regions more specific than the
// catalog's geographical regions. Country and division distinguish homonyms.
const headingCopy: Record<string, HeadingCopy> = {
  'MX/guerrero/acapulco': {group: 'playa', region: pacific},
  'MX/guerrero/ixtapa-zihuatanejo': {group: 'playa', region: pacific},
  'MX/quintana-roo/cancun-y-alrededores': {group: 'playa', region: caribbean, hotels: nearCancun},
  'MX/quintana-roo/alrededores-de-cancun': {group: 'playa', region: caribbean, hotels: nearCancun},
  'MX/quintana-roo/cancun': {group: 'playa', region: caribbean},
  'MX/quintana-roo/cancun-zona-hotelera': {group: 'playa', region: caribbean},
  'MX/quintana-roo/cozumel': {group: 'playa', region: caribbean},
  'MX/quintana-roo/isla-cozumel': {group: 'playa', region: caribbean},
  'MX/quintana-roo/playa-del-carmen': {group: 'playa', region: caribbean},
  'MX/quintana-roo/cancun-riviera-maya': {group: 'playa', region: caribbean},
  'MX/quintana-roo/riviera-maya': {group: 'playa', region: caribbean},
  'MX/baja-california-sur/los-cabos': {group: 'playa'},
  'MX/sinaloa/mazatlan': {group: 'playa', region: pacific},
  'MX/nayarit/nuevo-vallarta': {group: 'playa', region: banderasBay, hotels: ['Hoteles en Riviera Nayarit', 'Hotels in Riviera Nayarit']},
  'MX/jalisco/puerto-vallarta': {group: 'playa', region: banderasBay},
  'MX/guanajuato/leon-de-los-aldama': {group: 'ciudades-coloniales', region: bajio},
  'MX/guanajuato/leon': {group: 'ciudades-coloniales', region: bajio},
  'MX/guanajuato/celaya': {group: 'ciudades-coloniales', region: bajio},
  'MX/guanajuato/san-miguel-de-allende': {group: 'ciudades-coloniales', region: worldHeritage},
  'MX/michoacan/morelia': {group: 'ciudades-coloniales', region: worldHeritage},
  'MX/san-luis-potosi/san-luis-potosi': {group: 'ciudades-coloniales', region: worldHeritage},
  // The published Querétaro record is linked to Chiapas in the catalog.
  'MX/chiapas/queretaro': {group: 'ciudades-coloniales', place: 'Querétaro', region: worldHeritage},
  'MX/queretaro/queretaro': {group: 'ciudades-coloniales', region: worldHeritage},
  'MX/queretaro/santiago-de-queretaro': {group: 'ciudades-coloniales', region: worldHeritage},
  'CO/bolivar/cartagena': {region: caribbean},
  'CO/bolivar/cartagena-de-indias': {region: caribbean},
  'CO/san-andres-y-providencia/san-andres': {region: caribbean},
  'CO/quindio-department/quimbaya': {region: coffeeRegion, hotels: ['Hoteles en el Eje Cafetero', 'Hotels in the Coffee Region']},
  'JM/montego-bay': {region: caribbean},
  'DO/punta-cana': {region: caribbean},
};

export function destinationDetailHeading(record: DestinationHeadingRecord | null) {
  const division = record?.division;
  const country = division?.pais;
  if (!record || !division || !country) {
    return {international: false, place: '', category: record?.tipo?.slug, region: undefined, hotels: undefined};
  }

  const international = country.iso2 !== 'MX';
  const copy = headingCopy[`${country.iso2}/${division.slug}/${record.slug}`]
    ?? headingCopy[`${country.iso2}/${record.slug}`];
  const place = copy?.place ?? (international ? country.nombre : division.nombre);
  const region: Label | undefined = copy ? copy.region : country.region ? [country.region.nombre] : undefined;
  return {
    international,
    place,
    region,
    category: record.tipo?.slug ?? copy?.group,
    hotels: copy?.hotels,
  };
}
