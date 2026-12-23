import {Component, computed, input, model, OnInit, signal} from '@angular/core';
import {parseCopyIcon} from '../../../../../supabase/functions/_shared/quote-copy';
import {drawingMarkup,importCopySvg} from '../../utils/copy-svg';
import {CopyIcon} from './copy-icon';
import {Icon} from '../icon/icon';
import {Button} from '../button/button';

@Component({
  selector:'tp-icon-editor',
  imports:[Icon,Button,CopyIcon],
  templateUrl:'./icon-editor.html',
  styleUrl:'./icon-editor.scss',
})
export class IconEditor implements OnInit {
  readonly label = input.required<string>();
  readonly original = input.required<string>();
  readonly value = model.required<string>();
  readonly markup = signal('');
  readonly problem = signal('');
  readonly loading = signal(false);
  readonly style = computed(()=>parseCopyIcon(this.value()) ?? parseCopyIcon(this.original()));
  readonly colors = ['#202621','#00785c','#2273b7','#7646ad','#bb3658','#c46519','#ffffff'];

  ngOnInit() {
    const drawing=this.style()?.drawing;
    if(drawing) this.markup.set(drawingMarkup(drawing));
  }
  change(patch: {size?:number;color?:string}) {
    const current=this.style();
    if(!current) return;
    const {name,size,color,drawing} = {...current,...patch};
    const next = `${name}:${size}:${color}${drawing ? ':'+JSON.stringify(drawing) : ''}`;
    if(parseCopyIcon(next)) this.value.set(next);
  }
  update(source:string) {
    this.markup.set(source);
    const drawing=importCopySvg(source);
    const next=`svg:${this.style()?.size}:auto:${JSON.stringify(drawing)}`;
    if(!drawing || !parseCopyIcon(next)){
      this.problem.set('Revisa el código SVG. Usa un viewBox y hasta 32 trazados o formas simples, sin scripts, estilos ni enlaces.');
      return;
    }
    this.problem.set('');
    this.value.set(next);
  }
  async load(input:HTMLInputElement) {
    const file=input.files?.[0];
    input.value='';
    if(!file) return;
    if(!/\.svg$/i.test(file.name) || file.size>20000){
      this.problem.set('Elige un archivo .svg de hasta 20 kB.');
      return;
    }
    this.loading.set(true);
    try {this.update(await file.text());}
    catch {this.problem.set('No se pudo leer el archivo SVG.');}
    finally {this.loading.set(false);}
  }
  reset() {
    this.markup.set('');
    this.problem.set('');
    this.value.set(this.original());
  }
}
