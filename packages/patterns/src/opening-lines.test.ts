import { OpeningLine } from "@blunderstruck/contracts";
import { describe, expect, it } from "vitest";
import { positionKey } from "./board";
import { openingLines } from "./opening-lines";
import { fixtureGame } from "./test-fixtures";
import type { PlayerGame } from "./types";

/*
 * Two lines checked with Stockfish 19 at depth 16:
 * - 800 case, Black to move: 3...Nf6 allows Qxf7# (3...g6 keeps about 52%).
 * - 2000 case, White to move: 8.Qxd4 lets ...c5 trap the bishop (8.a4 keeps about 50%).
 */
const BLACK_FEN = "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3";
const WHITE_FEN = "r1bqkbnr/2p2ppp/p2p4/1p6/3pP3/1B6/PPP2PPP/RNBQK2R w KQkq - 0 8";

const QH5 = "1. e4 e5 2. Bc4 Nc6 3. Qh5";
const NOAH = "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 7. Nxd4 exd4";
const QUIET_WHITE = "1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7";
const QUIET_BLACK = "1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3";

/** As Black, 3...Nf6?? 4.Qxf7#. */
const blackBlunder = (id: string) =>
  fixtureGame({ id, pgn: `${QH5} Nf6 4. Qxf7#`, as: "black", result: "white", evals: { 6: { cp: 0, pv: ["g6"] }, 7: { mate: 1 } } });
/** As Black, 3...g6 and no mistake. */
const blackSound = (id: string) => fixtureGame({ id, pgn: `${QH5} g6 4. Qf3 Nf6`, as: "black", result: "draw" });
/** As White, 8.Qxd4? c5 traps the bishop. */
const whiteBlunder = (id: string) =>
  fixtureGame({
    id,
    pgn: `${NOAH} 8. Qxd4 c5 9. Qd5 Be6`,
    as: "white",
    result: "black",
    evals: { 15: { cp: 0, pv: ["a4"] }, 16: { cp: -300, pv: ["c5"] } },
  });
/** As White, 8.a4 and no mistake. */
const whiteSound = (id: string) => fixtureGame({ id, pgn: `${NOAH} 8. a4 b4 9. O-O`, as: "white", result: "white" });
const quiet = (id: string, as: "white" | "black") =>
  fixtureGame({ id, pgn: as === "white" ? QUIET_WHITE : QUIET_BLACK, as, result: "draw" });

async function all(...gs: Promise<PlayerGame>[]): Promise<PlayerGame[]> {
  return Promise.all(gs);
}

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${String(i).padStart(2, "0")}`);

describe("openingLines", () => {
  it("finds the 800 and the 2000 line as move-list games, deepest first, ranked by excess", async () => {
    const games = await all(
      ...ids("b-blunder-", 6).map(blackBlunder),
      ...ids("b-quiet-", 4).map((id) => quiet(id, "black")),
      ...ids("w-blunder-", 5).map(whiteBlunder),
      whiteSound("w-sound-00"),
      ...ids("w-quiet-", 4).map((id) => quiet(id, "white")),
    );
    const lines = openingLines(games);
    expect(lines.map((l) => OpeningLine.parse(l))).toEqual(lines);
    // Black: 6 of 6 against 6 of 10 overall (excess 2.4); White: 5 of 6 against 5 of 10 (excess 2).
    expect(lines).toEqual([
      {
        color: "black",
        positionKey: positionKey(BLACK_FEN),
        line: ["e4", "e5", "Bc4", "Nc6", "Qh5"],
        byPly: 24,
        games: 6,
        wentWrong: 6,
        wins: 0,
        draws: 0,
        losses: 6,
        where: { positionKey: positionKey(BLACK_FEN), ply: 6, played: Array(6).fill("Nf6"), bestMove: "g6", games: 6 },
      },
      {
        color: "white",
        positionKey: positionKey(WHITE_FEN),
        line: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "d6", "d4", "b5", "Bb3", "Nxd4", "Nxd4", "exd4"],
        byPly: 24,
        games: 6,
        wentWrong: 5,
        wins: 1,
        draws: 0,
        losses: 5,
        where: { positionKey: positionKey(WHITE_FEN), ply: 15, played: Array(5).fill("Qxd4"), bestMove: "a4", games: 5 },
      },
    ]);
    expect(openingLines([...games].reverse())).toEqual(lines);
  });

  it("finds nothing under five games or when the line goes wrong no more than the player's usual", async () => {
    expect(openingLines(await all(...ids("b-", 4).map(blackBlunder)))).toEqual([]);
    // Every Black game goes wrong: the line is no worse than the player's usual, excess 0.
    expect(openingLines(await all(...ids("b-", 6).map(blackBlunder)))).toEqual([]);
  });

  describe("the more specific line", () => {
    /** As Black, 2...Nf6 3.d3 and a scripted mistake on move 3 (or none). */
    const nf6 = (id: string, wrong: boolean) =>
      fixtureGame({
        id,
        pgn: "1. e4 e5 2. Bc4 Nf6 3. d3 h6 4. Nf3",
        as: "black",
        result: wrong ? "white" : "draw",
        ...(wrong ? { evals: { 6: { cp: 0, pv: ["Bc5"] }, 7: { cp: 300 } } } : {}),
      });
    const quietSix = () => ids("q-", 6).map((id) => quiet(id, "black"));

    it("goes down to the child while it keeps two thirds of the parent's games gone wrong", async () => {
      // After 2.Bc4: 9 games, 6 wrong. After 3.Qh5: 5 games, 4 wrong; 4 of 6 is two thirds.
      const games = await all(
        ...ids("x-bad-", 4).map(blackBlunder),
        blackSound("x-ok-00"),
        ...ids("y-bad-", 2).map((id) => nf6(id, true)),
        ...ids("y-ok-", 2).map((id) => nf6(id, false)),
        ...quietSix(),
      );
      const lines = openingLines(games);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({ line: ["e4", "e5", "Bc4", "Nc6", "Qh5"], games: 5, wentWrong: 4 });
    });

    it("stays on the parent when the child keeps less than two thirds, and never gives two lines on one path", async () => {
      // After 2.Bc4: 9 games, 6 wrong. After 3.Qh5: 5 games, 3 wrong; 3 of 6 is under two thirds.
      const games = await all(
        ...ids("x-bad-", 3).map(blackBlunder),
        ...ids("x-ok-", 2).map(blackSound),
        ...ids("y-bad-", 3).map((id) => nf6(id, true)),
        nf6("y-ok-00", false),
        ...quietSix(),
      );
      const lines = openingLines(games);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({ line: ["e4", "e5", "Bc4"], games: 9, wentWrong: 6 });
      expect(lines[0]!.where).toMatchObject({ ply: 6, games: 3 });

      // The 3.Qh5 line qualifies on its own (5 games, 3 wrong, more than usual) but is on the same path.
      const alone = openingLines(games.filter((g) => !g.analysis.gameId.startsWith("y-")));
      expect(alone.map((l) => l.line)).toEqual([["e4", "e5", "Bc4", "Nc6", "Qh5"]]);
    });
  });
});
