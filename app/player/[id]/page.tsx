"use client";

import { ArrowLeft, Pencil, UserMinus } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FormChart } from "@/components/charts";
import { PlayerSheet } from "@/components/player-form";
import { Disc } from "@/components/ui";
import { career, findPlayer, makeRate, removePlayer, winRate } from "@/lib/league";
import { hex, percent } from "@/lib/looks";
import { update, useLeague } from "@/lib/store";

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];

export default function PlayerPage() {
  const league = useLeague();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [editing, setEditing] = useState(false);
  if (!league) return null;

  if (!league.players.some((p) => p.id === id)) {
    return (
      <main className="page">
        <section className="card"><h1>Player not found</h1><p>They may have been removed, or added on another device.</p><Link href="/" className="button primary wide">Back to the league</Link></section>
      </main>
    );
  }

  const player = findPlayer(league, id);
  const c = career(league, id);
  const rivals = Object.entries(c.rivals).sort(([, a], [, b]) => b.ahead + b.behind + b.level - (a.ahead + a.behind + a.level));
  const tiles = [
    ["Win rate", percent(winRate(c))],
    ["Putts made", percent(makeRate(c))],
    ["Best match", c.bestPoints, "pts"],
    ["Average", c.matches ? Math.round(c.history.reduce((n, h) => n + h.points, 0) / c.matches) : "–", "pts"],
    ["Sweeps", c.sweeps],
    ["Best sweep streak", c.bestStreak],
  ] as const;

  return (
    <main className="page">
      <header className="page-head">
        <Link href="/" className="icon-button" aria-label="Back to the league"><ArrowLeft /></Link>
        {!player.archived && <button type="button" className="button small" onClick={() => setEditing(true)}><Pencil /> Edit</button>}
      </header>

      <section className="profile">
        <Disc player={player} size={128} className="stamp" />
        <h1>{player.name}</h1>
        <p>
          {c.wins + c.losses + c.ties > 0
            ? <><b>{c.wins}</b> won, <b>{c.losses}</b> lost{c.ties > 0 && <>, <b>{c.ties}</b> tied</>}</>
            : c.matches ? "No head-to-head results yet" : "No finished matches yet"}
        </p>
      </section>

      {c.matches > 0 ? (
        <>
          <dl className="tiles">
            {tiles.map(([label, value, unit]) => <div key={label}><dt>{label}</dt><dd>{value}{unit && <small> {unit}</small>}</dd></div>)}
          </dl>
          <section className="card"><h2>Putting form</h2><FormChart career={c} color={hex(player)} /></section>
          {c.byPutt.length > 1 && (
            <section className="card">
              <h2>By putt</h2>
              <ul className="meters">
                {c.byPutt.map((b, k) => (
                  <li key={k}>
                    <span>{ORDINALS[k]}</span>
                    <span className="meter"><i style={{ width: `${(b.made / b.thrown) * 100}%`, background: hex(player) }} /></span>
                    <b>{percent(b.made / b.thrown)}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {rivals.length > 0 && (
            <section className="card">
              <h2>Head to head</h2>
              <ul className="history">
                {rivals.map(([rid, r]) => {
                  const rival = findPlayer(league, rid);
                  return (
                    <li key={rid}>
                      <Link href={`/player/${rid}`}>
                        <Disc player={rival} size={36} />
                        <span className="who"><strong>{rival.name}</strong>
                          <small>{r.ahead > r.behind ? `${player.name} has the edge` : r.ahead < r.behind ? `${rival.name} has the edge` : "Dead even"}</small></span>
                        <span className="record" aria-label={`Ahead ${r.ahead}, behind ${r.behind}, level ${r.level}`}>{r.ahead}<i>–</i>{r.behind}{r.level > 0 && <><i>–</i>{r.level}</>}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      ) : <p className="empty">Finish a match and {player.name}&rsquo;s stats will show up here.</p>}

      {!player.archived && (
        <button type="button" className="button quiet danger" onClick={() => {
          update((l) => removePlayer(l, id), `${player.name} removed from the league.`);
          router.replace("/");
        }}><UserMinus /> Remove from league</button>
      )}
      <PlayerSheet league={league} open={editing} player={player} onClose={() => setEditing(false)} />
    </main>
  );
}
