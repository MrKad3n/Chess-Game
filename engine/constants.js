export const FORMATS = Object.freeze({
    STANDARD: 'standard',
    FFA: 'ffa',
    TEAMS: 'teams'
});

export const COLORS = Object.freeze(['white', 'black', 'blue', 'red']);

export const DOMAIN_TYPES = Object.freeze({
    BATTLEFIELD: 'endless-battlefield',
    BOUNDARY: 'endless-boundary',
    GOTHAM: 'gotham-sanctuary',
    ROYAL_DECREE: 'royal-decree',
    SINGULARITY: 'singularity-gambit',
    REFRACTED: 'refracted-rank-infinite-files'
});

export const DOMAIN_VALUES = Object.freeze(Object.values(DOMAIN_TYPES));
export const MATERIAL_VALUES = Object.freeze({
    pawn: 1,
    knight: 3,
    bishop: 3,
    rook: 5,
    queen: 9,
    king: 0,
    snake: 0,
    dragon: 8,
    sentinel: 3,
    cannon: 5,
    assassin: 4,
    griffin: 5,
    golem: 2.5,
    spearman: 1.5,
    phoenix: 7,
    'portal-mage': 5
});

export const BACK_RANK = Object.freeze([
    'rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'
]);
