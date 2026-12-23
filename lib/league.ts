// All league rules live here as plain functions, with no React or storage.
// Functions that take a `Match` or `League` and return void mutate it; the store hands them a copy.

export type Player = { id: string; name: string; animal: string; color: string; createdAt: number; archived?: boolean };
export type Hole = { id: string; attempts: number };
export type RoundPoints = { perPutt: number; bonus: number };
export type Round = RoundPoints & { id: string; holes: Hole[] };
export type Entry = { playerId: string; out?: boolean };

/**
 * One player's putts on one hole.
 * - array: they played it (missing or false slots are misses)
 * - null: they weren't there (late arrival, or the hole was added after the fact)
 * - undefined: not played yet
 */
export type Marks = boolean[] | null | undefined;

export type Match = {
  id: string;
  startedAt: number;
  endedAt?: number;
  entries: Entry[];
  rounds: Round[];
  marks: Record<string, Record<string, Marks>>;
  /** Position in the flat list of holes. One past the end is the wrap-up page. */
  cursor: number;
  /** True while every hole before the cursor was played or stepped through, not jumped over. */
  walked?: boolean;
};

export type Setup = { holes: number; attempts: number; rounds: RoundPoints[] };
export type League = { version: 1; players: Player[]; matches: Match[]; setup: Setup };

export const LIMITS = { holes: 27, rounds: 10, attempts: 6, points: 99 };

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Round 1 pays 1 per putt and 3 for both, round 2 pays 2 and 5, round 3 pays 3 and 7... */
export const defaultPoints = (roundIndex: number): RoundPoints => ({ perPutt: roundIndex + 1, bonus: 1 });

export const emptyLeague = (): League => ({
  version: 1,
  players: [],
  matches: [],
  setup: { holes: 9, attempts: 2, rounds: [defaultPoints(0), defaultPoints(1)] },
});

const makeHoles = (count: number, attempts: number): Hole[] =>
  Array.from({ length: count }, () => ({ id: newId(), attempts }));

export function createMatch(playerIds: string[], setup: Setup): Match {
  return {
    id: newId(),
    startedAt: Date.now(),
    entries: playerIds.map((playerId) => ({ playerId })),
    rounds: setup.rounds.map((r) => ({ id: newId(), ...r, holes: makeHoles(setup.holes, setup.attempts) })),
    marks: Object.fromEntries(playerIds.map((id) => [id, {}])),
    cursor: 0,
  };
}

// ---------- Reading a match ----------

export type Spot = { hole: Hole; round: Round; roundIndex: number; holeIndex: number };

export const spots = (m: Match): Spot[] =>
  m.rounds.flatMap((round, roundIndex) => round.holes.map((hole, holeIndex) => ({ hole, round, roundIndex, holeIndex })));

export const activeMatch = (l: League) => l.matches.find((m) => !m.endedAt);
export const finishedMatches = (l: League) =>
  l.matches.filter((m) => m.endedAt).sort((a, b) => b.startedAt - a.startedAt);

export const countMakes = (marks: Marks, hole: Hole) => (marks ?? []).slice(0, hole.attempts).filter(Boolean).length;

/** The bonus is for making every putt, so it needs at least two putts to mean anything. */
export const holePoints = (r: RoundPoints, attempts: number, makes: number) =>
  makes * r.perPutt + (attempts > 1 && makes === attempts ? r.bonus : 0);

/** Index of the last hole anyone has played, or -1. */
export function lastPlayed(m: Match): number {
  const all = spots(m);
  for (let i = all.length - 1; i >= 0; i--) {
    if (m.entries.some((e) => m.marks[e.playerId]?.[all[i].hole.id])) return i;
  }
  return -1;
}

export type Line = {
  playerId: string;
  out: boolean;
  rank: number;
  points: number;
  makes: number;
  putts: number;
  sweeps: number;
  bestStreak: number;
  holesPlayed: number;
  roundPoints: number[];
  /** Running total after each hole, up to the last hole played. */
  running: number[];
  /** Made and thrown for the 1st putt, 2nd putt, and so on. */
  byPutt: { made: number; thrown: number }[];
};

