import {
  blindSpotFamilyOf,
  MAX_FOCUS_ITEMS,
  MAX_GAME_CHECK_HITS,
  type AnalyzedGame,
  type FocusExample,
  type FocusItem,
  type GameHabitCheck,
  type GameRecord,
  type PatternFinding,
} from "@blunderstruck/contracts";
import { positionKey, uciToSan } from "./board";
import { DETECTORS } from "./detectors";
import { lineBefore } from "./detectors/opening-trouble";
import { findPatterns } from "./find";
import { moveAt, playerMoves, toPlayerGame } from "./game";
import { isCountable, OPENING_MAX_PLY } from "./rules";
import { storyOf } from "./story";
import { traitsOf } from "./traits";
import type { Detector, DetectorHit, GameDetector, PlayerGame } from "./types";

/** What one game is checked against besides the game itself. */
export interface GameCheckContext {
  /**
   * Position keys (`positionKey`) where the player made a countable mistake in earlier games,
   * from `openingMistakeKeys`. They must exclude the game being checked (build them with its
   * id as `skipGameId`), or every opening mistake in it would match itself. A countable mistake
   * in this game from one of these positions is `opening-trouble`: the same position gone
   * wrong again. Without them, `opening-trouble` never shows up.
   */
  openingKeys?: Iterable<string>;
}

/**
 * Keys of the positions where the player made a countable mistake at or before
 * `OPENING_MAX_PLY`, over `games`. The key holds the side to move, so a position counts only
 * for the colour that moved from it. The game with id `skipGameId`, when given, is left out:
 * pass the id of the game about to be checked, so it cannot match its own mistakes.
 */
export function openingMistakeKeys(games: readonly PlayerGame[], skipGameId?: string): string[] {
  const keys = new Set<string>();
  for (const g of games) {
    if (skipGameId !== undefined && g.analysis.gameId === skipGameId) continue;
    for (const m of playerMoves(g)) {
      if (m.ply <= OPENING_MAX_PLY && isCountable(m)) keys.add(positionKey(m.fenBefore));
    }
  }
  return [...keys].sort();
}

/**
 * `opening-trouble` for a single game: a countable move at or before `OPENING_MAX_PLY` from a
 * position in `keys`. With the earlier game that made `keys` hold the position, that is the
 * set detector's two games. One hit per position, at the earliest ply.
 */
function openingRepeat(keys: ReadonlySet<string>): GameDetector {
  return {
    id: "opening-trouble",
    scope: "game",
    family: "context",
    detect(g) {
      const hits: DetectorHit[] = [];
      const seen = new Set<string>();
      for (const move of playerMoves(g)) {
        if (move.ply > OPENING_MAX_PLY || !isCountable(move)) continue;
        const key = positionKey(move.fenBefore);
        if (!keys.has(key) || seen.has(key)) continue;
        seen.add(key);
        const best = move.bestUci ? `; engine prefers ${uciToSan(move.fenBefore, move.bestUci)}` : "";
        hits.push({
          gameId: g.analysis.gameId,
          ply: move.ply,
          winPctLoss: move.winPctLoss,
          evidence: `after ${lineBefore(g, move.ply)}: played ${move.san} (a mistake here in an earlier game)${best}`,
          subject: key,
        });
      }
      return hits;
    },
  };
}

function exampleOf(g: PlayerGame, f: PatternFinding): FocusExample | undefined {
  const move = moveAt(g, f.ply);
  if (!move) return undefined;
  const family = blindSpotFamilyOf(f.patternId);
  const story = storyOf(g, f);
  return {
    ...f,
    fen: move.fenBefore,
    played: move.san,
    ...(move.bestUci ? { best: uciToSan(move.fenBefore, move.bestUci) } : {}),
    ...(story ? { story } : {}),
    traits: family && move.color === g.color ? [...traitsOf(g, move, family)] : [],
  };
}

/**
 * Checks one analysed game against the player's focus items: for each item, in order, whether
 * its pattern showed up in the player's moves, with at most `MAX_GAME_CHECK_HITS` of its
 * findings in game order. `resolved` is the game's full analysis as a report reads it (checked
 * moves resolved). Every detector runs, so the report's counting rules hold: a move that is
 * `allowed-mate` is not also `allowed-tactic`. `opening-trouble` needs `ctx.openingKeys`, built
 * from earlier games only: the keys must exclude this game (`openingMistakeKeys` with its id).
 *
 * Returns null when `player` played neither colour. Throws on more than `MAX_FOCUS_ITEMS`
 * items and wherever `toPlayerGame` does (another game, another analysis version, one side
 * only).
 */
export function checkGameHabits(
  resolved: AnalyzedGame,
  record: GameRecord,
  player: string,
  focus: readonly Pick<FocusItem, "patternId">[],
  ctx: GameCheckContext = {},
): GameHabitCheck | null {
  if (focus.length > MAX_FOCUS_ITEMS) throw new Error(`at most ${MAX_FOCUS_ITEMS} focus items, got ${focus.length}`);
  const g = toPlayerGame(record, resolved, player);
  if (!g) return null;
  const detectors: Detector[] = DETECTORS.filter((d) => d.scope === "game");
  detectors.push(openingRepeat(new Set(ctx.openingKeys ?? [])));
  const findings = findPatterns([g], detectors);
  return {
    gameId: record.id,
    playedAt: record.playedAt,
    playerMoves: playerMoves(g).length,
    habits: focus.map(({ patternId }) => {
      const mine = findings.filter((f) => f.patternId === patternId);
      const hits = mine
        .map((f) => exampleOf(g, f))
        .filter((e): e is FocusExample => e !== undefined)
        .slice(0, MAX_GAME_CHECK_HITS);
      return { patternId, showedUp: mine.length > 0, hits };
    }),
  };
}
