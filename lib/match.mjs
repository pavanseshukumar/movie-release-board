const CODES = {
  Hindi: 'hi', Telugu: 'te', Tamil: 'ta', Malayalam: 'ml', Kannada: 'kn', English: 'en', Bengali: 'bn',
  Gujarati: 'gu', Marathi: 'mr', Korean: 'ko', Indonesian: 'id', Portuguese: 'pt', Swedish: 'sv',
};
const DAY = 86400000;

export const normal = (s = '') =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');

/** Drops the parts of a listing title that TMDB does not use, such as "(Telugu dub)" or ", season 2". */
export const searchTitle = (title) =>
  title.replace(/\s*\([^)]*\)\s*$/, '').replace(/,\s*(season|part)\s+\d+$/i, '').trim();

/**
 * Picks the TMDB result that is this film, or null. A missing poster is better than
 * the wrong one, so a same-named film from another year is rejected.
 */
export function pickMatch(film, results) {
  const want = normal(searchTitle(film.title));
  const codes = film.lang.map((l) => CODES[l]).filter(Boolean);
  const listed = Date.parse(film.date);
  const dub = /\)\s*$/.test(film.title);
  const returning = /,\s*(season|part)\s+\d+$/i.test(film.title);
  const back = returning ? 12 * 365 : dub ? 3 * 365 : film.where === 'In theatres' ? 200 : 540;
  let best = null;
  for (const r of results) {
    const names = [r.title, r.original_title, r.name, r.original_name].filter(Boolean).map(normal);
    const exact = names.includes(want);
    const partial = want.length >= 5 && names.some((n) => n.length >= 5 && (n.startsWith(want) || want.startsWith(n)));
    if (!exact && !partial) continue;
    const sameLanguage = codes.includes(r.original_language);
    const released = Date.parse(r.release_date || r.first_air_date || '');
    const known = !Number.isNaN(released);
    const near = known && released >= listed - back * DAY && released <= listed + 200 * DAY;
    if (known ? !near : !(exact && sameLanguage)) continue;
    if (!exact && !sameLanguage) continue;
    const score = (exact ? 4 : 0) + (sameLanguage ? 3 : 0) + (near ? 2 : 0) + (r.poster_path ? 1 : 0);
    if (!best || score > best.score) best = { score, result: r };
  }
  return best?.result ?? null;
}