export function standings(m: Match): Line[] {
  const all = spots(m);
  const last = lastPlayed(m);
  const lines = m.entries.map((entry): Line => {
    const line: Line = {
      playerId: entry.playerId, out: !!entry.out, rank: 0, points: 0, makes: 0, putts: 0, sweeps: 0,
      bestStreak: 0, holesPlayed: 0, roundPoints: m.rounds.map(() => 0), running: [], byPutt: [],
    };
    let streak = 0;
    all.forEach(({ hole, round, roundIndex }, i) => {
      const marks = m.marks[entry.playerId]?.[hole.id];
      if (marks) {
        const makes = countMakes(marks, hole);
        const points = holePoints(round, hole.attempts, makes);
        line.points += points;
        line.roundPoints[roundIndex] += points;
        line.makes += makes;
        line.putts += hole.attempts;
        line.holesPlayed++;
        for (let k = 0; k < hole.attempts; k++) {
          const slot = (line.byPutt[k] ??= { made: 0, thrown: 0 });
          slot.thrown++;
          if (marks[k]) slot.made++;
        }
        const swept = hole.attempts > 1 && makes === hole.attempts;
        streak = swept ? streak + 1 : 0;
        if (swept) line.sweeps++;
        line.bestStreak = Math.max(line.bestStreak, streak);
      }
      if (i <= last) line.running.push(line.points);
    });
    return line;
  });
  for (const line of lines) line.rank = 1 + lines.filter((o) => o.points > line.points).length;
  // Array.sort is stable, so tied players keep their throwing order.
  return lines.sort((a, b) => a.rank - b.rank);
}

export type Result = "win" | "loss" | "tie";

/** Win, loss or tie per player. Solo sessions and players who never threw have no result. */
export function results(m: Match): Record<string, Result> {
  const played = standings(m).filter((l) => l.holesPlayed > 0);
  if (!m.endedAt || played.length < 2) return {};
  const top = Math.max(...played.map((l) => l.points));
  const leaders = played.filter((l) => l.points === top).length;
  return Object.fromEntries(
    played.map((l) => [l.playerId, l.points < top ? "loss" : leaders > 1 ? "tie" : "win"] as const),
  );
}

// ---------- Changing a match ----------

/** Players who were there but have nothing marked on earlier holes missed those putts. */
function settle(m: Match, beforeIndex: number) {
  for (const { hole } of spots(m).slice(0, beforeIndex)) {
    for (const e of m.entries) {
      if (!e.out && m.marks[e.playerId][hole.id] === undefined) m.marks[e.playerId][hole.id] = [];
    }
  }
}

/** Mark untouched holes before `beforeIndex` as "wasn't there" for these players. */
function sitOut(m: Match, playerIds: string[], beforeIndex: number) {
  for (const { hole } of spots(m).slice(0, beforeIndex)) {
    for (const id of playerIds) if (m.marks[id][hole.id] === undefined) m.marks[id][hole.id] = null;
  }
}

export function togglePutt(m: Match, playerId: string, holeId: string, putt: number) {
  const index = spots(m).findIndex((s) => s.hole.id === holeId);
  if (index < 0) return;
  const next = [...(m.marks[playerId][holeId] ?? [])];
  for (let k = 0; k <= putt; k++) next[k] ??= false;
  next[putt] = !next[putt];
  m.marks[playerId][holeId] = next;
  settle(m, index);
}

export const goTo = (m: Match, index: number) => {
  const next = Math.max(0, Math.min(index, spots(m).length));
  const caughtUp = m.walked || m.cursor <= lastPlayed(m) + 1;
  m.walked = caughtUp && next <= m.cursor + 1;
  m.cursor = next;
};

/** How many holes from the start count as played, including ones where everybody missed. */
export const playedThrough = (m: Match) => Math.max(lastPlayed(m) + 1, m.walked ? m.cursor : 0);

/** Run a structural edit while staying on the same hole, or the nearest one if it was removed. */
function keepPlace(m: Match, edit: () => void) {
  const before = spots(m);
  const here = before[m.cursor]?.hole.id;
  const wasAtEnd = m.cursor >= before.length;
  edit();
  const after = spots(m);
  const found = after.findIndex((s) => s.hole.id === here);
  if (found >= 0) m.cursor = found;
  else m.cursor = wasAtEnd ? after.length : Math.min(m.cursor, after.length - 1);
}

export function addHole(m: Match, roundIndex: number) {
  const round = m.rounds[roundIndex];
  const attempts = round.holes.at(-1)?.attempts ?? 2;
  const hole = makeHoles(1, attempts)[0];
  const atEnd = m.cursor >= spots(m).length;
  const played = atEnd ? lastPlayed(m) + 1 : playedThrough(m);
  keepPlace(m, () => round.holes.push(hole));
  const index = spots(m).findIndex((s) => s.hole.id === hole.id);
  // Play has already moved past here, so don't count it as misses unless someone scores it.
  if (index < played) for (const e of m.entries) m.marks[e.playerId][hole.id] = null;
  else if (atEnd) m.cursor = index;
}

