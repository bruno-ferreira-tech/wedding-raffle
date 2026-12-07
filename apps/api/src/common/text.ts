/** Remove caracteres de controle, normaliza espaços e corta no limite. */
export function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;

  const cleaned = stripControlChars(value).replace(/\s+/g, ' ').trim();
  if (cleaned === '') return null;
  return cleaned.slice(0, maxLength);
}

/** Troca caracteres de controle por `replacement`; `keep` preserva alguns (ex.: \n). */
export function stripControlChars(
  value: string,
  replacement = ' ',
  keep: string = '',
): string {
  let out = '';
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    const isControl = code < 32 || code === 127;
    out += isControl && !keep.includes(ch) ? replacement : ch;
  }
  return out;
}
