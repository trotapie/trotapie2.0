import {Component, computed, inject, input, output, resource, signal} from '@angular/core';
import {DestinationZonesService, type Zone, type ZoneDraft} from '../../../data/queries/destination-zones.service';
import {Dialog} from '../dialog/dialog';
import {Button} from '../button/button';

@Component({
  imports: [Dialog,Button],
  selector: 'tp-zone-review',
  styles: `
    p,details{font-size:14px;line-height:1.55}
    details{border-top:1px solid var(--line);padding:12px 0}
    summary{cursor:pointer;font-weight:600}
    li{padding:4px;overflow-wrap:anywhere}
    .add{color:var(--brand)}.remove{color:var(--danger)}
  `,
  template: `
    <tp-dialog [open]="true" [busy]="busy()" [fixedChrome]="true" [eyebrow]="draft()?.nombre || name()"
      title="Cambios en la asignación de hoteles" (closed)="cancelled.emit()">
      @if (preview.isLoading()) {
        <p role="status">Comprobando ubicaciones…</p>
      } @else if (preview.error()) {
        <p role="alert">{{preview.error()?.message}}</p>
        <button tpButton (click)="preview.reload()">Reintentar</button>
      } @else if (preview.hasValue()) {
        @let plan = preview.value();
        <p>Se conservarán {{plan.conservadas}} asociaciones. Se respetarán las asignaciones y exclusiones manuales.</p>
        @for (group of groups();track group.title) {
          <details [open]="group.rows.length>0">
            <summary [class]="group.style">{{group.title}} ({{group.rows.length}})</summary>
            <ul>@for (row of group.rows;track $index) {
              <li>{{row.nombre}} @if (!draft()) { · {{row.zona}} }</li>
            }</ul>
          </details>
        }
        @if (plan.recuperados.length) {
          <details><summary>Coordenadas que se guardarán desde enlaces existentes ({{plan.recuperados.length}})</summary>
            <ul>@for (h of plan.recuperados;track $index) {<li>{{h.nombre}}</li>}</ul></details>
        }
        @if (plan.pendientes.length) {
          <details><summary>Sin ubicación precisa ({{plan.pendientes.length}})</summary>
            <p>Confirma el marcador en la pestaña Ubicación de cada hotel.</p>
            <ul>@for (h of plan.pendientes;track $index) {<li>{{h}}</li>}</ul></details>
        }
      }
      @if (error()) {<p role="alert">{{error()}}</p>}
      <div class="dialog-actions">
        <button tpButton [disabled]="busy()" (click)="cancelled.emit()">Cancelar</button>
        <button tpButton variant="primary" [busy]="busy()" [disabled]="!preview.hasValue()" (click)="confirm()">Confirmar cambios</button>
      </div>
    </tp-dialog>`,
})
export class ZoneReview {
  private service=inject(DestinationZonesService);
  destination=input.required<number>();
  name=input('');
  draft=input<ZoneDraft|null>(null);
  saved=output<Zone>();
  cancelled=output<void>();
  busy=signal(false);
  error=signal('');
  preview=resource({
    params:()=>({id:this.destination(),draft:this.draft()}),
    loader:({params})=>this.service.review(params.id,params.draft)
  });
  groups=computed(()=>{
    const rows=this.preview.value()?.cambios??[];
    return [
      {title:'Asociaciones que se agregarán',style:'add',rows:rows.filter(r=>r.asociar)},
      {title:'Asociaciones que se quitarán',style:'remove',rows:rows.filter(r=>!r.asociar)}
    ];
  });
  async confirm(){
    if(this.busy()||!this.preview.hasValue())return;
    this.busy.set(true);
    try{
      this.saved.emit(await this.service.review(this.destination(),this.draft(),this.preview.value().firma));
    }catch(e){this.error.set(e instanceof Error?e.message:'No se pudieron guardar los cambios.');}
    finally{this.busy.set(false);}
  }
}
