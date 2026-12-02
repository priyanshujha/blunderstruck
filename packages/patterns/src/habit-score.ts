import { scorePercent, type HabitScore, type PatternFinding, type SideScore } from "@blunderstruck/contracts";
import { HABIT_SCORE_MIN_GAP, HABIT_SCORE_MIN_SIDE } from "./rules";
import type { PlayerGame } from "./types";

/** Patterns whose games were by definition not won, so a score comparison says nothing. */
const NOT_APPLICABLE: readonly string[] = ["thrown-win"];

const emptySide = (): SideScore => ({ games: 0, wins: 0, draws: 0, losses: 0 });

function add(side: SideScore, outcome: PlayerGame["outcome"]): void {
  side.games += 1;
  if (outcome === "win") side.wins += 1;
  else if (outcome === "draw") side.draws += 1;
  else side.losses += 1;
}

/**
 * The player's score in the games of `games` where `patternId` showed up (at least one of its
 * findings in that game) against the other games. Each game counts once, by game id. The state:
 * `not-applicable` for `thrown-win`; `few-games` when either side has fewer than
 * `HABIT_SCORE_MIN_SIDE` games; otherwise, on whole percents (`scorePercent`), `shown` when the
 * games with it scored at least `HABIT_SCORE_MIN_GAP` points lower, `reversed` when at least that
 * much higher, `level` in between.
 */
export function habitScore(games: readonly PlayerGame[], findings: readonly PatternFinding[], patternId: string): HabitScore {
  const affected = new Set(findings.filter((f) => f.patternId === patternId).map((f) => f.gameId));
  const withSide = emptySide();
  const withoutSide = emptySide();
  const seen = new Set<string>();
  for (const g of games) {
    const id = g.analysis.gameId;
    if (seen.has(id)) continue;
    seen.add(id);
    add(affected.has(id) ? withSide : withoutSide, g.outcome);
  }
  return { with: withSide, without: withoutSide, state: habitScoreState(patternId, withSide, withoutSide) };
}

function habitScoreState(patternId: string, withSide: SideScore, withoutSide: SideScore): HabitScore["state"] {
  if (NOT_APPLICABLE.includes(patternId)) return "not-applicable";
  if (withSide.games < HABIT_SCORE_MIN_SIDE || withoutSide.games < HABIT_SCORE_MIN_SIDE) return "few-games";
  const gap = scorePercent(withoutSide) - scorePercent(withSide);
  if (gap >= HABIT_SCORE_MIN_GAP) return "shown";
  if (-gap >= HABIT_SCORE_MIN_GAP) return "reversed";
  return "level";
}
