import { z } from "zod";
import { FocusExample, MAX_FOCUS_ITEMS } from "./coach";

/** At most this many occurrences of one habit are kept from a single game. */
export const MAX_GAME_CHECK_HITS = 3;

/**
 * One focus habit looked for in one game: `showedUp` when the player's moves in the game hold
 * at least one finding of `patternId`, counted by the same rules as a report (exclusivity and
 * one count per streak). `hits` are those findings in game order, at most
 * `MAX_GAME_CHECK_HITS`; empty when the habit was avoided.
 */
export const GameHabit = z.object({
  patternId: z.string(),
  showedUp: z.boolean(),
  hits: z.array(FocusExample).max(MAX_GAME_CHECK_HITS),
});
export type GameHabit = z.infer<typeof GameHabit>;

/**
 * One finished game checked against the player's focus items, one entry per item in the
 * items' order. Detection is code over the game's analysis; nothing here is worded.
 */
export const GameHabitCheck = z.object({
  gameId: z.string(),
  playedAt: z.string().datetime(),
  /** How many moves the player made in the game. */
  playerMoves: z.number().int().nonnegative(),
  habits: z.array(GameHabit).max(MAX_FOCUS_ITEMS),
});
export type GameHabitCheck = z.infer<typeof GameHabitCheck>;
