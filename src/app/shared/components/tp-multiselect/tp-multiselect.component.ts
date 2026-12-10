import {PopupKeyboardDirective} from '../../directives/popup-keyboard.directive';
import {Icon} from '../icon/icon';
import {MotionDirective} from '../../directives/motion.directive';
import { CommonModule } from '@angular/common';
import { Component, ElementRef, forwardRef, inject, Input, ViewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import {LanguageService} from '../../../core/services/language.service';

export interface TpMultiselectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

@Component({
  selector: 'tp-multiselect, app-tp-multiselect',
  standalone: true,
  imports: [CommonModule, OverlayModule, Icon, MotionDirective,PopupKeyboardDirective],
  templateUrl: './tp-multiselect.component.html',
  styleUrl: './tp-multiselect.component.scss',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TpMultiselectComponent), multi: true }]
})
export class TpMultiselectComponent implements ControlValueAccessor {
  private language=inject(LanguageService);
  text(value:string){return this.language.translateText(value);}

  @Input() label = '';
  @Input() placeholder = 'Seleccionar';
  @Input() searchPlaceholder = 'Buscar opciones';
  @Input() emptyMessage = 'No hay opciones que coincidan.';
  @Input() options: TpMultiselectOption[] = [];
  @Input() required = false;
  @Input() single = false;

  @ViewChild('searchInput') private searchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('triggerButton') private triggerButton?: ElementRef<HTMLButtonElement>;

  abierto = false;
  busqueda = '';
  valoresSeleccionados: Array<string | number> = [];
  disabled = false;

  readonly posiciones: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 }
  ];

  private onChange: (value: Array<string | number>) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  get opcionesFiltradas(): TpMultiselectOption[] {
    const filtro = this.normalizarTexto(this.busqueda);
    if (!filtro) return this.options;
    return this.options.filter((option) => this.normalizarTexto(option.label).includes(filtro));
  }

  get opcionesDisponibles(): TpMultiselectOption[] {
    return this.opcionesFiltradas.filter((option) => !option.disabled);
  }

  get todasLasVisiblesSeleccionadas(): boolean {
    return this.opcionesDisponibles.length > 0 && this.opcionesDisponibles.every((option) => this.estaSeleccionada(option.value));
  }

  get textoSeleccion(): string {
    if (!this.valoresSeleccionados.length) return this.text(this.placeholder);
    if (this.valoresSeleccionados.length === 1) {
      return this.options.find((option) => this.sameValue(option.value, this.valoresSeleccionados[0]))?.label ?? this.text('1 seleccionado');
    }
    return this.language.formatText('{count} seleccionados',{count:this.valoresSeleccionados.length});
  }

  writeValue(value: Array<string | number> | null): void {
    this.valoresSeleccionados = Array.isArray(value) ? [...value] : [];
  }

  registerOnChange(fn: (value: Array<string | number>) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  abrir(): void {
    if (this.disabled) return;
    this.abierto = true;
    setTimeout(() => {
      if (this.abierto) this.searchInput?.nativeElement.focus();
    });
  }

  cerrar(): void {
    if (!this.abierto) return;
    this.abierto = false;
    this.busqueda = '';
    this.onTouched();
    this.triggerButton?.nativeElement.focus();
  }

  alternar(option: TpMultiselectOption): void {
    if (option.disabled) return;

    if (this.single) {
      this.valoresSeleccionados = [option.value];
      this.onChange([option.value]);
      this.cerrar();
      return;
    }

    const index = this.valoresSeleccionados.findIndex((value) => this.sameValue(value, option.value));
    if (index >= 0) {
      this.valoresSeleccionados = this.valoresSeleccionados.filter((_, itemIndex) => itemIndex !== index);
    } else {
      this.valoresSeleccionados = [...this.valoresSeleccionados, option.value];
    }

    this.onChange([...this.valoresSeleccionados]);
  }

  estaSeleccionada(value: string | number): boolean {
    return this.valoresSeleccionados.some((selected) => this.sameValue(selected, value));
  }

  alternarTodas(): void {
    const todosSeleccionados = this.opcionesDisponibles.length > 0 &&
      this.opcionesDisponibles.every((option) => this.estaSeleccionada(option.value));

    if (todosSeleccionados) {
      const visibles = new Set(this.opcionesDisponibles.map((option) => String(option.value)));
      this.valoresSeleccionados = this.valoresSeleccionados.filter((value) => !visibles.has(String(value)));
    } else {
      const valores = new Set(this.valoresSeleccionados.map((value) => String(value)));
      this.opcionesDisponibles.forEach((option) => valores.add(String(option.value)));
      this.valoresSeleccionados = this.options
        .filter((option) => valores.has(String(option.value)))
        .map((option) => option.value);
    }

    this.onChange([...this.valoresSeleccionados]);
  }

  limpiar(): void {
    if (!this.valoresSeleccionados.length) return;
    this.valoresSeleccionados = [];
    this.onChange([]);
  }

  trackByValue(_: number, option: TpMultiselectOption): string | number {
    return option.value;
  }

  private sameValue(left: string | number, right: string | number): boolean {
    return String(left) === String(right);
  }

  private normalizarTexto(value: string): string {
    return value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase();
  }
}

