"use client";

import { ArrowUp, LogOut, Plus, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import {
  addHole, addRound, addToMatch, eraseFromMatch, findPlayer, leaveMatch, LIMITS, moveUp, removeHole, removeRound,
  setAttemptsFromHere, spots, type League, type Match,
} from "@/lib/league";
import { plural } from "@/lib/looks";
import { update } from "@/lib/store";
import { PlayerSheet } from "./player-form";
import { PointsTable } from "./points-table";
import { Disc, Sheet, Stepper } from "./ui";

/** Everything that can go sideways mid-match, in one place. */
export function AdjustSheet({ league, match, open, onClose, onDelete }: {
  league: League; match: Match; open: boolean; onClose: () => void; onDelete: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const all = spots(match);
  const spot = all[match.cursor];
  const edit = (change: (m: Match) => void, undoMessage?: string) =>
    update((l) => change(l.matches.find((m) => m.id === match.id)!), undoMessage);

  const scored = (holeId: string) => match.entries.some((e) => match.marks[e.playerId][holeId]);
  const untouched = all.filter((s) => !scored(s.hole.id));
  const benched = league.players.filter((p) => !p.archived && !match.entries.some((e) => e.playerId === p.id));

  return (
    <Sheet open={open} onClose={onClose} title="Adjust match">
      <section>
        <h3>Players</h3>
        <ul className="roster">
          {match.entries.map((e, i) => {
            const p = findPlayer(league, e.playerId);
            return (
              <li key={p.id} className={e.out ? "out" : ""}>
                <Disc player={p} size={36} />
                <span className="who"><strong>{p.name}</strong>{e.out && <small>Left early, points kept</small>}</span>
                {i > 0 && <button type="button" className="icon-button" aria-label={`Move ${p.name} up`} onClick={() => edit((m) => moveUp(m, p.id))}><ArrowUp /></button>}
                {e.out ? (
                  <>
                    <button type="button" className="button small" onClick={() => edit((m) => addToMatch(m, p.id))}><Undo2 /> Rejoin</button>
                    {match.entries.length > 1 && (
                      <button type="button" className="icon-button danger" aria-label={`Erase ${p.name} from this match`}
                        onClick={() => edit((m) => eraseFromMatch(m, p.id), `${p.name}'s scores erased from this match.`)}><Trash2 /></button>
                    )}
                  </>
                ) : (
                  <button type="button" className="button small" aria-label={`${p.name} is leaving`} onClick={() => edit((m) => leaveMatch(m, p.id))}><LogOut /> Leave</button>
                )}
              </li>
            );
          })}
        </ul>
        <div className="chips">
          {benched.map((p) => (
            <button key={p.id} type="button" className="chip" onClick={() => edit((m) => addToMatch(m, p.id))}><Disc player={p} size={26} /> {p.name} <Plus /></button>
          ))}
          <button type="button" className="chip" onClick={() => setAdding(true)}><Plus /> New player</button>
        </div>
      </section>

      {spot && (
        <section>
          <h3>This hole <small>Round {spot.roundIndex + 1}, hole {spot.holeIndex + 1}</small></h3>
          <Stepper label="Putts on this hole" value={spot.hole.attempts} max={LIMITS.attempts}
            onChange={(n) => edit((m) => { spots(m)[m.cursor].hole.attempts = n; })} />
          {all.length > 1 && (
            <button type="button" className="button small danger"
              onClick={() => edit((m) => removeHole(m, spot.hole.id), `Removed hole ${spot.holeIndex + 1} from round ${spot.roundIndex + 1}.`)}>
              <Trash2 /> Remove this hole
            </button>
          )}
        </section>
      )}

      <section>
        <h3>Rounds</h3>
        {untouched.length > 0 && (
          <Stepper label="Putts per hole" hint={`Changes the ${plural(untouched.length, "hole")} not played yet`}
            value={untouched[0].hole.attempts} max={LIMITS.attempts} onChange={(n) => edit((m) => setAttemptsFromHere(m, n))} />
        )}
        {match.rounds.map((r, i) => {
          const last = r.holes.at(-1)!;
          return (
            <div className="round-row" key={r.id}>
              <Stepper label={`Holes in round ${i + 1}`} value={r.holes.length} max={LIMITS.holes}
                onChange={(n) => n > r.holes.length
                  ? edit((m) => addHole(m, i))
                  : edit((m) => removeHole(m, last.id), scored(last.id) ? `Removed hole ${r.holes.length} from round ${i + 1}, scores included.` : undefined)} />
              {match.rounds.length > 1 && (
                <button type="button" className="icon-button danger" aria-label={`Remove round ${i + 1}`}
                  onClick={() => edit((m) => removeRound(m, r.id), `Removed round ${i + 1}.`)}><Trash2 /></button>
              )}
            </div>
          );
        })}
        {match.rounds.length < LIMITS.rounds && (
          <button type="button" className="button small" onClick={() => edit(addRound)}><Plus /> Add a round</button>
        )}
      </section>

      <section>
        <h3>Points</h3>
        <PointsTable rounds={match.rounds.map((r) => ({ ...r, attempts: r.holes.at(-1)!.attempts }))}
          onChange={(i, next) => edit((m) => { Object.assign(m.rounds[i], next); })} />
        <p className="note">Changing points rescores holes you&rsquo;ve already played in that round.</p>
      </section>

      <button type="button" className="button quiet danger" onClick={onDelete}><Trash2 /> Delete this match</button>
      <div className="sticky-foot">
        <button type="button" className="button primary wide" onClick={onClose}>Done</button>
      </div>

      <PlayerSheet league={league} open={adding} onClose={() => setAdding(false)} onDone={(id) => edit((m) => addToMatch(m, id))} />
    </Sheet>
  );
}
