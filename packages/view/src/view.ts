import {
  type BlindSpot,
  type FocusExample,
  type FocusItem,
  GAMES_TENTHS_FROM,
  type GameGoal,
  type HabitScore,
  type OpeningLine,
  type PatternProgress,
  type PatternStat,
  type PeriodStats,
  type ProgressVerdict,
  type RetiredFocus,
  type SideScore,
  type WeeklyReport,
  blindSpotTokenValues,
  exampleMarkerValues,
  exampleMoveOf,
  focusTokenValues,
  gameGoalOf,
  meetsGoal,
  renderText,
  scorePercent,
  summaryTokenValues,
} from "@blunderstruck/contracts";
import { REFINEMENT_PHRASES, blindSpotLabel, patternName } from "./names";
import { type StoryCost, type StoryLine, storyCost, storyLines } from "./story";

export * from "./story";
export * from "./titles";
export * from "./page";
import { type PageText, pageText } from "./page";

/** A table as text cells; the first column is a label, the rest are figures. */
export interface TableView {
  head: string[];
  rows: string[][];
}

export interface ExampleView {
  gameId: string;
  ply: number;
  /** FEN of the position before the move. */
  position: string;
  played: string;
  better?: string;
  /** "-32.4 win%". */
  loss: string;
  /** "You played Qxf7; better was Nf3 (-32.4 win%)". */
  line: string;
  /** The detector's own words and the motif, when there are any. */
  evidence?: string;
  /** "Move 12, you had White". */
  moveLabel: string;
  /** The example told move by move; absent on examples stored without a story (use `line`). */
  story?: StoryLine[];
  /** "It cost your queen.", with winning chances before and after as its detail. */
  cost?: StoryCost;
}

/** One week of a focus pattern, in games, for a chart. */
export interface WeekShare {
  /** "22 Oct to 29 Oct" on a first report, the end day ("29 Oct") on later ones. */
  label: string;
  /** ISO start and end of the week. */
  start: string;
  end: string;
  games: number;
  /** Games of the week the pattern came up in; null when the week had no games or no figure. */
  affected: number | null;
  /** `affected / games`; null when not drawn. */
  share: number | null;
  /** The week had no games: mark it, do not draw it as zero. */
  noGames: boolean;
  /** "5 of 23 games", "no games" or "no data". */
  text: string;
}

export interface BlindSpotView {
  id: string;
  basis: BlindSpot["basis"];
  label: string;
  /** "23 of your 62". */
  count: string;
  /** "against about 1 in 8 of your mistakes overall"; absent when there is nothing to compare with. */
  comparison?: string;
  /** The baseline share alone, `comparison` without its frame: "about 1 in 8", "4 of your 15 mistakes"; absent exactly when `comparison` is. */
  baselineShare?: string;
  /** The rounded share of `count`, never the exact form: "about 1 in 3", "about 6 in 10", "all". */
  share: string;
  /** "9 of them by a knight." */
  refinement?: string;
  /** Label, count and comparison as one sentence. */
  sentence: string;
}

export interface StepView {
  blindSpot: string;
  /** The blind spot's label, so the step can be shown beside it. */
  label: string;
  text: string;
}

/**
 * One piece of a focus item's reason: plain text with its tokens filled, or the place of an
 * example marker (`{example1}`, `{example2}`), for a renderer that shows its own label or link
 * there. Joined with `exampleAnchorPhrase` at each marker, the parts read as `FocusView.why`.
 */
export type WhyPart = { text: string } | { example: 1 | 2 };

export interface FocusView {
  patternId: string;
  patternName: string;
  /** 1-based. */
  number: number;
  title: string;
  /** The reason with every token filled, example markers as "In your first example (move 23, as White)". */
  why: string;
  /** `why` in parts, each example marker apart (a single text part when built-in wording stands in). */
  whyParts: WhyPart[];
  drill: string;
  /** How often it came back and why it is on the list. */
  reason: string;
  /** ISO time the item was first chosen (`reason` gives it as "since 29 Oct" for a kept item). */
  since: string;
  now: string;
  started: string;
  target: string;
  /** "Now 2.10 per 100 moves; started at 3.00; target 2.25." */
  figures: string;
  examples: ExampleView[];
  /** "In 51 of your 162 games, about 1 game in 3." */
  frequency: string;
  /** The phrase in `frequency` on its own, "about 1 game in 3"; absent when `frequency` leaves it out. */
  frequencyPhrase?: string;
  /** The goal in games: the item's own, or derived from its baseline on older items. */
  goal: GameGoal;
  /** "at most 1 game in 4". */
  goalText: string;
  /** "Goal: at most 1 game in 4." */
  goalLine: string;
  /** Where the player stands against the goal, in games. */
  standing: string;
  /** Week by week in games, oldest first, with the goal line at `goal.per / goal.of`. */
  weeks: WeekShare[];
  /** "Looking at all 62 times in your last 80 games:"; absent without blind spots. */
  blindSpotsIntro?: string;
  blindSpots: BlindSpotView[];
  /** One step per blind spot; `drill` is the general drill that follows them. */
  steps: StepView[];
  /** The score with and without the habit; absent when there is nothing to say (see `habitScoreView`). */
  habitScore?: HabitScoreView;
}

/** One side of a habit score: games, results and the whole-percent score. */
export interface SideScoreView extends SideScore {
  /** (wins + draws / 2) / games, as a whole percent. */
  percent: number;
}

/**
 * The player's score in games where the habit showed up and in the others. Only `shown` and
 * `level` reach the reader; the other states leave it out.
 */
export interface HabitScoreView {
  state: "shown" | "level";
  /** "Your score with and without it". */
  heading: string;
  with: SideScoreView;
  without: SideScoreView;
  /**
   * "In the 11 of your 31 games where it showed up, you scored 32% (3 wins, 1 draw, 7 losses).
   * In the other 20, 58%. A draw counts as half."
   */
  sentence: string;
}

