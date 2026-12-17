import {Component, computed, inject, input, OnInit, output, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DestinationZonesService, type Zone, type ZoneHotel, type ZoneSummary, type Vertex} from '../../../data/queries/destination-zones.service';
import {ZoneMap} from '../zone-map/zone-map';
import {ZoneReview} from '../zone-review/zone-review';
import type {ZoneDraft} from '../../../data/queries/destination-zones.service';
import {validContour} from '../zone-map/geometry';
import {TpMultiselectComponent} from '../tp-multiselect/tp-multiselect.component';
import {Button} from '../button/button';
import {CustomSwitchComponent} from '../custom-switch/custom-switch.component';
import {Dialog} from '../dialog/dialog';
import {Field} from '../field/field';

@Component({
  selector: 'tp-zone-dialog',
  imports: [FormsModule, Button, Dialog, Field, CustomSwitchComponent, TpMultiselectComponent, ZoneMap, ZoneReview],
  template: `
    <tp-dialog [open]="true" [busy]="busy()" [eyebrow]="destinationName()" [size]="quick() ? 'regular' : 'wide'"
      [title]="zone() ? 'Editar zona' : 'Agregar zona'" (closed)="close()">
      <form (ngSubmit)="save()">
        <tp-field label="Nombre de la zona" forId="zone-name">
          <input id="zone-name" name="nombre" required [(ngModel)]="name" [disabled]="busy()"/>
        </tp-field>
        @if (!quick()) {
          <div class="palette">
            <label for="zone-color">Color de la zona</label>
            @for (tone of colors; track tone) {
              <button type="button" [style.background]="tone" [disabled]="busy()" [attr.aria-label]="'Color '+tone"
                [attr.aria-pressed]="color() === tone" (click)="color.set(tone)"></button>
            }
            <span class="color-wheel" [class.custom]="!colors.includes(color())" [style.--chosen]="color()">
              <input type="color" id="zone-color" aria-label="Personalizar color de la zona" title="Personalizar color"
                name="color" [(ngModel)]="color" [disabled]="busy()"/>
            </span>
          </div>
          <tp-zone-map [attr.inert]="busy() ? '' : null" [editor]="true" [location]="location()" [zones]="zones()"
            [current]="zone()?.id" [color]="color()" [(points)]="points" [hotels]="mappedHotels()"/>
          @if (loading()) {
            <small role="status">Cargando hoteles del destino…</small>
          } @else if (failed()) {
            <div role="alert">No se pudieron cargar los hoteles. <button tpButton type="button" (click)="loadHotels()">Reintentar</button></div>
          } @else if (hotels().length) {
            <div class="hotels">
              <div class="hotel-picker">
                <tp-multiselect name="hoteles" label="Hoteles asociados" placeholder="Seleccionar hoteles"
                  searchPlaceholder="Buscar hotel" [options]="options()" [disabled]="busy()"
                  [ngModel]="selected()" (ngModelChange)="selected.set($event)"/>
                <button tpButton type="button" variant="icon" icon="eye" title="Ver hoteles seleccionados"
                  aria-label="Ver hoteles seleccionados" aria-haspopup="dialog"
                  [disabled]="busy() || !selected().length" (click)="preview.set(true)"></button>
              </div>
              <small>Al guardar verás los cambios por ubicación. Quitar un hotel lo excluye de futuras asignaciones automáticas.</small>
              @if (removed()) {
                <small role="status">Hoteles que se quitarán de esta zona: {{removed()}}.</small>
              }
            </div>
          } @else {
            <small>Este destino aún no tiene hoteles.</small>
          }
          <tp-switch label="Activa" name="activa" [(ngModel)]="active" [disabled]="busy()"/>
          @if (!active()) { <small>La zona estará oculta al público. Actívala para asociar nuevos hoteles.</small> }
        }
        @if (error()) { <div class="error-banner" role="alert">{{error()}}</div> }
        <div class="dialog-actions">
          <button tpButton type="button" [disabled]="busy()" (click)="close()">Cancelar</button>
          <button tpButton type="submit" variant="primary" icon="check" [busy]="busy()" [disabled]="!name.trim() || loading() || failed() || invalid()">Guardar zona</button>
        </div>
      </form>
    </tp-dialog>
    <tp-dialog [open]="preview()" [eyebrow]="name.trim() || destinationName()" title="Hoteles seleccionados"
      [fixedChrome]="true" (closed)="preview.set(false)">
      <ul>
        @for (hotel of selectedHotels(); track hotel.value) {
          <li>
            <span>{{hotel.label}}</span>
            <button tpButton type="button" icon="close" variant="icon" [attr.aria-label]="'Quitar '+hotel.label"
              title="Quitar de la selección" (click)="removeHotel(hotel.value, $event, done)"></button>
          </li>
        } @empty {
          <li role="status">No hay hoteles seleccionados.</li>
        }
      </ul>
      <div #done class="dialog-actions">
        <button tpButton type="button" icon="check" (click)="preview.set(false)">Cerrar</button>
      </div>
    </tp-dialog>
    @if (review(); as draft) {
      <tp-zone-review [destination]="destination()" [draft]="draft" (cancelled)="review.set(null)" (saved)="saved.emit($event)"/>
    }`,
  styles: `
    form,.hotels {display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
    .hotels{gap:8px} small{color:var(--muted)}
    .palette{display:flex;align-items:center;flex-wrap:wrap;gap:12px;font-size:14px}
    .palette button,.color-wheel{box-sizing:border-box;width:28px;height:28px;border:1px solid var(--line);border-radius:50%;padding:0;cursor:pointer}
    .palette button[aria-pressed=true],.color-wheel.custom,.color-wheel:focus-within{outline:2px solid var(--ink,currentColor);outline-offset:3px}
    .color-wheel{position:relative;overflow:hidden;background:radial-gradient(white,transparent 68%),conic-gradient(from 90deg,red,magenta,blue,cyan,lime,yellow,red)}
    .color-wheel.custom::before{content:'';position:absolute;inset:6px;border-radius:50%;background:var(--chosen);border:1px solid white}
    .color-wheel input{position:absolute;inset:0;width:100%;height:100%;min-height:0;margin:0;padding:0;opacity:0;cursor:pointer}
    .hotel-picker{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:8px}
    .hotel-picker button{width:48px;height:48px}
    ul{list-style:none;margin:0;padding:0}
    li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0;font-size:14px}
    li+li{border-top:1px solid var(--line)}
    li span{overflow-wrap:anywhere}
    li button{flex-shrink:0}
  `
})
export class ZoneDialog implements OnInit {
  private service = inject(DestinationZonesService);
  destination = input.required<number>();
  destinationName = input('Zonas del destino');
  zone = input<ZoneSummary>();
  zones = input<ZoneSummary[]>([]);
  location = input('');
  colors = ['#00866b','#3366cc','#c56012','#864eb6','#be375c','#147f98'];
  color = signal(this.colors[0]);
  points = signal<Vertex[]>([]);
  invalid = computed(() => this.points().length > 0 && !validContour(this.points()));
  mappedHotels = computed(() => {
    const ids = new Set(this.selected());
    return this.hotels().filter(h => ids.has(h.id));
  });
  quick = input(false);
  saved = output<Zone>();
  cancelled = output<void>();
  busy = signal(false);
  error = signal('');
  name = '';
  active = signal(true);
  loading = signal(false);
  failed = signal(false);
  hotels = signal<ZoneHotel[]>([]);
  selected = signal<number[]>([]);
  preview = signal(false);
  review = signal<ZoneDraft|null>(null);
  selectedHotels = computed(() => {
    const ids = new Set(this.selected());
    return this.options().filter(option => ids.has(option.value));
  });
  options = computed(() => this.hotels().map(hotel => ({
    value: hotel.id,
    label: hotel.nombre + (hotel.activo ? '' : ' (inactivo)') +
      (hotel.automaticas?.includes(this.zone()?.id ?? -1) ? ' · Automática' : ''),
    disabled: !this.active() && !this.assigned(hotel)
  })));
  private changes = computed(() => {
    const ids = new Set(this.selected());
    return this.hotels().filter(hotel => ids.has(hotel.id) !== this.assigned(hotel))
      .map(({id}) => ({id, asociar: ids.has(id)}));
  });
  removed = computed(() => this.changes().filter(h => !h.asociar).length);

