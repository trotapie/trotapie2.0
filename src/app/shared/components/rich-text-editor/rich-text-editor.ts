import {
  afterNextRender, Component, DestroyRef, DOCUMENT, effect, ElementRef, inject,
  input, output, signal, viewChild,
} from '@angular/core';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { richTextEditorContent } from '../../utils/rich-text';

const formats = [
  { name: 'bold', label: 'Negrita', glyph: 'N' },
  { name: 'italic', label: 'Cursiva', glyph: 'C' },
  { name: 'bulletList', label: 'Lista con viñetas', glyph: '• ☰' },
  { name: 'orderedList', label: 'Lista numerada', glyph: '1. ☰' },
] as const;

type Format = typeof formats[number]['name'];

@Component({
  selector: 'tp-rich-text-editor',
  templateUrl: './rich-text-editor.html',
  styleUrl: './rich-text-editor.scss',
})
export class RichTextEditor {
  private static nextId = 0;
  private readonly document = inject(DOCUMENT);
  private readonly mount = viewChild.required<ElementRef<HTMLDivElement>>('mount');
  private readonly editor = signal<Editor | null>(null);
  private lastValue = '';

  readonly label = input.required<string>();
  readonly value = input('');
  readonly disabled = input(false);
  readonly changed = output<string>();
  readonly labelId = `rich-text-editor-label-${RichTextEditor.nextId++}`;
  readonly formats = formats;
  readonly activeFormats = signal<Format[]>([]);
  readonly ready = this.editor.asReadonly();

  constructor() {
    afterNextRender(() => {
      const editor = new Editor({
        element: this.mount().nativeElement,
        extensions: [StarterKit.configure({
          blockquote: false, code: false, codeBlock: false, heading: false,
          horizontalRule: false, link: false, strike: false, underline: false, trailingNode: false,
        })],
        editorProps: {
          attributes: {
            class: 'tp-rich-text tp-rich-text-editor-content',
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-labelledby': this.labelId,
          },
        },
        onTransaction: ({ editor }) => this.updateFormats(editor),
        onUpdate: ({ editor }) => {
          this.lastValue = editor.getText().trim() ? editor.getHTML() : '';
          this.changed.emit(this.lastValue);
        },
      });
      this.editor.set(editor);
    });

    effect(() => {
      const editor = this.editor();
      const value = this.value();
      if (!editor || value === this.lastValue) return;
      this.lastValue = value;
      editor.commands.setContent(richTextEditorContent(this.document, value), { emitUpdate: false });
    });

    effect(() => {
      const editor = this.editor();
      const disabled = this.disabled();
      if (!editor) return;
      editor.setEditable(!disabled, false);
      editor.view.dom.setAttribute('aria-readonly', String(disabled));
    });

    inject(DestroyRef).onDestroy(() => this.editor()?.destroy());
  }

  toggle(format: Format): void {
    const editor = this.editor();
    if (!editor || this.disabled()) return;
    const command = editor.chain().focus();
    switch (format) {
      case 'bold': command.toggleBold().run(); break;
      case 'italic': command.toggleItalic().run(); break;
      case 'bulletList': command.toggleBulletList().run(); break;
      case 'orderedList': command.toggleOrderedList().run(); break;
    }
  }

  private updateFormats(editor: Editor): void {
    this.activeFormats.set(formats.map(format => format.name).filter(name => editor.isActive(name)));
  }
}
