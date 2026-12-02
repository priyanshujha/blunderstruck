import { ANALYSIS_VERSION, GameHabitCheck } from "@blunderstruck/contracts";
import { memoryStore } from "@blunderstruck/store";
import { describe, expect, it } from "vitest";
import { DEFAULT_CHECK_DEPTH } from "./analyse";
import { analyseAndCheckGame } from "./game-check";
import { AS_OF, game, PLAYER, stubEvaluator } from "./test-helpers";

const now = () => new Date(AS_OF);

describe("analyseAndCheckGame", () => {
  it("stores the analysis under the report's key (depth 12, check depth 18) and reuses it on a second call", async () => {
    const store = memoryStore();
    const evaluator = stubEvaluator();
    const engine = { evaluator, name: evaluator.name, quit: async () => {} };
    const g = game(1);
    const input = { store, engine, username: PLAYER, game: g, focus: [{ patternId: "hung-piece" }], now };

    const first = GameHabitCheck.parse(await analyseAndCheckGame(input));
    expect(first).toMatchObject({ gameId: g.id, playedAt: g.playedAt, playerMoves: 2 });
    expect(first.habits).toEqual([{ patternId: "hung-piece", showedUp: false, hits: [] }]);
    expect(DEFAULT_CHECK_DEPTH).toBe(18);
    expect(evaluator.byDepth.get(12)).toBeGreaterThan(0);
    expect(evaluator.byDepth.get(18)).toBeGreaterThan(0);
    const key = { analysisVersion: ANALYSIS_VERSION, depth: 12, checkDepth: 18, engineName: evaluator.name };
    expect((await store.analysedIds([g.id], key)).has(g.id)).toBe(true);

    const before = evaluator.positions;
    expect(await analyseAndCheckGame(input)).toEqual(first);
    expect(evaluator.positions).toBe(before);
  });

  it("with check depth 0, a first look only", async () => {
    const store = memoryStore();
    const evaluator = stubEvaluator();
    const engine = { evaluator, name: evaluator.name, quit: async () => {} };
    const out = await analyseAndCheckGame({ store, engine, username: PLAYER, game: game(1), focus: [], checkDepth: 0, now });
    expect(out?.habits).toEqual([]);
    expect([...evaluator.byDepth.keys()]).toEqual([12]);
  });

  it("is null for a player who played neither colour, with no engine search and nothing stored", async () => {
    const evaluator = stubEvaluator();
    const engine = { evaluator, name: evaluator.name, quit: async () => {} };
    const store = memoryStore();
    const g = game(1);
    const out = await analyseAndCheckGame({ store, engine, username: "someone-else", game: g, focus: [], now });
    expect(out).toBeNull();
    expect(evaluator.positions).toBe(0);
    expect(evaluator.newGames).toBe(0);
    expect((await store.gamesById([g.id])).size).toBe(0);
  });
});
