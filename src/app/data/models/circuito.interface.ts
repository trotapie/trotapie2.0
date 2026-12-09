export const CIRCUIT_SERVICES = {
  hospedaje: 'Hospedaje',
  desayunos: 'Desayunos',
  transporte: 'Transporte',
  guia_espanol: 'Guía en español',
} as const;

export type CircuitService = keyof typeof CIRCUIT_SERVICES;

export interface CircuitoPublico {
  id: number;
  nombre: string;
  descripcion: string;
  imagen_principal: string;
  duracion_dias: number;
  duracion_noches: number;
  ciudades: string[];
  salidas: string[];
  servicios: CircuitService[];
}

export interface Circuito {
  id?: number;
  nombre: string;
  descripcion: string;
  precio_total: number;
  duracion_dias: number;
  duracion_noches: number;
  activo: boolean;
  imagen_principal: string;
  salidas?: string[];
  servicios?: CircuitService[];
  created_at?: string;
  updated_at?: string;
  traducciones?: CircuitoTraduccion[];
  destinos?: CircuitoDestino[];
  hoteles?: CircuitoHotel[];
  actividades?: CircuitoActividad[];
  imagenes?: CircuitoImagen[];
}

export interface CircuitoTraduccion {
  idioma_id: number;
  nombre: string;
  descripcion: string;
}

export interface CircuitoDestino {
  id?: number;
  catalogo_destino_id: number;
  /** Compatibilidad temporal; los nuevos circuitos no lo establecen. */
  destino_id?: number | null;
  destino_nombre?: string;
  orden: number;
  dias: number;
  noches: number;
}

export interface CircuitoHotel {
  id?: number;
  hotel_id: number;
  hotel_nombre?: string;
  noche: number;
  regimen_id: number | null;
}

export interface CircuitoActividad {
  id?: number;
  actividad_id: number;
  actividad_nombre?: string;
  dia: number;
  orden: number;
}

export interface CircuitoImagen {
  id?: number;
  imagen_url: string;
  orden: number;
  activa: boolean;
}
