import { hasRichTextMarkup, richTextTemplate } from '../../shared/utils/rich-text';

interface Translation {
  title?: string;
  description?: string;
}

type Translator = (fragments: string[]) => Promise<Record<string, string[]>>;

export async function translateRegimeDescription(
  document: Document,
  title: string,
  description: string,
  languages: { codigo: string; nombre: string }[],
  translate: Translator,
): Promise<{ description: string; translations: Record<string, Translation> }> {
  const source = hasRichTextMarkup(description) ? richTextTemplate(document, description) : null;
  const descriptionFragments = source ? [...textNodes(document, source)].map(node => node.data.trim())
    : description ? [description] : [];
  const fragments = [...new Set([title, ...descriptionFragments])];
  const indices = new Map(fragments.map((fragment, index) => [fragment, index]));
  const batch = await translate(fragments);

  const translations = Object.fromEntries(languages.map(({ codigo, nombre }) => {
    const translateFragment = (fragment: string) => {
      const value = batch[codigo]?.[indices.get(fragment)!];
      const translated = typeof value === 'string' ? value.trim() : '';
      if (!translated) throw new Error(`No se pudo generar la traducción del régimen a ${nombre}.`);
      return translated;
    };

    const translatedTitle = translateFragment(title);
    if (!descriptionFragments.length) return [codigo, { title: translatedTitle, description: '' }];
    if (!source) {
      return [codigo, { title: translatedTitle, description: translateFragment(description) }];
    }
    const localized = source.cloneNode(true) as HTMLTemplateElement;
    for (const node of textNodes(document, localized)) {
      const fragment = node.data.trim();
      node.data = node.data.replace(fragment, () => translateFragment(fragment));
    }
    return [codigo, { title: translatedTitle, description: localized.innerHTML }];
  }));

  return { description: descriptionFragments.length ? source?.innerHTML ?? description : '', translations };
}

function* textNodes(document: Document, template: HTMLTemplateElement): Generator<Text> {
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) yield node as Text;
  }
}
