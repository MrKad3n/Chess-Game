/**
 * Story progression: levels, experience, piece unlocks, and the army budget.
 *
 * The hero fields a small army that grows over the campaign rather than the
 * full 39-point classic set. Levelling widens the budget by one point and
 * occasionally teaches a new form; everything else is earned from shops and
 * quests and lands in `state.pieces`.
 */

import { PIECE_POINT_VALUES, SPECIAL_PIECE_LABELS, SPECIAL_PIECE_TYPES } from '../engine/special-pieces.js';

/** Deployment zone for the hero in a standard 8x8 match. */
export const BACK_ROW = 7;
export const PAWN_ROW = 6;
export const ARMY_COLS = 8;

export const STARTING_LEVEL = 1;
export const STARTING_BUDGET = 10;

/** Forms taught by levelling. Everything else arrives through the story. */
export const LEVEL_UNLOCKS = Object.freeze({
    1: ['king', 'pawn', SPECIAL_PIECE_TYPES.SPEARMAN, 'knight'],
    3: ['bishop'],
    5: ['rook', SPECIAL_PIECE_TYPES.ASSASSIN],
    10: [SPECIAL_PIECE_TYPES.CANNON],
    15: ['queen']
});

export const PIECE_LABELS = Object.freeze({
    king: 'King',
    queen: 'Queen',
    rook: 'Rook',
    bishop: 'Bishop',
    knight: 'Knight',
    pawn: 'Pawn',
    ...SPECIAL_PIECE_LABELS
});

export const PIECE_NOTES = Object.freeze({
    king: 'Lose it and the duel is over. Every army carries exactly one.',
    queen: 'Rook and bishop in one. The most material you can put on a single square.',
    rook: 'Straight lines, any distance. Slow to start, decisive late.',
    bishop: 'Diagonals, any distance. Locked to one colour of square forever.',
    knight: 'Two then one, over anything in the way. The only form that ignores blockades.',
    pawn: 'Forward one, capture diagonally. Reaches the far rank and becomes something else.',
    [SPECIAL_PIECE_TYPES.SPEARMAN]: 'Forward only: one or two squares every turn. Captures straight ahead. Promotes on the far rank.',
    [SPECIAL_PIECE_TYPES.ASSASSIN]: 'Steps like a king, kills like a knight. Hard to read.',
    [SPECIAL_PIECE_TYPES.CANNON]: 'Slides like a rook; captures only by leaping exactly one piece.',
    [SPECIAL_PIECE_TYPES.DRAGON]: 'Knight and bishop together.',
    [SPECIAL_PIECE_TYPES.SENTINEL]: 'Two squares in any direction, or any distance back toward your king.',
    [SPECIAL_PIECE_TYPES.GRIFFIN]: 'Knight and king together.',
    [SPECIAL_PIECE_TYPES.GOLEM]: 'One square at a time. The first blow only cracks it.',
    [SPECIAL_PIECE_TYPES.PHOENIX]: 'A long knight leap. Returns to your back rank three turns after it falls.',
    [SPECIAL_PIECE_TYPES.PORTAL_MAGE]: 'Steps like a king, or trades places with any friendly piece.'
});

export const pieceLabel = type => PIECE_LABELS[type] || type;
export const pieceCost = type => (type === 'king' ? 0 : PIECE_POINT_VALUES[type] ?? 0);

/** Experience needed to climb out of `level`. Each rank costs more. */
export function expToNext(level) {
    return 20 + Math.max(0, level - 1) * 15;
}

export function budgetForLevel(level) {
    return STARTING_BUDGET + Math.max(0, level - STARTING_LEVEL);
}

/** Forms granted exactly at this rank, in unlock order. */
export function unlocksAtLevel(level) {
    return LEVEL_UNLOCKS[level] || [];
}

/** Every form the hero may currently field. */
export function unlockedPieces(level, earned = []) {
    const list = [];
    Object.keys(LEVEL_UNLOCKS)
        .map(Number)
        .sort((a, b) => a - b)
        .forEach(rank => {
            if (rank <= level) list.push(...LEVEL_UNLOCKS[rank]);
        });
    earned.forEach(type => {
        if (!list.includes(type)) list.push(type);
    });
    return list;
}