export const HABIT_SCORE_HEADING = "Your score with and without it";

/** One opening line where the player often went wrong, in words. */
export interface OpeningLineView {
  color: OpeningLine["color"];
  /** "1.e4 c5 2.Nf3 d6 3.d4". */
  moves: string;
  /** The whole-percent score over the line's games. */
  percent: number;
  /** "As Black after 1.e4 c5 2.Nf3 d6 3.d4, you went wrong by move 12 in 7 of your 9 games and scored 22%." */
  sentence: string;
  /** "You went wrong most often on move 8 (3 games): you played Qxd4; better was a4." */
  where?: string;
}

export const OPENING_LINES_HEADING = "Where your openings go wrong";

export interface SectionView {
  heading: string;
  lines: string[];
}

/** A count in games: "17 of 69 games (about 1 game in 4)" as `text`. */
export interface GamesCountView {
  affected: number;
  games: number;
  text: string;
}

/** One line of `progressInGames`, in parts. */
export interface ProgressLineView {
  patternId: string;
  patternName: string;
  verdict: ProgressVerdict;
  /** "improved", "no clear change", "worse" or "not enough games yet". */
  verdictText: string;
  before: GamesCountView;
  after: GamesCountView;
  /** "17 of 69 games (about 1 game in 4) before, 1 of 18 games (about 1 game in 18) since." */
  counts: string;
  /** The whole line, as in `lines`. */
  text: string;
}

/** One line of `retiredInGames`, in parts. */
export interface RetiredLineView {
  patternId: string;
  patternName: string;
  why: RetiredFocus["why"];
  /** "reached its goal and stayed there", and the like. */
  verdictText: string;
  /** ISO time it was chosen; `sinceText` is the same day as "24 Sep". */
  since: string;
  sinceText: string;
  before: GamesCountView;
  after: GamesCountView;
  /** "12 of 28 games (…) when it was chosen on 24 Sep, 3 of 31 games (…) now." */
  counts: string;
  /** The whole line, as in `lines`. */
  text: string;
}

export interface ReportView {
  header: { title: string; band: string; period: string; games: string };
  /** The report's period as ISO times; `header.period` says it in words. */
  dates: { periodStart: string; periodEnd: string };
  /** The provisional, deeper-check or sample-only line; absent once the report is complete. */
  coverage?: string;
  /** Games are still being analysed or checked (not stopped after a sample on request). */
  provisional: boolean;
  /** Games not yet fully checked: the given count, else total minus checked (or minus analysed when no check count is stored). */
  pending: number;
  summary?: string;
  /** Focus items, or the numbers when there are none. */
  body:
    | { kind: "focus"; heading: string; items: FocusView[] }
    | {
        kind: "numbers";
        heading: string;
        intro: string;
        table: TableView;
        /** Each pattern in games: "Left a piece hanging: 5 of 7 games, about 7 in every 10 games." */
        lines: string[];
      };
  /** Per 100 moves; `progressInGames` says the same in games. */
  progress?: SectionView;
  retired?: SectionView;
  progressInGames?: SectionView & { items: ProgressLineView[] };
  retiredInGames?: SectionView & { items: RetiredLineView[] };
  /** The report's opening lines; absent when it has none. `lines` are the items' sentences. */
  openingLines?: SectionView & { items: OpeningLineView[] };
  /** "How often, week by week": the heading for each focus item's `weeks`. */
  weeksInGames: string;
  /** Per 100 moves. */
  weeks: { heading: string; table: TableView };
  trends: { heading: string; table?: TableView; empty?: string };
  /** All notes in `lines`; `wording` are those about who wrote the text, `other` the rest. */
  notes: SectionView & { wording: string[]; other: string[] };
  /** Every sentence, label with a number and figure the report page shows beyond the fields above. */
  page: PageText;
  /** The precise figures, per 100 moves, for whoever wants them. */
  details: {
    heading: string;
    /** "Left a piece hanging: Now 2.10 per 100 moves; started at 3.00; target 2.25." */
    focus: string[];
    progress?: SectionView;
    retired?: SectionView;
    weeks: ReportView["weeks"];
    trends: ReportView["trends"];
  };
}

/**
 * Built-in wording to show in place of stored wording that cannot be shown: token templates of
 * the same shape as the stored ones, matched to focus items by `patternId` and to steps by
 * `blindSpot`.
 */
export interface FallbackWording {
  summary?: string;
  focus?: readonly {
    patternId: string;
    title?: string;
    why?: string;
    drill?: string;
    steps?: readonly { blindSpot: string; text: string }[];
  }[];
}

export interface ReportViewOptions {
  /** Games not yet fully checked. Defaults to `coverage.total` minus `coverage.checked`, or minus `coverage.analysed` without it. */
  pending?: number;
  /** Weeks for the week table, any order. Defaults to the report's own six weeks. */
  weeks?: readonly PeriodStats[];
  /**
   * Built-in wording for any stored field that fails to render or states a per-100-move figure.
   * Without it, or when it fails too, a plain stand-in sentence is shown.
   */
  fallback?: FallbackWording;
}

/** Stands in for a stored template that no longer renders. */
export const UNSHOWN_WORDING = "Wording for this item could not be shown.";
export const UNSHOWN_SUMMARY = "The summary could not be shown.";
export const UNSHOWN_NOTE = "Some stored wording could not be shown, so a plain sentence stands in its place.";
export const NO_DATA = "no data";

/** The persistence sentence is only worth saying when at least this many weeks were counted. */
const MIN_WEEKS_TO_QUOTE = 3;

