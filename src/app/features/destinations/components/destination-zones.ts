import {Component, inject, input, OnInit, signal} from '@angular/core';
import {DestinationZonesService, type ZoneSummary} from '../../../data/queries/destination-zones.service';
import {Button} from '../../../shared/components/button/button';
import {Dialog} from '../../../shared/components/dialog/dialog';
import {State} from '../../../shared/components/state/state';
import {ZoneDialog} from '../../../shared/components/zone-dialog/zone-dialog';
import {TpToastService} from '../../../shared/services/tp-toast.service';

@Component({
  selector: 'tp-destination-zones',
  imports: [Button, Dialog, State, ZoneDialog],
  template: `
    <div class="panel-heading">
      <div><h2>Zonas de {{name()}}</h2><p>Las zonas se comparten entre idiomas. Solo se muestran al público si están activas y tienen hoteles activos.</p></div>
      <button tpButton icon="plus" [disabled]="busy()" (click)="editing.set(null)">Agregar zona</button>
    </div>
    @if (failed()) {
      <div role="alert">No se pudieron cargar las zonas. <button tpButton (click)="load()">Reintentar</button></div>
    } @else if (busy()) {
      <tp-state mode="loading"/>
    } @else {
      @for (zone of zones(); track zone.id) {
        <div class="zone">
          <div><strong>{{zone.nombre}}</strong>
            <small>{{zone.hoteles}} {{zone.hoteles === 1 ? 'hotel asociado' : 'hoteles asociados'}}</small>
          </div>
          <span [class.active]="zone.activa">{{zone.activa ? 'Activa' : 'Inactiva'}}</span>
          <div class="actions">
            <button tpButton icon="edit" [attr.aria-label]="'Editar '+zone.nombre" (click)="editing.set(zone)">Editar</button>
            <button tpButton icon="trash" variant="icon"
              title="Eliminar zona"
              [attr.aria-label]="'Eliminar '+zone.nombre" (click)="deleting.set(zone)"></button>
          </div>
        </div>
      } @empty {
        <tp-state title="Aún no hay zonas" message="Agrega una zona para poder seleccionarla al editar los hoteles de este destino."/>
      }
    }
    @if (deleting(); as zone) {
      <tp-dialog [open]="true" [busy]="busy()" [eyebrow]="name()" title="Eliminar zona" (closed)="deleting.set(null)">
        <p>¿Eliminar la zona <strong>{{zone.nombre}}</strong> de {{name()}}?</p>
        @if (zone.hoteles === 1) {
          <p>Se quitará el vínculo con el hotel asociado. El hotel conservará sus otras zonas.</p>
        } @else if (zone.hoteles > 1) {
          <p>Se quitarán los vínculos con los {{zone.hoteles}} hoteles asociados. Los hoteles conservarán sus otras zonas.</p>
        }
        <div class="dialog-actions">
          <button tpButton [disabled]="busy()" (click)="deleting.set(null)">Cancelar</button>
          <button tpButton icon="trash" variant="danger" [busy]="busy()" (click)="remove(zone)">Eliminar zona</button>
        </div>
      </tp-dialog>
    }
    @if (editing() !== undefined) {
      <tp-zone-dialog [destination]="destination()" [destinationName]="name()" [zone]="editing() ?? undefined"
        (cancelled)="editing.set(undefined)" (saved)="saved()"/>
    }`,
  styles: `
    .panel-heading,.zone,.actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    .panel-heading>div,.zone>div:first-child{flex:1 1 200px;overflow-wrap:anywhere}
    .zone{padding:16px 0;border-top:1px solid var(--line);font-size:14px}
    small{display:block;margin-top:5px;color:var(--muted)}
    span{color:var(--muted);font-size:13px;min-width:80px}
    span.active{color:var(--brand)}
    .actions{margin-left:auto;gap:6px}
  `
})
export class DestinationZones implements OnInit {
  private service = inject(DestinationZonesService);
  private toast = inject(TpToastService);
  destination = input.required<number>();
  name = input.required<string>();
  zones = signal<ZoneSummary[]>([]);
  editing = signal<ZoneSummary | null | undefined>(undefined);
  deleting = signal<ZoneSummary | null>(null);
  busy = signal(false);
  failed = signal(false);

  ngOnInit() { void this.load(); }

  async load() {
    this.failed.set(false);
    this.busy.set(true);
    try { this.zones.set(await this.service.list(this.destination())); }
    catch { this.failed.set(true); }
    finally { this.busy.set(false); }
  }

  saved() {
    this.editing.set(undefined);
    this.toast.success('Zona guardada.');
    void this.load();
  }

  async remove(zone: ZoneSummary) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.service.remove(this.destination(), zone.id);
      this.zones.update(rows => rows.filter(item => item.id !== zone.id));
      this.toast.success('Zona eliminada.');
    } catch (error) {
      this.toast.error(error instanceof Error ? error.message : 'No se pudo eliminar la zona.');
      await this.load();
    } finally {
      this.deleting.set(null);
      this.busy.set(false);
    }
  }
}