export function removeHole(m: Match, holeId: string) {
  if (spots(m).length <= 1) return;
  keepPlace(m, () => {
    for (const r of m.rounds) r.holes = r.holes.filter((h) => h.id !== holeId);
    m.rounds = m.rounds.filter((r) => r.holes.length > 0);
    for (const id in m.marks) delete m.marks[id][holeId];
  });
}

export function addRound(m: Match) {
  const prev = m.rounds.at(-1)!;
  const end = spots(m).length;
  const atEnd = m.cursor >= end;
  keepPlace(m, () => {
    m.rounds.push({
      id: newId(),
      perPutt: Math.min(prev.perPutt + 1, LIMITS.points),
      bonus: prev.bonus,
      holes: makeHoles(prev.holes.length, prev.holes.at(-1)!.attempts),
    });
  });
  if (atEnd) m.cursor = end;
}

export function removeRound(m: Match, roundId: string) {
  if (m.rounds.length <= 1) return;
  keepPlace(m, () => {
    const gone = m.rounds.find((r) => r.id === roundId);
    m.rounds = m.rounds.filter((r) => r.id !== roundId);
    for (const id in m.marks) for (const h of gone?.holes ?? []) delete m.marks[id][h.id];
  });
}

const holeStarted = (m: Match, holeId: string) => m.entries.some((e) => m.marks[e.playerId][holeId]);

/** Change putts on every hole nobody has started. Holes already played keep the number they were played with. */
export function setAttemptsFromHere(m: Match, attempts: number) {
  for (const { hole } of spots(m)) if (!holeStarted(m, hole.id)) hole.attempts = attempts;
}

export function addToMatch(m: Match, playerId: string) {
  const existing = m.entries.find((e) => e.playerId === playerId);
  if (existing) existing.out = false;
  else {
    m.entries.push({ playerId });
    m.marks[playerId] = {};
  }
  // They start on the hole everyone is looking at.
  sitOut(m, [playerId], m.cursor);
}

/** Leaves the match but keeps everything they scored. */
export function leaveMatch(m: Match, playerId: string) {
  const entry = m.entries.find((e) => e.playerId === playerId);
  if (entry) entry.out = true;
}

/** Erases the player from this match altogether. */
export function eraseFromMatch(m: Match, playerId: string) {
  if (m.entries.length <= 1) return;
  m.entries = m.entries.filter((e) => e.playerId !== playerId);
  delete m.marks[playerId];
}

export function moveUp(m: Match, playerId: string) {
  const i = m.entries.findIndex((e) => e.playerId === playerId);
  if (i > 0) [m.entries[i - 1], m.entries[i]] = [m.entries[i], m.entries[i - 1]];
}

export function finishMatch(m: Match) {
  settle(m, playedThrough(m));
  m.endedAt = Date.now();
}

export function reopenMatch(m: Match) {
  delete m.endedAt;
  m.cursor = Math.max(0, lastPlayed(m));
}

// ---------- League ----------

export const findPlayer = (l: League, id: string): Player =>
  l.players.find((p) => p.id === id) ?? { id, name: "Unknown", animal: "fox", color: "blue", createdAt: 0, archived: true };

/** Takes the player off the league table. Past matches still know who they were. */
export function removePlayer(l: League, playerId: string) {
  const inHistory = l.matches.some((m) => m.entries.some((e) => e.playerId === playerId));
  if (!inHistory) {
    l.players = l.players.filter((p) => p.id !== playerId);
    return;
  }
  const player = l.players.find((p) => p.id === playerId);
  if (player) player.archived = true;
  const live = activeMatch(l);
  if (live) leaveMatch(live, playerId);
}

export type Career = {
  playerId: string;
  wins: number;
  losses: number;
  ties: number;
  matches: number;
  makes: number;
  putts: number;
  sweeps: number;
  bestStreak: number;
  bestPoints: number;
  byPutt: { made: number; thrown: number }[];
  /** Oldest first. */
  history: { matchId: string; at: number; points: number; makes: number; putts: number; result?: Result }[];
  rivals: Record<string, { ahead: number; behind: number; level: number }>;
};

