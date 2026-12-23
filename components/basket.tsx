import type { Player } from "@/lib/league";
import { Disc } from "./ui";

/** A disc golf basket. Give it a player and their disc flies in and rattles the chains. */
export function Basket({ player, size = 200 }: { player?: Pick<Player, "animal" | "color">; size?: number }) {
  const outer = [-62, -46, -30, -14, 14, 30, 46, 62];
  const inner = [-36, -20, 20, 36];
  return (
    <div className={player ? "basket catching" : "basket"} style={{ width: size }} aria-hidden>
      <svg viewBox="0 0 200 230">
        <rect x="96" y="14" width="8" height="206" rx="3" className="steel" />
        <ellipse cx="100" cy="221" rx="34" ry="5" className="shade" />
        <g className="basket-chains">
          {outer.map((x) => (
            <path key={x} d={`M${100 + x} 48 Q${100 + x * 0.78} 102 ${100 + x * 0.12} 134`} />
          ))}
        </g>
        <g className="basket-chains inner">
          {inner.map((x) => (
            <path key={x} d={`M${100 + x} 48 Q${100 + x * 0.7} 88 ${100 + x * 0.12} 118`} />
          ))}
        </g>
        <rect x="30" y="26" width="140" height="23" rx="5" className="band" />
        <g className="cage">
          <path d="M28 144 L38 178 H162 L172 144" />
          <path d="M52 144 L58 178 M76 144 L79 178 M100 144 V178 M124 144 L121 178 M148 144 L142 178" />
          <path d="M26 144 H174" className="rim" />
          <path d="M34 161 H166" />
        </g>
      </svg>
      {player && <Disc player={player} size={size * 0.27} className="flying" />}
    </div>
  );
}
