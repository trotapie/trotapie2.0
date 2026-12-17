import {Component, ViewEncapsulation, computed, inject, input, output} from '@angular/core';
import {DomSanitizer} from '@angular/platform-browser';
import type {EmpleadoFirma} from '../../../data/queries/cotizaciones.service';
import {gmailSignature} from './gmail-signature';
import {signatureDesigns, type SignatureDesign} from './signature-designs';

@Component({
  selector:'tp-signature-picker',
  // Las tablas del correo no deben heredar estilos del catálogo.
  encapsulation:ViewEncapsulation.ShadowDom,
  styleUrl:'./signature-picker.scss',
  template:`
    <div class="options" role="group" aria-label="Diseño de la firma">
      @for(option of designs;track option.id){
        <button type="button" [attr.aria-pressed]="design()===option.id" [disabled]="busy()" (click)="selected.emit(option.id)">{{option.label}}</button>
      }
    </div>
    <div class="viewport"><div class="preview" [innerHTML]="preview()"></div></div>
    <div role="status" aria-live="polite">
      @if(copied()){
        <div class="instructions">
          <strong>Firma copiada</strong>
          <p>Copia la firma y pégala en Gmail → Configuración → Ver todos los ajustes → General → Firma. Guarda los cambios al final de la página.</p>
        </div>
      }
    </div>
  `,
})
export class SignaturePicker {
  readonly employee=input.required<EmpleadoFirma>();
  readonly design=input.required<SignatureDesign>();
  readonly busy=input(false);
  readonly copied=input(false);
  readonly selected=output<SignatureDesign>();
  readonly designs=signatureDesigns;
  private readonly sanitizer=inject(DomSanitizer);
  readonly preview=computed(()=>{
    // Solo se aceptan plantillas locales que escapan todos los campos del empleado.
    const {html}=gmailSignature(this.employee(),this.design(),true);
    return this.sanitizer.bypassSecurityTrustHtml(html);
  });
}
