import films from '@/data/releases.json';
import overrides from '@/data/tmdb-overrides.json';
import { filmId } from '@/lib/films.mjs';
import { lookUp } from '@/lib/ratings.mjs';

// Only films on the board can be looked up, so this can't be used as an open TMDB proxy.
const byId = new Map(films.map((f) => [filmId(f), f]));
const none = { 'Cache-Control': 'no-store' };

export async function GET(_request, { params }) {
  const { id } = await params;
  const film = byId.get(id);
  if (!film) return Response.json({ error: 'Unknown film' }, { status: 404, headers: none });
  if (!process.env.TMDB_API_KEY) return Response.json({ found: false, setup: true }, { headers: none });
  try {
    const result = await lookUp(film, overrides[id]);
    // Without the OMDb scores, keep the answer for only a minute so they appear soon after they work.
    if (result.partial) return Response.json(result, { headers: { 'Cache-Control': 'public, max-age=60' } });
    return Response.json(result, {
      headers: {
        'Cache-Control': 'public, max-age=3600',
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch (error) {
    console.error('Lookup failed:', id, error.message);
    return Response.json({ error: 'Lookup failed' }, { status: 502, headers: none });
  }
}
