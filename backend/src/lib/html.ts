import sanitizeHtml from 'sanitize-html';

/** Stored HTML -> editable plain text (keeps paragraph breaks). */
export function richTextToPlain(html: string): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[2-4]|li|blockquote|pre)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '- ');
  return sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
