/** 公共徽章渲染库:shields 风格多段 SVG 徽章(mihoyo-note 与 stats-badge 共用) */

export function estimateWidth(text, size = 12) {
  let w = 0;
  for (const ch of String(text)) {
    const code = ch.codePointAt(0);
    const cjk =
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6);
    if (ch === ' ') w += size * 0.3;
    else if (cjk) w += size * 1.06;
    else if (/[iIl.,:;'"\[\]()/|!\-]/.test(ch)) w += size * 0.36;
    else w += size * 0.62;
  }
  return w;
}

export function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** segments: [{ text, bg, fg }] 渲染成多段式徽章 SVG */
export function renderBadge(segments) {
  const h = 28, pad = 11, fontSize = 12;
  const widths = segments.map((s) => Math.ceil(estimateWidth(s.text, fontSize)) + pad * 2);
  const totalW = widths.reduce((a, b) => a + b, 0);

  const rects = segments
    .map((s, i) => {
      const x = widths.slice(0, i).reduce((a, b) => a + b, 0);
      return `<rect x="${x}" y="0" width="${widths[i]}" height="${h}" fill="${s.bg}"/>`;
    })
    .join('');
  const texts = segments
    .map((s, i) => {
      const x = widths.slice(0, i).reduce((a, b) => a + b, 0) + widths[i] / 2;
      return `<text x="${x}" y="${h / 2 + fontSize * 0.36}" fill="${s.fg || '#ffffff'}">${esc(s.text)}</text>`;
    })
    .join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${h}" viewBox="0 0 ${totalW} ${h}" role="img">` +
    `<title>${esc(segments.map((s) => s.text).join(' | '))}</title>` +
    `<defs><clipPath id="r"><rect width="${totalW}" height="${h}" rx="5"/></clipPath></defs>` +
    `<g clip-path="url(#r)">${rects}</g>` +
    `<g font-family="Verdana,'DejaVu Sans','PingFang SC','Microsoft YaHei',sans-serif" font-size="${fontSize}" font-weight="600" text-anchor="middle">${texts}</g>` +
    `</svg>`
  );
}
