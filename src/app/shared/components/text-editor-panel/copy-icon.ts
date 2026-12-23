import {Component, input} from '@angular/core';
import type {parseCopyIcon} from '../../../../../supabase/functions/_shared/quote-copy';
import {Icon} from '../icon/icon';
import {SvgPathIcon} from '../svg-path-icon/svg-path-icon';

@Component({
  selector:'tp-copy-icon',
  imports:[Icon,SvgPathIcon],
  host:{'aria-hidden':'true'},
  styles:':host{display:inline-flex;flex:none;vertical-align:middle}',
  template:`
    @let icon = config();
    @let color = icon.color==='auto' ? null : icon.color;
    @if (icon.drawing; as drawing) {
      <tp-svg-path-icon [icon]="drawing" [override]="color" [style.width.px]="icon.size" [style.height.px]="icon.size"/>
    } @else {
      <tp-icon [name]="icon.name" [style.color]="color" [style.width.px]="icon.size" [style.height.px]="icon.size"/>
    }
  `,
})
export class CopyIcon {
  readonly config = input.required<NonNullable<ReturnType<typeof parseCopyIcon>>>();
}