  private assigned(hotel: ZoneHotel) {
    const id = this.zone()?.id;
    return id !== undefined && hotel.zona_ids.includes(id);
  }

  ngOnInit() {
    this.points.set(this.zone()?.contorno ?? []);
    this.color.set(this.zone()?.color ?? this.colors.find(c => !this.zones().some(z => z.color === c)) ?? this.colors[0]);
    this.name = this.zone()?.nombre ?? '';
    this.active.set(this.zone()?.activa ?? true);
    if (!this.quick()) void this.loadHotels();
  }

  async loadHotels() {
    this.loading.set(true);
    this.failed.set(false);
    try {
      const hotels = await this.service.hotels(this.destination());
      this.hotels.set(hotels);
      this.selected.set(hotels.filter(hotel => this.assigned(hotel)).map(hotel => hotel.id));
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  removeHotel(id: number, event: Event, done: HTMLDivElement) {
    const row = (event.currentTarget as HTMLButtonElement).closest('li');
    const next = row?.nextElementSibling ?? row?.previousElementSibling;
    (next ?? done).querySelector('button')?.focus();
    this.selected.update(ids => ids.filter(value => value !== id));
  }

  close() {
    if (!this.busy()) this.cancelled.emit();
  }

  async save() {
    if (this.busy() || this.loading() || this.failed() || this.invalid() || !this.name.trim()) return;
    const changes = this.changes();
    if (!this.active() && changes.some(change => change.asociar)) {
      this.error.set('Activa la zona para guardar los nuevos hoteles seleccionados.');
      return;
    }
    const nombre=this.name.trim().replace(/\s+/g,' ');
    this.error.set('');
    if(!this.quick()){
      this.review.set({id:this.zone()?.id,nombre,activa:this.active(),cambios:changes,
        color:this.color(),contorno:this.points().length?this.points():null});
      return;
    }
    this.busy.set(true);
    try {
      this.saved.emit(await this.service.create(this.destination(), nombre));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo guardar la zona.');
    } finally {
      this.busy.set(false);
    }
  }
}
