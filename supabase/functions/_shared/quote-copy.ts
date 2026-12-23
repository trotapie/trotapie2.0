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
    whatsapp: 'WhatsApp', ayudaWhatsApp: '10 dígitos, sin lada internacional.',
    whatsappInvalido: 'Ingresa un número de WhatsApp de 10 dígitos.',
    asesorOpcional: '¿Ya te atiende un asesor?', sinAsesor: 'Sin asesor (opcional)',
    sinAsesores: 'No hay asesores disponibles', errorAsesores: 'No pudimos cargar los asesores',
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
    editarDetalles: 'Editar detalles',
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
    aceptaPrivacidad: 'Aceptas el', avisoPrivacidad: 'Aviso de privacidad',
  },
  resumen: {
    antetitulo: 'Tu propuesta', titulo: 'Un viaje a su medida.', comparativa: 'Más opciones. Mejores decisiones.',
    nota: 'Las cotizaciones son propuestas. Los precios se confirman con tu asesor.',
    preguntaContacto: '¿Prefieres hablarlo?', enlaceWhatsApp: 'Escríbenos por WhatsApp',
    noche: 'noche', noches: 'noches', persona: 'persona', personas: 'personas',
     habitacion: 'habitación', habitaciones: 'habitaciones', hotel: 'hotel seleccionado', hoteles: 'hoteles seleccionados',
    fechasPendientes: 'Elige tus fechas', plan: 'Plan', hotelSeleccionado: 'Hotel seleccionado',
  },
  acciones: {
    regresar: 'Regresar', anterior: 'Anterior', atras: 'Atrás', continuar: 'Continuar',
    ayudaContinuar: 'Completa los campos con *', guardar: 'Crear propuesta', registrando: 'Registrando…',
  },
  confirmacion: {
    titulo: '¡Solicitud registrada correctamente!',
    mensaje: 'Un asesor se pondrá en contacto contigo para dar seguimiento a tu cotización.',
    detalle: 'Ver cotización', listado: 'Ver listado de cotizaciones',
    recibida: 'Recibimos tu solicitud.', seguimiento: 'Te escribimos por WhatsApp en horario de atención.',
    whatsapp: 'Escribir por WhatsApp', destinos: 'Ver más destinos',
  },
};

export type CopyBlock = Record<string, Record<string, string>>;
export const QUOTE_INDIVIDUAL_DEFAULTS = {
  encabezado: {
    titulo: 'Tu viaje empieza aquí',
    descripcion: 'Cuéntanos cómo quieres viajar. Te ayudaremos a encontrar tu estancia.',
  },
  acciones: {guardar: 'Enviar solicitud'},
} satisfies CopyBlock;
export const QUOTE_SUMMARY_TRAVELERS: Record<string, string> = {
  adulto: 'adulto', adultos: 'adultos', menor: 'menor', menores: 'menores',
};
export const QUOTE_SUMMARY_GROUPS = ['resumenCliente', 'resumenDestino', 'resumenRevision'] as const;
export const QUOTE_SUMMARY_COLORS = ['fondo', 'colorAntetitulo', 'colorTitulo'] as const;
const summaryFields = Object.fromEntries(
  [...Object.keys(QUOTE_COPY.resumen).filter(key => key !== 'comparativa'),
    ...Object.keys(QUOTE_SUMMARY_TRAVELERS), ...QUOTE_SUMMARY_COLORS]
    .map(key => [key, (QUOTE_COPY.resumen as Record<string,string>)[key] ?? QUOTE_SUMMARY_TRAVELERS[key] ?? '']),
);
export const QUOTE_COPY_STORAGE: CopyBlock = {
  ...QUOTE_COPY,
  ...Object.fromEntries(QUOTE_SUMMARY_GROUPS.map(group => [group, summaryFields])),
};
export const summaryGroup = (step: number) => QUOTE_SUMMARY_GROUPS[step] ?? QUOTE_SUMMARY_GROUPS[0];
export const isSummaryGroup = (group: string) => QUOTE_SUMMARY_GROUPS.some(key => key === group);
export const isSummaryColor = (group: string, key: string) =>
  isSummaryGroup(group) && QUOTE_SUMMARY_COLORS.some(color => color === key);
