import {
  afterNextRender, Component, computed, DestroyRef, DOCUMENT, effect, ElementRef, inject,
  Injector, input, output, signal, viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Editor, Extension, Mark } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { EditorState } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { Icon } from '../icon/icon';
import { TpSelectSearchComponent } from '../tp-select-search/tp-select-search.component';
import type { RichTextToolbar } from '../../models/resource-definition';
import {
  copySizes, richTextAlignment, richTextAlignments, richTextEditorContent, richTextLink, type RichTextAlignment,
} from '../../utils/rich-text';

const formats = [
  { name: 'bold', label: 'Negrita', glyph: 'N', shortcut: 'B' },
  { name: 'italic', label: 'Cursiva', glyph: 'C', shortcut: 'I' },
  { name: 'underline', label: 'Subrayado', glyph: 'S', shortcut: 'U' },
  { name: 'strike', label: 'Tachado', glyph: 'T', shortcut: '' },
  { name: 'bulletList', label: 'Lista con viñetas', icon: 'list-bullet' },
  { name: 'orderedList', label: 'Lista numerada', icon: 'list-numbered' },
] as const;

type Format = typeof formats[number]['name'];

function typographyMark(name: 'color'|'size', property: string, valid: (value:string)=>boolean) {
  return Mark.create({
    name,
    addAttributes: () => ({value: {default:null, rendered:false}}),
    parseHTML: () => [{
      tag:`span[data-${name}]`,
      getAttrs: element => {
        const value = element.getAttribute(`data-${name}`) ?? '';
        return valid(value) ? {value} : false;
      },
    }],
    renderHTML: ({mark}) => ['span', {
      [`data-${name}`]:mark.attrs['value'], style:`${property}:${mark.attrs['value']}`,
    }, 0],
  });
}
const Color = typographyMark('color','color', value => /^#[a-f0-9]{6}$/i.test(value));
const Size = typographyMark('size','font-size', value => copySizes.includes(value));

const alignments = {
  left: 'Izquierda', center: 'Centro', right: 'Derecha', justify: 'Justificada',
};

// Classes survive Angular's public HTML sanitization and keep the allowed values explicit.
const ParagraphAlignment = Extension.create({
  name: 'paragraphAlignment',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        alignment: {
          default: null,
          parseHTML: richTextAlignment,
          renderHTML: ({ alignment }) => richTextAlignments.includes(alignment)
            ? { class: `tp-align-${alignment}` } : {},
        },
      },
    }];
  },
});

@Component({
  selector: 'tp-rich-text-editor',
  imports: [FormsModule, Icon, TpSelectSearchComponent],
  templateUrl: './rich-text-editor.html',
  styleUrl: './rich-text-editor.scss',
})
export class RichTextEditor {
  private static nextId = 0;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly mount = viewChild.required<ElementRef<HTMLDivElement>>('mount');
  private readonly moreButton = viewChild<ElementRef<HTMLButtonElement>>('moreButton');
  private readonly linkInput = viewChild<ElementRef<HTMLInputElement>>('linkInput');
  private readonly editor = signal<Editor | null>(null);
  private lastValue = '';

  readonly label = input.required<string>();
  readonly value = input('');
  readonly disabled = input(false);
  readonly toolbar = input<RichTextToolbar>('basic');
  readonly typography = input(false);
  readonly inline = input(false);
  readonly palette = ['#202420','#107456','#2273b7','#713d96','#b32953','#b04b17','#db9d21','#ffffff'];
  readonly color = signal('');
  readonly size = signal('');
  readonly sizes = copySizes;
  readonly invalidColor = signal(false);
  readonly hint = input('');
  readonly changed = output<string>();
  readonly labelId = `rich-text-editor-label-${RichTextEditor.nextId++}`;
  readonly formats = computed(() => this.inline() ? formats.filter(format => 'glyph' in format) : this.toolbar() === 'full' ? formats
    : formats.filter(format => format.name !== 'underline' && format.name !== 'strike'));
  readonly activeFormats = signal<string[]>([]);
  readonly ready = this.editor.asReadonly();
  readonly moreOpen = signal(false);
  readonly helpOpen = signal(false);
  readonly linkOpen = signal(false);
  readonly linkValue = signal('');
  readonly linkError = signal(false);
  readonly blockStyle = signal('paragraph');
  readonly blockStyles = [
    { value: 'paragraph', label: 'Párrafo' },
    { value: 'title', label: 'Título' },
    { value: 'subtitle', label: 'Subtítulo' },
  ];
  readonly alignment = signal<RichTextAlignment | null>(null);
  readonly alignments = richTextAlignments.map(value => ({ value, label: alignments[value] }));
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  readonly canIndent = signal(false);
  readonly canOutdent = signal(false);
  readonly unavailable = computed(() => this.disabled() || !this.ready());

