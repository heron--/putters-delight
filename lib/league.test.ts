import assert from "node:assert/strict";
import { test } from "node:test";
import * as L from "./league.ts";

const match = (players = ["a", "b"], holes = 3, rounds = 2, attempts = 2) =>
  L.createMatch(players, { holes, attempts, rounds: Array.from({ length: rounds }, (_, i) => L.defaultPoints(i)) });
const hole = (m: L.Match, r: number, h: number) => m.rounds[r].holes[h].id;
const line = (m: L.Match, id: string) => L.standings(m).find((l) => l.playerId === id)!;
const sweep = (m: L.Match, id: string, r: number, h: number) => {
  L.togglePutt(m, id, hole(m, r, h), 0);
  L.togglePutt(m, id, hole(m, r, h), 1);
};

test("points follow the whiteboard: 1/3, 2/5, 3/7", () => {
  for (const [i, either, both] of [[0, 1, 3], [1, 2, 5], [2, 3, 7]]) {
    assert.equal(L.holePoints(L.defaultPoints(i), 2, 0), 0);
    assert.equal(L.holePoints(L.defaultPoints(i), 2, 1), either);
    assert.equal(L.holePoints(L.defaultPoints(i), 2, 2), both);
  }
  assert.equal(L.holePoints(L.defaultPoints(0), 1, 1), 1);
});

test("a putt toggles on and off, and either putt can be the one made", () => {
  const m = match();
  L.togglePutt(m, "a", hole(m, 0, 0), 1);
  assert.equal(line(m, "a").points, 1);
  L.togglePutt(m, "a", hole(m, 0, 0), 1);
  assert.equal(line(m, "a").points, 0);
  assert.equal(line(m, "a").putts, 2);
});

test("blank holes count as misses once play moves on", () => {
  const m = match();
  sweep(m, "a", 0, 1);
  assert.equal(line(m, "b").putts, 2);
  L.goTo(m, 5);
  assert.equal(line(m, "b").putts, 2, "peeking ahead changes nothing");
});

test("removing a hole in round two leaves round one alone", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  sweep(m, "a", 1, 0);
  assert.equal(line(m, "a").points, 8);
  L.goTo(m, 3);
  L.removeHole(m, hole(m, 1, 0));
  assert.equal(line(m, "a").points, 3);
  assert.deepEqual(m.rounds.map((r) => r.holes.length), [3, 2]);
  assert.equal(m.cursor, 3);
});

test("editing an earlier round keeps you on the same hole", () => {
  const m = match();
  L.goTo(m, 4);
  const here = L.spots(m)[4].hole.id;
  L.removeHole(m, hole(m, 0, 0));
  assert.equal(L.spots(m)[m.cursor].hole.id, here);
  L.addHole(m, 0);
  assert.equal(L.spots(m)[m.cursor].hole.id, here);
});

test("a hole added behind play isn't counted as misses", () => {
  const m = match();
  sweep(m, "a", 1, 0);
  const putts = line(m, "b").putts;
  L.addHole(m, 0);
  sweep(m, "a", 1, 1);
  assert.equal(line(m, "b").putts, putts + 2);
});

test("last hole and last round can't be removed", () => {
  const m = match(["a"], 1, 1);
  L.removeHole(m, hole(m, 0, 0));
  L.removeRound(m, m.rounds[0].id);
  assert.equal(L.spots(m).length, 1);
});

test("leaving early keeps points and stops counting misses", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  sweep(m, "b", 0, 0);
  L.leaveMatch(m, "b");
  sweep(m, "a", 0, 2);
  assert.equal(line(m, "b").points, 3);
  assert.equal(line(m, "b").putts, 2);
  L.goTo(m, 2);
  L.addToMatch(m, "b");
  sweep(m, "b", 0, 2);
  assert.equal(line(m, "b").putts, 4, "the hole they missed stays uncounted");
});

test("late arrivals aren't charged for holes they missed", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  sweep(m, "a", 0, 1);
  L.goTo(m, 2);
  L.addToMatch(m, "c");
  sweep(m, "a", 0, 2);
  L.togglePutt(m, "c", hole(m, 0, 2), 0);
  assert.equal(line(m, "c").putts, 2);
  assert.equal(line(m, "c").points, 1);
});

test("changing putts per hole skips holes already played", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  L.setAttemptsFromHere(m, 3);
  assert.deepEqual(L.spots(m).map((s) => s.hole.attempts), [2, 3, 3, 3, 3, 3]);
  assert.equal(line(m, "a").points, 3);
});

test("wins, losses, ties and solo sessions", () => {
  const m = match(["a", "b", "c"]);
  sweep(m, "a", 0, 0);
  L.finishMatch(m);
  assert.deepEqual(L.results(m), { a: "win", b: "loss", c: "loss" });
  L.reopenMatch(m);
  sweep(m, "b", 0, 0);
  L.finishMatch(m);
  assert.deepEqual(L.results(m), { a: "tie", b: "tie", c: "loss" });
  const solo = match(["a"]);
  sweep(solo, "a", 0, 0);
  L.finishMatch(solo);
  assert.deepEqual(L.results(solo), {});
});