/** Lifetime numbers from finished matches only. Always derived, so editing an old match just works. */
export function career(l: League, playerId: string): Career {
  const c: Career = {
    playerId, wins: 0, losses: 0, ties: 0, matches: 0, makes: 0, putts: 0, sweeps: 0,
    bestStreak: 0, bestPoints: 0, byPutt: [], history: [], rivals: {},
  };
  for (const m of finishedMatches(l).reverse()) {
    const lines = standings(m);
    const line = lines.find((x) => x.playerId === playerId);
    if (!line || !line.holesPlayed) continue;
    const result = results(m)[playerId];
    if (result === "win") c.wins++;
    if (result === "loss") c.losses++;
    if (result === "tie") c.ties++;
    c.matches++;
    c.makes += line.makes;
    c.putts += line.putts;
    c.sweeps += line.sweeps;
    c.bestStreak = Math.max(c.bestStreak, line.bestStreak);
    c.bestPoints = Math.max(c.bestPoints, line.points);
    line.byPutt.forEach((b, k) => {
      const slot = (c.byPutt[k] ??= { made: 0, thrown: 0 });
      slot.made += b.made;
      slot.thrown += b.thrown;
    });
    c.history.push({ matchId: m.id, at: m.startedAt, points: line.points, makes: line.makes, putts: line.putts, result });
    for (const o of lines) {
      if (o.playerId === playerId || !o.holesPlayed) continue;
      const r = (c.rivals[o.playerId] ??= { ahead: 0, behind: 0, level: 0 });
      if (line.points > o.points) r.ahead++;
      else if (line.points < o.points) r.behind++;
      else r.level++;
    }
  }
  return c;
}

export const winRate = (c: Career) => {
  const decided = c.wins + c.losses + c.ties;
  return decided ? (c.wins + c.ties / 2) / decided : null;
};
export const makeRate = (x: { makes: number; putts: number }) => (x.putts ? x.makes / x.putts : null);

export function leagueTable(l: League): { player: Player; career: Career }[] {
  return l.players
    .filter((p) => !p.archived)
    .map((player) => ({ player, career: career(l, player.id) }))
    .sort(
      (a, b) =>
        (winRate(b.career) ?? -1) - (winRate(a.career) ?? -1) ||
        b.career.wins - a.career.wins ||
        (makeRate(b.career) ?? -1) - (makeRate(a.career) ?? -1) ||
        a.player.createdAt - b.player.createdAt,
    );
}

export type LeagueRecord = { value: number; playerIds: string[]; matchId: string; at: number };
export type LeagueStats = {
  matches: number;
  holes: number;
  makes: number;
  putts: number;
  /** Everyone who has finished a match, including people since removed from the league. */
  careers: Career[];
  records: { points?: LeagueRecord; rate?: LeagueRecord; streak?: LeagueRecord; margin?: LeagueRecord };
};

/** Fewest putts in a match before its percentage can be a record, so 2 for 2 doesn't stand forever. */
export const RECORD_MIN_PUTTS = 10;

export function leagueStats(l: League): LeagueStats {
  const matches = finishedMatches(l).reverse();
  const stats: LeagueStats = {
    matches: 0, holes: 0, makes: 0, putts: 0, records: {},
    careers: l.players.map((p) => career(l, p.id)).filter((c) => c.matches > 0),
  };
  for (const m of matches) {
    const lines = standings(m).filter((x) => x.holesPlayed > 0);
    if (!lines.length) continue;
    stats.matches++;
    stats.holes += lastPlayed(m) + 1;
    // Oldest first, and only a better mark takes a record. Players level in the same match share it.
    const consider = (key: keyof LeagueStats["records"], value: number, playerId: string) => {
      const held = stats.records[key];
      if (value <= 0 || (held && value < held.value)) return;
      if (held?.value === value) {
        if (held.matchId === m.id) held.playerIds.push(playerId);
        return;
      }
      stats.records[key] = { value, playerIds: [playerId], matchId: m.id, at: m.startedAt };
    };
    for (const line of lines) {
      stats.makes += line.makes;
      stats.putts += line.putts;
      consider("points", line.points, line.playerId);
      if (line.putts >= RECORD_MIN_PUTTS) consider("rate", line.makes / line.putts, line.playerId);
      if (line.bestStreak > 1) consider("streak", line.bestStreak, line.playerId);
    }
    if (lines.length > 1) consider("margin", lines[0].points - lines[1].points, lines[0].playerId);
  }
  return stats;
}

/** Accept whatever is in storage, dropping anything too broken to use. */
export function parseLeague(raw: string | null): League {
  if (!raw) return emptyLeague();
  const data = JSON.parse(raw) as Partial<League>;
  if (data.version !== 1 || !Array.isArray(data.players) || !Array.isArray(data.matches)) throw new Error("Unrecognised data");
  const matches = data.matches.filter((m) => m?.id && Array.isArray(m.entries) && m.marks && m.rounds?.length);
  for (const m of matches) for (const e of m.entries) m.marks[e.playerId] ??= {};
  return { version: 1, players: data.players, matches, setup: data.setup?.rounds?.length ? data.setup : emptyLeague().setup };
}
