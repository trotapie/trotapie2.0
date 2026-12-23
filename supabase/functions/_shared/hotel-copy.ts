export const HOTEL_COPY = {
  ficha: {
    descripcion: 'Descubre los horarios, servicios y detalles para planear tu próxima estancia.',
    cotizar: 'Solicitar cotización',
    notaCotizacion: 'Gratis y sin compromiso.',
    ubicacion: 'Ver ubicación',
  },
  informacion: {
    antetitulo: 'Todo para tu estancia',
    titulo: 'Conoce tu hotel',
    horarios: 'Horarios',
    elHotel: 'El hotel',
    amenidades: 'Amenidades',
    ubicacion: 'Ubicación',
    compartir: 'Compartir hotel',
    cotizar: 'Cotizar mi estancia',
    iconoHorarios: 'clock:20:auto',
    iconoHotel: 'quote:20:auto',
    iconoAmenidades: 'star:20:auto',
    planesAlimentos: 'Planes de alimentos',
    iconoPlanesAlimentos: 'utensils:20:auto',
  },
} as const;

// Older published snapshots can still contain the former editable eyebrow.
export const HOTEL_COPY_STORAGE = {
  ...HOTEL_COPY,
  ficha: {...HOTEL_COPY.ficha, antetitulo: 'Para vivirlo a tu manera'},
} as const;

export const hotelInheritsDestinationCopy = (group: string, key: string) =>
  group === 'ficha' && key === 'ubicacion';