/**
 * Adds experience and returns what changed, so the caller can celebrate it.
 * Levels are resolved in a loop because a boss can be worth several ranks.
 */
export function grantExp(state, amount) {
    if (!amount) return { levels: [], unlocked: [] };
    state.exp += amount;
    const levels = [];
    const unlocked = [];
    while (state.exp >= expToNext(state.level)) {
        state.exp -= expToNext(state.level);
        state.level += 1;
        levels.push(state.level);
        unlocked.push(...unlocksAtLevel(state.level));
    }
    return { levels, unlocked };
}

/* ------------------------------------------------------------------ */
/* Armies                                                              */
/* ------------------------------------------------------------------ */

/** Filled in order while the budget holds; locked forms are skipped. */
const WISHLIST = [
    { row: PAWN_ROW, col: 3, type: 'pawn' },
    { row: PAWN_ROW, col: 4, type: 'pawn' },
    { row: BACK_ROW, col: 1, type: 'knight' },
    { row: BACK_ROW, col: 6, type: 'knight' },
    { row: PAWN_ROW, col: 2, type: 'pawn' },
    { row: PAWN_ROW, col: 5, type: 'pawn' },
    { row: BACK_ROW, col: 2, type: 'bishop' },
    { row: BACK_ROW, col: 5, type: 'bishop' },
    { row: BACK_ROW, col: 0, type: 'rook' },
    { row: BACK_ROW, col: 7, type: 'rook' },
    { row: PAWN_ROW, col: 1, type: 'pawn' },
    { row: PAWN_ROW, col: 6, type: 'pawn' },
    { row: BACK_ROW, col: 3, type: 'queen' },
    { row: PAWN_ROW, col: 0, type: 'pawn' },
    { row: PAWN_ROW, col: 7, type: 'pawn' }
];

export function armyCost(army = []) {
    return army.reduce((total, entry) => total + pieceCost(entry?.type), 0);
}

/** A sensible army for the current rank, used for new runs and for Reset. */
export function defaultArmy(level, earned = []) {
    const budget = budgetForLevel(level);
    const available = new Set(unlockedPieces(level, earned));
    const army = [{ row: BACK_ROW, col: 4, type: 'king' }];
    let spent = 0;
    WISHLIST.forEach(entry => {
        if (!available.has(entry.type)) return;
        const cost = pieceCost(entry.type);
        if (spent + cost > budget) return;
        spent += cost;
        army.push({ ...entry });
    });
    return army;
}

export function validateStoryArmy(army, level, earned = []) {
    if (!Array.isArray(army) || !army.length) return { ok: false, reason: 'no army' };
    const available = new Set(unlockedPieces(level, earned));
    const budget = budgetForLevel(level);
    const seen = new Set();
    let kings = 0;
    let total = 0;

    for (const entry of army) {
        if (!entry?.type) return { ok: false, reason: 'empty placement' };
        if (entry.row !== BACK_ROW && entry.row !== PAWN_ROW) {
            return { ok: false, reason: 'piece outside your two ranks' };
        }
        if (!(entry.col >= 0 && entry.col < ARMY_COLS)) return { ok: false, reason: 'piece off the board' };
        const key = `${entry.row},${entry.col}`;
        if (seen.has(key)) return { ok: false, reason: 'two pieces on one square' };
        seen.add(key);
        if (!available.has(entry.type)) return { ok: false, reason: `${pieceLabel(entry.type)} is not unlocked` };
        if (entry.type === 'king') kings += 1;
        total += pieceCost(entry.type);
    }

    if (kings !== 1) return { ok: false, reason: kings ? 'only one king allowed' : 'your army needs a king' };
    if (total > budget) return { ok: false, reason: `${total} of ${budget} points used` };
    return { ok: true, total, remaining: budget - total };
}

/** Repairs a saved army that a rule change or rollback has invalidated. */
export function ensureArmy(state) {
    const check = validateStoryArmy(state.army, state.level, state.pieces);
    if (!check.ok) state.army = defaultArmy(state.level, state.pieces);
    return state.army;
}
