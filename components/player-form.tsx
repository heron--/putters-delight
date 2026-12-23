"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { ANIMALS, ANIMAL_IDS } from "@/lib/animals";
import { newId, type League, type Player } from "@/lib/league";
import { COLORS, COLOR_IDS, freshLook } from "@/lib/looks";
import { say, update } from "@/lib/store";
import { Disc, Sheet } from "./ui";

/** Add a player, or edit one when `player` is given. */
export function PlayerForm({ league, player, onDone, submitLabel }: {
  league: League; player?: Player; onDone?: (id: string) => void; submitLabel?: string;
}) {
  const [name, setName] = useState(player?.name ?? "");
  const [look, setLook] = useState(() => (player ? { animal: player.animal, color: player.color } : freshLook(league)));
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const clean = name.trim();
    const same = league.players.find((p) => p.id !== player?.id && p.name.toLowerCase() === clean.toLowerCase());
    if (!clean) return setError("Add a name so we know whose putts these are.");
    if (same && !same.archived) return setError(`There's already a ${same.name}. Try a nickname or an initial.`);

    let id = player?.id ?? newId();
    if (!player && same) {
      id = same.id;
      update((l) => {
        Object.assign(l.players.find((p) => p.id === id)!, look, { archived: false });
      });
      say(`Welcome back, ${same.name}. Your old stats are still here.`);
    } else {
      update((l) => {
        const existing = l.players.find((p) => p.id === id);
        if (existing) Object.assign(existing, look, { name: clean });
        else l.players.push({ id, name: clean, ...look, createdAt: Date.now() });
      });
    }
    onDone?.(id);
  }

  return (
    <form className="player-form" onSubmit={submit} noValidate>
      <div className="player-form-top">
        <Disc key={`${look.animal}${look.color}`} player={look} size={84} className="stamp" />
        <label>
          <span>Name</span>
          <input
            value={name}
            onChange={(e) => { setName(e.target.value); setError(""); }}
            maxLength={18}
            onKeyDown={(e) => {
              // On a phone, Done just puts the keyboard away so there's still a chance to pick a disc.
              if (e.key !== "Enter" || e.nativeEvent.isComposing || !matchMedia("(pointer: coarse)").matches) return;
              e.preventDefault();
              e.currentTarget.blur();
            }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoCapitalize="words"
            enterKeyHint="done"
            aria-invalid={!!error}
            aria-describedby={error ? "name-error" : undefined}
          />
          {error && <em id="name-error">{error}</em>}
        </label>
      </div>
      <fieldset className="swatches">
        <legend>Disc</legend>
        {COLOR_IDS.map((id) => (
          <label key={id} style={{ background: COLORS[id].hex }} title={COLORS[id].label}>
            <input type="radio" name="color" checked={look.color === id} onChange={() => setLook({ ...look, color: id })} aria-label={COLORS[id].label} />
            <Check />
          </label>
        ))}
      </fieldset>
      <fieldset className="animals">
        <legend>Stamp</legend>
        <div>
          {ANIMAL_IDS.map((id) => (
            <label key={id} title={ANIMALS[id].label}>
              <input type="radio" name="animal" checked={look.animal === id} onChange={() => setLook({ ...look, animal: id })} aria-label={ANIMALS[id].label} />
              <svg viewBox="0 0 512 512" aria-hidden dangerouslySetInnerHTML={{ __html: ANIMALS[id].body }} />
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sticky-foot">
        <button className="button primary wide">{submitLabel ?? (player ? "Save player" : "Add player")}</button>
      </div>
    </form>
  );
}

export function PlayerSheet({ league, open, player, onClose, onDone }: {
  league: League; open: boolean; player?: Player; onClose: () => void; onDone?: (id: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={player ? `Edit ${player.name}` : "Add a player"}>
      <PlayerForm league={league} player={player} onDone={(id) => { onDone?.(id); onClose(); }} />
    </Sheet>
  );
}
