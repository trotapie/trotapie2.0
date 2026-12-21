const allowedTags = new Set([
  'p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'br', 'h4', 'h5', 'blockquote', 'u', 's', 'strike', 'del', 'a',
]);
const formattedTags = new RegExp(`</?(?:${[...allowedTags].join('|')})(?=[\\s/>])`, 'i');

export const richTextAlignments = ['left', 'center', 'right', 'justify'] as const;
export type RichTextAlignment = typeof richTextAlignments[number];

export function richTextAlignment(element: HTMLElement): RichTextAlignment | null {
  return richTextAlignments.find(value =>
    element.classList.contains(`tp-align-${value}`)) ??
    richTextAlignments.find(value => value === element.style.textAlign) ?? null;
}

export function richTextLink(value: string): string | null {
  const href = value.trim();
  if (!/^(?:https?:\/\/|mailto:|tel:)/i.test(href) || /[\s\u0000-\u001f\u007f\\]/.test(href)) return null;
  try {
    const url = new URL(href);
    return url.hostname || url.pathname ? href : null;
  } catch {
    return null;
  }
}

export function hasRichTextMarkup(value: string): boolean {
  return formattedTags.test(value);
}

export const copySizes = ['0.8em','1em','1.2em','1.5em','2em'];
export function richTextTemplate(document: Document, html: string, typography = false): HTMLTemplateElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content.querySelectorAll('script, style, template, iframe, svg, math').forEach(node => node.remove());

  for (const element of template.content.querySelectorAll('*')) {
    if (typography && element instanceof HTMLElement && element.localName === 'span') {
      const color = element.getAttribute('data-color') ?? '';
      const size = element.getAttribute('data-size') ?? '';
      for (const name of element.getAttributeNames()) element.removeAttribute(name);
      if (/^#[a-f0-9]{6}$/i.test(color)) element.style.color = element.dataset['color'] = color;
      if (copySizes.includes(size)) element.style.fontSize = element.dataset['size'] = size;
      continue;
    }
    if (!allowedTags.has(element.localName)) {
      element.replaceWith(...element.childNodes);
      continue;
    }
    const href = element.localName === 'a' ? richTextLink(element.getAttribute('href') ?? '') : null;
    if (element.localName === 'a' && !href) {
      element.replaceWith(...element.childNodes);
      continue;
    }
    const alignment = element.matches('p, h4, h5') ? richTextAlignment(element as HTMLElement) : null;
    const start = element.localName === 'ol' ? element.getAttribute('start') : null;
    for (const name of element.getAttributeNames()) element.removeAttribute(name);
    if (href) element.setAttribute('href', href);
    if (alignment) element.className = `tp-align-${alignment}`;
    if (start && /^\d+$/.test(start)) element.setAttribute('start', start);
  }
  return template;
}

export function richTextEditorContent(document: Document, value: string, typography = false): string {
  if (hasRichTextMarkup(value)) return richTextTemplate(document, value, typography).innerHTML;

  const container = document.createElement('div');
  for (const line of value.split(/\r\n?|\n/)) {
    const paragraph = document.createElement('p');
    paragraph.textContent = line;
    container.append(paragraph);
  }
  return container.innerHTML;
}

export function richTextSummary(document: Document, value: string): string {
  if (!hasRichTextMarkup(value)) return value;
  const {content} = richTextTemplate(document, value);
  for (const block of content.querySelectorAll('p, h4, h5, blockquote, li, br')) block.after(' ');
  return (content.textContent ?? '').replace(/\s+/g, ' ').trim();
}
