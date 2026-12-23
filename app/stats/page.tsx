"use client";

import { ArrowLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Disc } from "@/components/ui";
import { findPlayer, leagueStats, makeRate, winRate, type Career, type League, type LeagueRecord } from "@/lib/league";
import { hex, listNames, percent, plural, shortDate } from "@/lib/looks";
import { useLeague } from "@/lib/store";

type Metric = { label: string; value: (c: Career) => number | null; show: (n: number) => string; detail: (c: Career) => string; max?: number };

const whole = (n: number) => String(Math.round(n));
const inMatches = (c: Career) => `in ${plural(c.matches, "match", "matches")}`;
const average = (c: Career) => c.history.reduce((n, h) => n + h.points, 0) / c.matches;

const METRICS: Metric[] = [
  { label: "Putts made", value: makeRate, show: percent, detail: (c) => `${c.makes} of ${c.putts}`, max: 1 },
  { label: "Win rate", value: winRate, show: percent, detail: (c) => [c.wins, c.losses, ...(c.ties ? [c.ties] : [])].join("–"), max: 1 },
  { label: "Wins", value: (c) => c.wins, show: whole, detail: inMatches },
  { label: "Average points", value: average, show: whole, detail: inMatches },
  { label: "Sweeps", value: (c) => c.sweeps, show: whole, detail: inMatches },
  { label: "Matches", value: (c) => c.matches, show: whole, detail: (c) => plural(c.putts, "putt") },
];

export default function StatsPage() {
  const league = useLeague();
  if (!league) return null;
  const stats = leagueStats(league);
  const { points, rate, streak, margin } = stats.records;

  return (
    <main className="page">
      <header className="page-head">
        <Link href="/" className="icon-button" aria-label="Back to the league"><ArrowLeft /></Link>
        <h1>All-time stats</h1>
      </header>

      {stats.matches === 0 ? (
        <section className="card">
          <p className="empty">Finish your first match and the league&rsquo;s stats and records will start here.</p>
        </section>
      ) : (
        <>
          <dl className="tiles">
            <div><dt>Matches</dt><dd>{stats.matches}</dd></div>
            <div><dt>Holes played</dt><dd>{stats.holes.toLocaleString()}</dd></div>
            <div><dt>Putts made</dt><dd>{stats.makes.toLocaleString()}</dd></div>
          </dl>

          <Leaders league={league} careers={stats.careers} />

          <section className="card">
            <h2>League records</h2>
            <ul className="history records">
              <RecordRow league={league} title="Most points in a match" record={points} show={whole} />
              <RecordRow league={league} title="Best putting in a match" record={rate} show={percent} />
              <RecordRow league={league} title="Most sweeps in a row" record={streak} show={whole} />
              <RecordRow league={league} title="Biggest winning margin" record={margin} show={whole} />
            </ul>
            <p className="note">A sweep is a hole where every putt went in.</p>
          </section>
        </>
      )}
    </main>
  );
}

/** Pick a stat and the players glide into order. */
function Leaders({ league, careers }: { league: League; careers: Career[] }) {
  const [picked, setPicked] = useState(0);
  const metric = METRICS[picked];
  const score = (c: Career) => metric.value(c) ?? -1;
  const ranked = [...careers].sort((a, b) => score(b) - score(a) || b.putts - a.putts);
  const max = metric.max ?? Math.max(1, ...ranked.map(score));
  // Keep DOM order fixed and move rows with transforms so they can animate.
  const stable = ranked.map((c, place) => ({ c, place })).sort((a, b) => (a.c.playerId < b.c.playerId ? -1 : 1));

  return (
    <section className="card">
      <h2>Leaderboard</h2>
      <div className="metrics" role="radiogroup" aria-label="Rank players by">
        {METRICS.map((m, i) => (
          <label key={m.label}><input type="radio" name="metric" checked={i === picked} onChange={() => setPicked(i)} />{m.label}</label>
        ))}
      </div>
      <ol className="leaders" style={{ height: ranked.length * 64 }}>
        {stable.map(({ c, place }) => {
          const player = findPlayer(league, c.playerId);
          const value = metric.value(c);
          const rank = 1 + ranked.filter((o) => score(o) > score(c)).length;
          const shown = value === null ? "–" : metric.show(value);
          return (
            <li key={c.playerId} style={{ transform: `translateY(${place * 64}px)` }}>
              <Link href={`/player/${c.playerId}`} aria-label={`${rank}. ${player.name}, ${metric.label.toLowerCase()} ${shown}, ${metric.detail(c)}`}>
                <span className="race-rank">{rank}</span>
                <Disc player={player} size={40} />
                <span className="who">
                  <span><strong>{player.name}</strong><small>{metric.detail(c)}</small></span>
                  <span className="meter"><i style={{ width: `${(Math.max(0, value ?? 0) / max) * 100}%`, background: hex(player) }} /></span>
                </span>
                <b>{shown}</b>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function RecordRow({ league, title, record, show }: { league: League; title: string; record?: LeagueRecord; show: (n: number) => string }) {
  if (!record) return null;
  const holders = record.playerIds.map((id) => findPlayer(league, id));
  return (
    <li>
      <Link href={`/match/${record.matchId}`}>
        <span className="disc-stack">{holders.slice(0, 3).map((p) => <Disc key={p.id} player={p} size={38} />)}</span>
        <span className="who"><strong>{title}</strong><small>{listNames(holders.map((p) => p.name))}, {shortDate(record.at)}</small></span>
        <span className="record">{show(record.value)}</span>
        <ChevronRight className="go" />
      </Link>
    </li>
  );
}
