const formattedTags = /<\/?(?:p|ul|ol|li|strong|b|em|i|br)(?=[\s/>])/i;
const allowedTags = new Set(['p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'br']);

export function hasRichTextMarkup(value: string): boolean {
  return formattedTags.test(value);
}

export function richTextTemplate(document: Document, html: string): HTMLTemplateElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content.querySelectorAll('script, style, template, iframe, svg, math').forEach(node => node.remove());

  for (const element of template.content.querySelectorAll('*')) {
    if (!allowedTags.has(element.localName)) {
      element.replaceWith(...element.childNodes);
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      if (element.localName === 'ol' && attribute.name === 'start' && /^\d+$/.test(attribute.value)) continue;
      element.removeAttributeNode(attribute);
    }
  }
  return template;
}

export function richTextEditorContent(document: Document, value: string): string {
  if (hasRichTextMarkup(value)) return richTextTemplate(document, value).innerHTML;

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
  for (const block of content.querySelectorAll('p, li, br')) block.after(' ');
  return (content.textContent ?? '').replace(/\s+/g, ' ').trim();
}
