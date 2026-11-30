import { hasRichTextMarkup, richTextTemplate } from '../../shared/utils/rich-text';

interface Translation {
  title?: string;
  description?: string;
}

type Translator = (payload: { title: string; description: string }) => Promise<Record<string, Translation>>;

export async function translateRegimeDescription(
  document: Document,
  title: string,
  description: string,
  languages: { codigo: string; nombre: string }[],
  translate: Translator,
): Promise<{ description: string; translations: Record<string, Translation> }> {
  if (!hasRichTextMarkup(description)) {
    return { description, translations: await translate({ title, description }) };
  }

  const source = richTextTemplate(document, description);
  const walker = document.createTreeWalker(source.content, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) textNodes.push(node as Text);
  }

  if (!textNodes.length) {
    return { description: '', translations: await translate({ title, description: '' }) };
  }

  const fragments = [...new Set(textNodes.map(node => node.data.trim()))];
  const fragmentTranslations = new Map<string, Record<string, Translation>>();
  // Limit concurrent calls when an editor adds many formatted paragraphs.
  for (let offset = 0; offset < fragments.length; offset += 4) {
    await Promise.all(fragments.slice(offset, offset + 4).map(async (fragment, index) => {
      const translated = await translate({ title: offset + index === 0 ? title : '', description: fragment });
      fragmentTranslations.set(fragment, translated);
    }));
  }

  const translations = Object.fromEntries(languages.map(({ codigo, nombre }) => {
    const localized = source.cloneNode(true) as HTMLTemplateElement;
    const localizedWalker = document.createTreeWalker(localized.content, NodeFilter.SHOW_TEXT);
    for (let node = localizedWalker.nextNode(); node; node = localizedWalker.nextNode()) {
      const text = (node as Text).data;
      const fragment = text.trim();
      if (!fragment) continue;
      const translated = fragmentTranslations.get(fragment)?.[codigo]?.description?.trim();
      if (!translated) throw new Error(`No se pudo generar la traducción del régimen a ${nombre}.`);
      (node as Text).data = text.replace(fragment, () => translated);
    }
    return [codigo, {
      title: fragmentTranslations.get(fragments[0])?.[codigo]?.title,
      description: localized.innerHTML,
    }];
  }));

  return { description: source.innerHTML, translations };
}
