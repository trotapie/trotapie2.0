import {Component, ElementRef, ViewEncapsulation, inject, input, output, signal, viewChild} from '@angular/core';
import type * as Leaflet from 'leaflet';
import {LanguageService} from '../../../core/services/language.service';
import {Button} from '../button/button';

@Component({
  selector: 'tp-map-stage',
  imports: [Button],
  templateUrl: './map-stage.html',
  styleUrl: './map-stage.scss',
  encapsulation: ViewEncapsulation.None,
  host: {'(document:fullscreenchange)': 'syncFullscreen()'},
})
export class MapStage {
  panel = input<HTMLElement>();
  hasPoint = input(true);
  center = output<void>();
  expanded = signal(false);
  level = signal(13);
  failed = signal(false);
  private host = inject(ElementRef<HTMLElement>);
  private language = inject(LanguageService);
  private marker = viewChild.required<ElementRef<HTMLElement>>('marker');
  map?: Leaflet.Map;

  text(es: string, en: string) {
    return this.language.translateText(es, en);
  }

  createMap(L: typeof Leaflet, canvas: HTMLElement, doubleClickZoom = true) {
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map = this.map = L.map(canvas, {
      zoomControl: false, attributionControl: false, scrollWheelZoom: true, doubleClickZoom,
      minZoom: 3, maxZoom: 19, zoomAnimation: animate, fadeAnimation: animate,
    });
    map.on('zoomend', () => this.level.set(map.getZoom()));
    const resize = new ResizeObserver(() => map.invalidateSize({animate: false}));
    resize.observe(canvas);
    map.once('unload', () => resize.disconnect());
    return map;
  }

  tiles(L: typeof Leaflet) {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, updateWhenIdle: true, keepBuffer: 1,
    });
  }

  hotelIcon(L: typeof Leaflet) {
    return L.divIcon({
      className: 'tp-map-marker hotel-pin', iconSize: [40, 48], iconAnchor: [20, 46],
      html: this.marker().nativeElement.cloneNode(true) as HTMLElement,
    });
  }

  syncFullscreen() {
    this.expanded.set(document.fullscreenElement === (this.panel() ?? this.host.nativeElement));
  }

  async expand() {
    this.failed.set(false);
    try {
      if (this.expanded()) await document.exitFullscreen();
      else await (this.panel() ?? this.host.nativeElement).requestFullscreen();
    } catch {
      this.failed.set(true);
    }
  }
}
