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

/** IMDb, Rotten Tomatoes and Metacritic scores, all from one OMDb request. */
async function omdbScores(imdbId) {
  const key = process.env.OMDB_API_KEY?.trim();
  if (!imdbId) return {};
  if (!key) return { partial: true };
  try {
    const url = new URL('https://www.omdbapi.com/');
    url.searchParams.set('i', imdbId);
    url.searchParams.set('apikey', key);
    const res = await fetch(url, { ...cache, signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`OMDb ${res.status}`); // 401 means the key is wrong or not activated
    const data = await res.json();
    const imdb = Number(data.imdbRating);
    // Values look like "85%" and "67/100"; a film without that score has no entry.
    const from = (source) => parseInt(data.Ratings?.find((r) => r.Source === source)?.Value, 10);
    const tomatoes = from('Rotten Tomatoes');
    const metacritic = from('Metacritic');
    return {
      imdb: imdb ? { score: imdb, votes: Number(String(data.imdbVotes).replace(/\D/g, '')) || 0 } : null,
      tomatoes: Number.isNaN(tomatoes) ? null : tomatoes,
      metacritic: Number.isNaN(metacritic) ? null : metacritic,
    };
  } catch (error) {
    console.error('OMDb lookup failed:', error.message);
    return { partial: true }; // the poster and TMDB score still show, and we try again soon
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
    genres: (d.genres || []).map((g) => g.name).slice(0, 3),
    tmdb: d.vote_count ? { score: d.vote_average, votes: d.vote_count } : null,
    ...(await omdbScores(imdbId)),
    imdbId,
  };
}
