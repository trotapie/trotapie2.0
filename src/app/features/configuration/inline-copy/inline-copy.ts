import {Component, computed, input, output} from '@angular/core';
import {Button} from '../../../shared/components/button/button';
import {CopyIcon} from '../../../shared/components/text-editor-panel/copy-icon';
import {parseCopyIcon} from '../../../../../supabase/functions/_shared/quote-copy';
import {EditableText} from '../../../shared/components/text-editor-panel/text-editor-panel';
import {CopyContent, copyPlainText} from '../../../shared/components/text-editor-panel/copy-content';

@Component({
  selector:'tp-inline-copy',
  imports:[Button,EditableText,CopyContent,CopyIcon],
  templateUrl:'./inline-copy.html',
  styleUrl:'./inline-copy.scss',
})
export class InlineCopy {
  readonly value = input.required<string>();
  readonly busy = input(false);
  readonly icon = input('');
  readonly iconLabel = input<string>();
  readonly parseIcon = parseCopyIcon;
  readonly variant = input<'primary'|'secondary'|'quiet'|undefined>();
  readonly label = input('');
  readonly fieldKey = input('');
  readonly valueChanged = output<string>();
  readonly accessibleLabel = computed(()=>'Editar: '+copyPlainText(this.value() || this.label() || 'Texto opcional'));
  readonly compact = computed(()=>!/(titulo|descripcion|mensaje|nota|ayuda|seguimiento|apoyo|aviso$)/i.test(this.fieldKey()));
}