test("finishing early doesn't charge anyone for unplayed holes", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  L.goTo(m, 1);
  L.finishMatch(m);
  assert.equal(line(m, "a").putts, 2);
  assert.equal(line(m, "b").putts, 2);
});

test("jumping to the wrap-up leaves unplayed holes blank", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  L.goTo(m, 6);
  L.finishMatch(m);
  assert.equal(line(m, "a").putts, 2);
});

test("a final hole nobody made still counts as misses", () => {
  const m = match(["a", "b"], 2, 1);
  sweep(m, "a", 0, 0);
  L.goTo(m, 1);
  L.goTo(m, 2);
  L.finishMatch(m);
  assert.equal(line(m, "a").putts, 4);
});

test("holes stepped through with nothing made count as misses at the finish", () => {
  const m = match(["a", "b"], 5, 1);
  sweep(m, "a", 0, 0);
  for (const i of [1, 2, 3]) L.goTo(m, i);
  L.finishMatch(m);
  assert.equal(line(m, "a").putts, 6, "holes 1 to 3 were played, 4 and 5 weren't");
});

test("peeking ahead and coming back charges nobody", () => {
  const m = match(["a", "b"], 5, 1);
  sweep(m, "a", 0, 0);
  for (const i of [1, 2, 3, 2, 1]) L.goTo(m, i);
  L.finishMatch(m);
  assert.equal(line(m, "a").putts, 2);
});

test("a playoff hole nobody makes counts, and isn't marked as sat out", () => {
  const m = match(["a", "b"], 1, 1);
  sweep(m, "a", 0, 0);
  L.goTo(m, 1);
  L.addHole(m, 0);
  L.goTo(m, 1);
  L.goTo(m, 2);
  L.finishMatch(m);
  assert.equal(line(m, "b").putts, 4);
});

test("adding holes or a round at the wrap-up moves back to them, uncounted until played", () => {
  for (const add of [L.addRound, (m: L.Match) => L.addHole(m, 0)]) {
    const m = match(["a", "b"], 2, 1);
    sweep(m, "a", 0, 0);
    L.goTo(m, 1);
    L.goTo(m, 2);
    add(m);
    assert.equal(m.cursor, 2);
    L.finishMatch(m);
    assert.equal(line(m, "a").putts, 4);
  }
});

test("joining right after a hole nobody made doesn't charge the newcomer for it", () => {
  const m = match();
  sweep(m, "a", 0, 0);
  L.goTo(m, 1);
  L.goTo(m, 2);
  L.addToMatch(m, "c");
  sweep(m, "c", 0, 2);
  assert.equal(line(m, "c").putts, 2);
  assert.equal(line(m, "b").putts, 4);
});

test("careers add up and removed players stay in history", () => {
  const l = L.emptyLeague();
  l.players = ["a", "b"].map((id) => ({ id, name: id, animal: "fox", color: "blue", createdAt: 0 }));
  const m = match();
  sweep(m, "a", 0, 0);
  L.finishMatch(m);
  l.matches.push(m);
  assert.equal(L.career(l, "a").wins, 1);
  assert.deepEqual(L.career(l, "b").rivals, { a: { ahead: 0, behind: 1, level: 0 } });
  L.removePlayer(l, "b");
  assert.equal(L.findPlayer(l, "b").name, "b");
  assert.deepEqual(L.leagueTable(l).map((r) => r.player.id), ["a"]);
});

test("all-time stats add up, keep removed players, and share records within a match", () => {
  const l = L.emptyLeague();
  l.players = ["a", "b"].map((id) => ({ id, name: id, animal: "fox", color: "blue", createdAt: 0 }));
  const first = match(["a", "b"], 5, 1);
  first.startedAt = 1;
  for (let h = 0; h < 5; h++) for (const id of ["a", "b"]) sweep(first, id, 0, h);
  L.finishMatch(first);
  const second = match(["a", "b"], 5, 1);
  second.startedAt = 2;
  for (let h = 0; h < 5; h++) sweep(second, "a", 0, h);
  L.finishMatch(second);
  l.matches.push(second, first);
  L.removePlayer(l, "b");

  const s = L.leagueStats(l);
  assert.deepEqual([s.matches, s.holes, s.makes, s.putts], [2, 10, 30, 40]);
  assert.equal(s.careers.length, 2);
  assert.deepEqual(s.records.points, { value: 15, playerIds: ["a", "b"], matchId: first.id, at: 1 });
  assert.equal(s.records.rate?.value, 1);
  assert.equal(s.records.margin?.matchId, second.id);
  assert.deepEqual(L.leagueStats(L.emptyLeague()).records, {});
});

test("storage survives a round trip and rejects junk", () => {
  const l = L.emptyLeague();
  l.matches.push(match());
  assert.deepEqual(L.parseLeague(JSON.stringify(l)), l);
  assert.throws(() => L.parseLeague("{}"));
});
