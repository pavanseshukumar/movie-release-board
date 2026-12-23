export const THEATRES = 'In theatres';

const slug = (s) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Stable id for a listing. It depends only on title and platform, so a moved date keeps it. */
export const filmId = (film) => `${slug(film.title)}--${slug(film.where)}`;

// Dates are plain YYYY-MM-DD strings in the visitor's local time.
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const monday = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
export const fmt = (s, options) => parse(s).toLocaleDateString('en-IN', options);
export const LONG = { weekday: 'long', day: 'numeric', month: 'long' };

export const matches = (film, f) =>
  (!f.kind || film.kind === 'movie') &&
  (!f.where || (f.where === '*' ? film.where !== THEATRES : film.where === f.where)) &&
  (!f.lang || film.lang.includes(f.lang));