  constructor() {
    afterNextRender(() => {
      this.lastValue = this.value();
      const editor = new Editor({
        element: this.mount().nativeElement,
        content: richTextEditorContent(this.document, this.lastValue, this.typography()),
        extensions: [
          StarterKit.configure({
            code: false, codeBlock: false, heading: this.inline() ? false : { levels: [4, 5] }, horizontalRule: false,
            ...(this.inline() ? {bulletList:false,orderedList:false,listItem:false,blockquote:false,listKeymap:false} as const : {}),
            link: this.inline() ? false : { openOnClick: false, autolink: false, isAllowedUri: href => !!richTextLink(href) },
            trailingNode: false,
          }),
          ParagraphAlignment,
          ...(this.typography() ? [Color, Size] : []),
        ],
        editorProps: {
          attributes: {
            class: 'tp-rich-text tp-rich-text-editor-content',
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-labelledby': this.labelId,
          },
          transformPastedHTML: html => this.normalizePastedHeadings(html),
          handleKeyDown: (_view, event) => {
            if (this.inline() || this.toolbar() !== 'full' || this.disabled() || !(event.ctrlKey || event.metaKey)
                || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return false;
            event.stopPropagation();
            this.openLink();
            return true;
          },
        },
        onTransaction: ({ editor }) => this.updateControls(editor),
        onUpdate: ({ editor }) => {
          this.lastValue = editor.getText().trim() ? editor.getHTML() : '';
          this.changed.emit(this.lastValue);
        },
      });
      this.editor.set(editor);
      this.updateControls(editor);
    });

    effect(() => {
      const editor = this.editor();
      const value = this.value();
      if (!editor || value === this.lastValue) return;
      this.lastValue = value;
      editor.commands.setContent(richTextEditorContent(this.document, value, this.typography()), { emitUpdate: false });
      // A replacement value can belong to a different record; discard the old undo history.
      const { schema, doc, plugins } = editor.state;
      editor.view.updateState(EditorState.create({ schema, doc, plugins }));
      this.updateControls(editor);
    });

    effect(() => {
      const editor = this.editor();
      const disabled = this.disabled();
      if (!editor) return;
      editor.setEditable(!disabled, false);
      editor.view.dom.setAttribute('aria-readonly', String(disabled));
      if (disabled) {
        this.moreOpen.set(false);
        this.linkOpen.set(false);
      }
    });

    effect(() => {
      const editor = this.editor();
      if (!editor) return;
      if (this.hint()) editor.view.dom.setAttribute('aria-describedby', `${this.labelId}-hint`);
      else editor.view.dom.removeAttribute('aria-describedby');
    });

    inject(DestroyRef).onDestroy(() => this.editor()?.destroy());
  }

  styleText(name:'color'|'size', value:string) {
    const editor = this.editableEditor();
    if (!editor) return;
    if (name === 'color') {
      this.invalidColor.set(!!value && !/^#[\da-f]{6}$/i.test(value));
      if (this.invalidColor()) return;
    } else if (value && !copySizes.includes(value)) return;
    const command = this.formatCommand()!;
    if (editor.state.selection.empty && !editor.isEmpty) command.selectAll();
    if (value) command.setMark(name,{value}).run();
    else command.unsetMark(name).run();
  }

  resetTypography() {
    this.invalidColor.set(false);
    this.formatCommand()?.selectAll().unsetAllMarks().clearNodes()
      .updateAttributes('paragraph',{alignment:null}).run();
  }

  toggle(format: Format): void {
    const command = this.formatCommand();
    if (!command) return;
    switch (format) {
      case 'bold': command.toggleBold().run(); break;
      case 'italic': command.toggleItalic().run(); break;
      case 'underline': command.toggleUnderline().run(); break;
      case 'strike': command.toggleStrike().run(); break;
      case 'bulletList': command.toggleBulletList().run(); break;
      case 'orderedList': command.toggleOrderedList().run(); break;
    }
  }

  setBlockStyle(value: string | number | null): void {
    const command = this.formatCommand();
    if (value === 'title') command?.setHeading({ level: 4 }).run();
    else if (value === 'subtitle') command?.setHeading({ level: 5 }).run();
    else command?.setParagraph().run();
  }

  setAlignment(value: RichTextAlignment): void {
    this.formatCommand()?.updateAttributes('paragraph', { alignment: value })
      .updateAttributes('heading', { alignment: value }).run();
  }

  toggleQuote(): void { this.formatCommand()?.toggleBlockquote().run(); }
  indent(): void { this.formatCommand()?.sinkListItem('listItem').run(); }
  outdent(): void { this.formatCommand()?.liftListItem('listItem').run(); }
  undo(): void { this.editableEditor()?.chain().focus().undo().run(); }
  redo(): void { this.editableEditor()?.chain().focus().redo().run(); }

  clearFormat(): void {
    this.formatCommand()?.unsetAllMarks().clearNodes()
      .updateAttributes('paragraph', { alignment: null }).run();
  }

  closeMore(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.moreOpen.set(false);
    this.moreButton()?.nativeElement.focus();
  }

  openLink(): void {
    const editor = this.editableEditor();
    if (!editor) return;
    this.linkValue.set(editor.getAttributes('link')['href'] ?? '');
    this.linkError.set(false);
    this.linkOpen.set(true);
    afterNextRender(() => {
      const input = this.linkInput()?.nativeElement;
      input?.focus();
      input?.select();
    }, { injector: this.injector });
  }

  applyLink(event?: Event): void {
    event?.preventDefault();
    const editor = this.editableEditor();
    if (!editor) return;
    const href = richTextLink(this.linkValue());
    if (!href) {
      this.linkError.set(true);
      this.linkInput()?.nativeElement.focus();
      return;
    }
    const command = this.formatCommand()?.extendMarkRange('link').setLink({ href });
    if (!command) return;
    if (editor.state.selection.empty && !editor.isActive('link')) {
      command.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] });
    }
    command.run();
    this.linkOpen.set(false);
  }

  removeLink(): void {
    this.formatCommand()?.extendMarkRange('link').unsetLink().run();
    this.linkOpen.set(false);
  }

  cancelLink(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.linkOpen.set(false);
    this.editableEditor()?.commands.focus();
  }

  private editableEditor(): Editor | null {
    return this.disabled() ? null : this.editor();
  }

  private formatCommand() {
    return this.editableEditor()?.chain().focus().command(({ tr }) => {
      closeHistory(tr);
      return true;
    });
  }

  private updateControls(editor: Editor): void {
    if (this.typography()) {
      this.color.set(editor.getAttributes('color')['value'] ?? '');
      this.size.set(editor.getAttributes('size')['value'] ?? '');
    }
    this.activeFormats.set([...formats.map(format => format.name), 'blockquote', 'link'].filter(name => editor.isActive(name)));
    this.blockStyle.set(editor.isActive('heading', { level: 4 }) ? 'title'
      : editor.isActive('heading', { level: 5 }) ? 'subtitle' : 'paragraph');
    this.alignment.set(richTextAlignments.find(alignment => editor.isActive({ alignment })) ?? null);
    this.canUndo.set(editor.can().undo());
    this.canRedo.set(editor.can().redo());
    if (this.inline()) return;
    this.canIndent.set(editor.isActive('listItem') && editor.can().sinkListItem('listItem'));
    this.canOutdent.set(editor.isActive('listItem') && editor.can().liftListItem('listItem'));
  }

  private normalizePastedHeadings(html: string): string {
    const template = this.document.createElement('template');
    template.innerHTML = html;
    for (const node of template.content.querySelectorAll<HTMLElement>('h1, h2, h3, h6')) {
      const heading = this.document.createElement(node.matches('h1, h2') ? 'h4' : 'h5');
      const alignment = richTextAlignment(node);
      if (alignment) heading.className = `tp-align-${alignment}`;
      heading.append(...node.childNodes);
      node.replaceWith(heading);
    }
    return template.innerHTML;
  }
}