const VERDICT_WORDS: Record<ProgressVerdict, string> = {
  improved: "improved",
  flat: "no clear change",
  worse: "worse",
  "insufficient-data": "not enough games yet",
};

const RETIRED_WHY: Record<RetiredFocus["why"], string> = {
  graduated: "reached its goal and stayed there",
  rotated: "worked on for a while, and another habit now costs more",
  outgrown: "no longer a priority at your rating band",
};

const BAND_SOURCE: Record<WeeklyReport["bandSource"], (r: WeeklyReport) => string> = {
  ratings: (r) =>
    r.rating === null ? "from the ratings in these games" : `from your median rating of ${r.rating} in these games`,
  override: () => "set by you",
  previous: () => "carried over from the last report, as these games carry no ratings",
  default: () => "assumed, as these games carry no ratings",
};

const f2 = (n: number): string => n.toFixed(2);
const f1 = (n: number): string => n.toFixed(1);
const count = (n: number): string => n.toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`): string => `${count(n)} ${n === 1 ? one : many}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/**
 * An ISO time's UTC day in day-month form, "12 Nov", with the year after it ("12 Nov 2026")
 * when `year` is true or is a year other than the day's own. Fixed English, whatever the
 * machine's locale. A string that is not a date is given back as its first ten characters.
 */
export function dayMonth(iso: string, year: boolean | number = false): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso.slice(0, 10);
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const dm = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return year === true || (typeof year === "number" && year !== y) ? `${dm} ${y}` : dm;
}

/** The UTC year of an ISO time, or NaN. */
const yearOf = (iso: string): number => new Date(Date.parse(iso)).getUTCFullYear();

const statOf = (stats: readonly PatternStat[], id: string): PatternStat | undefined =>
  stats.find((s) => s.patternId === id);

/** Renders a stored template, or reports that it could not be. */
function tryRender(template: string, values: Record<string, string>): string | undefined {
  try {
    return renderText(template, values);
  } catch {
    return undefined;
  }
}

/** `GAMES_TENTHS_FROM` as thousandths, so shares compare in integers. */
const TENTHS_FROM_MILLI = Math.round(GAMES_TENTHS_FROM * 1000);

/** `a / g` is at least `GAMES_TENTHS_FROM`, the share from which counts are said in tenths. */
const inTenths = (a: number, g: number): boolean => a * 1000 >= TENTHS_FROM_MILLI * g;
/** round(10a / g), halves up, in integers. */
const tenthsOf = (a: number, g: number): number => Math.floor((20 * a + g) / (2 * g));
/** round(g / a), halves up, in integers. */
const oneIn = (a: number, g: number): number => Math.floor((2 * g + a) / (2 * a));

/**
 * How often something happened in a set of games, as a player can picture it: "not once",
 * "about 1 game in 3" (only when the share is within a tenth of 1 in 3, else the tenths form),
 * "about 8 in every 10 games" (from a share of `GAMES_TENTHS_FROM`; "about 1 game in 2" for
 * 5 in 10, so one share always has one wording),
 * "in almost every game" (when that rounds to 10 of 10 but was not all), "in every game", and
 * "in your only game" when there was one game and it happened there.
 */
export function gamesPhrase(affected: number, games: number): string {
  return statedShare(affected, games).text;
}

/** A phrase and the share it states, as a fraction (`num / den`). */
interface Stated {
  text: string;
  num: number;
  den: number;
}

/** "about X in every 10 games", said as "about 1 game in N" when X/10 is 1/N, so one share has one wording. */
function tenthsPhrase(x: number): Stated {
  if (x > 0 && 10 % x === 0) return { text: `about 1 game in ${10 / x}`, num: 1, den: 10 / x };
  return { text: `about ${x} in every 10 games`, num: x, den: 10 };
}

/** The phrase for `affected` of `games` and the share it states (see `gamesPhrase`). */
function statedShare(affected: number, games: number): Stated {
  if (games <= 0) return { text: "no games yet", num: 0, den: 1 };
  if (affected <= 0) return { text: "not once", num: 0, den: 1 };
  if (affected >= games) return { text: games === 1 ? "in your only game" : "in every game", num: 1, den: 1 };
  if (inTenths(affected, games)) {
    const x = tenthsOf(affected, games);
    return x >= 10 ? { text: "in almost every game", num: 19, den: 20 } : tenthsPhrase(x);
  }
  const n = oneIn(affected, games);
  // "1 game in N" only when the true share is within a tenth of 1/N: |a·N − g| ≤ g/10.
  if (10 * Math.abs(affected * n - games) <= games) return { text: `about 1 game in ${n}`, num: 1, den: n };
  return tenthsPhrase(tenthsOf(affected, games));
}

/**
 * A goal in the same words: "at most 1 game in 4", "at most 6 in every 10 games", "not in a
 * single game". A goal in tenths that is one game in N is said that way ("at most 1 game in 5"
 * for 2 in 10), as the frequency is.
 */
export function goalPhrase(goal: GameGoal): string {
  if (goal.per <= 0) return "not in a single game";
  if (goal.per === 1) return `at most 1 game in ${goal.of}`;
  if (goal.of % goal.per === 0) return `at most 1 game in ${goal.of / goal.per}`;
  if (goal.of === 10) return `at most ${goal.per} in every 10 games`;
  return `at most ${goal.per} games in every ${goal.of}`;
}

/** The item's goal, or for an item stored before goals were in games, the one its baseline gives. */
export const goalOf = (item: Pick<FocusItem, "goal" | "baseline">): GameGoal => item.goal ?? gameGoalOf(item.baseline);

/**
 * "In 51 of your 162 games, about 1 game in 3." and the edges. Given a goal that is not met,
 * the rounded phrase is left out whenever the share it states is at or under the goal's
 * (compared as fractions), so a missed goal never reads as reached: only the counts are said.
 */
