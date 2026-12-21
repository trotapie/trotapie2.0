import {Component, ElementRef, inject, Input} from '@angular/core';
import {richTextTemplate} from '../../utils/rich-text';

export {copyPlainText} from '../../../../../supabase/functions/_shared/quote-copy';

// Plain strings (including legacy copy that contains angle brackets) are always text nodes.
@Component({selector:'tp-copy, [tpCopy]', template:'',styles:':host{overflow-wrap:anywhere}'})
export class CopyContent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  @Input() set tpCopy(value: string | null | undefined) {
    const host = this.host;
    const source = value ?? '';
    if (!source.includes('<tp-copy>')) {
      host.textContent = source;
      return;
    }
    const doc = host.ownerDocument;
    const result = doc.createDocumentFragment();
    source.split(/<tp-copy>([\s\S]*?)<\/tp-copy>/g).forEach((part,index) => {
      if (!(index % 2)) { result.append(part); return; }
      const {content} = richTextTemplate(doc, part, true);
      if (host.closest('a,button,[tpEditableText]')) {
        content.querySelectorAll('a').forEach(link => link.replaceWith(...link.childNodes));
      }
      const first = content.firstElementChild;
      if (first?.localName === 'p' && !first.className && content.childNodes.length === 1) {
        first.replaceWith(...first.childNodes);
      }
      const wrapper = doc.createElement('span');
      wrapper.className = 'tp-rich-text tp-copy-content';
      wrapper.append(content);
      result.append(wrapper);
    });
    host.replaceChildren(result);
  }
}
