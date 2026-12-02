import { scorePercent, type PatternFinding } from "@blunderstruck/contracts";
import { describe, expect, it } from "vitest";
import { habitScore } from "./habit-score";
import { HABIT_SCORE_MIN_GAP, HABIT_SCORE_MIN_SIDE } from "./rules";
import type { PlayerGame } from "./types";

type Outcome = PlayerGame["outcome"];

/** Only the game id and the outcome are read. */
const game = (gameId: string, outcome: Outcome): PlayerGame => ({ analysis: { gameId }, outcome }) as unknown as PlayerGame;

const finding = (patternId: string, gameId: string, ply = 20): PatternFinding => ({ patternId, gameId, ply, winPctLoss: 30 });

/**
 * Games `w0..` with the pattern (each with one finding) and `o0..` without, from result counts.
 */
function games(withSide: [number, number, number], withoutSide: [number, number, number], patternId = "hung-piece") {
  const list = (prefix: string, [w, d, l]: [number, number, number]) => [
    ...Array.from({ length: w }, () => "win" as Outcome),
    ...Array.from({ length: d }, () => "draw" as Outcome),
    ...Array.from({ length: l }, () => "loss" as Outcome),
  ].map((o, i) => game(`${prefix}${i}`, o));
  const ws = list("w", withSide);
  const os = list("o", withoutSide);
  return { games: [...ws, ...os], findings: ws.map((g) => finding(patternId, g.analysis.gameId)) };
}

describe("habitScore", () => {
  it("uses the stated limits", () => {
    expect(HABIT_SCORE_MIN_SIDE).toBe(8);
    expect(HABIT_SCORE_MIN_GAP).toBe(10);
  });

  it("needs 8 games on each side: 7 is too few, 8 is enough", () => {
    const sevenWith = games([0, 0, 7], [8, 0, 0]);
    expect(habitScore(sevenWith.games, sevenWith.findings, "hung-piece").state).toBe("few-games");
    const sevenWithout = games([0, 0, 8], [7, 0, 0]);
    expect(habitScore(sevenWithout.games, sevenWithout.findings, "hung-piece").state).toBe("few-games");
    const eight = games([0, 0, 8], [8, 0, 0]);
    const s = habitScore(eight.games, eight.findings, "hung-piece");
    expect(s.state).toBe("shown");
    expect(s.with).toEqual({ games: 8, wins: 0, draws: 0, losses: 8 });
    expect(s.without).toEqual({ games: 8, wins: 8, draws: 0, losses: 0 });
  });

  it("counts a draw as half", () => {
    expect(scorePercent({ games: 2, wins: 0, draws: 1 })).toBe(25);
    expect(scorePercent({ games: 11, wins: 3, draws: 1 })).toBe(32);
    expect(scorePercent({ games: 8, wins: 1, draws: 0 })).toBe(13); // 12.5, halves up
    expect(scorePercent({ games: 0, wins: 0, draws: 0 })).toBe(0);
    // With: 4 wins, 4 losses = 50%. Without: 4 wins, 4 draws = 75%; draws as losses would make it 50% and level.
    const g = games([4, 0, 4], [4, 4, 0]);
    const s = habitScore(g.games, g.findings, "hung-piece");
    expect(s.without).toEqual({ games: 8, wins: 4, draws: 4, losses: 0 });
    expect(s.state).toBe("shown");
  });

  it("gives not-applicable for thrown-win, whatever the numbers", () => {
    const g = games([0, 0, 10], [10, 0, 0], "thrown-win");
    const s = habitScore(g.games, g.findings, "thrown-win");
    expect(s.state).toBe("not-applicable");
    expect(s.with.games).toBe(10);
  });

  it("is level under a 10-point gap and reversed from 10 points the other way", () => {
    // 50% against 55%: 5 points.
    const level = games([5, 0, 5], [5, 1, 4]);
    expect(scorePercent({ games: 10, wins: 5, draws: 1 })).toBe(55);
    expect(habitScore(level.games, level.findings, "hung-piece").state).toBe("level");
    // 40% against 50%: exactly 10 points lower is shown.
    const shown = games([4, 0, 6], [5, 0, 5]);
    expect(habitScore(shown.games, shown.findings, "hung-piece").state).toBe("shown");
    // 60% against 50%: 10 points higher is reversed; 9 higher is level.
    const reversed = games([6, 0, 4], [5, 0, 5]);
    expect(habitScore(reversed.games, reversed.findings, "hung-piece").state).toBe("reversed");
    const nearly = games([5, 1, 4], [5, 0, 5]);
    expect(habitScore(nearly.games, nearly.findings, "hung-piece").state).toBe("level");
  });

  it("counts each game once and ignores other patterns' findings", () => {
    const g = games([0, 0, 8], [8, 0, 0]);
    const findings = [...g.findings, finding("hung-piece", "w0", 30), finding("time-trouble", "o0")];
    const s = habitScore([...g.games, g.games[0]!], findings, "hung-piece");
    expect(s.with.games).toBe(8);
    expect(s.without.games).toBe(8);
  });
});
