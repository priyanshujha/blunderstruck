import { type AnalyzedMove, type Color, MAX_OPENING_LINES, type OpeningLine } from "@blunderstruck/contracts";
import { positionKey, uciToSan } from "./board";
import { playerMoves } from "./game";
import {
  isCountable,
  OPENING_LINE_FIRST_PLY,
  OPENING_LINE_KEEP_SHARE,
  OPENING_LINE_LAST_PLY,
  OPENING_LINE_MIN_GAMES,
  OPENING_LINE_MIN_SHARE,
  OPENING_LINE_MIN_WRONG,
  OPENING_LINE_WHERE_MIN_GAMES,
  OPENING_MAX_PLY,
} from "./rules";
import type { PlayerGame } from "./types";

/*
 * Opening lines: the positions early in the player's games after which they went wrong in most
 * of the games that reached them.
 *
 * - A tree per colour, keyed by position (the first four FEN fields, so transpositions meet):
 *   each position before one of the player's moves from ply `OPENING_LINE_FIRST_PLY` to
 *   `OPENING_LINE_LAST_PLY`. A game counts once per position, at the first ply it was there.
 *   A position's children are the positions before the player's next move in the same games.
 *   Only games played from the standard start position are read.
 * - A game "went wrong" after a position when the player made a countable mistake (`isCountable`)
 *   at that position or later, at or before `OPENING_MAX_PLY`.
 * - Eligible: at least `OPENING_LINE_MIN_GAMES` games, `OPENING_LINE_MIN_WRONG` gone wrong, and
 *   at least `OPENING_LINE_MIN_SHARE` of the games gone wrong.
 * - From every eligible position, go down to the child with the most games gone wrong (then most
 *   games, then position) while that child is eligible and keeps at least
 *   `OPENING_LINE_KEEP_SHARE` of its parent's games gone wrong. Where that stops is a candidate.
 * - Ranked by excess, `wentWrong - games * p0`, where p0 is the share of the player's games of
 *   that colour with a countable mistake at or before `OPENING_MAX_PLY`; only a positive excess
 *   is kept. Ties: more gone wrong, more games, the longer line, then position.
 * - At most `MAX_OPENING_LINES`, never two on the same path: a line sharing a game with a line
 *   already chosen is skipped (one game passing through both means one follows the other).
 * The result does not depend on the order of `games`.
 */

const START_KEY = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";

const byString = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const atLeast = (part: number, whole: number, share: { num: number; den: number }): boolean =>
  share.den * part >= share.num * whole;

interface GameAt {
  game: PlayerGame;
  /** Ply of the player's move from this position, the first time the game was there. */
  ply: number;
  wrong: boolean;
}

interface Node {
  color: Color;
  positionKey: string;
  /** By game id. */
  games: Map<string, GameAt>;
  wrong: number;
  /** Node ids of the positions before the player's next move. */
  children: Set<string>;
}

const nodeId = (color: Color, key: string): string => `${color}|${key}`;

/** The player's countable mistakes at or before `OPENING_MAX_PLY`, in ply order. */
function openingMistakes(g: PlayerGame): AnalyzedMove[] {
  return playerMoves(g).filter((m) => m.ply <= OPENING_MAX_PLY && isCountable(m));
}

function eligible(n: Node): boolean {
  return (
    n.games.size >= OPENING_LINE_MIN_GAMES &&
    n.wrong >= OPENING_LINE_MIN_WRONG &&
    atLeast(n.wrong, n.games.size, OPENING_LINE_MIN_SHARE)
  );
}

/**
 * The most specific line below `start` that stays eligible and keeps enough of its parent's games
 * gone wrong. A child is a position, so its counts include games that reached it by a
 * transposition, not through `start`: the two-thirds test compares the child's own counts with
 * the parent's, and a child can keep the share with games of its own. `seen` stops a loop when
 * a transposition leads back to a position already on the way down.
 */
function refine(start: Node, nodes: ReadonlyMap<string, Node>): Node {
  let at = start;
  const seen = new Set<Node>([at]);
  for (;;) {
    let best: Node | undefined;
    for (const id of at.children) {
      const c = nodes.get(id)!;
      if (seen.has(c) || !eligible(c) || !atLeast(c.wrong, at.wrong, OPENING_LINE_KEEP_SHARE)) continue;
      if (
        !best ||
        c.wrong > best.wrong ||
        (c.wrong === best.wrong &&
          (c.games.size > best.games.size || (c.games.size === best.games.size && byString(c.positionKey, best.positionKey) < 0)))
      ) {
        best = c;
      }
    }
    if (!best) return at;
    seen.add(best);
    at = best;
  }
}

/** The value shared by every game, or undefined. */
function shared(values: readonly (string | undefined)[]): string | undefined {
  const first = values[0];
  return first !== undefined && values.every((v) => v === first) ? first : undefined;
}

