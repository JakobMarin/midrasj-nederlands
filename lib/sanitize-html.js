/**
 * Minimale whitelist-sanitizer voor de `html`-velden van de Openvertaling-API.
 * Openvertaling levert alleen: <sup class="note-marker" data-note="a">, <span class="…">,
 * <i>, <em>, <b>, <strong>, <br>. Alles anders wordt verwijderd/geëscaped, zodat
 * de frontend de HTML veilig met innerHTML kan tonen.
 */
const ALLOWED = new Set(['sup', 'span', 'i', 'em', 'b', 'strong', 'br']);
const VOID = new Set(['br']);

function escapeText(s) {
  // Entiteiten (&amp; &lt; …) blijven staan; losse < en > worden geëscaped.
  return s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function cleanAttrs(name, raw) {
  let out = '';
  const re = /([a-zA-Z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(raw))) {
    const attr = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? '';
    if (attr === 'class' && (name === 'sup' || name === 'span') && /^[\w -]{1,60}$/.test(val)) {
      out += ` class="${val}"`;
    } else if (attr === 'data-note' && name === 'sup' && /^[\w.-]{1,12}$/.test(val)) {
      out += ` data-note="${val}"`;
    }
  }
  return out;
}

export function sanitizeHtml(input) {
  if (typeof input !== 'string') return '';
  const parts = input.split(/(<[^>]*>)/g);
  const stack = [];
  let out = '';
  for (const part of parts) {
    const tag = /^<\s*(\/)?\s*([a-zA-Z0-9]+)([^>]*?)(\/)?\s*>$/.exec(part);
    if (!tag) {
      out += escapeText(part);
      continue;
    }
    const closing = !!tag[1];
    const name = tag[2].toLowerCase();
    if (!ALLOWED.has(name)) continue;
    if (VOID.has(name)) {
      if (!closing) out += `<${name}>`;
    } else if (closing) {
      const i = stack.lastIndexOf(name);
      if (i === -1) continue;
      while (stack.length > i) out += `</${stack.pop()}>`;
    } else {
      stack.push(name);
      out += `<${name}${cleanAttrs(name, tag[3])}>`;
    }
  }
  while (stack.length) out += `</${stack.pop()}>`;
  return out;
}
