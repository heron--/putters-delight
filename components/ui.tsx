"use client";

import { Minus, Plus, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ANIMALS } from "@/lib/animals";
import type { Player } from "@/lib/league";
import { hex } from "@/lib/looks";
import { undo, useNotice } from "@/lib/store";

/** A player's disc: their colour, stamped with their animal. */
export function Disc({ player, size = 44, className = "" }: { player: Pick<Player, "animal" | "color">; size?: number; className?: string }) {
  const animal = ANIMALS[player.animal] ?? ANIMALS.fox;
  return (
    <span className={`disc ${className}`} style={{ width: size, height: size, background: hex(player) }} aria-hidden>
      <svg viewBox="0 0 512 512" dangerouslySetInnerHTML={{ __html: animal.body }} />
    </span>
  );
}

export function Stepper({ label, hint, value, min = 1, max, onChange, compact }: {
  label: string; hint?: string; value: number; min?: number; max: number; onChange: (n: number) => void; compact?: boolean;
}) {
  return (
    <div className={compact ? "stepper compact" : "stepper"} role="group" aria-label={label}>
      {!compact && (
        <span className="stepper-label">
          {label}
          {hint && <small>{hint}</small>}
        </span>
      )}
      <span className="stepper-controls">
        <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer: ${label}`}><Minus /></button>
        <output key={value} className="pop">{value}</output>
        <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More: ${label}`}><Plus /></button>
      </span>
    </div>
  );
}

/** Bottom sheet on the native dialog, which gives us focus trapping and Escape for free. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open) {
      dialog.close();
      const t = setTimeout(() => setMounted(false), 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={(e) => e.target === e.currentTarget && open && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {mounted && (
        <div className="sheet-body">
          <header className="sheet-head">
            <h2>{title}</h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X /></button>
          </header>
          {children}
          {open && <Toast />}
        </div>
      )}
    </dialog>
  );
}

export function Toast() {
  const notice = useNotice();
  return (
    <div className="toast-slot" role="status">
      {notice && (
        <div className="toast" key={notice.id}>
          <span>{notice.text}</span>
          {notice.undo && <button type="button" onClick={undo}><Undo2 /> Undo</button>}
        </div>
      )}
    </div>
  );
}
