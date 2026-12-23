"use client";

import { holePoints, LIMITS, type RoundPoints } from "@/lib/league";
import { Stepper } from "./ui";

/** What a hole pays each round: one putt, or all of them. */
export function PointsTable({ rounds, onChange }: {
  rounds: (RoundPoints & { attempts: number })[];
  onChange: (index: number, next: RoundPoints) => void;
}) {
  const most = Math.max(...rounds.map((r) => r.attempts));
  const pips = (made: number) => (
    <span className="pips" aria-hidden>
      {Array.from({ length: most }, (_, i) => <i key={i} className={i < made ? "in" : ""} />)}
    </span>
  );
  return (
    <table className="points-table">
      <thead>
        <tr>
          <th scope="col">Round</th>
          <th scope="col">{pips(1)}{most > 2 ? "Each putt" : most > 1 ? "Either" : "Made"}</th>
          {most > 1 && <th scope="col">{pips(most)}{most > 2 ? "All in" : "Both"}</th>}
        </tr>
      </thead>
      <tbody>
        {rounds.map((r, i) => (
          <tr key={i}>
            <th scope="row">{i + 1}</th>
            <td>
              <Stepper compact label={`round ${i + 1} points per putt`} min={0} max={LIMITS.points} value={r.perPutt}
                onChange={(perPutt) => onChange(i, { perPutt, bonus: r.bonus })} />
            </td>
            {most > 1 && (
              <td>
                {r.attempts > 1 && (
                  <Stepper compact label={`round ${i + 1} points for making every putt`} min={r.perPutt * r.attempts}
                    max={r.perPutt * r.attempts + LIMITS.points} value={holePoints(r, r.attempts, r.attempts)}
                    onChange={(all) => onChange(i, { perPutt: r.perPutt, bonus: all - r.perPutt * r.attempts })} />
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
