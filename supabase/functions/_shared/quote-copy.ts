export const QUOTE_COPY = {
  encabezado: {
    titulo: 'Nueva cotización',
    comparativa: 'Nueva comparativa',
    descripcion: 'Una propuesta clara, desde el primer detalle.',
    contexto: 'Trotapie / Cotizaciones',
  },
  pasos: {cliente: 'Cliente y viaje', destino: 'Destino y hoteles', revision: 'Revisar propuesta'},
  cliente: {
    titulo: 'Las personas detrás del viaje',
    descripcion: 'Los datos del cliente y su estancia.',
    asesor: 'Asesor', seleccionarAsesor: 'Selecciona un asesor', buscarAsesor: 'Buscar asesor',
    prefijo: 'Prefijo', sinPrefijo: 'Sin prefijo', nombre: 'Nombre completo',
    telefono: 'Teléfono', correo: 'Correo electrónico', fechas: 'Fechas del viaje',
    entrada: 'Fecha de entrada', salida: 'Fecha de salida', seleccionarFecha: 'Seleccionar',
  },
  habitaciones: {
    encabezado: 'Habitaciones y viajeros',
    seccion: '¿Quiénes viajarán?', descripcion: 'Indica la distribución y la edad de cada menor al viajar.',
    titulo: 'Habitación', adultos: 'Adultos', menores: 'Menores', edad: 'Edad del menor',
    edadAdultos: '18 años o más', edadMenores: '0 a 17 años',
    adulto: 'adulto', adultosConteo: 'adultos', menor: 'menor', menoresConteo: 'menores',
    anio: 'año', anios: 'años',
    seleccionarEdad: 'Seleccionar edad',
    recomendada: 'Distribución recomendada',
    notaRecomendada: 'Distribución ilustrativa. La categoría de habitación y su disponibilidad se confirmarán con el hotel.',
    personalizar: 'Personalizar distribución',
    requiereTipos: 'Selecciona el tipo de cada habitación para continuar.',
    ayudaPersonalizar: 'Elige cómo repartir a tus acompañantes entre habitaciones',
    usarRecomendada: 'Usar distribución recomendada',
    pendientes: 'Viajeros por asignar',
    minimoAdultos: 'Cada habitación debe tener al menos un adulto.',
    tipo: 'Tipo de habitación', seleccionar: 'Seleccionar habitación',
    camas: 'Camas (opcional)', seleccionarCamas: 'Seleccionar camas',
    requiereTipo: 'Selecciona una habitación primero', agregar: 'Agregar habitación',
    sinOpciones: 'Sin opciones disponibles',
    sinHabitaciones: 'No hay habitaciones con capacidad suficiente.',
    sinTipos: 'No hay tipos de habitación con capacidad suficiente.',
    sinCamas: 'Este tipo de habitación no tiene camas asociadas.',
  },
  destino: {
    titulo: 'Encuentra la estancia ideal', descripcion: 'Elige un destino, hotel y régimen.',
    comparativa: 'Opciones para comparar', descripcionComparativa: 'Selecciona dos o más hoteles para ofrecer alternativas.',
    destino: 'Destino', seleccionar: 'Seleccionar destino', buscar: 'Buscar destino',
    regimen: 'Régimen de alojamiento', seleccionarRegimen: 'Seleccionar régimen', precio: 'Precio de la opción (MXN)',
    sinDestino: 'Elige un destino para ver sus hoteles', ayuda: 'Tu selección se conserva mientras preparas la propuesta.',
    masHoteles: 'Ver más hoteles',
  },
  revision: {
    titulo: 'Todo listo para el siguiente paso', descripcion: 'Revisa la información antes de registrar la solicitud.',
    cliente: 'Cliente', contacto: 'Contacto', estancia: 'Estancia', distribucion: 'Distribución',
    precio: 'Precio por confirmar', notas: 'Peticiones especiales',
    ayuda: 'Comparte necesidades de accesibilidad o detalles que debamos considerar.',
  },
  resumen: {
    antetitulo: 'Tu propuesta', titulo: 'Un viaje a su medida.', comparativa: 'Más opciones. Mejores decisiones.',
    nota: 'Las cotizaciones son propuestas. Los precios se confirman con tu asesor.',
    preguntaContacto: '¿Prefieres hablarlo?', enlaceWhatsApp: 'Escríbenos por WhatsApp',
    noche: 'noche', noches: 'noches', persona: 'persona', personas: 'personas',
    habitacion: 'habitación', habitaciones: 'habitaciones', hotel: 'hotel seleccionado', hoteles: 'hoteles seleccionados',
  },
  acciones: {regresar: 'Regresar', anterior: 'Anterior', continuar: 'Continuar', guardar: 'Crear propuesta'},
  confirmacion: {
    titulo: '¡Solicitud registrada correctamente!',
    mensaje: 'Un asesor se pondrá en contacto contigo para dar seguimiento a tu cotización.',
    detalle: 'Ver cotización', listado: 'Ver listado de cotizaciones',
  },
};

