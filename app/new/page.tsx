"use client";

import { ArrowLeft, ArrowRight, Plus, Shuffle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlayerSheet } from "@/components/player-form";
import { PointsTable } from "@/components/points-table";
import { Disc, Stepper } from "@/components/ui";
import { activeMatch, createMatch, finishedMatches, LIMITS, type League, type Setup } from "@/lib/league";
import { plural } from "@/lib/looks";
import { update, useLeague } from "@/lib/store";

export default function NewMatchPage() {
  const league = useLeague();
  return league && <NewMatch league={league} />;
}

function NewMatch({ league }: { league: League }) {
  const router = useRouter();
  const players = league.players.filter((p) => !p.archived);
  const live = activeMatch(league);
  const [chosen, setChosen] = useState<string[]>(() => {
    const last = finishedMatches(league)[0]?.entries.map((e) => e.playerId) ?? [];
    const here = last.filter((id) => players.some((p) => p.id === id));
    return here.length ? here : players.map((p) => p.id);
  });
  const [adding, setAdding] = useState(!players.length);
  const { setup } = league;
  const edit = (change: (s: Setup) => void) => update((l) => change(l.setup));

  const setRounds = (n: number) =>
    edit((s) => {
      while (s.rounds.length > n) s.rounds.pop();
      while (s.rounds.length < n) {
        const prev = s.rounds.at(-1)!;
        s.rounds.push({ perPutt: Math.min(prev.perPutt + 1, LIMITS.points), bonus: prev.bonus });
      }
    });

  function start() {
    update((l) => { l.matches.push(createMatch(chosen, l.setup)); });
    router.replace("/match");
  }

  return (
    <main className="page">
      <header className="page-head">
        <Link href="/" className="icon-button" aria-label="Back to the league"><ArrowLeft /></Link>
        <h1>New match</h1>
      </header>

      {live ? (
        <section className="card">
          <p>There&rsquo;s already a match in progress. Finish or delete it before starting another.</p>
          <Link href="/match" className="button primary wide">Go to the match <ArrowRight /></Link>
        </section>
      ) : (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Players</h2>
              {chosen.length > 1 && (
                <button type="button" className="button small" onClick={() => setChosen((c) => shuffle(c))}><Shuffle /> Shuffle order</button>
              )}
            </div>
            <div className="picker">
              {players.map((p) => {
                const place = chosen.indexOf(p.id);
                return (
                  <button key={p.id} type="button" aria-pressed={place >= 0}
                    aria-label={place >= 0 ? `${p.name}, throwing ${place + 1}` : p.name}
                    onClick={() => setChosen((c) => (place >= 0 ? c.filter((id) => id !== p.id) : [...c, p.id]))}>
                    <Disc player={p} size={58} />
                    {place >= 0 && <b className="pop" key={place}>{place + 1}</b>}
                    <span>{p.name}</span>
                  </button>
                );
              })}
              <button type="button" className="picker-add" onClick={() => setAdding(true)}><i><Plus /></i><span>Add player</span></button>
            </div>
          </section>

          <section className="card">
            <h2>Format</h2>
            <Stepper label="Rounds" value={setup.rounds.length} max={LIMITS.rounds} onChange={setRounds} />
            <Stepper label="Holes per round" value={setup.holes} max={LIMITS.holes} onChange={(n) => edit((s) => { s.holes = n; })} />
            <Stepper label="Putts per hole" value={setup.attempts} max={LIMITS.attempts} onChange={(n) => edit((s) => { s.attempts = n; })} />
          </section>

          <section className="card">
            <h2>Points</h2>
            <PointsTable rounds={setup.rounds.map((r) => ({ ...r, attempts: setup.attempts }))}
              onChange={(i, next) => edit((s) => { s.rounds[i] = next; })} />
            <p className="note">You can change any of this once the match is going.</p>
          </section>

          <div className="bottom-bar">
            <button type="button" className="button primary wide big" disabled={!chosen.length} onClick={start}>
              {chosen.length ? `Start with ${plural(chosen.length, "player")}` : "Pick at least one player"}
            </button>
          </div>
        </>
      )}

      <PlayerSheet league={league} open={adding} onClose={() => setAdding(false)}
        onDone={(id) => setChosen((c) => (c.includes(id) ? c : [...c, id]))} />
    </main>
  );
}

function shuffle(ids: string[]) {
  const next = [...ids];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}
