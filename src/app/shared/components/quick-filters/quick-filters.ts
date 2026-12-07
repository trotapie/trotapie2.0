import {Component,computed,input,output,TemplateRef} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {parseSvgPathIcon} from '../../utils/svg-path-icon';
import {Button} from '../button/button';
import {SvgPathIcon} from '../svg-path-icon/svg-path-icon';

export interface QuickFilterOption {key:string;label:string;iconSvg?:string|null;}
@Component({selector:'tp-quick-filters',imports:[NgTemplateOutlet,Button,SvgPathIcon],templateUrl:'./quick-filters.html',styleUrl:'./quick-filters.scss'})
export class QuickFilters {
  title=input('Selecciona experiencia');
  titleTemplate=input<TemplateRef<unknown>|null>(null);
  options=input<QuickFilterOption[]>([]);
  selected=input('');
  changed=output<string>();
  readonly icons=computed(()=>new Map(this.options().map(option=>[option.key,parseSvgPathIcon(option.iconSvg)])));
}