export type CopyBlock = Record<string, Record<string, string>>;
export const COPY_LANGUAGES = ['en', 'fr', 'de', 'pt'] as const;
export const COPY_LIMIT = 300;
export const copyGroups = (defaults: CopyBlock) => Object.entries(defaults).map(([key, values]) => ({
  key, fields: Object.entries(values).map(([key, text]) => ({key, text})),
}));
export const COPY_GROUPS = copyGroups(QUOTE_COPY);
const byDefault = new Map(COPY_GROUPS.flatMap(group => group.fields.map(
  field => [field.text, [group.key, field.key]] as const,
)));
export function copyOverride(block: CopyBlock, fallback: string): string | undefined {
  const path = byDefault.get(fallback);
  return path ? block[path[0]]?.[path[1]] : undefined;
}

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export const validCopyText = (value: unknown, allowEmpty = false): value is string =>
  typeof value === 'string' && (allowEmpty || !!value.trim()) && value.length <= COPY_LIMIT && !/[{}]/.test(value);

// Omitted keys use the app's defaults; explicitly empty optional text overrides them.
export function cleanCopy(
  value: unknown, defaults: CopyBlock = QUOTE_COPY, allowsEmpty?: (group: string, key: string) => boolean,
): CopyBlock {
  if (!object(value)) throw new Error('El bloque de textos no es válido.');
  const result: CopyBlock = {};
  for (const [group, fields] of Object.entries(value)) {
    if (!Object.hasOwn(defaults, group) || !object(fields)) throw new Error('Hay un grupo de textos desconocido.');
    for (const [key, text] of Object.entries(fields)) {
      if (!Object.hasOwn(defaults[group], key) || !validCopyText(text, allowsEmpty?.(group, key)))
        throw new Error('Hay un texto vacío, demasiado largo o con variables.');
      (result[group] ??= {})[key] = text.trim();
    }
  }
  return result;
}

export function changedCopy(previous: CopyBlock, next: CopyBlock): CopyBlock {
  const changed: CopyBlock = {};
  for (const [group, fields] of Object.entries(next))
    for (const [key, text] of Object.entries(fields))
      if (text && previous[group]?.[key] !== text) (changed[group] ??= {})[key] = text;
  return changed;
}

// Snapshots from older versions may contain retired fields or incomplete translations.
export function readStoredCopy(value: unknown, next: CopyBlock): CopyBlock {
  const result: CopyBlock = {};
  if (!object(value)) return result;
  for (const [group, fields] of Object.entries(next)) {
    const stored = value[group];
    if (!object(stored)) continue;
    for (const [key, source] of Object.entries(fields)) {
      const text = Object.hasOwn(stored, key) ? stored[key] : undefined;
      if (validCopyText(text, source === '')) (result[group] ??= {})[key] = text.trim();
    }
  }
  return result;
}

export function mergeCopyTranslations(
  next: CopyBlock, changed: CopyBlock, previous: CopyBlock, translated: CopyBlock,
): CopyBlock {
  const result: CopyBlock = {};
  for (const [group, fields] of Object.entries(next))
    for (const key of Object.keys(fields)) {
      const source = fields[key];
      const text = source === '' ? '' : changed[group]?.[key] !== undefined ? translated[group]?.[key] : previous[group]?.[key];
      if (!validCopyText(text, source === '')) throw new Error('Google no devolvió todas las traducciones válidas.');
      (result[group] ??= {})[key] = text;
    }
  return result;
}
