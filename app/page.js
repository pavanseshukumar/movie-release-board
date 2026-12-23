import films from '@/data/releases.json';
import meta from '@/data/meta.json';
import Board from '@/components/Board';
import { filmId, fmt } from '@/lib/films.mjs';

const listings = films.map((f) => ({ ...f, id: filmId(f) }));

export default function Page() {
  return (
    <>
      <Board films={listings} />
      <footer className="w">
        <p>Listings last checked {fmt(meta.checked, { day: 'numeric', month: 'long', year: 'numeric' })}. History starts on 15 June 2026. Older dates come from published release lists, which can miss small films or keep a date that later moved. Upcoming dates can change at short notice.</p>
        <p>Posters and TMDB scores come from <a className="in" href="https://www.themoviedb.org/">TMDB</a>. This product uses the TMDB API but is not endorsed or certified by TMDB. IMDb, Rotten Tomatoes and Metacritic scores, where shown, come through OMDb.</p>
        <div>{meta.sources.filter(([, url]) => url.startsWith('https:')).map(([name, url]) => <a key={url} href={url} target="_blank" rel="noopener">{name}</a>)}</div>
      </footer>
    </>
  );
}
