export const HOME_COPY = {
  principal: {
    antetitulo: 'Viajar se siente diferente con Trotapie',
    titulo: 'Hay lugares que se quedan contigo.',
    descripcion: 'Encuentra tu próxima escapada entre playas, ciudades y experiencias que merecen vivirse. Nosotros te ayudamos a llegar.',
    boton: 'Encuentra tu próximo viaje',
    cotizar: 'Cotizar',
    nota: 'Destinos para cada forma de viajar.',
  },
  carrusel: {
    titulo: 'Un destino. Mil recuerdos.',
  },
  destinos: {
    antetitulo: 'Escapadas que inspiran',
    titulo: 'Tu próximo destino',
    descripcion: 'Elige un lugar. Lo demás lo planeamos contigo.',
    enlace: 'Descubrir destino',
  },
  filtros: {
    experiencia: 'Selecciona experiencia',
    mexico: 'México',
    mundo: 'El mundo',
  },
} as const;

export const homeAllowsEmptyCopy = (group: string, key: string) =>
  group === 'principal' && (key === 'antetitulo' || key === 'descripcion');
