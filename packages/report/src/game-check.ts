import { ANALYSIS_VERSION, perspective, type FocusItem, type GameHabitCheck, type GameRecord } from "@blunderstruck/contracts";
import { checkGameHabits, type GameCheckContext } from "@blunderstruck/patterns";
import { DEFAULT_DEPTH } from "@blunderstruck/progress";
import type { AnalysisKey, Store } from "@blunderstruck/store";
import { analyseGames, checkGames, DEFAULT_CHECK_DEPTH, reportAnalyses, type EngineHandle } from "./analyse";

/**
 * Analyse one finished game and check it against the player's focus items. The game is stored
 * (upserted) first, then analysed under the same key a report uses (`depth`, `checkDepth`, the
 * engine's name), so a later report reuses the analysis instead of repeating it; an analysis
 * already stored under that key is reused here the same way. Null, before anything is stored
 * or searched, when `username` played neither colour; also null when the game has no
 * analysis that counts at the key.
 */
export async function analyseAndCheckGame(input: {
  store: Store;
  engine: EngineHandle;
  username: string;
  game: GameRecord;
  focus: readonly Pick<FocusItem, "patternId">[];
  openingKeys?: GameCheckContext["openingKeys"];
  /** First-look depth; `DEFAULT_DEPTH` when absent. */
  depth?: number;
  /** Depth of the deeper check of flagged moves; `DEFAULT_CHECK_DEPTH` when absent, 0 for none. */
  checkDepth?: number;
  now: () => Date;
}): Promise<GameHabitCheck | null> {
  const { store, engine, username, game, now } = input;
  if (!perspective(game, username)) return null;
  const depth = input.depth ?? DEFAULT_DEPTH;
  const checkDepth = input.checkDepth ?? DEFAULT_CHECK_DEPTH;
  const key: AnalysisKey = { analysisVersion: ANALYSIS_VERSION, depth, checkDepth, engineName: engine.name };
  await store.putGames([game]);
  if (checkDepth > 0) {
    await checkGames({ store, engine, username, games: [game], depth, checkDepth, now });
  } else if (!(await store.analysedIds([game.id], key)).has(game.id)) {
    await analyseGames({ store, engine, games: [game], depth, now });
  }
  const analysis = (await reportAnalyses(store, username, [game], key)).get(game.id);
  if (!analysis) return null;
  return checkGameHabits(analysis, game, username, input.focus, input.openingKeys ? { openingKeys: input.openingKeys } : {});
}
