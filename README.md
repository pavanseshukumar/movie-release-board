# Movie release board

New movies in India, day by day, in theatres and on OTT apps. Built with Next.js, with posters and ratings from TMDB (and IMDb, Rotten Tomatoes and Metacritic scores through OMDb, if you add that key).

## Put it online

1. Create an empty GitHub repository and upload everything in this folder.
2. In Netlify, choose **Add new project > Import an existing project** and pick the repository. The build settings come from `netlify.toml`.
3. Before the first deploy, add the environment variable `TMDB_API_KEY`. Optional: `OMDB_API_KEY`, for IMDb, Rotten Tomatoes and Metacritic scores.
4. Deploy. If you add or change a key later, deploy again.

Never put a key in the code or in a variable that starts with `NEXT_PUBLIC_`, because visitors could read it.

## Run it on your computer

Needs Node 22 or later.

    npm install
    cp .env.example .env.local   # then add your key to .env.local
    npm run dev

If your network blocks TMDB, set `TMDB_API_BASE=https://api.tmdb.org/3` in `.env.local`.

## How it works

- `data/releases.json` holds the listings and `data/meta.json` holds the "last checked" date. Pushing a change to either one redeploys the site.
- `app/api/film/[id]` looks up one film's poster and scores on the server, so the key stays private. Results are cached for a day. Only films on the board can be looked up.
- Posters load through the site's own image service, so visitors whose network blocks TMDB can still see them.
- Saved and watched films stay in each visitor's browser.

## Fix a wrong or missing poster

Matching is strict: if nothing fits the title, language and year, the film shows a plain title card. To set one by hand, add a line to `data/tmdb-overrides.json`:

    { "king--in-theatres": "movie/12345" }

The left side is the title and platform in lower case with dashes, joined by `--`. The right side is from the film's TMDB address. Use `"none"` to remove a wrong match.

## Before you share it

TMDB asks sites that use its API to credit it and show its logo. The credit line is in the footer. Add the logo from https://www.themoviedb.org/about/logos-attribution. The free API is for non-commercial use.

## Tests

    npm test
