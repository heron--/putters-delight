"use client";

import { useState } from "react";
import { makeRate, spots, type Career, type League, type Line, type Match, findPlayer } from "@/lib/league";
import { hex, listNames, percent, plural, shortDate } from "@/lib/looks";
import { Disc } from "./ui";

export function leadText(league: League, lines: Line[]) {
  if (!lines.some((l) => l.points > 0)) return "All square";
  const top = lines.filter((l) => l.rank === 1);
  const names = listNames(top.map((l) => findPlayer(league, l.playerId).name));
  if (lines.length === 1) return plural(lines[0].points, "point");
  if (top.length === lines.length) return "All square";
  if (top.length > 1) return top.length > 3 ? `${top.length}-way tie for the lead` : `${names} are tied`;
  return `${names} leads by ${top[0].points - lines[top.length].points}`;
}

/** Live standings. Rows glide to their new place as scores change. */
export function Race({ league, lines }: { league: League; lines: Line[] }) {
  const max = Math.max(1, ...lines.map((l) => l.points));
  // Keep DOM order fixed and move rows with transforms so they can animate.
  const stable = lines.map((line, place) => ({ line, place })).sort((a, b) => (a.line.playerId < b.line.playerId ? -1 : 1));
  return (
    <ol className="race" style={{ height: lines.length * 38 }}>
      {stable.map(({ line, place }) => {
        const player = findPlayer(league, line.playerId);
        return (
          <li key={line.playerId} style={{ transform: `translateY(${place * 38}px)` }} className={line.out ? "out" : ""}
            aria-label={`${player.name}, ${plural(line.points, "point")}, ${percent(makeRate(line))} of putts made`}>
            <span className="race-rank">{line.rank}</span>
            <span className="race-lane">
              <span className="race-bar" style={{ width: `calc((100% - 30px) * ${line.points / max} + 15px)`, background: hex(player) }} />
              <span className="race-disc" style={{ left: `calc((100% - 30px) * ${line.points / max})` }}><Disc player={player} size={30} /></span>
            </span>
            <span className="race-points">{line.points}</span>
            <span className="race-rate">{percent(makeRate(line))}</span>
          </li>
        );
      })}
    </ol>
  );
}

const W = 340;
const H = 170;
const PAD = { left: 26, right: 14, top: 10, bottom: 22 };

function niceTicks(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => max / s <= 4) ?? 1000;
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
}

/** Running totals, hole by hole. Drag across to read any hole. */
export function ScoreChart({ league, match, lines }: { league: League; match: Match; lines: Line[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const all = spots(match);
  const count = lines[0]?.running.length ?? 0;
  if (count < 2) return <p className="empty">The points race shows up here after two holes.</p>;

  const max = Math.max(1, ...lines.map((l) => l.points));
  const x = (i: number) => PAD.left + (i / count) * (W - PAD.left - PAD.right);
  const y = (v: number) => H - PAD.bottom - (v / max) * (H - PAD.top - PAD.bottom);
  const at = Math.min(picked ?? count - 1, count - 1);
  const spot = all[at];
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setPicked(Math.max(0, Math.min(count - 1, Math.round(((px - PAD.left) / (W - PAD.left - PAD.right)) * count) - 1)));
  };

  return (
    <figure className="score-chart">
      <figcaption>
        <strong>Round {spot.roundIndex + 1}, hole {spot.holeIndex + 1}</strong>
        <span className="chart-key">
          {[...lines].sort((a, b) => b.running[at] - a.running[at]).map((l) => {
            const p = findPlayer(league, l.playerId);
            return <span key={l.playerId}><Disc player={p} size={20} />{p.name} <b>{l.running[at]}</b></span>;
          })}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0} aria-label="Running totals by hole" aria-valuemin={1} aria-valuemax={count}
        aria-valuenow={at + 1}
        aria-valuetext={`Round ${spot.roundIndex + 1}, hole ${spot.holeIndex + 1}: ${lines.map((l) => `${findPlayer(league, l.playerId).name} ${l.running[at]}`).join(", ")}`}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setPicked(null)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (step) { e.preventDefault(); setPicked(Math.max(0, Math.min(count - 1, at + step))); }
        }}>
        {niceTicks(max).map((t) => (
          <g key={t}><line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={t ? "grid" : "axis"} /><text x={PAD.left - 6} y={y(t) + 3.5} textAnchor="end">{t}</text></g>
        ))}
        {all.slice(0, count).map((s, i) => s.holeIndex === 0 && (
          <g key={s.round.id}>
            {i > 0 && <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={H - PAD.bottom} className="grid" />}
            <text x={x(i) + 3} y={H - 7}>Rd {s.roundIndex + 1}</text>
          </g>
        ))}
        {picked !== null && <line x1={x(at + 1)} x2={x(at + 1)} y1={PAD.top} y2={H - PAD.bottom} className="crosshair" />}
        {[...lines].reverse().map((l) => (
          <polyline key={l.playerId} points={[0, ...l.running].map((v, i) => `${x(i)},${y(v)}`).join(" ")} stroke={hex(findPlayer(league, l.playerId))} />
        ))}
        {[...lines].reverse().map((l) => (
          <circle key={l.playerId} cx={x(at + 1)} cy={y(l.running[at])} r="5" fill={hex(findPlayer(league, l.playerId))} />
        ))}
      </svg>
    </figure>
  );
}

export function StatTable({ league, match, lines }: { league: League; match: Match; lines: Line[] }) {
  return (
    <div className="scroll-x">
      <table className="stat-table">
        <thead>
          <tr>
            <th scope="col">Player</th><th scope="col">Pts</th>
            {match.rounds.map((r, i) => <th scope="col" key={r.id}>Rd {i + 1}</th>)}
            <th scope="col">Putts</th><th scope="col">Made</th><th scope="col">Sweeps</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const p = findPlayer(league, l.playerId);
            return (
              <tr key={l.playerId}>
                <th scope="row"><Disc player={p} size={26} />{p.name}</th>
                <td><b>{l.points}</b></td>
                {l.roundPoints.map((n, i) => <td key={i}>{n}</td>)}
                <td>{l.makes}/{l.putts}</td><td>{percent(makeRate(l))}</td><td>{l.sweeps}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Putting percentage for recent matches. Comparable even when match lengths differ. */
export function FormChart({ career, color }: { career: Career; color: string }) {
  const recent = career.history.slice(-10);
  const [picked, setPicked] = useState(recent.length - 1);
  const at = recent[Math.min(picked, recent.length - 1)];
  if (!at) return null;
  return (
    <figure className="form-chart">
      <figcaption>
        <strong>{percent(makeRate(at))}</strong> on {shortDate(at.at)}: {at.makes} of {at.putts} putts, {plural(at.points, "point")}
        {at.result && `, ${at.result}`}
      </figcaption>
      <div className="columns">
        {recent.map((h, i) => (
          <button key={h.matchId} type="button" aria-pressed={h === at} onClick={() => setPicked(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(i)}
            aria-label={`${shortDate(h.at)}: ${percent(makeRate(h))} made${h.result ? `, ${h.result}` : ""}`}>
            <span className="column"><i style={{ height: `${(makeRate(h) ?? 0) * 100}%`, background: color }} /></span>
            <small>{h.result ? { win: "W", loss: "L", tie: "T" }[h.result] : "–"}</small>
          </button>
        ))}
      </div>
    </figure>
  );
}
