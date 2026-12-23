"use client";

import { ArrowLeft, ArrowRight, ChartNoAxesColumn, Flag, House, Plus, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdjustSheet } from "@/components/adjust-sheet";
import { leadText, Race, ScoreChart, StatTable } from "@/components/charts";
import { Pager } from "@/components/pager";
import { Disc, Sheet } from "@/components/ui";
import {
  activeMatch, addHole, addRound, countMakes, findPlayer, finishMatch, goTo, holePoints, lastPlayed, LIMITS, playedThrough, spots, standings,
  togglePutt, type League, type Line, type Match, type Spot,
} from "@/lib/league";
import { plural } from "@/lib/looks";
import { update, useLeague } from "@/lib/store";

export default function MatchPage() {
  const league = useLeague();
  const router = useRouter();
  const match = league && activeMatch(league);
  const leaving = useRef(false);

  useEffect(() => {
    if (league && !match && !leaving.current) router.replace("/");
  }, [league, match, router]);

  if (!league || !match) return null;
  return <Play league={league} match={match} leaving={leaving} />;
}

function payText(s: Spot) {
  const { round, hole } = s;
  const all = holePoints(round, hole.attempts, hole.attempts);
  if (hole.attempts === 1) return `${plural(round.perPutt, "point")} if it drops`;
  return `${round.perPutt} a putt, ${all} for ${hole.attempts === 2 ? "both" : `all ${hole.attempts}`}`;
}

function Play({ league, match, leaving }: { league: League; match: Match; leaving: React.RefObject<boolean> }) {
  const router = useRouter();
  const [sheet, setSheet] = useState<"stats" | "adjust" | null>(null);
  const [rattle, setRattle] = useState({ n: 0, hard: false });
  const all = spots(match);
  const at = Math.min(match.cursor, all.length);
  const spot = all[at] as Spot | undefined;
  const lines = standings(match);
  const edit = (change: (m: Match) => void) => update((l) => change(activeMatch(l)!));
  const go = (i: number) => edit((m) => goTo(m, i));

  function putt(playerId: string, s: Spot, k: number) {
    const before = match.marks[playerId][s.hole.id];
    const made = !before?.[k];
    edit((m) => togglePutt(m, playerId, s.hole.id, k));
    if (!made) return;
    const hard = s.hole.attempts > 1 && countMakes(before, s.hole) + 1 === s.hole.attempts;
    setRattle((r) => ({ n: r.n + 1, hard }));
    navigator.vibrate?.(hard ? [12, 40, 18] : 10);
  }

  function finish() {
    leaving.current = true;
    const { id } = match;
    if (lastPlayed(match) < 0) {
      update((l) => { l.matches = l.matches.filter((m) => m.id !== id); }, "Nothing was scored, so the match wasn't saved.");
      return router.replace("/");
    }
    update((l) => finishMatch(l.matches.find((m) => m.id === id)!));
    router.replace(`/match/${id}`);
  }

  function remove() {
    leaving.current = true;
    update((l) => { l.matches = l.matches.filter((m) => m.id !== match.id); }, "Match deleted.");
    router.replace("/");
  }

  return (
    <main className="match">
      <header className="match-band">
        <nav>
          <Link href="/" className="icon-button" aria-label="League"><House /></Link>
          <span>
            <button type="button" className="icon-button" onClick={() => setSheet("stats")} aria-label="Match stats"><ChartNoAxesColumn /></button>
            <button type="button" className="icon-button" onClick={() => setSheet("adjust")} aria-label="Adjust match"><SlidersHorizontal /></button>
          </span>
        </nav>
        {spot ? (
          <h1 key={spot.hole.id} aria-live="polite"><small>Round {spot.roundIndex + 1}</small> Hole {spot.holeIndex + 1}</h1>
        ) : <h1 key="end" aria-live="polite"><small>Wrap up</small> Finish</h1>}
        <p>{spot ? payText(spot) : "Check the card, then finish."}</p>
      </header>
      <Chains key={rattle.n} hard={rattle.hard} still={rattle.n === 0} />

      <HoleRail match={match} all={all} at={at} go={go} />

      <Pager index={at} count={all.length + 1} onChange={go} pageKey={(i) => all[i]?.hole.id ?? "end"}>
        {(i) => all[i]
          ? <HoleCard league={league} match={match} spot={all[i]} lines={lines} onPutt={putt} />
          : <WrapUp league={league} match={match} lines={lines} edit={edit} />}
      </Pager>

      <section className="race-panel">
        <h2><span key={leadText(league, lines)} className="swap">{leadText(league, lines)}</span><small>Points</small><small>Made</small></h2>
        <Race league={league} lines={lines} />
        <button type="button" className="cover" onClick={() => setSheet("stats")} aria-label="Open match stats" />
      </section>

      <div className="bottom-bar">
        <button type="button" className="button round" disabled={at === 0} onClick={() => go(at - 1)} aria-label="Previous hole"><ArrowLeft /></button>
        {spot
          ? <button type="button" className="button primary wide big" onClick={() => go(at + 1)}>
              {at === all.length - 1 ? "Wrap up" : all[at + 1].holeIndex === 0 ? `On to round ${spot.roundIndex + 2}` : "Next hole"} <ArrowRight />
            </button>
          : <button type="button" className="button primary wide big" onClick={finish}><Flag /> Finish match</button>}
      </div>

      <Sheet open={sheet === "stats"} onClose={() => setSheet(null)} title={leadText(league, lines)}>
        <ScoreChart league={league} match={match} lines={lines} />
        <StatTable league={league} match={match} lines={lines} />
        <p className="note">A sweep is a hole where every putt went in.</p>
        <button type="button" className="button wide" onClick={finish}><Flag /> Finish match now</button>
      </Sheet>
      <AdjustSheet league={league} match={match} open={sheet === "adjust"} onClose={() => setSheet(null)} onDelete={remove} />
    </main>
  );
}

