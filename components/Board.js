'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { THEATRES, LONG, addDays, fmt, iso, matches, monday, parse } from '@/lib/films.mjs';
import { FilmRow, MiniFilm } from './Film';

const KEY = 'movie-board';
const VIEWS = [['day', 'Day'], ['week', 'Week'], ['cal', 'Calendar']];
const uniq = (list) => [...new Set(list)];
const toggled = (set, id) => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; };

function Switch({ label, options, value, onChange, className = '' }) {
  return (
    <div className={`seg ${className}`} role="group" aria-label={label}>
      {options.map(([v, text, name]) => <button key={v} type="button" aria-label={name} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

/** Keeps the pressed button of a sideways strip in view. */
function Strip({ id, label, at, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const strip = ref.current, on = strip.querySelector('[aria-pressed=true]');
    strip.scrollLeft = on ? on.offsetLeft - strip.offsetLeft - 16 : 0;
  }, [at]);
  return <nav id={id} aria-label={label} ref={ref}>{children}</nav>;
}

export default function Board({ films }) {
  // Dates and saved marks belong to the visitor, so the board draws once the browser is ready.
  const [today, setToday] = useState('');
  const [view, setView] = useState('day');
  const [start, setStart] = useState('');
  const [month, setMonth] = useState('');
  const [week, setWeek] = useState('');
  const [filter, setFilter] = useState({ where: '', lang: '', kind: 'movie' });
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [saved, setSaved] = useState(() => new Set());
  const [watched, setWatched] = useState(() => new Set());
  const [sheet, setSheet] = useState(null);
  const dialog = useRef(null);

  useEffect(() => {
    try {
      const old = JSON.parse(localStorage.getItem(KEY) || '{}');
      setSaved(new Set(old.saved)); setWatched(new Set(old.watched));
      if (VIEWS.some(([v]) => v === old.view)) setView(old.view);
      if (old.filter) setFilter((f) => ({ ...f, ...old.filter }));
    } catch {}
    const t = iso(new Date());
    setStart(t); setMonth(t.slice(0, 7)); setWeek(monday(t)); setToday(t);
  }, []);
  useEffect(() => {
    if (!today) return;
    try { localStorage.setItem(KEY, JSON.stringify({ saved: [...saved], watched: [...watched], view, filter })); } catch {}
  }, [today, saved, watched, view, filter]);
  useEffect(() => {
    if (sheet && !dialog.current.open) { dialog.current.showModal(); dialog.current.scrollTop = 0; }
    if (!sheet && dialog.current?.open) dialog.current.close();
  }, [sheet]);

  const q = query.trim().toLowerCase();
  const hits = useMemo(() => films.filter((f) => matches(f, filter)
    && (!q || `${f.title} ${f.cast} ${f.note}`.toLowerCase().includes(q))
    && (!onlyMine || saved.has(f.id))), [films, filter, q, onlyMine, saved]);
  const byDay = useMemo(() => hits.reduce((days, f) => { (days[f.date] ??= []).push(f); return days; }, {}), [hits]);

  const wide = !!q || onlyMine;
  const on = (d) => byDay[d] || [];
  const rowProps = (f) => ({ film: f, today, saved: saved.has(f.id), watched: watched.has(f.id),
    onSave: (id) => setSaved((s) => toggled(s, id)), onWatch: (id) => setWatched((s) => toggled(s, id)) });

  const groups = (list, note) => uniq(list.map((f) => f.where)).map((where) => (
    <div className="pl" key={where}><h3>{where}</h3>
      <ul>{list.filter((f) => f.where === where).map((f) => <FilmRow key={f.id} {...rowProps(f)} note={note?.(f)} />)}</ul>
    </div>));
  const daySection = (d) => (
    <section className="day" key={d}>
      <h2>{fmt(d, LONG)}<span>{d === today ? 'New today' : d === addDays(today, 1) ? 'Tomorrow' : ''}</span></h2>
      {on(d).length ? groups(on(d)) : <p className="msg">Nothing listed for this day with these filters.</p>}
    </section>);

  if (!today) return <Shell><p className="msg">Loading releases…</p></Shell>;

  const days = uniq([...Object.keys(byDay), today]).sort();
  const months = uniq([...films.map((f) => f.date.slice(0, 7)), today.slice(0, 7)]).sort();
  const inMonth = days.filter((d) => d.startsWith(month));
  const goMonth = (m) => { setMonth(m); setStart(today.startsWith(m) ? today : `${m}-01`); };
  const changeView = (v) => { setView(v); setStart(today); setMonth(today.slice(0, 7)); setWeek(monday(today)); };

  function results() {
    if (!hits.length) return <p className="msg">{onlyMine && !saved.size ? 'Your list is empty. Tap Save on a film to add it.' : 'No matches with these filters.'}</p>;
    return Object.keys(byDay).sort().reverse().map(daySection);
  }
  function dayView() {
    const recent = hits.filter((f) => f.date < today && f.date >= addDays(today, -7) && !watched.has(f.id))
      .sort((a, b) => b.date.localeCompare(a.date));
    const show = start === today ? days.filter((d) => d >= today) : inMonth.filter((d) => d >= start);
    if (!show.length) return <p className="msg">Nothing listed this month with these filters.</p>;
    const list = show.map(daySection);
    if (start === today && recent.length) list.splice(1, 0,
      <section className="day" key="recent"><h2>Also new this week<span>Out in the past 7 days</span></h2>
        {groups(recent, (f) => `Out since ${fmt(f.date, { weekday: 'short', day: 'numeric', month: 'short' })}`)}</section>);
    return list;
  }
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  function weekView() {
    return weekDays.map((d) => {
      const list = [...on(d)].sort((a, b) => (b.where === THEATRES) - (a.where === THEATRES) || a.where.localeCompare(b.where));
      return (
        <section key={d} className={d === today ? 'wd now' : 'wd'}>
          <h2 aria-label={fmt(d, LONG)}>{d === today ? 'Today' : fmt(d, { weekday: 'short' })}<b>{parse(d).getDate()}</b></h2>
          <div>{list.length
            ? list.map((f) => <MiniFilm key={f.id} film={f} saved={saved.has(f.id)} watched={watched.has(f.id)} onOpen={(id) => setSheet({ film: id })} />)
            : <p>{filter.kind ? 'No movies' : 'Nothing'} listed{filter.where || filter.lang ? ' with these filters' : ''}</p>}</div>
        </section>);
    });
  }
  function calendarView() {
    const [y, m] = month.split('-').map(Number);
    const dates = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
    const lead = (parse(dates[0]).getDay() + 6) % 7;
    const picked = start.startsWith(month) && (on(start).length || start === today) ? start : dates.find((d) => on(d).length) || dates[0];
    return (<>
      <div id="cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span className="h" key={d}>{d}</span>)}
        {dates.map((d, i) => (
          <button key={d} type="button" style={i ? undefined : { gridColumn: lead + 1 }} className={d === today ? 'now' : ''}
            aria-pressed={d === picked} aria-label={`${fmt(d, LONG)}, ${on(d).length} releases`} disabled={!on(d).length && d !== today} onClick={() => setStart(d)}>
            <b>{i + 1}</b>{on(d).length > 0 && <em>{on(d).length}</em>}{on(d).slice(0, 2).map((f) => <small key={f.id}>{f.title}</small>)}
          </button>))}
      </div>
      {daySection(picked)}
    </>);
  }

  const lastDate = films.reduce((a, f) => (f.date > a ? f.date : a), today);
  const firstDate = films.reduce((a, f) => (f.date < a ? f.date : a), today);
  const thisWeek = monday(today), weekEnd = addDays(week, 6), weekFilms = weekDays.flatMap(on);
  const inCinemas = weekFilms.filter((f) => f.where === THEATRES).length;
  const weekName = { [thisWeek]: 'This week: ', [addDays(thisWeek, 7)]: 'Next week: ', [addDays(thisWeek, -7)]: 'Last week: ' }[week] || '';
  const from = filter.where === THEATRES ? THEATRES : filter.where ? '*' : '';
  const app = ['', '*', THEATRES].includes(filter.where) ? '' : filter.where;

  function sheetBody() {
    if (sheet.film) {
      const f = films.find((x) => x.id === sheet.film);
      return [`${f.where}, ${fmt(f.date, { weekday: 'short', day: 'numeric', month: 'short' })}`,
        <div id="det" className="pl" key="d"><ul><FilmRow {...rowProps(f)} /></ul></div>];
    }
    const k = sheet.pick, isApp = k === 'where', any = isApp ? '*' : '';
    const pool = films.filter((f) => matches(f, { ...filter, [k]: any })), count = {};
    const values = (f) => (isApp ? [f.where] : f.lang);
    pool.forEach((f) => values(f).forEach((v) => { count[v] = (count[v] || 0) + 1; }));
    const all = uniq(films.flatMap(values)).filter((v) => v !== THEATRES).sort((a, b) => (count[b] || 0) - (count[a] || 0) || a.localeCompare(b));
    return [isApp ? 'OTT app' : 'Language',
      <div id="opts" key="o">{[any, ...all].map((v) => (
        <button key={v} type="button" aria-pressed={v === filter[k]} onClick={() => { setFilter({ ...filter, [k]: v }); setSheet(null); }}>
          <span>{v === '*' ? 'All OTT apps' : v || 'Any language'}</span><small>{v === any ? pool.length : count[v] || 0}</small></button>))}</div>];
  }
  const [sheetTitle, sheetContent] = sheet ? sheetBody() : [];

  const top = !wide && (<>
    <Switch label="View" className="view" options={VIEWS} value={view} onChange={changeView} />
    {view === 'week' ? (
      <div className="w" id="wk">
        <button type="button" aria-label="Previous week" disabled={week <= monday(firstDate)} onClick={() => setWeek(addDays(week, -7))}>‹</button>
        <div aria-live="polite">
          <b>{week.slice(0, 7) === weekEnd.slice(0, 7) ? parse(week).getDate() : fmt(week, { day: 'numeric', month: 'long' })} – {fmt(weekEnd, { day: 'numeric', month: 'long' })}</b>
          <small>{weekName}{inCinemas} in theatres, {weekFilms.length - inCinemas} on OTT</small>
          {week !== thisWeek && <button type="button" id="now" onClick={() => setWeek(thisWeek)}>Go to this week</button>}
        </div>
        <button type="button" aria-label="Next week" disabled={week >= monday(lastDate)} onClick={() => setWeek(addDays(week, 7))}>›</button>
      </div>
    ) : <Strip id="months" label="Pick a month" at={`${month}${view}`}>
      {months.map((m) => <button key={m} type="button" aria-pressed={m === month} onClick={() => goMonth(m)}>{fmt(`${m}-01`, { month: 'long' })}</button>)}
    </Strip>}
    {view === 'day' && <Strip id="days" label="Pick a day" at={`${month}${JSON.stringify(filter)}`}>
      {inMonth.map((d) => <button key={d} type="button" aria-pressed={d === start} aria-label={`${fmt(d, LONG)}, ${on(d).length} releases`} onClick={() => setStart(d)}>
        <small>{d === today ? 'Today' : fmt(d, { weekday: 'short' })}</small><b>{parse(d).getDate()}</b><small>{on(d).length} new</small></button>)}
    </Strip>}
  </>);

  return (
    <Shell top={top}>
      <form id="f" onSubmit={(e) => e.preventDefault()}>
        <Switch label="OTT or theatres" className="from" options={[['', 'All'], ['*', 'OTT'], [THEATRES, 'Theatres']]} value={from} onChange={(where) => setFilter({ ...filter, where })} />
        <input id="q" type="search" placeholder="Search film or actor" aria-label="Search film or actor" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className={app ? 'pick on' : 'pick'} type="button" aria-haspopup="dialog" onClick={() => setSheet({ pick: 'where' })}><span>{app || 'OTT app'}</span></button>
        <button className={filter.lang ? 'pick on' : 'pick'} type="button" aria-haspopup="dialog" onClick={() => setSheet({ pick: 'lang' })}><span>{filter.lang || 'Any language'}</span></button>
        <Switch label="Type" options={[['movie', 'Movies'], ['', '+Shows', 'Movies and shows']]} value={filter.kind} onChange={(kind) => setFilter({ ...filter, kind })} />
        <button id="mine" type="button" aria-pressed={onlyMine} onClick={() => setOnlyMine(!onlyMine)}>My list</button>
      </form>
      <div>{wide ? results() : view === 'week' ? weekView() : view === 'cal' ? calendarView() : dayView()}</div>
      <dialog ref={dialog} aria-labelledby="st" onClose={() => setSheet(null)} onClick={(e) => e.target === dialog.current && setSheet(null)}>
        {sheet && <><div id="sh"><h2 id="st">{sheetTitle}</h2><button type="button" onClick={() => setSheet(null)}>Close</button></div>{sheetContent}</>}
      </dialog>
    </Shell>
  );
}

function Shell({ top, children }) {
  return (<>
    <header className="w"><h1>Movie release board</h1><p>What's new to watch in India today, and where to find it.</p></header>
    {top}
    <div className="bulbs" />
    <main><div className="w">{children}</div></main>
    <div className="bulbs" />
  </>);
}
