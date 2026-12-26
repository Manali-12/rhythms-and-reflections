import type { ReactNode } from 'react';

/**
 * Mini-markdown written by RichTextarea (plus common markdown punctuation from
 * imported/rolled-up entries), rendered as React nodes (auto-escaped):
 *   ***bold italic***   → <strong><em>
 *   **bold** / __bold__ → <strong>
 *   *italic* / _italic_ → <em>
 *   ~~struck~~          → <del>
 *   [text](https://…)   → <a target="_blank">
 *   {{#RRGGBB|text}}    → <span style="color:#RRGGBB">
 * Unknown markup is shown as-is (plain text stays safe).
 */
const TOKEN_RE =
  /(\*\*\*([^*\n]+)\*\*\*)|(\*\*([^*\n]+)\*\*|__([^_\n]+)__)|(\*([^*\n]+)\*|(?<!\w)_([^_\n]+)_(?!\w))|(~~([^~\n]+)~~)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))|(\{\{(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\|([^{}]+)\}\})/g;

export function renderRich(text: string | null | undefined): ReactNode[] {
  if (!text) return [];
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={key++}><em>{m[2]}</em></strong>);
    else if (m[3]) out.push(<strong key={key++}>{m[4] ?? m[5]}</strong>);
    else if (m[6]) out.push(<em key={key++}>{m[7] ?? m[8]}</em>);
    else if (m[9]) out.push(<del key={key++}>{m[10]}</del>);
    else if (m[11])
      out.push(
        <a key={key++} href={m[13]} target="_blank" rel="noreferrer noopener" className="rich-link">
          {m[12]}
        </a>,
      );
    else if (m[14]) out.push(<span key={key++} style={{ color: m[15] }}>{m[16]}</span>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Strip markdown / RichTextarea's mini-markdown to plain text (visible inner text only). */
export function stripRich(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(TOKEN_RE, (_m, triple, tripleText, bold, boldText, boldAlt, italic, italicText, italicAlt, _strike, strikeText, _link, linkText, _url, _colour, _hex, colourText) =>
      triple ? tripleText
        : bold ? (boldText ?? boldAlt)
        : italic ? (italicText ?? italicAlt)
        : strikeText ?? linkText ?? colourText ?? '',
    )
    .replace(/~~|\*\*|__/g, '');
}
