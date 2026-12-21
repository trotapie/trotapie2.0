import {CopyContent} from '../text-editor-panel/copy-content';
import {Component,input,output} from '@angular/core';import {Icon} from '../icon/icon';import {Button} from '../button/button';
import {ScreenLoader} from '../screen-loader/screen-loader';
import {UiTextPipe} from '../../pipes/ui-text.pipe';
@Component({selector:'tp-state',imports: [CopyContent, UiTextPipe,ScreenLoader,Icon,Button],templateUrl: './state.html', styleUrl: './state.scss'})
export class State {mode=input('empty');title=input<string>();message=input<string|null>();retry=output<void>();}
