import { pickMatch, searchTitle } from './match.mjs';

const BASE = () => process.env.TMDB_API_BASE || 'https://api.themoviedb.org/3';
const cache = { next: { revalidate: 86400 } }; // look each film up at most once a day

async function tmdb(path, params = {}) {
  const url = new URL(BASE() + path);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  url.searchParams.set('api_key', process.env.TMDB_API_KEY.trim());
  const res = await fetch(url, { ...cache, signal: AbortSignal.timeout(8000) });
  // The path is safe to log. The full URL is not, because it holds the key.
  if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
  return res.json();
}

async function imdbScore(imdbId) {
  const key = process.env.OMDB_API_KEY?.trim();
  if (!key || !imdbId) return null;
  try {
    const url = new URL('https://www.omdbapi.com/');
    url.searchParams.set('i', imdbId);
    url.searchParams.set('apikey', key);
    const res = await fetch(url, { ...cache, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const data = await res.json();
    const score = Number(data.imdbRating);
    return score ? { score, votes: Number(String(data.imdbVotes).replace(/\D/g, '')) || 0 } : null;
  } catch {
    return null; // IMDb scores are an extra, so the poster still shows without them
  }
}

/** Poster and scores for one listing. `override` is a line such as "movie/12345" or "none". */
export async function lookUp(film, override) {
  if (override === 'none') return { found: false };
  let type, id;
  if (/^(movie|tv)\/\d+$/.test(override || '')) [type, id] = override.split('/');
  else {
    for (const t of film.kind === 'movie' ? ['movie'] : film.kind === 'show' ? ['tv'] : ['movie', 'tv']) {
      const { results = [] } = await tmdb(`/search/${t}`, { query: searchTitle(film.title), include_adult: 'false' });
      const hit = pickMatch(film, results);
      if (hit) { type = t; id = hit.id; break; }
    }
  }
  if (!id) return { found: false };
  const d = await tmdb(`/${type}/${id}`, { append_to_response: 'external_ids' });
  const imdbId = d.imdb_id || d.external_ids?.imdb_id || null;
  return {
    found: true,
    poster: d.poster_path || null,
    tmdb: d.vote_count ? { score: d.vote_average, votes: d.vote_count } : null,
    imdb: await imdbScore(imdbId),
    imdbId,
  };
}
