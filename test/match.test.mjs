import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickMatch, searchTitle } from '../lib/match.mjs';
import { addDays, filmId, monday } from '../lib/films.mjs';

const film = (o) => ({ title: 'King', where: 'In theatres', date: '2026-12-24', lang: ['Hindi', 'Tamil'], kind: 'movie', ...o });
const hit = (o) => ({ id: 1, title: 'King', original_language: 'hi', release_date: '2026-12-24', ...o });

test('picks the film from the right year, not an older one with the same name', () => {
  assert.equal(pickMatch(film(), [hit({ id: 9, release_date: '2002-12-20' }), hit()]).id, 1);
  assert.equal(pickMatch(film(), [hit({ release_date: '2002-12-20' })]), null);
});
test('prefers the matching language', () => {
  assert.equal(pickMatch(film(), [hit({ id: 9, original_language: 'fr' }), hit()]).id, 1);
});
test('the 2026 Tamil Titanic never gets the 1997 poster', () => {
  assert.equal(pickMatch(film({ title: 'Titanic', where: 'Sun NXT', lang: ['Tamil'] }), [hit({ title: 'Titanic', original_language: 'en', release_date: '1997-11-18' })]), null);
});
test('an OTT listing can match a film released in theatres earlier', () => {
  assert.ok(pickMatch(film({ where: 'Netflix' }), [hit({ release_date: '2026-10-01' })]));
});
test('a longer title needs the same language', () => {
  assert.equal(pickMatch(film({ title: 'Bethlehem' }), [hit({ title: 'Bethlehem Stories', original_language: 'en' })]), null);
});
test('cleans titles before searching', () => {
  assert.equal(searchTitle('I Am Kathalan (Telugu dub)'), 'I Am Kathalan');
  assert.equal(searchTitle('Emily in Paris, season 6'), 'Emily in Paris');
});
test('weeks start on Monday, across a year end', () => {
  assert.equal(monday('2027-01-03'), '2026-12-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('every listing has its own id and a valid date', () => {
  const all = JSON.parse(readFileSync(new URL('../data/releases.json', import.meta.url)));
  assert.equal(new Set(all.map(filmId)).size, all.length);
  for (const f of all) assert.match(f.date, /^\d{4}-\d{2}-\d{2}$/);
});