export function frequencySentence(stat: Pick<PatternStat, "games" | "gamesAffected"> | undefined, goal?: GameGoal): string {
  return frequencyParts(stat, goal).sentence;
}

/** `frequencySentence` and, when the sentence says it, its rounded phrase on its own. */
export function frequencyParts(
  stat: Pick<PatternStat, "games" | "gamesAffected"> | undefined,
  goal?: GameGoal,
): { sentence: string; phrase?: string } {
  if (!stat) return { sentence: "No data for this period." };
  const { games: g, gamesAffected: a } = stat;
  if (g <= 0) return { sentence: "No games this period." };
  if (a <= 0) return { sentence: g === 1 ? "Not once in your one game." : `Not once in your ${count(g)} games.` };
  if (a >= g) return { sentence: g === 1 ? "In your one game." : `In all ${count(g)} of your games.` };
  const stated = statedShare(a, g);
  // stated ≤ goal  ⇔  num · goal.of ≤ goal.per · den
  if (goal && !meetsGoal(stat, goal) && stated.num * goal.of <= goal.per * stated.den) {
    return { sentence: `In ${count(a)} of your ${count(g)} games.` };
  }
  return { sentence: `In ${count(a)} of your ${count(g)} games, ${stated.text}.`, phrase: stated.text };
}

/**
 * What the goal means in this period's games, after "Goal: …": "In these 31 games that means 10
 * or fewer; you are at 12." Checks for no games first, as `meetsGoal` passes those.
 */
export function standingSentence(stat: Pick<PatternStat, "games" | "gamesAffected"> | undefined, goal: GameGoal): string {
  if (!stat || stat.games <= 0) return "No games this period to measure it against.";
  const allowed = Math.floor((goal.per * stat.games) / goal.of);
  const limit = allowed === 0 ? "zero" : `${count(allowed)} or fewer`;
  const games = stat.games === 1 ? "In your one game" : `In these ${count(stat.games)} games`;
  const inside = meetsGoal(stat, goal) ? ", inside the goal" : "";
  return `${games} that means ${limit}; you are at ${count(stat.gamesAffected)}${inside}.`;
}

/** "38 of 120 games (about 1 game in 3)". */
export const gamesShort = (s: Pick<PatternStat, "games" | "gamesAffected">): string =>
  `${count(s.gamesAffected)} of ${plural(s.games, "game")} (${gamesPhrase(s.gamesAffected, s.games)})`;

const gamesCount = (s: Pick<PatternStat, "games" | "gamesAffected">): GamesCountView => ({
  affected: s.gamesAffected,
  games: s.games,
  text: gamesShort(s),
});

/**
 * The share `n / of` on its own, without a frame: "about 1 in 8", "about 6 in 10", "not one",
 * "all". With `exactSmall`, a total under `SMALL_BASELINE` is given as the exact count of
 * mistakes instead: "4 of your 15 mistakes".
 */
export function bareShare(n: number, of: number, opts: { exactSmall?: boolean } = {}): string {
  if (n <= 0 || of <= 0) return "not one";
  if (n >= of) return "all";
  // Small numbers are given exactly; "about 1 in 3" of 7 mistakes says more than it knows.
  if (opts.exactSmall && of < SMALL_BASELINE) return `${count(n)} of your ${plural(of, "mistake")}`;
  if (inTenths(n, of)) return `about ${Math.min(9, tenthsOf(n, of))} in 10`;
  return `about 1 in ${oneIn(n, of)}`;
}

/** `bareShare` of all the player's mistakes, as a blind spot's baseline: "about 1 in 8", "4 of your 15 mistakes". */
const baselineShareOf = (bc: number, bo: number): string | undefined =>
  bo <= 0 ? undefined : bareShare(bc, bo, { exactSmall: true });

/** "against about 1 in 8 of your mistakes overall": the share of all the player's mistakes with the property. */
export function baselinePhrase(bc: number, bo: number): string | undefined {
  const s = baselineShareOf(bc, bo);
  if (s === undefined) return undefined;
  const exact = bc > 0 && bc < bo && bo < SMALL_BASELINE;
  return exact ? `against ${s} overall` : `against ${s} of your mistakes overall`;
}

/** Below this many mistakes in all, the comparison gives the exact counts. */
const SMALL_BASELINE = 20;

function blindSpotView(spot: BlindSpot): BlindSpotView {
  const label = blindSpotLabel(spot.id);
  const countText = `${count(spot.count)} of your ${count(spot.of)}`;
  const comparison = baselinePhrase(spot.baselineCount, spot.baselineOf);
  const baselineShare = baselineShareOf(spot.baselineCount, spot.baselineOf);
  const ref = spot.refinement;
  const phrase = ref ? REFINEMENT_PHRASES[ref.id] : undefined;
  return {
    id: spot.id,
    basis: spot.basis,
    label,
    count: countText,
    ...(comparison ? { comparison } : {}),
    ...(baselineShare ? { baselineShare } : {}),
    share: bareShare(spot.count, spot.of),
    ...(ref && phrase ? { refinement: `${count(ref.count)} of them ${phrase}.` } : {}),
    sentence: `${label}: ${countText}${comparison ? `, ${comparison}` : ""}.`,
  };
}

/** "Move 12, you had White", from the ply and the side to move in the position before it. */
function moveLabel(ex: FocusExample): string {
  const { move, side } = exampleMoveOf(ex);
  return `Move ${move}, you had ${side === "white" ? "White" : "Black"}`;
}

const MARKER = /\{example([12])\}/g;

