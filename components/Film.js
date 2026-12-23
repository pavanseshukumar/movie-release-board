'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

const loaded = new Map(); // one request per film per visit

function fetchFilm(id) {
  if (!loaded.has(id)) {
    const request = fetch(`/api/film/${id}`).then((r) => (r.ok ? r.json() : Promise.reject()));
    request.catch(() => loaded.delete(id));
    loaded.set(id, request);
  }
  return loaded.get(id);
}

/** Loads a film's poster and scores once it is close to the screen. */
export function useFilm(id) {
  const ref = useRef(null);
  const [info, setInfo] = useState(null);
  useEffect(() => {
    let live = true;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      fetchFilm(id).then((d) => live && setInfo(d), () => live && setInfo({ found: false, failed: true }));
    }, { rootMargin: '300px' });
    seen.observe(ref.current);
    return () => { live = false; seen.disconnect(); };
  }, [id]);
  return [ref, info];
}

export function Poster({ title, info, small }) {
  return (
    <div className={small ? 'poster sm' : 'poster'}>
      {info?.poster
        ? <Image src={`https://image.tmdb.org/t/p/w342${info.poster}`} alt={`${title} poster`} fill sizes={small ? '48px' : '96px'} />
        : <span aria-hidden="true">{small ? title.charAt(0) : title}</span>}
    </div>
  );
}

const votes = (n) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'vote' : 'votes'}`;

export function Scores({ info, upcoming, short }) {
  if (!info || info.failed || info.setup) return null;
  const list = [
    info.imdb && ['IMDb', info.imdb.score.toFixed(1), votes(info.imdb.votes)],
    info.tmdb && ['TMDB', info.tmdb.score.toFixed(1), votes(info.tmdb.votes)],
    info.tomatoes != null && ['Rotten Tomatoes', `${info.tomatoes}%`],
    info.metacritic != null && ['Metacritic', `${info.metacritic}/100`],
  ].filter(Boolean);
  if (upcoming && !list.length) return null;
  if (!list.length) return short ? null : <p className="score">Not rated yet</p>;
  return (
    <p className="score">
      {list.map(([name, value, count]) => (
        <span key={name}><b>{value}</b> {name}{!short && count ? ` (${count})` : ''}</span>
      ))}
    </p>
  );
}

/** Genre pills. Listings without a genre use the ones TMDB has. */
function Genres({ film, info }) {
  const list = film.genre ? [film.genre] : (info?.genres || []);
  return list.length > 0 && <span className="genres">{list.map((g) => <em key={g}>{g}</em>)}</span>;
}

const kindLabel = { show: 'Show', unclear: 'Format not confirmed' };

export function FilmRow({ film, today, saved, watched, onSave, onWatch }) {
  const [ref, info] = useFilm(film.id);
  const trailer = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.title} trailer ${film.lang[0]}`)}`;
  const imdb = info?.imdbId ? `https://www.imdb.com/title/${info.imdbId}/` : `https://www.imdb.com/find/?q=${encodeURIComponent(film.title)}`;
  return (
    <li ref={ref} className={watched ? 'film seen' : 'film'}>
      <Poster title={film.title} info={info} />
      <div>
        <div className="t">{film.title}</div>
        <Scores info={info} upcoming={film.date > today} />
        <Genres film={film} info={info} />
        <p>{[kindLabel[film.kind], film.lang.join(', ')].filter(Boolean).join(' · ')}</p>
        {film.cast && <p><b className="lb">Cast:</b> {film.cast}</p>}
        {film.note && <p className="n">{film.note}</p>}
        <div className="links">
          <a href={trailer} target="_blank" rel="noopener">Find trailer</a>
          <a href={imdb} target="_blank" rel="noopener">IMDb</a>
        </div>
        <div className="btns">
          <button className="save" type="button" aria-label={`Save ${film.title}`} aria-pressed={saved} onClick={() => onSave(film.id)}>{saved ? 'Saved' : 'Save'}</button>
          {film.date <= today && <button className="save" type="button" aria-label={`Watched ${film.title}`} aria-pressed={watched} onClick={() => onWatch(film.id)}>Watched</button>}
        </div>
      </div>
    </li>
  );
}

export function MiniFilm({ film, saved, watched, onOpen }) {
  const [ref, info] = useFilm(film.id);
  return (
    <button ref={ref} type="button" className={watched ? 'mini done' : 'mini'} onClick={() => onOpen(film.id)}>
      <Poster title={film.title} info={info} small />
      <span>
        <b>{film.title}</b>
        <span><i>{film.where}</i> · {[film.kind === 'show' && 'Show', film.lang.join(', '), saved && 'Saved'].filter(Boolean).join(' · ')}</span>
        <Genres film={film} info={info} />
        <Scores info={info} short upcoming />
      </span>
    </button>
  );
}
