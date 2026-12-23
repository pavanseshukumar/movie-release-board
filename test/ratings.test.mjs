import test from 'node:test';
import assert from 'node:assert/strict';
import { lookUp } from '../lib/ratings.mjs';

const film = { title: 'King', where: 'In theatres', date: '2026-12-24', lang: ['Hindi'], kind: 'movie' };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

function fakeSites(omdb) {
  process.env.TMDB_API_KEY = 'test';
  process.env.OMDB_API_KEY = 'test';
  globalThis.fetch = async (url) => {
    if (url.hostname === 'www.omdbapi.com') return omdb();
    if (url.pathname.includes('/search/')) return reply({ results: [{ id: 7, title: 'King', original_language: 'hi', release_date: '2026-12-24' }] });
    return reply({ poster_path: '/p.jpg', vote_average: 7, vote_count: 10, genres: [{ id: 1, name: 'Action' }], imdb_id: 'tt1' });
  };
}

test('reads IMDb, Rotten Tomatoes and Metacritic scores', async () => {
  fakeSites(() => reply({ imdbRating: '7.4', imdbVotes: '12,345', Ratings: [
    { Source: 'Internet Movie Database', Value: '7.4/10' }, { Source: 'Rotten Tomatoes', Value: '85%' }, { Source: 'Metacritic', Value: '67/100' }] }));
  const r = await lookUp(film);
  assert.deepEqual([r.imdb, r.tomatoes, r.metacritic], [{ score: 7.4, votes: 12345 }, 85, 67]);
});
test('leaves out scores a film does not have', async () => {
  fakeSites(() => reply({ imdbRating: 'N/A', imdbVotes: 'N/A', Ratings: [] }));
  const r = await lookUp(film);
  assert.deepEqual([r.imdb, r.tomatoes, r.metacritic, r.tmdb.score], [null, null, null, 7]);
  assert.deepEqual(r.genres, ['Action']);
});
test('still shows the poster when OMDb is down', async () => {
  fakeSites(() => reply({}, 500));
  const r = await lookUp(film);
  assert.deepEqual([r.poster, r.partial], ['/p.jpg', true]);
});
