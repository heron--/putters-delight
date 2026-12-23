"use client";

import { ArrowLeft, Pencil, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Basket } from "@/components/basket";
import { ScoreChart, StatTable } from "@/components/charts";
import { Disc } from "@/components/ui";
import { activeMatch, countMakes, createMatch, findPlayer, makeRate, reopenMatch, results, spots, standings, type League, type Line, type Match } from "@/lib/league";
import { listNames, percent, plural, shortDate } from "@/lib/looks";
import { update, useLeague } from "@/lib/store";

export default function ResultPage() {
  const league = useLeague();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  if (!league) return null;
  const match = league.matches.find((m) => m.id === id);
  if (!match) {
    return (
      <main className="page">
        <section className="card"><h1>Match not found</h1><p>It may have been deleted, or played on another device.</p><Link href="/" className="button primary wide">Back to the league</Link></section>
      </main>
    );
  }

  const lines = standings(match);
  const outcome = results(match);
  const top = lines.filter((l) => outcome[l.playerId] === "win" || outcome[l.playerId] === "tie");
  const heroes = top.length ? top : lines.slice(0, 1);
  const names = listNames(heroes.map((l) => findPlayer(league, l.playerId).name));
  const runnerUp = lines.find((l) => l.rank > 1 && l.holesPlayed > 0);
  const live = activeMatch(league);
  const regulars = match.entries.filter((e) => !e.out).map((e) => e.playerId).filter((p) => !findPlayer(league, p).archived);

  function rematch() {
    update((l) => {
      const m = l.matches.find((x) => x.id === id)!;
      const rounds = m.rounds.map(({ perPutt, bonus }) => ({ perPutt, bonus }));
      const first = m.rounds[0].holes;
      l.matches.push(createMatch(regulars, { rounds, holes: first.length, attempts: first[0].attempts }));
    });
    router.push("/match");
  }

  return (
    <main className="page">
      <header className="page-head">
        <Link href="/" className="icon-button" aria-label="Back to the league"><ArrowLeft /></Link>
        <span>{shortDate(match.startedAt)}</span>
      </header>

      <section className="winner">
        <Basket player={findPlayer(league, heroes[0].playerId)} size={190} />
        <h1>{top.length > 1 ? `${names} tie` : top.length ? `${names} wins` : `Nice session, ${names}`}</h1>
        <p>
          {plural(heroes[0].points, "point")}
          {top.length === 1 && runnerUp && `, ${heroes[0].points - runnerUp.points} clear of ${findPlayer(league, runnerUp.playerId).name}`}
          {top.length > 1 && " each. Good putting all round"}.
        </p>
      </section>

      <div className="actions">
        <button type="button" className="button primary" disabled={!!live || !regulars.length} onClick={rematch}><RotateCcw /> Rematch</button>
        <button type="button" className="button" disabled={!!live} onClick={() => { update((l) => reopenMatch(l.matches.find((m) => m.id === id)!)); router.push("/match"); }}><Pencil /> Fix scores</button>
      </div>
      {live && <p className="note">Finish the match in progress to rematch or fix scores here.</p>}

      <Highlights league={league} match={match} lines={lines} />
      <section className="card"><h2>How it went</h2><ScoreChart league={league} match={match} lines={lines} /><StatTable league={league} match={match} lines={lines} /></section>
      <section className="card"><h2>Scorecard</h2><Scorecard league={league} match={match} /></section>

      <button type="button" className="button quiet danger" onClick={() => {
        update((l) => { l.matches = l.matches.filter((m) => m.id !== id); }, "Match deleted.");
        router.replace("/");
      }}><Trash2 /> Delete this match</button>
    </main>
  );
}

function Highlights({ league, match, lines }: { league: League; match: Match; lines: Line[] }) {
  const played = lines.filter((l) => l.holesPlayed > 0);
  const best = (score: (l: Line) => number) => {
    const top = Math.max(...played.map(score));
    const who = played.filter((l) => score(l) === top);
    // An award everybody wins isn't much of an award.
    return { top, who: who.length === played.length && played.length > 1 ? [] : who };
  };
  const last = match.rounds.length - 1;
  const rate = best((l) => makeRate(l) ?? 0);
  const streak = best((l) => l.bestStreak);
  const closer = best((l) => l.roundPoints[last]);
  const awards = [
    rate.top > 0 && { title: "Steadiest hand", who: rate.who, detail: `${percent(rate.top)} of putts made` },
    streak.top > 1 && { title: "Hot streak", who: streak.who, detail: `${streak.top} sweeps in a row` },
    last > 0 && closer.top > 0 && { title: "Strong finish", who: closer.who, detail: `${plural(closer.top, "point")} in the last round` },
  ].filter((a) => a && a.who.length > 0) as { title: string; who: Line[]; detail: string }[];
  if (!awards.length) return null;
  return (
    <section className="card awards">
      <h2>Highlights</h2>
      <ul>
        {awards.map((a) => (
          <li key={a.title}>
            <span className="disc-stack">{a.who.slice(0, 3).map((l) => <Disc key={l.playerId} player={findPlayer(league, l.playerId)} size={38} />)}</span>
            <span className="who"><strong>{a.title}</strong><small>{listNames(a.who.map((l) => findPlayer(league, l.playerId).name))}, {a.detail}</small></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Scorecard({ league, match }: { league: League; match: Match }) {
  const all = spots(match);
  return (
    <div className="scroll-x">
      <table className="scorecard">
        <thead>
          <tr><td />{match.rounds.map((r, i) => <th key={r.id} colSpan={r.holes.length} scope="colgroup">Round {i + 1}</th>)}</tr>
          <tr><td />{all.map((s) => <th key={s.hole.id} scope="col" className={s.holeIndex === 0 ? "first" : ""}>{s.holeIndex + 1}</th>)}</tr>
        </thead>
        <tbody>
          {match.entries.map((e) => (
            <tr key={e.playerId}>
              <th scope="row"><Disc player={findPlayer(league, e.playerId)} size={26} /><span className="sr-only">{findPlayer(league, e.playerId).name}</span></th>
              {all.map((s) => {
                const marks = match.marks[e.playerId][s.hole.id];
                const makes = countMakes(marks, s.hole);
                return (
                  <td key={s.hole.id} className={s.holeIndex === 0 ? "first" : ""} aria-label={marks ? `${makes} of ${s.hole.attempts}` : "Not played"}>
                    {marks ? <span className={makes === s.hole.attempts ? "full" : makes ? "some" : ""}>{makes}</span> : <span className="none">·</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
