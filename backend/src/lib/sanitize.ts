import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'ul',
  'ol',
  'li',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'code',
  'pre',
  'a',
  'hr',
];

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    code: ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer nofollow', target: '_blank' }),
  },
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Remove control characters (except newline/tab) and CR/LF from header inputs. */
export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200);
}

export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, SANITIZE_OPTIONS).trim();
}

/**
 * Convert plain-text or HTML admin input to safe HTML for case study fields.
 * Plain text is escaped first, then wrapped in allowlisted tags.
 */
export function toSafeRichText(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(trimmed);
  if (looksLikeHtml) return sanitizeRichText(trimmed);
  const paragraphs = trimmed
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
  return sanitizeRichText(paragraphs);
}

/** Plain text for contact messages and audit metadata: strip control characters. */
export function sanitizePlainText(input: string): string {
  return input.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
}

export const safeHtmlToText = (html: string): string =>
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim();

/* ------------------------------------------------------------------ */
/* Blog content: markdown-lite <-> Tiptap-like document                */
/* ------------------------------------------------------------------ */

export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
}

interface Block {
  type: 'heading' | 'paragraph' | 'list' | 'code';
  text: string;
  level?: number;
  items?: string[];
}

/** Parse markdown-lite text into a safe Tiptap-style document. */
export function markdownToTiptap(text: string): TiptapNode {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: TiptapNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let code: string[] = [];
  let inCode = false;
  let headingLevel = 0;

  const flushParagraph = () => {
    if (paragraph.length) {
      const content = paragraph.join(' ').trim();
      if (content) {
        blocks.push({ type: 'paragraph', content: [{ type: 'text', text: content }] });
      }
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({
        type: 'bulletList',
        content: list.map((item) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: item }] }],
        })),
      });
      list = [];
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        blocks.push({
          type: 'codeBlock',
          content: [{ type: 'text', text: code.join('\n') }],
        });
        code = [];
        inCode = false;
      } else {
        flushParagraph();
        flushList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    const heading = /^(#{2,4})\s+(.*)$/.exec(line.trim());
    if (heading?.[1] && heading[2]) {
      flushParagraph();
      flushList();
      headingLevel = heading[1].length;
      blocks.push({
        type: 'heading',
        attrs: { level: Math.min(4, Math.max(2, headingLevel)) },
        content: [{ type: 'text', text: heading[2].trim() }],
      });
      continue;
    }
    const listItem = /^[-*]\s+(.*)$/.exec(line.trim());
    if (listItem?.[1]) {
      flushParagraph();
      list.push(listItem[1].trim());
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  if (inCode || code.length) {
    blocks.push({ type: 'codeBlock', content: [{ type: 'text', text: code.join('\n') }] });
  }

  return { type: 'doc', content: blocks.length ? blocks : [{ type: 'paragraph' }] };
}

/** Reconstruct markdown-lite text from a Tiptap document (admin editing). */
export function tiptapToText(doc: unknown): string {
  const root = (doc as TiptapNode) || { type: 'doc', content: [] };
  const parts: string[] = [];
  const textOf = (node?: TiptapNode): string =>
    (node?.content || []).map((child) => (child.text ? child.text : textOf(child))).join('');

  for (const node of root.content || []) {
    if (node.type === 'heading') {
      const level = Number(node.attrs?.level ?? 2);
      parts.push(`${'#'.repeat(Math.min(4, Math.max(2, level)))} ${textOf(node)}`);
    } else if (node.type === ' bulletList' || node.type === 'bulletList') {
      for (const item of node.content || []) {
        parts.push(`- ${textOf(item)}`);
      }
    } else if (node.type === 'orderedList') {
      (node.content || []).forEach((item, index) => parts.push(`${index + 1}. ${textOf(item)}`));
    } else if (node.type === 'codeBlock') {
      parts.push(`\`\`\`\n${textOf(node)}\n\`\`\``);
    } else {
      const text = textOf(node);
      if (text) parts.push(text);
    }
  }
  return parts.join('\n\n');
}

/** Render a Tiptap-like document or raw markdown text to sanitized HTML. */
export function renderBlogHtml(content: unknown, rawFallback = ''): string {
  const doc =
    content && typeof content === 'object' && (content as TiptapNode).type === 'doc'
      ? (content as TiptapNode)
      : markdownToTiptap(rawFallback || String(content ?? ''));

  const renderInline = (node: TiptapNode): string => {
    if (node.type === 'text') return escapeHtml(node.text ?? '');
    if (node.type === 'hardBreak') return '<br />';
    return (node.content || []).map(renderInline).join('');
  };

  const renderBlock = (node: TiptapNode): string => {
    switch (node.type) {
      case 'heading': {
        const level = Number(node.attrs?.level ?? 2);
        const safeLevel = [2, 3, 4].includes(level) ? level : 2;
        return `<h${safeLevel}>${renderInline(node)}</h${safeLevel}>`;
      }
      case 'bulletList':
        return `<ul>${(node.content || []).map(renderBlock).join('')}</ul>`;
      case 'orderedList':
        return `<ol>${(node.content || []).map(renderBlock).join('')}</ol>`;
      case 'listItem':
        return `<li>${(node.content || []).map(renderBlock).join('')}</li>`;
      case 'codeBlock':
        return `<pre><code>${escapeHtml((node.content || []).map((c) => c.text ?? '').join(''))}</code></pre>`;
      case 'blockquote':
        return `<blockquote>${(node.content || []).map(renderBlock).join('')}</blockquote>`;
      case 'paragraph':
      default:
        return `<p>${renderInline(node)}</p>`;
    }
  };

  const html = (doc.content || []).map(renderBlock).join('');
  return sanitizeRichText(html);
}

export function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Infer media metadata from a URL (URL-based Media records). */
export function mediaTypeFromUrl(url: string): { mimeType: string; type: 'IMAGE' | 'PDF' } {
  const path = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();
  if (path.endsWith('.pdf')) return { mimeType: 'application/pdf', type: 'PDF' };
  if (path.endsWith('.png')) return { mimeType: 'image/png', type: 'IMAGE' };
  if (path.endsWith('.webp')) return { mimeType: 'image/webp', type: 'IMAGE' };
  if (path.endsWith('.gif')) return { mimeType: 'image/gif', type: 'IMAGE' };
  if (path.endsWith('.svg')) return { mimeType: 'image/svg+xml', type: 'IMAGE' };
  return { mimeType: 'image/jpeg', type: 'IMAGE' };
}
