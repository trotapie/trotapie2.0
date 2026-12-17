import {
  Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input,
  model, output, signal, viewChild
} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {FullscreenOverlayContainer, Overlay, OverlayContainer} from '@angular/cdk/overlay';
import {TpSelectSearchComponent} from '../tp-select-search/tp-select-search.component';
import type * as Leaflet from 'leaflet';
import type {Vertex, ZoneHotel, ZoneSummary} from '../../../data/queries/destination-zones.service';
import {hotelPoint,parseMapPoint} from '../../utils/location';
import {Button} from '../button/button';
import {Icon} from '../icon/icon';
import {MapStyleService} from '../location-map/services/map-style.service';
import {MapStage} from '../location-map/map-stage';
import {areaMeters, validContour} from './geometry';

function label(text: string) {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
}

function vertex(point: Leaflet.LatLng): Vertex {
  return [point.lat, point.wrap().lng];
}

@Component({
  selector: 'tp-zone-map',
  imports: [Button, Icon, FormsModule, TpSelectSearchComponent, MapStage],
  providers: [Overlay, {provide: OverlayContainer, useClass: FullscreenOverlayContainer}],
  templateUrl: './zone-map.html',
  styleUrl: './zone-map.scss'
})
export class ZoneMap {
  zones = input.required<ZoneSummary[]>();
  hotels = input.required<ZoneHotel[]>();
  location = input('');
  editor = input(false);
  picker = input(false);
  marker = input<Vertex|null>(null);
  picked = output<Vertex>();
  current = input<number>();
  color = input('#00866b');
  points = model<Vertex[]>([]);
  edit = output<ZoneSummary>();
  drawing = signal(false);
  valid = computed(() => validContour(this.points()));
  hidden = signal(new Set<number>());
  selected = signal<ZoneSummary | null>(null);
  options = computed(() => [
    {value: 'all', label: 'Todas las zonas'},
    ...this.zones().filter(z=>!this.picker() || z.contorno).map(zone => ({
      value: zone.id, label: zone.nombre + (zone.contorno ? '' : ' · Sin delimitar')
    }))
  ]);
  private dragging = signal<Vertex[] | null>(null);
  area = computed(() => {
    const points = this.dragging() ?? this.selected()?.contorno ?? this.points();
    if (points.length < 3 || !validContour(points)) return '—';
    const meters = areaMeters(points);
    return meters < 10000
      ? meters.toLocaleString('es-MX', {maximumFractionDigits: 1}) + ' m²'
      : (meters / 1e6).toLocaleString('es-MX', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' km²';
  });
  private stage = viewChild.required(MapStage);
  error = signal('');
  history: {points: Vertex[]; drawing: boolean}[] = [];
  private canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private styles = inject(MapStyleService);
  private destroy = inject(DestroyRef);
  private map?: Leaflet.Map;
  private layers?: Leaflet.LayerGroup;
  private library = signal<typeof Leaflet | null>(null);
  private visible = computed(() => this.zones().filter(z => z.id !== this.current() && !this.hidden().has(z.id)));
  private markers = computed(() => {
    const ids = new Set(this.visible().map(z => z.id));
    return this.hotels().flatMap(h => {
      if (!this.editor() && !h.zona_ids.some(id => ids.has(id))) return [];
      const point = h.latitud != null && h.longitud != null ? {lat:h.latitud,lng:h.longitud} : hotelPoint(h.ubicacion);
      return point ? [{point, name: h.nombre}] : [];
    });
  });

  constructor() {
    afterNextRender(() => void this.initialize());
    effect(() => {
      const L = this.library();
      if (!L || !this.layers) return;
      const layers = this.layers.clearLayers();
      for (const zone of this.visible()) {
        if (!zone.contorno) continue;
        const area = L.polygon(zone.contorno, {
          color: zone.color, weight: this.selected()?.id === zone.id ? 4 : 2,
          interactive: !this.editor() && !this.picker(), opacity: this.editor() ? .5 : 1,
          fillOpacity: this.editor() ? .08 : .22, dashArray: zone.activa ? undefined : '6 5'
        }).addTo(layers);
        if (this.picker()) {
          area.bindTooltip(label(zone.nombre), {permanent:true,direction:'center'});
        } else if (!this.editor()) {
          area.on('click', () => this.focusZone(zone));
          this.pin(L, layers, area, zone.color, zone);
        }
      }
      for (const {point, name} of this.markers()) {
        L.marker(point, {icon: this.stage().hotelIcon(L), title: name})
          .addTo(layers).bindTooltip(label(name), {direction:'top',offset:[0,-42]});
      }
      if (this.editor()) this.renderEditor(L, layers);
      const point = this.marker();
      if (this.picker() && point) {
        const marker = L.marker(point,{draggable:true,autoPan:true,title:'Mover hotel',
          icon:this.stage().hotelIcon(L)}).addTo(layers);
        marker.on('dragend',()=>this.picked.emit(vertex(marker.getLatLng())));
      }
    });
  }

  private async initialize() {
    try {
      const [L] = await Promise.all([import('leaflet/dist/leaflet-src.esm.js'), this.styles.load()]);
      if (this.destroy.destroyed) return;
      const el = this.canvas().nativeElement;
      const map = this.map = this.stage().createMap(L, el, !this.editor() && !this.picker());
      this.destroy.onDestroy(() => map.remove());
      this.layers = L.layerGroup().addTo(map);
      const selected = this.selected();
      if (selected) this.focusZone(selected);
      else this.center();
      this.stage().tiles(L).on('tileerror', () => this.error.set('No se pudo cargar parte del mapa. Revisa tu conexión.'))
        .on('tileload', () => this.error.set('')).addTo(map);
      map.on('click', e => {
        if (this.picker()) this.picked.emit(vertex(e.latlng));
        if (this.drawing()) this.change([...this.points(), vertex(e.latlng)], true);
      });
      this.library.set(L);
    } catch {
      this.error.set('No se pudo iniciar el mapa. Vuelve a abrir esta sección.');
    }
  }

  locate(point:Vertex) { this.map?.setView(point,16); }

  center() {
    this.selected.set(null);
    const bounds = this.visible().flatMap(z => z.contorno ?? []);
    for (const {point} of this.markers()) bounds.push([point.lat, point.lng]);
    const location = parseMapPoint(this.location());
    if (this.marker()) this.locate(this.marker()!);
    else if (this.points().length) this.map?.fitBounds(this.points(), {padding: [32,32], maxZoom: 16});
    else if (bounds.length) this.map?.fitBounds(bounds, {padding: [32,32], maxZoom: 14});
    else if (location) this.map?.setView(location, 13);
    else this.map?.setView([23.6,-102.5], 5);
  }

  focusZone(zone: ZoneSummary, scroll = false) {
    if (this.hidden().has(zone.id)) this.toggle(zone.id);
    this.selected.set(zone);
    if (scroll) this.canvas().nativeElement.scrollIntoView({block: 'center'});
    if (zone.contorno) this.map?.fitBounds(zone.contorno, {padding: [35,35], maxZoom: 17});
  }

  choose(value: string | number | null, selector: TpSelectSearchComponent) {
    const zone = this.zones().find(z => z.id === value);
    if (!zone) {
      this.hidden.set(new Set());
      this.center();
    } else if (zone.contorno) this.focusZone(zone);
    else {
      selector.writeValue(this.selected()?.id ?? 'all');
      void this.editSelected(zone);
    }
  }

  private pin(L: typeof Leaflet, layers: Leaflet.LayerGroup, polygon: Leaflet.Polygon, color: string, zone?: ZoneSummary) {
    const dot = document.createElement('div');
    dot.style.cssText = `width:26px;height:26px;box-sizing:border-box;border:2px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:radial-gradient(white 27%,${color} 30%);box-shadow:0 2px 7px #0004`;
    const pin = L.marker(polygon.getCenter(), {
      icon: L.divIcon({className: 'zone-pin', html: dot, iconSize: [26,32], iconAnchor: [13,31]}),
      interactive: !!zone, keyboard: !!zone, zIndexOffset: -1000, title: zone?.nombre ?? ''
    }).addTo(layers);
    if (zone) pin.bindTooltip(label(zone.nombre), {permanent: true, direction: 'top', offset: [0,-32]})
      .on('click', () => this.focusZone(zone));
    return pin;
  }

  toggle(id: number) {
    const hidden = new Set(this.hidden());
    if (!hidden.delete(id)) hidden.add(id);
    this.hidden.set(hidden);
    if (this.selected()?.id === id) this.selected.set(null);
  }

  async editSelected(zone: ZoneSummary) {
    if (this.stage().expanded()) await document.exitFullscreen();
    this.edit.emit(zone);
  }

  change(points: Vertex[], drawing: boolean) {
    if (points.length > 500) {
      this.error.set('El límite es de 500 puntos por zona.');
      return;
    }
    this.history.push({points: this.points(), drawing: this.drawing()});
    this.points.set(points);
    this.drawing.set(drawing || (points.length > 0 && points.length < 3));
  }

  undo() {
    const last = this.history.pop();
    if (!last) return;
    this.points.set(last.points);
    this.drawing.set(last.drawing);
  }

  private renderEditor(L: typeof Leaflet, layers: Leaflet.LayerGroup) {
    const points = this.points();
    if (!points.length) return;
    const drawing = this.drawing();
    const color = this.color();
    const options = {color, weight: 2, interactive: false};
    const outline = (points.length >= 3
      ? L.polygon(points, {...options, fillOpacity: .24, dashArray: drawing ? '6 4' : undefined})
      : L.polyline(points, options)).addTo(layers);
    const pin = outline instanceof L.Polygon && this.valid() ? this.pin(L, layers, outline, color) : null;
    points.forEach((point, i) => {
      const dot = document.createElement('div');
      const size = drawing && i === 0 ? 21 : 16;
      dot.style.cssText = `height:100%;border-radius:50%;background:white;border:2px solid ${color};box-sizing:border-box;box-shadow:0 1px 5px #0004`;
      const marker = L.marker(point, {
        draggable: true, title: drawing && !i ? 'Cerrar área' : `Quitar punto ${i+1}`,
        icon: L.divIcon({className: 'zone-vertex', html: dot, iconSize: [size,size]})
      }).addTo(layers);
      const moved = () => points.map((p,j) => i === j ? vertex(marker.getLatLng()) : p);
      marker.on('drag', () => {
          const next = moved();
          outline.setLatLngs(next);
          pin?.setLatLng(outline.getCenter());
          this.dragging.set(next);
        })
        .on('dragend', () => {
          this.dragging.set(null);
          this.change(moved(), drawing);
        })
        .on('click', () => {
          if (drawing && !i) {
            if (this.valid()) this.drawing.set(false);
          } else this.change(points.filter((_,j) => i !== j), drawing);
        });
      if (!drawing) {
        const next = points[(i+1)%points.length];
        const midpoint: Vertex = [(point[0]+next[0])/2, (point[1]+next[1])/2];
        L.circleMarker(midpoint, {color, radius: 6, weight: 2, fillOpacity: 1, fillColor: '#fff'})
          .addTo(layers).bindTooltip('Añadir punto')
          .on('click', () => this.change([...points.slice(0,i+1), midpoint, ...points.slice(i+1)], false));
      }
    });
  }
}