/** A stored reason that rendered, cut at its example markers, the other tokens filled. */
function whyPartsOf(template: string, values: Record<string, string>): WhyPart[] {
  const parts: WhyPart[] = [];
  let at = 0;
  const text = (end: number) => {
    const t = renderText(template.slice(at, end), values);
    if (t) parts.push({ text: t });
  };
  for (const m of template.matchAll(MARKER)) {
    text(m.index);
    parts.push({ example: m[1] === "1" ? 1 : 2 });
    at = m.index + m[0].length;
  }
  text(template.length);
  return parts;
}

function exampleView(ex: FocusExample): ExampleView {
  const loss = `-${f1(ex.winPctLoss)} win%`;
  const better = ex.best ? `; better was ${ex.best}` : "";
  const evidence = [ex.evidence, ex.motif ? `motif: ${ex.motif}` : undefined].filter(Boolean).join("; ");
  return {
    gameId: ex.gameId,
    ply: ex.ply,
    position: ex.fen,
    played: ex.played,
    ...(ex.best ? { better: ex.best } : {}),
    loss,
    line: `You played ${ex.played}${better} (${loss})`,
    ...(evidence ? { evidence } : {}),
    moveLabel: moveLabel(ex),
    ...(ex.story ? { story: storyLines(ex.story, ex.patternId), cost: storyCost(ex.story, ex.patternId) } : {}),
  };
}

/** The weeks a report shows, oldest first, with their labels (see `weekTable`). */
function shownWeeks(r: WeeklyReport, weeks: readonly PeriodStats[]): { week: PeriodStats; label: string }[] {
  const first = r.kind === "first";
  const periodStart = Date.parse(r.periodStart);
  const y = yearOf(r.periodEnd);
  const day = (iso: string): string => dayMonth(iso, y);
  return [...weeks]
    .filter((w) => !first || Date.parse(w.end) > periodStart)
    .sort((a, b) => Date.parse(a.end) - Date.parse(b.end))
    .map((w) => ({
      week: w,
      label: first ? `${day(Date.parse(w.start) < periodStart ? r.periodStart : w.start)} to ${day(w.end)}` : day(w.end),
    }));
}

function weekShares(r: WeeklyReport, weeks: readonly PeriodStats[], patternId: string): WeekShare[] {
  return shownWeeks(r, weeks).map(({ week, label }) => {
    const base = { label, start: week.start, end: week.end, games: week.games };
    if (week.games === 0) return { ...base, affected: null, share: null, noGames: true, text: "no games" };
    const s = statOf(week.stats, patternId);
    if (!s) return { ...base, affected: null, share: null, noGames: false, text: NO_DATA };
    return {
      ...base,
      affected: s.gamesAffected,
      share: s.gamesAffected / week.games,
      noGames: false,
      text: `${count(s.gamesAffected)} of ${plural(week.games, "game")}`,
    };
  });
}

/** Stored wording that states a per-100-move figure: kept off the main screen. */
const PER_100_TOKEN = /\{(?:rate|baselineRate|target|mistakeRate)\}/;

/**
 * Stored wording for the main screen: rendered when it renders and states no per-100-move
 * figure; else `failed()` is called and the built-in template is rendered by the same test; else
 * `standIn`.
 */
function shownWording(
  stored: string,
  builtIn: string | undefined,
  values: Record<string, string>,
  standIn: string,
  failed: () => void,
): string {
  const render = (t: string | undefined): string | undefined =>
    t === undefined || PER_100_TOKEN.test(t) ? undefined : tryRender(t, values);
  const out = render(stored);
  if (out !== undefined) return out;
  failed();
  return render(builtIn) ?? standIn;
}

function focusView(
  item: FocusItem,
  index: number,
  r: WeeklyReport,
  weeks: readonly PeriodStats[],
  failed: () => void,
  fallback: FallbackWording | undefined,
): FocusView {
  const stat = statOf(r.current.stats, item.patternId);
  const values: Record<string, string> = focusTokenValues(item, r);
  if (!stat) {
    // Without this period's stat these would be made-up zeros; a template that uses them falls back.
    delete values.gamesAffected;
    delete values.occurrences;
    delete values.rate;
  }
  const builtIn = fallback?.focus?.find((f) => f.patternId === item.patternId);
  const text = (field: "title" | "drill"): string =>
    shownWording(item[field], builtIn?.[field], values, UNSHOWN_WORDING, failed);
  // A marker renders only when the item has its example; otherwise the built-in wording stands in.
  let whyShown = true;
  const why = shownWording(item.why, builtIn?.why, { ...values, ...exampleMarkerValues(item.examples) }, UNSHOWN_WORDING, () => {
    whyShown = false;
    failed();
  });
  const whyParts = whyShown ? whyPartsOf(item.why, values) : [{ text: why }];

  const { weeksRecurred, weeksCounted, kind } = item.reason;
  const bits: string[] = [];
  if (weeksCounted >= MIN_WEEKS_TO_QUOTE) bits.push(`It came up in ${weeksRecurred} of your last ${weeksCounted} weeks.`);
  if (kind === "kept") bits.push(`Kept from your last report (since ${dayMonth(item.since, yearOf(r.periodEnd))}).`);
  else if (kind === "returned") bits.push("Back on the list after a break.");
  else if (kind === "rose") bits.push("It has moved up the list.");
  else bits.push("New on your list.");

  const goal = goalOf(item);
  const spots = item.blindSpots ?? [];
  const now = stat ? f2(stat.per100Moves) : NO_DATA;
  const started = f2(item.baseline.per100Moves);
  const target = f2(item.target);
  const figures = stat
    ? `Now ${now} per 100 moves; started at ${started}; target ${target}.`
    : `Now: ${NO_DATA} this period; started at ${started} per 100 moves; target ${target}.`;

  const freq = frequencyParts(stat, goal);
  const habit = habitScoreView(item.habitScore);

  return {
    patternId: item.patternId,
    patternName: patternName(item.patternId),
    number: index + 1,
    title: text("title"),
    why,
    whyParts,
    drill: text("drill"),
    reason: bits.join(" "),
    since: item.since,
    now,
    started,
    target,
    figures,
    examples: item.examples.map(exampleView),
    frequency: freq.sentence,
    ...(freq.phrase ? { frequencyPhrase: freq.phrase } : {}),
    goal,
    goalText: goalPhrase(goal),
    goalLine: `Goal: ${goalPhrase(goal)}.`,
    standing: standingSentence(stat, goal),
    weeks: weekShares(r, weeks, item.patternId),
    ...(spots.length > 0 ? { blindSpotsIntro: blindSpotsIntro(item) } : {}),
    blindSpots: spots.map(blindSpotView),
    steps: (item.steps ?? []).map((step) => {
      const spot = spots.find((b) => b.id === step.blindSpot);
      const label = blindSpotLabel(step.blindSpot);
      if (!spot) {
        failed();
        return { blindSpot: step.blindSpot, label, text: UNSHOWN_WORDING };
      }
      const builtInStep = builtIn?.steps?.find((x) => x.blindSpot === step.blindSpot)?.text;
      const text = shownWording(step.text, builtInStep, blindSpotTokenValues(spot), UNSHOWN_WORDING, failed);
      return { blindSpot: step.blindSpot, label, text };
    }),
    ...(habit ? { habitScore: habit } : {}),
  };
}