function Chains({ hard, still }: { hard: boolean; still: boolean }) {
  return (
    <div className={`chains ${still ? "" : hard ? "rattle hard" : "rattle"}`} aria-hidden>
      {Array.from({ length: 19 }, (_, i) => {
        const fromMiddle = Math.abs(i - 9) / 9;
        return <i key={i} style={{ height: 34 - fromMiddle ** 2 * 20, animationDelay: `${fromMiddle * 90}ms` }} />;
      })}
    </div>
  );
}

function HoleRail({ match, all, at, go }: { match: Match; all: Spot[]; at: number; go: (i: number) => void }) {
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = rail.current;
    const here = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && here) el.scrollTo({ left: here.offsetLeft - el.clientWidth / 2 + here.clientWidth / 2, behavior: "smooth" });
  }, [at, all.length]);
  return (
    <nav className="rail" ref={rail} aria-label="Holes">
      {all.map((s, i) => (
        <span key={s.hole.id}>
          {s.holeIndex === 0 && <small>Rd {s.roundIndex + 1}</small>}
          <button type="button" onClick={() => go(i)} aria-current={i === at ? "step" : undefined}
            aria-label={`Round ${s.roundIndex + 1}, hole ${s.holeIndex + 1}`}
            className={match.entries.some((e) => match.marks[e.playerId][s.hole.id]) ? "played" : ""}>{s.holeIndex + 1}</button>
        </span>
      ))}
      <button type="button" onClick={() => go(all.length)} aria-current={at === all.length ? "step" : undefined} aria-label="Wrap up"><Flag /></button>
    </nav>
  );
}

function HoleCard({ league, match, spot, lines, onPutt }: {
  league: League; match: Match; spot: Spot; lines: Line[]; onPutt: (playerId: string, s: Spot, k: number) => void;
}) {
  const { hole, round } = spot;
  // People who left still show on holes they played, so those can be corrected.
  const here = match.entries.filter((e) => !e.out || match.marks[e.playerId][hole.id]);
  if (!here.length) return <p className="empty">Everyone has left. Add players from Adjust, or finish the match.</p>;
  return (
    <ul className={`card-rows ${hole.attempts > 3 ? "many" : hole.attempts === 3 ? "three" : ""}`}>
      {here.map((e) => {
        const player = findPlayer(league, e.playerId);
        const marks = match.marks[e.playerId][hole.id];
        const makes = countMakes(marks, hole);
        const gained = holePoints(round, hole.attempts, makes);
        const total = lines.find((l) => l.playerId === e.playerId)!.points;
        return (
          <li key={e.playerId}>
            <Disc player={player} size={42} />
            <span className="who">
              <strong>{player.name}</strong>
              <small key={gained} className={gained ? "gained swap" : ""}>{gained ? `+${gained} this hole` : marks === null ? "Sat this one out" : "\u00a0"}</small>
            </span>
            <output className="total" aria-label={`${player.name} total`}><span key={total} className="pop">{total}</span></output>
            <span className="putts" style={{ "--n": hole.attempts } as React.CSSProperties}>
              {Array.from({ length: hole.attempts }, (_, k) => (
                <button key={k} type="button" className="putt" aria-pressed={!!marks?.[k]} aria-label={`${player.name}, putt ${k + 1}`} onClick={() => onPutt(e.playerId, spot, k)}>
                  {marks?.[k] && <Disc player={player} size={48} className="drop" />}
                </button>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function WrapUp({ league, match, lines, edit }: { league: League; match: Match; lines: Line[]; edit: (change: (m: Match) => void) => void }) {
  const leaders = lines.filter((l) => l.rank === 1);
  const tied = leaders.length > 1 && leaders[0].points > 0;
  const lastRound = match.rounds.length - 1;
  const total = spots(match).length;
  const unplayed = total - playedThrough(match);
  const blank = total - unplayed - 1 - lastPlayed(match);
  return (
    <div className="wrap-up">
      <h2>{tied ? "It's a tie at the top" : lines.length > 1 && leaders[0].points > 0 ? `${findPlayer(league, leaders[0].playerId).name} is on top` : "Ready when you are"}</h2>
      <p>{tied ? "Settle it with a playoff hole, or shake hands and call it even." : "Not done putting? Keep it going."}</p>
      {blank > 0 && <p>Nobody has a putt marked on the last {blank === 1 ? "hole" : `${blank} holes`}. Finish now and everyone gets misses there.</p>}
      {unplayed > 0 && <p>{plural(unplayed, "hole")} not played yet. Finish now and {unplayed === 1 ? "it" : "they"} won&rsquo;t count against anyone.</p>}
      <div className="actions">
        <button type="button" className="button" disabled={match.rounds[lastRound].holes.length >= LIMITS.holes}
          onClick={() => edit((m) => { const end = spots(m).length; addHole(m, lastRound); goTo(m, end); })}><Plus /> {tied ? "Playoff hole" : "Another hole"}</button>
        <button type="button" className="button" disabled={match.rounds.length >= LIMITS.rounds}
          onClick={() => edit((m) => { const end = spots(m).length; addRound(m); goTo(m, end); })}><Plus /> Another round</button>
      </div>
    </div>
  );
}