export const validSummaryColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[\da-f]{6}$/i.test(value.trim());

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
// Only explicitly wrapped values are formatted. Existing plain text remains literal.
export function copyPlainText(value: string): string {
  return value.replace(/<tp-copy>([\s\S]*?)<\/tp-copy>/g, (_, html: string) =>
    html.replace(/<\/(?:p|h4|h5)>|<br>/g, '\n').replace(/<[^>]*>/g, '').trim()
      .replaceAll('&nbsp;', ' ').replaceAll('&lt;', '<').replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
}
export const validCopyText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 8192 && !/[{}]/.test(value) &&
  copyPlainText(value).length <= COPY_LIMIT;

// Translate visible fragments only. Keep markup, links and style attributes local.
export function copyTranslationBatch(changed: CopyBlock) {
  const texts: CopyBlock = {};
  const fragments: Record<string,string> = {};
  const templates = new Map<string,string[]>();
  for (const [group, fields] of Object.entries(changed)) {
    for (const [key, value] of Object.entries(fields)) {
      if (!value.startsWith('<tp-copy>')) {
        (texts[group] ??= {})[key] = value;
        continue;
      }
      const parts = value.split(/(<[^>]*>)/g);
      for (let i = 0; i < parts.length; i += 2) {
        if (!parts[i].trim()) continue;
        const id = `${group}_${key}_${i}`;
        fragments[id] = copyPlainText(`<tp-copy>${parts[i]}</tp-copy>`);
        parts[i] = parts[i].replace(/\S[\s\S]*\S|\S/, id);
      }
      templates.set(`${group}.${key}`, parts);
    }
  }
  if (templates.size) texts.fragmentos = fragments;
  return {texts, restore(result: CopyBlock) {
    if (!templates.size) return result;
    const {fragmentos, ...restored} = result;
    for (const [path, parts] of templates) {
      const [group,key] = path.split('.');
      (restored[group] ??= {})[key] = parts.map((part,i) => {
        if (i % 2 || !part.trim()) return part;
        const text = fragmentos?.[part.trim()];
        if (typeof text !== 'string' || !text.trim()) throw new Error('Traducción incompleta.');
        return part.replace(part.trim(), () => text.trim().replaceAll('&','&amp;')
          .replaceAll('<','&lt;').replaceAll('>','&gt;'));
      }).join('');
    }
    return restored;
  }};
}
// Persist only drawing data. Never store or inject user-provided XML.
export interface CopyDrawing {
  viewBox:string;
  paths:Array<{
    d:string; fill:string; stroke:string; fillRule:string|null;
    strokeWidth:string|null; lineCap:string|null; lineJoin:string|null;
  }>;
}
function validDrawing(value:unknown): value is CopyDrawing {
  if (!object(value) || Object.keys(value).length!==2 || typeof value.viewBox!=='string' ||
      !Array.isArray(value.paths) || !value.paths.length || value.paths.length>32) return false;
  const box=value.viewBox.split(' ').map(Number);
  if(box.length!==4 || !box.every(Number.isFinite) || box[2]<=0 || box[3]<=0 || box.join(' ')!==value.viewBox) return false;
  const paint=(color:unknown)=>typeof color==='string' && /^(?:#[\da-f]{3,8}|[a-z]+)$/i.test(color);
  return value.paths.every(path=>object(path) && Object.keys(path).length===7 &&
    typeof path.d==='string' && /^[Mm][\dMmZzLlHhVvCcSsQqTtAaEe.,+\s-]+$/.test(path.d) &&
    paint(path.fill) && paint(path.stroke) &&
    (path.strokeWidth===null || typeof path.strokeWidth==='string' && /^\d*\.?\d+$/.test(path.strokeWidth)) &&
    [null,'evenodd','nonzero'].some(v=>v===path.fillRule) &&
    [null,'butt','round','square'].some(v=>v===path.lineCap) &&
    [null,'miter','round','bevel'].some(v=>v===path.lineJoin));
}
export function parseCopyIcon(value: unknown) {
  if (typeof value !== 'string' || value.length>20000) return null;
  const match = /^([a-z-]+):(1[6-9]|2\d|3[0-2]):(auto|#[0-9a-fA-F]{6})(?::(.+))?$/.exec(value);
  if (!match) return null;
  const [,name,size,color,data]=match;
  if(name==='svg'){
    try {
      const drawing:unknown=JSON.parse(data);
      return validDrawing(drawing) ? {name,size:Number(size),color,drawing} : null;
    } catch {return null;}
  }
  // Keep existing saved selections readable after removing the picker.
  if(data || !/^(clock|quote|star|hotel|calendar|info|utensils|bell|suitcase|people|pin|map|globe|home|sun|moon|heart|sparkles|check-circle|check|mail|share|link|lock|eye|grid|list-bullet|list-numbered|settings|search)$/.test(name)) return null;
  return {name,size:Number(size),color,drawing:null};
}
const isCopyIcon = (group:string,key:string) => group === 'informacion' &&
  ['iconoHorarios','iconoHotel','iconoAmenidades','iconoPlanesAlimentos'].includes(key);
export const isCopyStyle = (group:string,key:string) => isSummaryColor(group,key) || isCopyIcon(group,key);

export const validCopyField = (group: string, key: string, value: unknown, allowEmpty = true): value is string =>
  isCopyIcon(group,key) ? !!parseCopyIcon(value) : isSummaryColor(group, key)
    ? typeof value === 'string' && (!value.trim() || validSummaryColor(value))
    : validCopyText(value) && (allowEmpty || !!value.trim());

// Omitted keys use the app's defaults; explicitly empty optional text overrides them.
export function cleanCopy(
  value: unknown, defaults: CopyBlock = QUOTE_COPY_STORAGE,
): CopyBlock {
  if (!object(value)) throw new Error('El bloque de textos no es válido.');
  const result: CopyBlock = {};
  for (const [group, fields] of Object.entries(value)) {
    if (!Object.hasOwn(defaults, group) || !object(fields)) throw new Error('Hay un grupo de textos desconocido.');
    for (const [key, text] of Object.entries(fields)) {
      if (!Object.hasOwn(defaults[group], key) || !validCopyField(group, key, text))
        throw new Error('Hay un campo desconocido, demasiado largo o con formato no válido.');
      if (isSummaryColor(group, key) && !text.trim()) continue;
      (result[group] ??= {})[key] = text.trim();
    }
  }
  return result;
}

export function changedCopy(previous: CopyBlock, next: CopyBlock): CopyBlock {
  const changed: CopyBlock = {};
  for (const [group, fields] of Object.entries(next))
    for (const [key, text] of Object.entries(fields))
      if (text && !isCopyStyle(group, key) && previous[group]?.[key] !== text) (changed[group] ??= {})[key] = text;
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
      if (validCopyField(group, key, text, source === '')) (result[group] ??= {})[key] = text.trim();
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
      const text = source === '' || isCopyStyle(group, key) ? source
        : changed[group]?.[key] !== undefined ? translated[group]?.[key] : previous[group]?.[key];
      if (!validCopyField(group, key, text, source === '')) throw new Error('Google no devolvió todas las traducciones válidas.');
      (result[group] ??= {})[key] = text;
    }
  return result;
}