/** "3 wins, 1 draw, 7 losses", leaving out results that did not happen. */
function resultsPhrase(s: SideScore): string {
  const parts: string[] = [];
  if (s.wins > 0) parts.push(plural(s.wins, "win"));
  if (s.draws > 0) parts.push(plural(s.draws, "draw"));
  if (s.losses > 0) parts.push(plural(s.losses, "loss", "losses"));
  return parts.join(", ");
}

const sideView = (s: SideScore): SideScoreView => ({ ...s, percent: scorePercent(s) });

/**
 * What the reader sees of a habit score: for `shown`, "In the 11 of your 31 games where it showed
 * up, you scored 32% (3 wins, 1 draw, 7 losses). In the other 20, 58%. A draw counts as half.";
 * for `level`, the same with ", about the same either way" after the second score. Undefined for
 * an item without one and for the states that are not shown (`few-games`, `reversed`,
 * `not-applicable`). A comparison only: never worded as a cause.
 */
export function habitScoreView(score: HabitScore | undefined): HabitScoreView | undefined {
  if (!score || (score.state !== "shown" && score.state !== "level")) return undefined;
  const w = sideView(score.with);
  const o = sideView(score.without);
  const results = resultsPhrase(w);
  const first =
    `In the ${count(w.games)} of your ${count(w.games + o.games)} games where it showed up, ` +
    `you scored ${w.percent}%${results ? ` (${results})` : ""}.`;
  const level = score.state === "level" ? ", about the same either way" : "";
  const second = `In the other ${count(o.games)}, ${o.percent}%${level}.`;
  return {
    state: score.state,
    heading: HABIT_SCORE_HEADING,
    with: w,
    without: o,
    sentence: `${first} ${second} A draw counts as half.`,
  };
}

