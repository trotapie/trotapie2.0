import {afterNextRender, Component, computed, Directive, ElementRef, inject, Injectable, Injector, input, output, signal, viewChild} from '@angular/core';
import {IconEditor} from './icon-editor';
import {Button} from '../button/button';
import {Dialog} from '../dialog/dialog';
import {RichTextEditor} from '../rich-text-editor/rich-text-editor';
import {CopyContent, copyPlainText} from './copy-content';
import {COPY_LIMIT, parseCopyIcon, validCopyText} from '../../../../../supabase/functions/_shared/quote-copy';
import {richTextTemplate} from '../../utils/rich-text';

@Injectable()
export class TextEditorSession {
  readonly active = signal<EditableText|null>(null);
  readonly draft = signal('');
}

@Directive({
  selector:'[tpEditableText]', exportAs:'tpEditableText',
  host:{'(click)':'edit($event)', 'aria-haspopup':'dialog'},
})
export class EditableText {
  private readonly injector = inject(Injector);
  private scrollTop = 0;
  private get viewport() {
    return this.trigger.nativeElement.closest<HTMLElement>('.workspace-content');
  }
  restoreScroll() {
    const viewport = this.viewport;
    if (viewport) viewport.scrollTop = this.scrollTop;
  }
  readonly trigger = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly value = input.required<string>({alias:'tpEditableText'});
  readonly compact = input(false);
  readonly iconDefault = input('');
  readonly iconTitle = input('');
  readonly applied = output<string>();
  private session = inject(TextEditorSession);
  readonly preview = computed(()=>this.session.active() === this ? this.session.draft() : this.value());
  edit(event:Event) {
    event.preventDefault();
    event.stopPropagation();
    this.scrollTop = this.viewport?.scrollTop ?? 0;
    this.session.draft.set(this.value());
    this.session.active.set(this);
    afterNextRender(()=>{
      if (this.session.active() === this) {
        const trigger = this.trigger.nativeElement;
        const center = ()=>trigger.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        center();
        const workspace = trigger.closest('tp-workspace');
        void Promise.allSettled(workspace?.getAnimations().map(a=>a.finished) ?? []).then(()=>{
          if (this.session.active() === this) center();
        });
      }
    },{injector:this.injector});
  }
}

@Component({
  selector:'tp-text-editor-panel',
  imports:[Dialog,Button,RichTextEditor,CopyContent,IconEditor],
  templateUrl:'./text-editor-panel.html',
  styles:`
    .info{font-size:.875rem;color:var(--muted);line-height:1.5;margin:0 0 18px}
    .counter{display:flex;justify-content:space-between;gap:12px;color:var(--muted);font-size:.8125rem;margin-top:12px}
    .preview{margin:24px 0 8px;border-top:1px solid var(--line);padding:20px 0;overflow-wrap:anywhere}
    .preview>div{margin-top:12px}
    [role=alert]{color:var(--danger)}
  `,
})
export class TextEditorPanel {
  readonly closing = signal(false);
  private readonly injector = inject(Injector);
  readonly session = inject(TextEditorSession);
  readonly limit = COPY_LIMIT;
  readonly count = computed(()=>copyPlainText(this.session.draft()).length);
  readonly editor = viewChild(RichTextEditor);
  readonly iconEditor = viewChild(IconEditor);
  readonly valid = computed(()=>this.session.active()?.iconDefault()
    ? !!parseCopyIcon(this.session.draft()) && !this.iconEditor()?.problem() && !this.iconEditor()?.loading()
    : validCopyText(this.session.draft()) && !this.editor()?.invalidColor() && !this.editor()?.linkOpen());
  readonly initial = computed(()=>{
    const value = this.session.active()?.value() ?? '';
    if (value.startsWith('<tp-copy>')) return value.slice(9,-10);
    return value.split(/\r\n?|\n/).map(line=>{
      const p = document.createElement('p');
      p.textContent = line;
      return p.outerHTML;
    }).join('');
  });
  update(html:string) {
    const template = richTextTemplate(document,html,true);
    const p = template.content.firstElementChild;
    const plain = !p || (p.localName === 'p' && !p.className && !p.childElementCount &&
      template.content.childNodes.length === 1 && !p.textContent.includes('<tp-copy>'));
    this.session.draft.set(plain ? template.content.textContent ?? '' : `<tp-copy>${template.innerHTML}</tp-copy>`);
  }
  close() {
    this.closing.set(true);
  }
  finishClose() {
    const field = this.session.active();
    this.session.active.set(null);
    this.closing.set(false);
    afterNextRender(()=>{
      field?.restoreScroll();
      field?.trigger.nativeElement.focus({preventScroll:true});
    },{injector:this.injector});
  }
  apply() {
    if (this.closing() || !this.valid()) return;
    this.session.active()?.applied.emit(this.session.draft().trim());
    this.close();
  }
}
