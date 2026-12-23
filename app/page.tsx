"use client";

import { ArrowRight, ChartNoAxesColumn, ChevronRight, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Basket } from "@/components/basket";
import { PlayerForm, PlayerSheet } from "@/components/player-form";
import { Disc, Sheet } from "@/components/ui";
import { activeMatch, finishedMatches, findPlayer, leagueTable, makeRate, results, spots, standings, type League, type Match } from "@/lib/league";
import { listNames, percent, plural, shortDate } from "@/lib/looks";
import { resetEverything, useLeague } from "@/lib/store";

export default function Home() {
  const league = useLeague();
  const [sheet, setSheet] = useState<"player" | "reset" | null>(null);
  if (!league) return null;

  const table = leagueTable(league);
  const live = activeMatch(league);
  const past = finishedMatches(league);
  const blank = !table.length && !live && !past.length;

  return (
    <main className="page home">
      <header className="hero">
        <div>
          <h1>Putter&rsquo;s Delight</h1>
          <p>Putting league, minus the soggy scorecard.</p>
        </div>
        <Basket size={112} />
      </header>

      {blank ? (
        <section className="card">
          <h2>Who&rsquo;s putting first?</h2>
          <PlayerForm league={league} />
        </section>
      ) : (
        <>
          {live ? <LiveCard league={league} match={live} /> : (
            <Link href="/new" className="button primary wide big">Start a match <ArrowRight /></Link>
          )}

          <section className="card">
            <div className="card-head">
              <h2>League table</h2>
              <button type="button" className="button small" onClick={() => setSheet("player")}><Plus /> Add player</button>
            </div>
            {table.length ? (
              <ol className="league-table">
                {table.map(({ player, career }) => (
                  <li key={player.id}>
                    <Link href={`/player/${player.id}`}>
                      <Disc player={player} />
                      <span className="who">
                        <strong>{player.name}</strong>
                        <small>{career.matches ? `${percent(makeRate(career))} of putts made` : "No matches yet"}</small>
                      </span>
                      {career.matches > 0 && (
                        <span className="record" aria-label={`${career.wins} wins, ${career.losses} losses, ${career.ties} ties`}>
                          {career.wins}<i>–</i>{career.losses}{career.ties > 0 && <><i>–</i>{career.ties}</>}
                        </span>
                      )}
                      <ChevronRight className="go" />
                    </Link>
                  </li>
                ))}
              </ol>
            ) : <p className="empty">No players right now. Add one to get a match going.</p>}
            <Link href="/stats" className="button wide"><ChartNoAxesColumn /> All-time stats</Link>
          </section>

          {past.length > 0 && (
            <section className="card">
              <h2>Past matches</h2>
              <ul className="history">
                {past.map((m) => <PastMatch key={m.id} league={league} match={m} />)}
              </ul>
            </section>
          )}

          <button type="button" className="button quiet danger" onClick={() => setSheet("reset")}><Trash2 /> Delete all data</button>
        </>
      )}

      <footer className="credits">
        Scores live only in this browser. Animal art from <a href="https://game-icons.net">game-icons.net</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.
      </footer>

      <PlayerSheet league={league} open={sheet === "player"} onClose={() => setSheet(null)} />
      <Sheet open={sheet === "reset"} onClose={() => setSheet(null)} title="Delete all data?">
        <p>
          This deletes {plural(league.players.length, "player")} and {plural(league.matches.length, "match", "matches")} from
          this device. There&rsquo;s no backup, so it can&rsquo;t be undone.
        </p>
        <div className="actions sticky-foot">
          <button type="button" className="button" onClick={() => setSheet(null)}>Keep everything</button>
          <button type="button" className="button primary danger" onClick={() => { resetEverything(); setSheet(null); }}>Delete all data</button>
        </div>
      </Sheet>
    </main>
  );
}

function LiveCard({ league, match }: { league: League; match: Match }) {
  const spot = spots(match)[match.cursor];
  return (
    <Link href="/match" className="live-card">
      <span>
        <small>Match in progress</small>
        <strong>{spot ? `Round ${spot.roundIndex + 1}, hole ${spot.holeIndex + 1}` : "Ready to finish"}</strong>
      </span>
      <span className="disc-stack">
        {standings(match).slice(0, 5).map((l) => <Disc key={l.playerId} player={findPlayer(league, l.playerId)} size={34} />)}
      </span>
      <ArrowRight />
    </Link>
  );
}

function PastMatch({ league, match }: { league: League; match: Match }) {
  const lines = standings(match);
  const outcome = results(match);
  const top = lines.filter((l) => outcome[l.playerId] === "win" || outcome[l.playerId] === "tie");
  const names = listNames((top.length ? top : lines.slice(0, 1)).map((l) => findPlayer(league, l.playerId).name));
  return (
    <li>
      <Link href={`/match/${match.id}`}>
        <span className="who">
          <strong>{top.length > 1 ? `${names} tied` : top.length ? `${names} won` : `${names} practiced`}</strong>
          <small>{shortDate(match.startedAt)}, {plural(lines[0].points, "point")}</small>
        </span>
        <span className="disc-stack">
          {lines.slice(0, 5).map((l) => <Disc key={l.playerId} player={findPlayer(league, l.playerId)} size={28} />)}
        </span>
        <ChevronRight className="go" />
      </Link>
    </li>
  );
}