/** "1.e4 c5 2.Nf3" from SAN moves played from the start position. */
function movesText(line: readonly string[]): string {
  return line.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}.${san}` : san)).join(" ");
}

/** The distinct moves of `played`, most played first (then first played), joined with "or". */
function playedPhrase(played: readonly string[]): string {
  const tally = new Map<string, number>();
  for (const san of played) tally.set(san, (tally.get(san) ?? 0) + 1);
  const order = [...tally.entries()].sort((a, b) => b[1] - a[1] || played.indexOf(a[0]) - played.indexOf(b[0]));
  return order.map(([san]) => san).join(" or ");
}

/**
 * An opening line in words: "As Black after 1.e4 c5 2.Nf3 d6 3.d4, you went wrong by move 12 in
 * 7 of your 9 games and scored 22%." ("in all 6 of your games" when every game went wrong) and,
 * with a `where`, "You went wrong most often on move 8 (3 games): you played Qxd4; better was a4."
 * A count, never worded as a cause.
 */
export function openingLineView(o: OpeningLine): OpeningLineView {
  const moves = movesText(o.line);
  const percent = scorePercent(o);
  const side = o.color === "white" ? "White" : "Black";
  const by = Math.ceil(o.byPly / 2);
  const share =
    o.wentWrong >= o.games ? `all ${count(o.games)} of your games` : `${count(o.wentWrong)} of your ${plural(o.games, "game")}`;
  const sentence = `As ${side} after ${moves}, you went wrong by move ${count(by)} in ${share} and scored ${percent}%.`;
  const w = o.where;
  const where = w
    ? `You went wrong most often on move ${count(Math.ceil(w.ply / 2))} (${plural(w.games, "game")}): ` +
      `you played ${playedPhrase(w.played)}${w.bestMove ? `; better was ${w.bestMove}` : ""}.`
    : undefined;
  return { color: o.color, moves, percent, sentence, ...(where ? { where } : {}) };
}

/** "Looking at all 62 times in your last 80 games:". */
function blindSpotsIntro(item: FocusItem): string {
  const of = item.blindSpots[0]?.of ?? 0;
  const times = of === 1 ? "the one time" : `all ${count(of)} times`;
  const w = item.blindSpotWindow;
  return w ? `Looking at ${times} in your last ${plural(w.games, "game")}:` : `Looking at ${times}:`;
}

function progressLine(p: PatternProgress): string {
  const p3 = p.pValue === null ? "" : `, p = ${p.pValue.toFixed(3)}`;
  return (
    `${patternName(p.patternId)}: ${VERDICT_WORDS[p.verdict]} ` +
    `(${f2(p.previous.per100Moves)} before, ${f2(p.current.per100Moves)} now, per 100 moves${p3})`
  );
}

function progressGamesLine(p: PatternProgress): ProgressLineView {
  const name = patternName(p.patternId);
  const verdictText = VERDICT_WORDS[p.verdict];
  const counts = `${gamesShort(p.previous)} before, ${gamesShort(p.current)} since.`;
  return {
    patternId: p.patternId,
    patternName: name,
    verdict: p.verdict,
    verdictText,
    before: gamesCount(p.previous),
    after: gamesCount(p.current),
    counts,
    text: `${name}: ${verdictText}. ${counts}`,
  };
}

function retiredGamesLine(x: RetiredFocus, year: number): RetiredLineView {
  const name = patternName(x.patternId);
  const verdictText = RETIRED_WHY[x.why];
  const sinceText = dayMonth(x.since, year);
  const counts = `${gamesShort(x.baseline)} when it was chosen on ${sinceText}, ${gamesShort(x.current)} now.`;
  return {
    patternId: x.patternId,
    patternName: name,
    why: x.why,
    verdictText,
    since: x.since,
    sinceText,
    before: gamesCount(x.baseline),
    after: gamesCount(x.current),
    counts,
    text: `${name}: ${verdictText}. ${counts}`,
  };
}

function retiredLine(x: RetiredFocus, year: number): string {
  return (
    `${patternName(x.patternId)}: ${RETIRED_WHY[x.why]}. ` +
    `${f2(x.baseline.per100Moves)} per 100 moves on ${dayMonth(x.since, year)}, ${f2(x.current.per100Moves)} now.`
  );
}

/**
 * The week table, oldest first. A first report shows only the weeks that overlap its period,
 * labelled by their days within it; later reports show every week they are given, by end day.
 */
function weekTable(r: WeeklyReport, weeks: readonly PeriodStats[]): TableView {
  const ids = r.focus.map((f) => f.patternId);
  return {
    head: [r.kind === "first" ? "Week" : "Week ending", "Games", "Mistakes /100", ...ids.map((id) => `${patternName(id)} /100`)],
    rows: shownWeeks(r, weeks).map(({ week: w, label }) => [
      label,
      count(w.games),
      w.games === 0 ? "-" : f2(w.mistakesPer100Moves),
      ...ids.map((id) => {
        if (w.games === 0) return "-";
        const s = statOf(w.stats, id);
        return s ? f2(s.per100Moves) : NO_DATA;
      }),
    ]),
  };
}

/** The view's notes in report order, each marked as about the wording or not. */
function noteLines(r: WeeklyReport, fewGamesSaid: boolean, wordingFailed: boolean): { text: string; wording: boolean }[] {
  const out: { text: string; wording: boolean }[] = [];
  for (const n of r.notes) {
    if (n === "few-games") {
      if (!fewGamesSaid) out.push({ text: "Too few games in this period, so no habits were picked to work on.", wording: false });
    } else if (n === "no-key") {
      out.push({ text: "No model key was set, so the wording comes from built-in templates.", wording: true });
    } else if (n === "model-failed") {
      out.push({ text: "The model did not give usable wording, so the text comes from built-in templates.", wording: true });
    } else if (n === "settings-changed") {
      out.push({ text: "Analysis settings changed since the last report. Games were analysed again; older reports were left as they were.", wording: false });
    } else if (n === "sample-only") {
      out.push({ text: "Stopped after the sample, as asked; run report again to analyse the rest.", wording: false });
    }
  }
  if (wordingFailed) out.push({ text: UNSHOWN_NOTE, wording: true });
  return out;
}

/**
 * The line for a report that is not complete, where `pending` is the games not yet fully
 * checked, so `total - pending` (at most `analysed`) are. A sample stopped on request says so.
 * While games of the period wait for their first analysis: "Based on a first look at 150 of
 * your 412 games; 38 are fully checked so far.", or "Based on 150 of your 412 games; the other
 * 262 are still being analysed." when every analysed game is fully checked, or that none is
 * analysed yet. Once every game is analysed and only the deeper check is left: "41 of 64 games
 * still to check; counts may change.", or with nothing pending, that the period's games are in
 * and earlier games are still being checked.
 */
function coverageSentence(c: WeeklyReport["coverage"], pending: number, checkDepth: number): string {
  const { analysed, total, sampleOnly } = c;
  if (sampleOnly) return `Based on a sample of ${count(analysed)} of ${count(total)} games; run report again to analyse the rest.`;
  if (analysed < total) {
    if (analysed <= 0) return total === 1 ? "Your one game has not been analysed yet." : `Your ${count(total)} games have not been analysed yet.`;
    const fully = Math.max(0, Math.min(analysed, total - pending));
    if (fully >= analysed) {
      const rest = total - analysed;
      return `Based on ${count(analysed)} of your ${count(total)} games; ${rest === 1 ? "the other one is" : `the other ${count(rest)} are`} still being analysed.`;
    }
    const done = fully === 0 ? "no game is fully checked yet" : `${fully === 1 ? "1 is" : `${count(fully)} are`} fully checked so far`;
    return `Based on a first look at ${count(analysed)} of your ${count(total)} games; ${done}.`;
  }
  // Games are still to check only when a check is set: by the settings, or by a stored count of checked games.
  if (pending > 0 && (checkDepth > 0 || c.checked !== undefined)) {
    if (total === 1) return "Your one game is still to check; counts may change.";
    return `${count(Math.min(pending, total))} of ${count(total)} games still to check; counts may change.`;
  }
  // Every game of the period is in; what is left belongs to the earlier weeks or the comparison window.
  return `All ${plural(total, "game")} of this period are in; earlier games are still being checked, so some figures may change.`;
}

/**
 * Every sentence and figure a report shows, ready to lay out as text or HTML. Never throws on stored wording.
 * Counts are written with thousands separators, except inside coach wording, where the `{games}`-style
 * token values from the contracts package are plain, unformatted numbers.
 */
export function reportView(report: WeeklyReport, opts: ReportViewOptions = {}): ReportView {
  const r = report;
  let wordingFailed = false;
  const failed = (): void => {
    wordingFailed = true;
  };

  const year = yearOf(r.periodEnd);
  const analysedPart = r.gamesAnalyzed === r.gamesFound ? ", all analysed" : `, ${count(r.gamesAnalyzed)} analysed`;
  const header = {
    title: `${r.kind === "first" ? "First report" : "Weekly report"} for ${r.player} (${r.track.platform}, ${r.track.timeClass})`,
    band: `Rating band: ${r.band}, ${BAND_SOURCE[r.bandSource](r)}`,
    period: `Period: ${dayMonth(r.periodStart, year)} to ${dayMonth(r.periodEnd, true)}`,
    games: `Games: ${count(r.gamesFound)} found${analysedPart}`,
  };

  const { complete } = r.coverage;
  const pending = complete ? 0 : (opts.pending ?? Math.max(0, r.coverage.total - (r.coverage.checked ?? r.coverage.analysed)));
  const coverage = complete ? undefined : coverageSentence(r.coverage, pending, r.settings.checkDepth ?? 0);

  const summary = shownWording(r.summary, opts.fallback?.summary, summaryTokenValues(r), UNSHOWN_SUMMARY, failed).trim();

  const weeks = opts.weeks ?? r.weeks;
  const fewGames = r.focus.length === 0 && r.notes.includes("few-games");
  let body: ReportView["body"];
  if (r.focus.length === 0) {
    body = {
      kind: "numbers",
      heading: "The numbers",
      intro: fewGames
        ? `Too few games to pick habits to work on (${plural(r.gamesFound, "game")} found). Here are the numbers.`
        : "No habit repeated often enough to pick one to work on in this period. Here are the numbers.",
      lines: r.current.stats.map(
        (s) => {
          const f = frequencySentence(s);
          return `${patternName(s.patternId)}: ${f.charAt(0).toLowerCase()}${f.slice(1)}`;
        },
      ),
      table: {
        head: ["Pattern", "Per 100 moves", "Count", "Games"],
        rows: r.current.stats.map((s) => [
          patternName(s.patternId),
          f2(s.per100Moves),
          count(s.occurrences),
          `${count(s.gamesAffected)}/${count(s.games)}`,
        ]),
      },
    };
  } else {
    body = {
      kind: "focus",
      heading: r.focus.length === 1 ? "Focus" : `Focus (${r.focus.length} things)`,
      items: r.focus.map((item, i) => focusView(item, i, r, weeks, failed, opts.fallback)),
    };
  }

  const trends: ReportView["trends"] =
    r.trends.length === 0
      ? { heading: "All patterns", empty: "No earlier games to compare with yet." }
      : {
          heading: "All patterns against the 30 days before this period (rates per 100 moves)",
          table: {
            head: ["Pattern", "Before", "Now", "Verdict", "p"],
            rows: r.trends.map((t) => [
              patternName(t.patternId),
              f2(t.previous.per100Moves),
              f2(t.current.per100Moves),
              VERDICT_WORDS[t.verdict],
              t.pValue === null ? "-" : t.pValue.toFixed(3),
            ]),
          },
        };

  const progress: SectionView | undefined =
    r.progress.length > 0 ? { heading: "Last report's focus, since then", lines: r.progress.map(progressLine) } : undefined;
  const retired: SectionView | undefined =
    r.retired.length > 0 ? { heading: "Retired from your list", lines: r.retired.map((x) => retiredLine(x, year)) } : undefined;
  const weekView = { heading: "Week by week (rates per 100 moves)", table: weekTable(r, weeks) };
  const items = body.kind === "focus" ? body.items : [];

  const progressItems = r.progress.map(progressGamesLine);
  const notes = noteLines(r, fewGames, wordingFailed);
  const retiredItems = r.retired.map((x) => retiredGamesLine(x, year));
  const openingItems = (r.openingLines ?? []).map(openingLineView);

  const view: Omit<ReportView, "page"> = {
    header,
    dates: { periodStart: r.periodStart, periodEnd: r.periodEnd },
    ...(coverage ? { coverage } : {}),
    provisional: !complete && !r.coverage.sampleOnly,
    pending,
    ...(summary ? { summary } : {}),
    body,
    ...(progress ? { progress } : {}),
    ...(retired ? { retired } : {}),
    ...(progress
      ? { progressInGames: { heading: progress.heading, lines: progressItems.map((x) => x.text), items: progressItems } }
      : {}),
    ...(retired ? { retiredInGames: { heading: retired.heading, lines: retiredItems.map((x) => x.text), items: retiredItems } } : {}),
    ...(openingItems.length > 0
      ? { openingLines: { heading: OPENING_LINES_HEADING, lines: openingItems.map((x) => x.sentence), items: openingItems } }
      : {}),
    weeksInGames: "How often, week by week",
    weeks: weekView,
    trends,
    notes: { heading: "Notes", lines: notes.map((n) => n.text), wording: notes.filter((n) => n.wording).map((n) => n.text), other: notes.filter((n) => !n.wording).map((n) => n.text) },
    details: {
      heading: "Precise figures (per 100 moves)",
      focus: items.map((i) => `${i.patternName}: ${i.figures}`),
      ...(progress ? { progress } : {}),
      ...(retired ? { retired } : {}),
      weeks: weekView,
      trends,
    },
  };
  return { ...view, page: pageText(r, view) };
}
