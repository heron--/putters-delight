"use client";

import { useSyncExternalStore } from "react";
import { emptyLeague, parseLeague, type League } from "./league";

const KEY = "putters-delight";

export type Notice = { id: number; text: string; undo?: League };

let league: League | null = null;
let notice: Notice | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): League {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    return parseLeague(raw);
  } catch {
    // Keep a copy of unreadable data instead of silently writing over it.
    try {
      if (raw) localStorage.setItem(`${KEY}:unreadable`, raw);
    } catch {}
    return emptyLeague();
  }
}

function save(next: League) {
  league = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function say(text: string | null, undo?: League) {
  clearTimeout(timer);
  notice = text ? { id: Date.now(), text, undo } : null;
  if (text) timer = setTimeout(() => say(null), undo ? 7000 : 3500);
  emit();
}

/** Change the league. Pass a message to offer an undo. */
export function update(change: (draft: League) => void, undoMessage?: string) {
  const before = (league ??= load());
  const draft = structuredClone(before);
  change(draft);
  const saved = save(draft);
  if (undoMessage) say(undoMessage, before);
  else if (!saved) say("This browser won't save data, so scores will be lost if you close the tab.");
  // An undo restores the whole league, so it can't outlive a later change.
  else if (notice?.undo) say(null);
  else emit();
}

export function undo() {
  if (!notice?.undo) return;
  save(notice.undo);
  say(null);
}

export function resetEverything() {
  league = emptyLeague();
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(`${KEY}:unreadable`);
  } catch {}
  say("All data deleted from this device.");
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    league = load();
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Null until the browser has read local storage. */
export const useLeague = () => useSyncExternalStore(subscribe, () => (league ??= load()), () => null);
export const useNotice = () => useSyncExternalStore(subscribe, () => notice, () => null);
