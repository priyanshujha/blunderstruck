import { GameHabitCheck } from "@blunderstruck/contracts";
import { describe, expect, it } from "vitest";
import { positionKey } from "./board";
import { allowedTactic, hungPiece } from "./detectors";
import { checkGameHabits, openingMistakeKeys } from "./game-check";
import { FIXTURE_PLAYERS, fixtureAnalysis, fixtureGame, fixtureRecord, type FixtureOptions } from "./test-fixtures";

/*
 * Scores are from White's side. Read with Stockfish at depth 16: 2...Qg5?? hangs the queen to
 * 3.Nxg5 (+965); after 3.Qh5 Black is about 0.23 better (-23) and stays so after 3...g6, while
 * 3...Nf6?? allows 4.Qxf7#. The score before 2...Qg5 and the one after 3.Nxg5 are scripted.
 */
const HUNG: FixtureOptions = {
  pgn: "1. e4 e5 2. Nf3 Qg5 3. Nxg5",
  result: "white",
  evals: { 4: { cp: 40, bestMove: "Nc6" }, 5: { cp: 965, pv: ["Nxg5"] }, 6: { cp: 965 } },
};
const HUNG_FEN = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";

const QH5 = "1. e4 e5 2. Bc4 Nc6 3. Qh5";
const BEFORE = { cp: -23, bestMove: "g6" };
const MATED: FixtureOptions = {
  pgn: `${QH5} Nf6 4. Qxf7#`,
  result: "white",
  evals: { 6: BEFORE, 7: { mate: 1, bestMove: "Qxf7#" } },
};
const HELD: FixtureOptions = { pgn: `${QH5} g6`, evals: { 6: BEFORE, 7: { cp: -23 } } };

async function check(o: FixtureOptions, focus: string[], openingKeys?: string[]) {
  const record = fixtureRecord(o);
  const analysis = await fixtureAnalysis(o, record);
  const out = checkGameHabits(
    analysis,
    record,
    FIXTURE_PLAYERS.black,
    focus.map((patternId) => ({ patternId })),
    openingKeys ? { openingKeys } : {},
  );
  expect(out).not.toBeNull();
  return GameHabitCheck.parse(out);
}

describe("checkGameHabits", () => {
  it("shows a hung piece: 2...Qg5 then Nxg5", async () => {
    const c = await check(HUNG, ["hung-piece"]);
    expect(c.playerMoves).toBe(2);
    expect(c.habits).toHaveLength(1);
    expect(c.habits[0]).toMatchObject({ patternId: "hung-piece", showedUp: true });
    expect(c.habits[0]!.hits).toMatchObject([{ ply: 4, fen: HUNG_FEN, played: "Qg5", best: "Nc6" }]);
    expect(c.habits[0]!.hits[0]!.story).toBeDefined();
  });

  it("shows an allowed mate: 3...Nf6 then Qxf7#", async () => {
    const c = await check(MATED, ["allowed-mate", "hung-piece"]);
    expect(c.habits.map((h) => [h.patternId, h.showedUp])).toEqual([
      ["allowed-mate", true],
      ["hung-piece", false],
    ]);
    expect(c.habits[0]!.hits).toMatchObject([{ ply: 6, played: "Nf6", best: "g6" }]);
  });

  it("avoided after 3...g6: no hit for either focus", async () => {
    const c = await check(HELD, ["allowed-mate", "hung-piece"]);
    expect(c.habits).toEqual([
      { patternId: "allowed-mate", showedUp: false, hits: [] },
      { patternId: "hung-piece", showedUp: false, hits: [] },
    ]);
  });

  it("exclusivity: with a hung-piece focus, 3...Nf6 is avoided because allowed-mate takes the move", async () => {
    const c = await check(MATED, ["hung-piece"]);
    expect(c.habits).toEqual([{ patternId: "hung-piece", showedUp: false, hits: [] }]);
  });

  it("exclusivity: an allowed-tactic focus is avoided too, though its detector alone flags 3...Nf6", async () => {
    const g = await fixtureGame({ ...MATED, as: "black" });
    expect(hungPiece.detect(g)).toEqual([]);
    expect(allowedTactic.detect(g)).toMatchObject([{ ply: 6, motif: "mate" }]);
    const c = await check(MATED, ["allowed-tactic"]);
    expect(c.habits).toEqual([{ patternId: "allowed-tactic", showedUp: false, hits: [] }]);
  });

  it("opening trouble only from a position that went wrong in an earlier game", async () => {
    const earlier = await fixtureGame({ ...HUNG, as: "black" });
    const keys = openingMistakeKeys([earlier]);
    expect(keys).toContain(positionKey(HUNG_FEN));

    const repeat = await check(HUNG, ["opening-trouble"], keys);
    expect(repeat.habits[0]).toMatchObject({ showedUp: true, hits: [{ ply: 4, subject: positionKey(HUNG_FEN) }] });
    expect(repeat.habits[0]!.hits[0]!.evidence).toContain("1.e4 e5 2.Nf3");

    expect((await check(HUNG, ["opening-trouble"])).habits[0]!.showedUp).toBe(false);
    expect((await check(HELD, ["opening-trouble"], keys)).habits[0]!.showedUp).toBe(false);
  });

  it("opening keys built from a set holding the checked game skip that game", async () => {
    const checked = { ...HUNG, id: "fixture:checked" };
    const self = await fixtureGame({ ...checked, as: "black" });
    const held = await fixtureGame({ ...HELD, as: "black" });

    // Unskipped, the game would match its own mistake.
    expect((await check(checked, ["opening-trouble"], openingMistakeKeys([held, self]))).habits[0]!.showedUp).toBe(true);

    const keys = openingMistakeKeys([held, self], "fixture:checked");
    expect(keys).not.toContain(positionKey(HUNG_FEN));
    expect((await check(checked, ["opening-trouble"], keys)).habits[0]!.showedUp).toBe(false);
  });

  it("returns null for a player who played neither colour, and refuses more than two focus items", async () => {
    const record = fixtureRecord(HELD);
    const analysis = await fixtureAnalysis(HELD, record);
    expect(checkGameHabits(analysis, record, "someone-else", [{ patternId: "hung-piece" }])).toBeNull();
    const three = ["a", "b", "c"].map((patternId) => ({ patternId }));
    expect(() => checkGameHabits(analysis, record, FIXTURE_PLAYERS.black, three)).toThrow(/at most 2/);
  });
});
