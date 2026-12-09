/** Pesquisa de FAQ sem acentos e sem distinção de maiúsculas. */

const accentMap: Record<string, string> = {
  á: 'a',
  à: 'a',
  â: 'a',
  ã: 'a',
  ä: 'a',
  é: 'e',
  è: 'e',
  ê: 'e',
  ë: 'e',
  í: 'i',
  ì: 'i',
  î: 'i',
  ï: 'i',
  ó: 'o',
  ò: 'o',
  ô: 'o',
  õ: 'o',
  ö: 'o',
  ú: 'u',
  ù: 'u',
  û: 'u',
  ü: 'u',
  ç: 'c',
  ñ: 'n',
};

export function normalizeSearchText(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[áàâãäéèêëíìîïóòôõöúùûüçñ]/g, (char) => accentMap[char] ?? char)
    .replace(/\s+/g, ' ');
}

export function matchesSearch(haystack: string, needle: string) {
  const query = normalizeSearchText(needle);
  if (!query) {
    return true;
  }
  const text = normalizeSearchText(haystack);
  return query.split(' ').every((token) => token.length === 0 || text.includes(token));
}