/** The position after `node` where the player went wrong in the most games, when in at least `OPENING_LINE_WHERE_MIN_GAMES`. */
function whereOf(ordered: readonly GameAt[]): OpeningLine["where"] {
  // Position -> the first mistake there in each game, game-id order.
  const groups = new Map<string, { game: PlayerGame; move: AnalyzedMove }[]>();
  for (const at of ordered) {
    const seen = new Set<string>();
    for (const m of openingMistakes(at.game)) {
      if (m.ply < at.ply) continue;
      const key = positionKey(m.fenBefore);
      if (seen.has(key)) continue;
      seen.add(key);
      const list = groups.get(key) ?? [];
      list.push({ game: at.game, move: m });
      groups.set(key, list);
    }
  }
  let best: { key: string; list: { game: PlayerGame; move: AnalyzedMove }[] } | undefined;
  for (const [key, list] of groups) {
    if (list.length < OPENING_LINE_WHERE_MIN_GAMES) continue;
    const ply = list[0]!.move.ply;
    if (
      !best ||
      list.length > best.list.length ||
      (list.length === best.list.length &&
        (ply < best.list[0]!.move.ply || (ply === best.list[0]!.move.ply && byString(key, best.key) < 0)))
    ) {
      best = { key, list };
    }
  }
  if (!best) return undefined;
  const first = best.list[0]!.move;
  return {
    positionKey: best.key,
    ply: first.ply,
    played: best.list.map((x) => x.move.san),
    ...(first.bestUci ? { bestMove: uciToSan(first.fenBefore, first.bestUci) } : {}),
    games: best.list.length,
  };
}

function lineOf(n: Node): OpeningLine {
  const ordered = [...n.games.entries()].sort(([a], [b]) => byString(a, b)).map(([, at]) => at);
  const first = ordered[0]!;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  for (const { game } of ordered) {
    if (game.outcome === "win") wins += 1;
    else if (game.outcome === "draw") draws += 1;
    else losses += 1;
  }
  const name = shared(ordered.map((x) => x.game.opening?.name));
  const eco = shared(ordered.map((x) => x.game.opening?.eco));
  const where = whereOf(ordered);
  return {
    color: n.color,
    positionKey: n.positionKey,
    line: first.game.analysis.moves.filter((m) => m.ply < first.ply).map((m) => m.san),
    ...(name ? { name } : {}),
    ...(eco ? { eco } : {}),
    byPly: OPENING_MAX_PLY,
    games: ordered.length,
    wentWrong: n.wrong,
    wins,
    draws,
    losses,
    ...(where ? { where } : {}),
  };
}

/**
 * Up to `MAX_OPENING_LINES` opening lines where the player went wrong in most games, over
 * `games` (the player's analysed games of the span), strongest first. See the rules above.
 */
export function openingLines(games: readonly PlayerGame[]): OpeningLine[] {
  // A game id given twice counts once, as its first copy, as in the blind spots; copies of one
  // game are the same game, so which one is kept does not change the counts.
  const byId = new Map<string, PlayerGame>();
  for (const g of games) if (!byId.has(g.analysis.gameId)) byId.set(g.analysis.gameId, g);
  const ordered = [...byId.values()].sort((a, b) => byString(a.analysis.gameId, b.analysis.gameId));

  const nodes = new Map<string, Node>();
  const base: Record<Color, { games: number; wrong: number }> = {
    white: { games: 0, wrong: 0 },
    black: { games: 0, wrong: 0 },
  };
  for (const g of ordered) {
    const start = g.analysis.moves[0];
    if (!start || start.ply !== 1 || positionKey(start.fenBefore) !== START_KEY) continue;
    const id = g.analysis.gameId;
    const mistakes = openingMistakes(g);
    base[g.color].games += 1;
    if (mistakes.length > 0) base[g.color].wrong += 1;

    let previous: Node | undefined;
    for (const m of playerMoves(g)) {
      if (m.ply < OPENING_LINE_FIRST_PLY) continue;
      if (m.ply > OPENING_LINE_LAST_PLY) break;
      const key = positionKey(m.fenBefore);
      const nid = nodeId(g.color, key);
      let node = nodes.get(nid);
      if (!node) {
        node = { color: g.color, positionKey: key, games: new Map(), wrong: 0, children: new Set() };
        nodes.set(nid, node);
      }
      if (node.games.has(id)) continue;
      const wrong = mistakes.some((x) => x.ply >= m.ply);
      node.games.set(id, { game: g, ply: m.ply, wrong });
      if (wrong) node.wrong += 1;
      if (previous) previous.children.add(nid);
      previous = node;
    }
  }

  const candidates = new Set<Node>();
  for (const n of nodes.values()) if (eligible(n)) candidates.add(refine(n, nodes));

  // excess = wrong - games · W / N, compared across colours as (wrong · N - games · W) / N.
  const excess = (n: Node): { num: number; den: number } => {
    const b = base[n.color];
    return { num: n.wrong * b.games - n.games.size * b.wrong, den: b.games };
  };
  const ranked = [...candidates]
    .filter((n) => excess(n).num > 0)
    .sort((a, b) => {
      const ea = excess(a);
      const eb = excess(b);
      const firstPly = (n: Node) => Math.min(...[...n.games.values()].map((x) => x.ply));
      return (
        eb.num * ea.den - ea.num * eb.den ||
        b.wrong - a.wrong ||
        b.games.size - a.games.size ||
        firstPly(b) - firstPly(a) ||
        byString(a.color, b.color) ||
        byString(a.positionKey, b.positionKey)
      );
    });

  const chosen: Node[] = [];
  for (const n of ranked) {
    if (chosen.length >= MAX_OPENING_LINES) break;
    if (chosen.some((c) => [...n.games.keys()].some((id) => c.games.has(id)))) continue;
    chosen.push(n);
  }
  return chosen.map(lineOf);
}
