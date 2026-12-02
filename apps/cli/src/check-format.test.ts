import type { GameHabitCheck, GameRecord } from "@blunderstruck/contracts";
import { describe, expect, it } from "vitest";
import { formatGameChecks } from "./check-format";

const record: GameRecord = {
  id: "lichess:g1",
  platform: "lichess",
  url: "https://example.org/g1",
  playedAt: "2026-11-30T18:00:00.000Z",
  rated: true,
  timeClass: "blitz",
  timeControl: "180+0",
  white: { name: "test-white" },
  black: { name: "Test-Knightmare" },
  result: "white",
  pgn: "1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0",
};

const check: GameHabitCheck = {
  gameId: "lichess:g1",
  playedAt: record.playedAt,
  playerMoves: 3,
  habits: [
    {
      patternId: "allowed-mate",
      showedUp: true,
      hits: [
        {
          patternId: "allowed-mate",
          gameId: "lichess:g1",
          ply: 6,
          winPctLoss: 48,
          evidence: "allowed mate in 1 (Qxf7#)",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
          played: "Nf6",
          best: "g6",
        },
      ],
    },
    { patternId: "hung-piece", showedUp: false, hits: [] },
  ],
};

describe("formatGameChecks", () => {
  it("prints each habit as avoided or where it showed up, from the player's side", () => {
    expect(formatGameChecks("test-knightmare", [{ record, check }])).toBe(
      [
        "2026-11-30 vs test-white (loss, 3 moves) https://example.org/g1",
        "  Walked into a mate: showed up on 3...Nf6 (better g6)",
        "  Left a piece hanging: avoided",
      ].join("\n"),
    );
  });

  it("says so when there is nothing to check", () => {
    expect(formatGameChecks("test-knightmare", [])).toBe("No games to check for test-knightmare.");
  });
});
