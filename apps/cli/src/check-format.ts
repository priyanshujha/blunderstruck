import { exampleMoveOf, type GameHabitCheck, type GameRecord } from "@blunderstruck/contracts";
import { patternName } from "@blunderstruck/view";

/** "3...Nf6" or "23.Qe2": the player's move as numbered in the game. */
function moveText(hit: GameHabitCheck["habits"][number]["hits"][number]): string {
  const { move, side } = exampleMoveOf(hit);
  return `${move}${side === "black" ? "..." : "."}${hit.played}`;
}

/**
 * One block per checked game, oldest first: the date, opponent and result, then each focus
 * habit as avoided, or showed up with the moves where it did and the engine's choice.
 */
export function formatGameChecks(
  player: string,
  checks: readonly { record: GameRecord; check: GameHabitCheck }[],
): string {
  if (checks.length === 0) return `No games to check for ${player}.`;
  const lower = player.toLowerCase();
  const blocks = checks.map(({ record, check }) => {
    const asWhite = record.white.name.toLowerCase() === lower;
    const opponent = asWhite ? record.black.name : record.white.name;
    const result =
      record.result === "draw" ? "draw" : (record.result === "white") === asWhite ? "win" : "loss";
    const lines = [`${check.playedAt.slice(0, 10)} vs ${opponent} (${result}, ${check.playerMoves} moves) ${record.url}`];
    for (const h of check.habits) {
      if (!h.showedUp) {
        lines.push(`  ${patternName(h.patternId)}: avoided`);
        continue;
      }
      const where = h.hits.map((x) => `${moveText(x)}${x.best && x.best !== x.played ? ` (better ${x.best})` : ""}`);
      lines.push(`  ${patternName(h.patternId)}: showed up on ${where.join(", ")}`);
    }
    if (check.habits.length === 0) lines.push("  no focus items to check");
    return lines.join("\n");
  });
  return blocks.join("\n\n");
}
