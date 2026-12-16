import {Component, computed, inject, input, OnInit, output, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DestinationZonesService, type Zone, type ZoneHotel} from '../../../data/queries/destination-zones.service';
import {TpMultiselectComponent} from '../tp-multiselect/tp-multiselect.component';
import {Button} from '../button/button';
import {CustomSwitchComponent} from '../custom-switch/custom-switch.component';
import {Dialog} from '../dialog/dialog';
import {Field} from '../field/field';

@Component({
  selector: 'tp-zone-dialog',
  imports: [FormsModule, Button, Dialog, Field, CustomSwitchComponent, TpMultiselectComponent],
  template: `
    <tp-dialog [open]="true" [busy]="busy()" [eyebrow]="destinationName()"
      [title]="zone() ? 'Editar zona' : 'Agregar zona'" (closed)="close()">
      <form (ngSubmit)="save()">
        <tp-field label="Nombre de la zona" forId="zone-name">
          <input id="zone-name" name="nombre" required [(ngModel)]="name" [disabled]="busy()"/>
        </tp-field>
        @if (!quick()) {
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
              <small>Un hotel puede pertenecer a varias zonas.</small>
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
          <button tpButton type="submit" variant="primary" icon="check" [busy]="busy()" [disabled]="!name.trim() || loading() || failed()">Guardar zona</button>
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
    </tp-dialog>`,
  styles: `
    form,.hotels {display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
    .hotels{gap:8px} small{color:var(--muted)}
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
  zone = input<Zone>();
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
  selectedHotels = computed(() => {
    const ids = new Set(this.selected());
    return this.options().filter(option => ids.has(option.value));
  });
  options = computed(() => this.hotels().map(hotel => ({
    value: hotel.id,
    label: hotel.nombre + (hotel.activo ? '' : ' (inactivo)'),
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
    if (this.busy() || this.loading() || this.failed() || !this.name.trim()) return;
    const changes = this.changes();
    if (!this.active() && changes.some(change => change.asociar)) {
      this.error.set('Activa la zona para guardar los nuevos hoteles seleccionados.');
      return;
    }
    this.busy.set(true);
    try {
      this.saved.emit(await this.service.save(this.destination(), this.zone()?.id, this.name, this.active(), changes));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo guardar la zona.');
    } finally {
      this.busy.set(false);
    }
  }
}
