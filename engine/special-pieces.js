import { MATERIAL_VALUES } from './constants.js';

export const SPECIAL_PIECE_TYPES = Object.freeze({
    DRAGON: 'dragon',
    SENTINEL: 'sentinel',
    CANNON: 'cannon',
    ASSASSIN: 'assassin',
    GRIFFIN: 'griffin',
    GOLEM: 'golem',
    SPEARMAN: 'spearman',
    PHOENIX: 'phoenix',
    PORTAL_MAGE: 'portal-mage'
});

export const SPECIAL_PIECE_VALUES = Object.freeze({
    [SPECIAL_PIECE_TYPES.DRAGON]: 8,
    [SPECIAL_PIECE_TYPES.SENTINEL]: 3,
    [SPECIAL_PIECE_TYPES.CANNON]: 5,
    [SPECIAL_PIECE_TYPES.ASSASSIN]: 4,
    [SPECIAL_PIECE_TYPES.GRIFFIN]: 5,
    [SPECIAL_PIECE_TYPES.GOLEM]: 2.5,
    [SPECIAL_PIECE_TYPES.SPEARMAN]: 1.5,
    [SPECIAL_PIECE_TYPES.PHOENIX]: 7,
    [SPECIAL_PIECE_TYPES.PORTAL_MAGE]: 5
});

export const SPECIAL_PIECE_LABELS = Object.freeze({
    [SPECIAL_PIECE_TYPES.DRAGON]: 'Dragon',
    [SPECIAL_PIECE_TYPES.SENTINEL]: 'Sentinel',
    [SPECIAL_PIECE_TYPES.CANNON]: 'Cannon',
    [SPECIAL_PIECE_TYPES.ASSASSIN]: 'Assassin',
    [SPECIAL_PIECE_TYPES.GRIFFIN]: 'Griffin',
    [SPECIAL_PIECE_TYPES.GOLEM]: 'Golem',
    [SPECIAL_PIECE_TYPES.SPEARMAN]: 'Spearman',
    [SPECIAL_PIECE_TYPES.PHOENIX]: 'Phoenix',
    [SPECIAL_PIECE_TYPES.PORTAL_MAGE]: 'Portal Mage'
});

export const CLASSIC_PIECE_TYPES = Object.freeze([
    'king', 'queen', 'rook', 'bishop', 'knight', 'pawn'
]);

export const BUILDABLE_PIECE_TYPES = Object.freeze([
    ...CLASSIC_PIECE_TYPES.filter(type => type !== 'king'),
    ...Object.values(SPECIAL_PIECE_TYPES)
]);

export const PIECE_POINT_VALUES = Object.freeze({
    ...MATERIAL_VALUES,
    ...SPECIAL_PIECE_VALUES
});

export const DEFAULT_POINT_LIMIT = 39;
export const MIN_POINT_LIMIT = 39;
export const MAX_POINT_LIMIT = 50;

export function pieceValue(type) {
    if (!type || type === 'empty') return 0;
    return PIECE_POINT_VALUES[type] ?? null;
}

export function isSpecialPiece(type) {
    return Object.values(SPECIAL_PIECE_TYPES).includes(type);
}

export function isBuildablePiece(type) {
    return type === 'king' || BUILDABLE_PIECE_TYPES.includes(type) || type === 'empty' || type == null;
}

export function armyPointTotal(placements = []) {
    return placements.reduce((total, entry) => {
        if (!entry?.type || entry.type === 'empty' || entry.type === 'king') return total;
        const value = pieceValue(entry.type);
        return total + (value || 0);
    }, 0);
}

export function defaultArmyPlacements(backSquares, pawnSquares) {
    const back = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    return [
        ...backSquares.map((square, index) => ({
            row: square.row,
            col: square.col,
            type: back[index]
        })),
        ...pawnSquares.map(square => ({
            row: square.row,
            col: square.col,
            type: 'pawn'
        }))
    ];
}

export function validateArmyPlacements(placements, {
    pointLimit = DEFAULT_POINT_LIMIT,
    requiredSquares = null,
    specialPiecesEnabled = true
} = {}) {
    if (!Array.isArray(placements)) return { ok: false, reason: 'army must be an array' };
    const kings = placements.filter(entry => entry?.type === 'king');
    if (kings.length !== 1) return { ok: false, reason: 'army requires exactly one king' };

    const occupied = new Set();
    let total = 0;
    for (const entry of placements) {
        if (!entry || entry.type == null || entry.type === 'empty') continue;
        if (!isBuildablePiece(entry.type) && entry.type !== 'king') {
            return { ok: false, reason: `unknown piece: ${entry.type}` };
        }
        if (!specialPiecesEnabled && isSpecialPiece(entry.type)) {
            return { ok: false, reason: 'special pieces are disabled' };
        }
        const key = `${entry.row},${entry.col}`;
        if (occupied.has(key)) return { ok: false, reason: 'duplicate square placement' };
        occupied.add(key);
        if (entry.type !== 'king') {
            const value = pieceValue(entry.type);
            if (value == null) return { ok: false, reason: `unpriced piece: ${entry.type}` };
            total += value;
        }
    }

    if (requiredSquares) {
        const allowed = new Set(requiredSquares.map(square => `${square.row},${square.col}`));
        for (const key of occupied) {
            if (!allowed.has(key)) return { ok: false, reason: 'piece outside deployment zone' };
        }
        if (!allowed.has(`${kings[0].row},${kings[0].col}`)) {
            return { ok: false, reason: 'king outside deployment zone' };
        }
    }

    if (total > pointLimit) {
        return { ok: false, reason: `army costs ${total}; limit is ${pointLimit}` };
    }
    return { ok: true, total, remaining: pointLimit - total };
}
