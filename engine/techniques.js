/**
 * Formation Techniques — king-centered patterns that fire powerful effects.
 * Outside a matching Domain they are strong; inside they become extreme.
 */

import { DOMAIN_TYPES, MATERIAL_VALUES } from './constants.js';
import { SPECIAL_PIECE_TYPES } from './special-pieces.js';
import { isPlayable } from './topology.js';

// Local board helpers — avoid importing composable-engine (circular with finishTurn).
const getPiece = (state, row, col) => state.board[row]?.[col] || null;
const getPlayer = (state, playerId) => state.players.find(player => player.id === playerId) || null;
const areAllies = (state, firstId, secondId) => {
    if (firstId === secondId) return true;
    const first = getPlayer(state, firstId);
    const second = getPlayer(state, secondId);
    return Boolean(first?.teamId && first.teamId === second?.teamId);
};
const findKing = (state, playerId) => {
    for (let row = 0; row < state.topology.height; row += 1) {
        for (let col = 0; col < state.topology.width; col += 1) {
            const piece = getPiece(state, row, col);
            if (piece?.ownerId === playerId && piece.type === 'king') return { row, col };
        }
    }
    return null;
};

export const TECHNIQUE_IDS = Object.freeze({
    MARCH_ENDLESS_LEGION: 'march-endless-legion',
    DRAGONS_HORIZON: 'dragons-horizon',
    EVENT_HORIZON: 'event-horizon',
    GRAVITY_WELL: 'gravity-well',
    JUDGMENT_BELL: 'judgment-bell',
    SACRED_PROCESSION: 'sacred-procession',
    IMPERIAL_COMMAND: 'imperial-command',
    KINGS_WRATH: 'kings-wrath',
    BLACK_STAR_COLLAPSE: 'black-star-collapse',
    EVENT_COLLAPSE: 'event-collapse',
    MIRROR_BARRAGE: 'mirror-barrage',
    PARADOX_STEP: 'paradox-step',
    KINGS_LAST_HORIZON: 'kings-last-horizon'
});

/** Relative offsets from the king (dr, dc). Negative row = "north" (toward rank 0). */
export const TECHNIQUE_DEFS = Object.freeze({
    [TECHNIQUE_IDS.MARCH_ENDLESS_LEGION]: {
        id: TECHNIQUE_IDS.MARCH_ENDLESS_LEGION,
        name: "March of the Endless Legion",
        domain: DOMAIN_TYPES.BATTLEFIELD,
        needs: [],
        formation: [
            { dr: -1, dc: 0, type: 'pawn' },
            { dr: 0, dc: 1, type: 'pawn' },
            { dr: 1, dc: 0, type: 'pawn' },
            { dr: 0, dc: -1, type: 'pawn' }
        ],
        blurb: 'Pawns surge forward. Inside Endless Battlefield they advance twice and leave illusions.',
        demoBy: 'Elias'
    },
    [TECHNIQUE_IDS.DRAGONS_HORIZON]: {
        id: TECHNIQUE_IDS.DRAGONS_HORIZON,
        name: "Dragon's Horizon",
        domain: DOMAIN_TYPES.BATTLEFIELD,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: SPECIAL_PIECE_TYPES.DRAGON },
            { dr: -1, dc: 1, type: SPECIAL_PIECE_TYPES.DRAGON }
        ],
        blurb: 'Both Dragons fire free bishop strikes. Inside the Domain they may then relocate anywhere.',
        demoBy: 'Elias'
    },
    [TECHNIQUE_IDS.EVENT_HORIZON]: {
        id: TECHNIQUE_IDS.EVENT_HORIZON,
        name: 'Event Horizon',
        domain: DOMAIN_TYPES.BOUNDARY,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: SPECIAL_PIECE_TYPES.ASSASSIN },
            { dr: -1, dc: 1, type: SPECIAL_PIECE_TYPES.ASSASSIN }
        ],
        blurb: 'Nearby enemies are Marked and the board takes Endless Boundary’s leash — only adjacent captures. Inside the Domain the leash lasts longer.',
        demoBy: 'Roland'
    },
    [TECHNIQUE_IDS.GRAVITY_WELL]: {
        id: TECHNIQUE_IDS.GRAVITY_WELL,
        name: 'Gravity Well',
        domain: DOMAIN_TYPES.BOUNDARY,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: SPECIAL_PIECE_TYPES.SENTINEL },
            { dr: -1, dc: 1, type: SPECIAL_PIECE_TYPES.SENTINEL }
        ],
        blurb: 'Pull adjacent enemies toward the king. Inside the Domain they are stunned.',
        demoBy: 'Roland'
    },
    [TECHNIQUE_IDS.JUDGMENT_BELL]: {
        id: TECHNIQUE_IDS.JUDGMENT_BELL,
        name: 'Judgment Bell',
        domain: DOMAIN_TYPES.GOTHAM,
        needs: ['targets'],
        formation: [
            { dr: -1, dc: -1, type: 'rook' },
            { dr: -1, dc: 1, type: 'rook' },
            { dr: 1, dc: -1, type: 'bishop' },
            { dr: 1, dc: 1, type: 'bishop' }
        ],
        blurb: 'Bind up to three enemies so they cannot capture — or cannot move inside Gotham Sanctuary.',
        demoBy: null
    },
    [TECHNIQUE_IDS.SACRED_PROCESSION]: {
        id: TECHNIQUE_IDS.SACRED_PROCESSION,
        name: 'Sacred Procession',
        domain: DOMAIN_TYPES.GOTHAM,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: 'pawn' },
            { dr: -1, dc: 0, type: 'pawn' },
            { dr: -1, dc: 1, type: 'pawn' }
        ],
        blurb: 'Heal all allies. Inside the Sanctuary they gain post-Domain immunity.',
        demoBy: null
    },
    [TECHNIQUE_IDS.IMPERIAL_COMMAND]: {
        id: TECHNIQUE_IDS.IMPERIAL_COMMAND,
        name: 'Imperial Command',
        domain: DOMAIN_TYPES.ROYAL_DECREE,
        needs: ['ally'],
        formation: [
            { dr: -1, dc: -1, type: 'queen' },
            { dr: -1, dc: 1, type: 'queen' }
        ],
        blurb: 'One ally moves twice. Inside Royal Decree both moves use queen movement.',
        demoBy: null
    },
    [TECHNIQUE_IDS.KINGS_WRATH]: {
        id: TECHNIQUE_IDS.KINGS_WRATH,
        name: "King's Wrath",
        domain: DOMAIN_TYPES.ROYAL_DECREE,
        needs: ['king-move'],
        formation: [
            { dr: -1, dc: -1, type: 'knight' },
            { dr: -1, dc: 1, type: 'knight' },
            { dr: 1, dc: -1, type: 'rook' },
            { dr: 1, dc: 1, type: 'rook' }
        ],
        blurb: 'The king makes a free queen move. Inside the Decree, a knight leap follows.',
        demoBy: null
    },
    [TECHNIQUE_IDS.BLACK_STAR_COLLAPSE]: {
        id: TECHNIQUE_IDS.BLACK_STAR_COLLAPSE,
        name: 'Black Star Collapse',
        domain: DOMAIN_TYPES.SINGULARITY,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: 'bishop' },
            { dr: -1, dc: 1, type: 'bishop' },
            { dr: 1, dc: 0, type: 'queen' }
        ],
        blurb: 'Pull everything near the center inward. Inside Singularity, crushed enemies die.',
        demoBy: null
    },
    [TECHNIQUE_IDS.EVENT_COLLAPSE]: {
        id: TECHNIQUE_IDS.EVENT_COLLAPSE,
        name: 'Event Collapse',
        domain: DOMAIN_TYPES.SINGULARITY,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: SPECIAL_PIECE_TYPES.CANNON },
            { dr: -1, dc: 1, type: SPECIAL_PIECE_TYPES.CANNON }
        ],
        blurb: 'Both Cannons fire every valid line. Inside Singularity the shots curve to the center.',
        demoBy: null
    },
    [TECHNIQUE_IDS.MIRROR_BARRAGE]: {
        id: TECHNIQUE_IDS.MIRROR_BARRAGE,
        name: 'Mirror Barrage',
        domain: DOMAIN_TYPES.REFRACTED,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: 'rook' },
            { dr: -1, dc: 1, type: 'rook' }
        ],
        blurb: 'Rooks strike matching files through the mirrors. Inside Infinite Files, every mirror fires.',
        demoBy: null
    },
    [TECHNIQUE_IDS.PARADOX_STEP]: {
        id: TECHNIQUE_IDS.PARADOX_STEP,
        name: 'Paradox Step',
        domain: DOMAIN_TYPES.REFRACTED,
        needs: [],
        formation: [
            { dr: -1, dc: -1, type: SPECIAL_PIECE_TYPES.PORTAL_MAGE },
            { dr: -1, dc: 1, type: SPECIAL_PIECE_TYPES.PORTAL_MAGE }
        ],
        blurb: 'Swap with mirrored counterparts, or threaten from both boards inside Infinite Files.',
        demoBy: null
    },
    [TECHNIQUE_IDS.KINGS_LAST_HORIZON]: {
        id: TECHNIQUE_IDS.KINGS_LAST_HORIZON,
        name: "The King's Last Horizon",
        domain: null,
        universal: true,
        needs: ['line'],
        formation: [
            { dr: -1, dc: -1, type: 'rook' },
            { dr: -1, dc: 1, type: 'rook' },
            { dr: 1, dc: -1, type: 'queen' },
            { dr: 1, dc: 1, type: 'queen' }
        ],
        blurb: 'Signature ultimate: annihilate a row or file. The active Domain reshapes the beam.',
        demoBy: null
    }
});

export const ALL_TECHNIQUE_IDS = Object.freeze(Object.keys(TECHNIQUE_DEFS));

const pawnLike = type => type === 'pawn' || type === SPECIAL_PIECE_TYPES.SPEARMAN;

function matchesSlot(piece, slotType) {
    if (!piece) return false;
    if (slotType === 'pawn') return pawnLike(piece.type);
    return piece.type === slotType;
}

export function isKingOnEdge(state, kingPos) {
    if (!kingPos) return true;
    const { width, height } = state.topology;
    return kingPos.row <= 0 || kingPos.col <= 0
        || kingPos.row >= height - 1 || kingPos.col >= width - 1;
}

export function formationMatches(state, playerId, formation) {
    const king = findKing(state, playerId);
    if (!king || isKingOnEdge(state, king)) return false;
    return formation.every(slot => {
        const piece = getPiece(state, king.row + slot.dr, king.col + slot.dc);
        return piece?.ownerId === playerId && matchesSlot(piece, slot.type);
    });
}

export function unlockedFor(state, playerId) {
    const kit = state.techniqueKits?.[playerId];
    if (Array.isArray(kit)) return kit;
    return state.config?.options?.techniquesUnlocked || [];
}

export function listReadyTechniques(state, playerId) {
    if (!state.config?.options?.techniques) return [];
    if (state.gameOver || getPlayer(state, playerId)?.eliminated) return [];
    if (state.pendingPromotions.some(item => item.playerId === playerId)) return [];
    if (playerId !== state.currentPlayerId) return [];
    const unlocked = new Set(unlockedFor(state, playerId));
    return ALL_TECHNIQUE_IDS
        .map(id => TECHNIQUE_DEFS[id])
        .filter(def => unlocked.has(def.id) && formationMatches(state, playerId, def.formation));
}

export function canActivateTechnique(state, playerId, techniqueId) {
    return listReadyTechniques(state, playerId).some(def => def.id === techniqueId);
}

export function getStatusAt(state, row, col, kind = null) {
    const list = state.pieceStatuses || [];
    return list.filter(status => status.row === row && status.col === col
        && (!kind || status.kind === kind));
}

export function hasStatus(state, row, col, kind) {
    return getStatusAt(state, row, col, kind).length > 0;
}

export function addStatus(state, row, col, kind, turnsRemaining, meta = {}) {
    if (!state.pieceStatuses) state.pieceStatuses = [];
    state.pieceStatuses.push({ row, col, kind, turnsRemaining, meta });
}

function clearStatusAt(state, row, col, kind) {
    state.pieceStatuses = (state.pieceStatuses || [])
        .filter(status => !(status.row === row && status.col === col && status.kind === kind));
}

function moveStatuses(state, from, to) {
    (state.pieceStatuses || []).forEach(status => {
        if (status.row === from.row && status.col === from.col) {
            status.row = to.row;
            status.col = to.col;
        }
    });
}

function boardCenter(state) {
    return {
        row: Math.floor((state.topology.height - 1) / 2),
        col: Math.floor((state.topology.width - 1) / 2)
    };
}

function emptySquare(state, row, col) {
    return isPlayable(state.topology, row, col) && !getPiece(state, row, col);
}

/**
 * Removes a piece as part of a technique. Pass `from` whenever the kill has an
 * attacker on the board: Endless Boundary leashes those strikes to adjacent
 * squares exactly as it leashes ordinary captures. Effects with no attacker —
 * domain lines, collapses, the singularity — are the domain's own doing and
 * are not leashed. Returns true when the square actually changed.
 */
function destroyAt(state, row, col, events, { allowKing = false, from = null } = {}) {
    const piece = getPiece(state, row, col);
    if (!piece) return false;
    if (piece.type === 'king' && !allowKing) return false;
    if (from && fieldBoundaryActive(state) && chebyshev(from, { row, col }) !== 1) return false;
    if (piece.type === 'illusion-pawn') {
        state.board[row][col] = null;
        events.removed.push({ row, col, piece, illusion: true });
        return true;
    }
    if (piece.type === SPECIAL_PIECE_TYPES.GOLEM && !piece.cracked) {
        piece.cracked = true;
        events.cracked.push({ row, col, piece });
        return true;
    }
    state.board[row][col] = null;
    events.removed.push({ row, col, piece });
    clearStatusAt(state, row, col);
    return true;
}

function pushPiece(state, from, to, events) {
    const piece = getPiece(state, from.row, from.col);
    if (!piece || getPiece(state, to.row, to.col)) return false;
    if (!isPlayable(state.topology, to.row, to.col)) return false;
    state.board[to.row][to.col] = piece;
    state.board[from.row][from.col] = null;
    moveStatuses(state, from, to);
    events.moved.push({ from: { ...from }, to: { ...to }, piece });
    return true;
}

function placeIllusion(state, row, col, ownerId, color, forward) {
    if (!emptySquare(state, row, col)) return null;
    const illusion = {
        type: 'illusion-pawn',
        ownerId,
        teamId: getPlayer(state, ownerId)?.teamId || null,
        color,
        forward: forward ? [...forward] : [-1, 0],
        illusion: true,
        turnsRemaining: 1
    };
    state.board[row][col] = illusion;
    if (!state.illusionPawns) state.illusionPawns = [];
    state.illusionPawns.push({ row, col, ownerId, turnsRemaining: 1 });
    return illusion;
}

function promotionEdge(state, piece, row) {
    if (!pawnLike(piece.type)) return false;
    if (piece.forward?.[0] < 0) return row === 0;
    if (piece.forward?.[0] > 0) return row === state.topology.height - 1;
    return false;
}

function queuePromotion(state, row, col, playerId) {
    if (!state.pendingPromotions.some(item => item.row === row && item.col === col)) {
        state.pendingPromotions.push({ row, col, playerId });
    }
}

function insideDomain(state, def) {
    if (def.universal) return Boolean(state.activeDomain);
    return state.activeDomain?.type === def.domain;
}

function chebyshev(a, b) {
    return Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
}

function stepToward(from, to) {
    const dr = Math.sign(to.row - from.row);
    const dc = Math.sign(to.col - from.col);
    return { row: from.row + dr, col: from.col + dc };
}

function enemiesOf(state, playerId) {
    const list = [];
    for (let row = 0; row < state.topology.height; row += 1) {
        for (let col = 0; col < state.topology.width; col += 1) {
            const piece = getPiece(state, row, col);
            if (!piece || piece.illusion || piece.type === 'illusion-pawn') continue;
            if (areAllies(state, playerId, piece.ownerId)) continue;
            list.push({ row, col, piece });
        }
    }
    return list;
}

function alliesOf(state, playerId) {
    const list = [];
    for (let row = 0; row < state.topology.height; row += 1) {
        for (let col = 0; col < state.topology.width; col += 1) {
            const piece = getPiece(state, row, col);
            if (!piece || piece.illusion || piece.type === 'illusion-pawn') continue;
            if (piece.ownerId !== playerId) continue;
            list.push({ row, col, piece });
        }
    }
    return list;
}

function materialOf(piece) {
    return MATERIAL_VALUES[piece.type] ?? 1;
}

function bestBishopCapture(state, from, ownerId) {
    const rays = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    let best = null;
    for (const [dr, dc] of rays) {
        for (let dist = 1; dist < 16; dist += 1) {
            const row = from.row + dr * dist;
            const col = from.col + dc * dist;
            if (!isPlayable(state.topology, row, col)) break;
            const target = getPiece(state, row, col);
            if (!target) continue;
            if (areAllies(state, ownerId, target.ownerId) || target.type === 'illusion-pawn') break;
            const score = materialOf(target) + (target.type === 'king' ? 100 : 0);
            if (!best || score > best.score) best = { row, col, score, target };
            break;
        }
    }
    return best;
}

function fireCannonLine(state, from, ownerId, events, { towardCenter = false } = {}) {
    const center = boardCenter(state);
    const rays = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    for (const [dr, dc] of rays) {
        let jumped = false;
        for (let dist = 1; dist < 24; dist += 1) {
            const row = from.row + dr * dist;
            const col = from.col + dc * dist;
            if (!isPlayable(state.topology, row, col)) break;
            const target = getPiece(state, row, col);
            if (!jumped) {
                if (target) jumped = true;
                continue;
            }
            if (!target) {
                if (towardCenter) {
                    const next = stepToward({ row, col }, center);
                    if (next.row === row && next.col === col) continue;
                }
                continue;
            }
            if (!areAllies(state, ownerId, target.ownerId) && target.type !== 'illusion-pawn') {
                destroyAt(state, row, col, events, { from });
            }
            break;
        }
    }
    if (towardCenter) {
        // Also hit every enemy on the path from cannon toward center.
        let cursor = { ...from };
        for (let step = 0; step < 24; step += 1) {
            const next = stepToward(cursor, center);
            if (next.row === cursor.row && next.col === cursor.col) break;
            cursor = next;
            if (!isPlayable(state.topology, cursor.row, cursor.col)) break;
            const target = getPiece(state, cursor.row, cursor.col);
            if (target && !areAllies(state, ownerId, target.ownerId)) {
                destroyAt(state, cursor.row, cursor.col, events, { from });
            }
        }
    }
}

/* ------------------------------------------------------------------ */
/* Effect bodies                                                       */
/* ------------------------------------------------------------------ */

function effectMarch(state, playerId, empowered, events) {
    const steps = empowered ? 2 : 1;
    const movers = alliesOf(state, playerId).filter(entry => pawnLike(entry.piece.type));
    movers.sort((a, b) => {
        const af = a.piece.forward?.[0] || -1;
        return af < 0 ? a.row - b.row : b.row - a.row;
    });
    movers.forEach(entry => {
        let { row, col } = entry;
        const piece = getPiece(state, row, col);
        if (!piece || !pawnLike(piece.type)) return;
        const [dr, dc] = piece.forward || [-1, 0];
        const origin = { row, col };
        for (let step = 0; step < steps; step += 1) {
            const ahead = { row: row + dr, col: col + dc };
            if (!isPlayable(state.topology, ahead.row, ahead.col)) break;
            const blocker = getPiece(state, ahead.row, ahead.col);
            if (!blocker) {
                pushPiece(state, { row, col }, ahead, events);
                row = ahead.row;
                col = ahead.col;
                continue;
            }
            if (!areAllies(state, playerId, blocker.ownerId) && blocker.type !== 'illusion-pawn') {
                const behind = { row: ahead.row + dr, col: ahead.col + dc };
                if (emptySquare(state, behind.row, behind.col)) {
                    pushPiece(state, ahead, behind, events);
                    events.pushed.push({ from: ahead, to: behind, piece: blocker });
                }
            }
            break;
        }
        if (empowered && (row !== origin.row || col !== origin.col)) {
            placeIllusion(state, origin.row, origin.col, playerId, piece.color, piece.forward);
            events.illusions.push({ row: origin.row, col: origin.col });
        }
        const landed = getPiece(state, row, col);
        if (landed && promotionEdge(state, landed, row)) queuePromotion(state, row, col, playerId);
    });
}

function effectDragons(state, playerId, empowered, events, choices) {
    const dragons = alliesOf(state, playerId)
        .filter(entry => entry.piece.type === SPECIAL_PIECE_TYPES.DRAGON);
    dragons.forEach((entry, index) => {
        const from = { row: entry.row, col: entry.col };
        const hit = bestBishopCapture(state, from, playerId);
        if (hit && destroyAt(state, hit.row, hit.col, events, { from })) {
            events.strikes.push({ from, to: { row: hit.row, col: hit.col }, piece: entry.piece });
        }
        if (empowered) {
            const dest = choices?.dragonSquares?.[index]
                || pickSafeRelocation(state, playerId, from);
            if (dest && emptySquare(state, dest.row, dest.col)) {
                const piece = getPiece(state, from.row, from.col);
                if (piece) {
                    state.board[dest.row][dest.col] = piece;
                    state.board[from.row][from.col] = null;
                    moveStatuses(state, from, dest);
                    events.relocated.push({ from, to: dest, piece });
                }
            }
        }
    });
}

function pickSafeRelocation(state, playerId, from) {
    let best = null;
    for (let row = 0; row < state.topology.height; row += 1) {
        for (let col = 0; col < state.topology.width; col += 1) {
            if (!emptySquare(state, row, col)) continue;
            const dist = Math.abs(row - from.row) + Math.abs(col - from.col);
            if (!best || dist > best.dist) best = { row, col, dist };
        }
    }
    return best;
}

function effectEventHorizon(state, playerId, empowered, events) {
    const king = findKing(state, playerId);
    const assassins = alliesOf(state, playerId)
        .filter(entry => entry.piece.type === SPECIAL_PIECE_TYPES.ASSASSIN);
    // Temporary Endless Boundary leash: only Chebyshev-1 captures while it lasts.
    if (!state.fieldEffects) state.fieldEffects = [];
    state.fieldEffects = state.fieldEffects.filter(effect => effect.kind !== 'boundary-leash');
    state.fieldEffects.push({
        kind: 'boundary-leash',
        turnsRemaining: empowered ? 4 : 3,
        casterId: playerId
    });
    events.boundaryLeash = empowered ? 4 : 3;
    enemiesOf(state, playerId).forEach(entry => {
        if (!assassins.some(a => chebyshev(a, entry) <= 2)) return;
        addStatus(state, entry.row, entry.col, 'marked', empowered ? 2 : 1, {
            assassins: assassins.map(a => ({ row: a.row, col: a.col })),
            // Outside Domain: still cannot flee Assassins while Marked.
            leash: true
        });
        events.marked.push({ row: entry.row, col: entry.col });
    });
    events.king = king;
}

function effectGravityWell(state, playerId, empowered, events) {
    const king = findKing(state, playerId);
    if (!king) return;
    enemiesOf(state, playerId).forEach(entry => {
        if (chebyshev(entry, king) !== 1) return;
        const next = stepToward(entry, king);
        if (next.row === entry.row && next.col === entry.col) return;
        if (emptySquare(state, next.row, next.col)) {
            pushPiece(state, entry, next, events);
            if (empowered) {
                addStatus(state, next.row, next.col, 'stunned', 1);
                addStatus(state, next.row, next.col, 'no-special-moves', 99);
                events.stunned.push({ row: next.row, col: next.col });
            }
        }
    });
}

function effectJudgmentBell(state, playerId, empowered, events, choices) {
    const picks = (choices?.targets || []).slice(0, 3);
    const fallback = enemiesOf(state, playerId)
        .sort((a, b) => materialOf(b.piece) - materialOf(a.piece))
        .slice(0, 3);
    const targets = picks.length ? picks : fallback;
    targets.forEach(target => {
        const row = target.row;
        const col = target.col;
        if (!getPiece(state, row, col)) return;
        if (empowered) {
            addStatus(state, row, col, 'immobilized', 2);
            events.immobilized.push({ row, col });
        } else {
            addStatus(state, row, col, 'no-capture', 2);
            events.bound.push({ row, col });
        }
    });
}

function effectSacredProcession(state, playerId, empowered, events) {
    alliesOf(state, playerId).forEach(entry => {
        if (entry.piece.type === SPECIAL_PIECE_TYPES.GOLEM && entry.piece.cracked) {
            entry.piece.cracked = false;
            events.healed.push({ row: entry.row, col: entry.col, kind: 'golem' });
        }
    });
    state.phoenixRespawns = (state.phoenixRespawns || []).map(entry => {
        if (entry.ownerId !== playerId) return entry;
        events.healed.push({ kind: 'phoenix', ownerId: playerId });
        return { ...entry, turnsRemaining: 0 };
    });
    // Immediate phoenix return pass will happen on next finishTurn tick; force now:
    state.phoenixRespawns.forEach(entry => {
        if (entry.ownerId === playerId) entry.turnsRemaining = 0;
    });
    if (empowered) {
        if (!state.playerFlags) state.playerFlags = {};
        state.playerFlags[playerId] = {
            ...(state.playerFlags[playerId] || {}),
            postSanctuaryImmune: true
        };
        events.blessed = true;
    }
}

function fieldBoundaryActive(state) {
    if (state.activeDomain?.type === DOMAIN_TYPES.BOUNDARY) return true;
    return (state.fieldEffects || []).some(effect =>
        effect.kind === 'boundary-leash' && effect.turnsRemaining > 0);
}

function techniqueCaptureOk(state, from, to, target) {
    if (!target || target.type === 'illusion-pawn') return false;
    if (fieldBoundaryActive(state) && chebyshev(from, to) !== 1) return false;
    return true;
}

function rayMoves(state, row, col, playerId, directions, max = Infinity) {
    const moves = [];
    const from = { row, col };
    for (const [dr, dc] of directions) {
        for (let distance = 1; distance <= max; distance += 1) {
            const r = row + dr * distance;
            const c = col + dc * distance;
            if (!isPlayable(state.topology, r, c)) break;
            const target = getPiece(state, r, c);
            if (!target) {
                moves.push({ row: r, col: c });
                continue;
            }
            if (!areAllies(state, playerId, target.ownerId)
                && techniqueCaptureOk(state, from, { row: r, col: c }, target)) {
                moves.push({ row: r, col: c });
            }
            break;
        }
    }
    return moves;
}

function stepMoves(state, row, col, playerId, deltas) {
    const moves = [];
    const from = { row, col };
    for (const [dr, dc] of deltas) {
        const r = row + dr;
        const c = col + dc;
        if (!isPlayable(state.topology, r, c)) continue;
        const target = getPiece(state, r, c);
        if (!target) {
            moves.push({ row: r, col: c });
            continue;
        }
        if (!areAllies(state, playerId, target.ownerId)
            && techniqueCaptureOk(state, from, { row: r, col: c }, target)) {
            moves.push({ row: r, col: c });
        }
    }
    return moves;
}

function freeMovesFor(state, row, col, playerId, { asQueen = false } = {}) {
    const piece = getPiece(state, row, col);
    if (!piece) return [];
    const queenRays = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
    if (asQueen || piece.type === 'queen') return rayMoves(state, row, col, playerId, queenRays);
    if (piece.type === 'rook') return rayMoves(state, row, col, playerId, [[-1, 0], [1, 0], [0, -1], [0, 1]]);
    if (piece.type === 'bishop') return rayMoves(state, row, col, playerId, [[-1, -1], [-1, 1], [1, -1], [1, 1]]);
    if (piece.type === 'knight' || piece.type === SPECIAL_PIECE_TYPES.PHOENIX) {
        return stepMoves(state, row, col, playerId, [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]);
    }
    if (pawnLike(piece.type)) {
        const [dr, dc] = piece.forward || [-1, 0];
        const moves = [];
        if (emptySquare(state, row + dr, col + dc)) moves.push({ row: row + dr, col: col + dc });
        [[dr, dc - 1], [dr, dc + 1]].forEach(([rOff, cOff]) => {
            const target = getPiece(state, row + rOff, col + cOff);
            if (target && !areAllies(state, playerId, target.ownerId)) {
                moves.push({ row: row + rOff, col: col + cOff });
            }
        });
        return moves;
    }
    return stepMoves(state, row, col, playerId, queenRays);
}

function effectImperialCommand(state, playerId, empowered, events, choices) {
    let ally = choices?.ally;
    if (!ally) {
        const candidates = alliesOf(state, playerId).filter(entry => entry.piece.type !== 'king');
        ally = candidates.sort((a, b) => materialOf(b.piece) - materialOf(a.piece))[0];
    }
    if (!ally) return;
    let pos = { row: ally.row, col: ally.col };
    for (let i = 0; i < 2; i += 1) {
        const piece = getPiece(state, pos.row, pos.col);
        if (!piece) break;
        const moves = freeMovesFor(state, pos.row, pos.col, playerId, { asQueen: empowered });
        if (!moves.length) break;
        const capture = moves.find(move => {
            const target = getPiece(state, move.row, move.col);
            return target && !areAllies(state, playerId, target.ownerId);
        });
        const pick = capture || moves[0];
        const target = getPiece(state, pick.row, pick.col);
        if (target) destroyAt(state, pick.row, pick.col, events, { from: pos });
        pushPiece(state, pos, pick, events);
        pos = { row: pick.row, col: pick.col };
        events.commands.push({ to: pos, step: i + 1 });
    }
}

function effectKingsWrath(state, playerId, empowered, events, choices) {
    const king = findKing(state, playerId);
    if (!king) return;
    const move = choices?.kingMove || pickQueenStrike(state, king, playerId);
    if (move) {
        const target = getPiece(state, move.row, move.col);
        if (target) destroyAt(state, move.row, move.col, events, { from: king });
        pushPiece(state, king, move, events);
        events.wrath.push({ from: king, to: move });
    }
    if (empowered) {
        const here = findKing(state, playerId);
        if (!here) return;
        const leap = choices?.knightLeap || pickKnightLeap(state, here, playerId);
        if (leap) {
            const target = getPiece(state, leap.row, leap.col);
            if (target) destroyAt(state, leap.row, leap.col, events, { from: here });
            pushPiece(state, here, leap, events);
            events.wrath.push({ from: here, to: leap, knight: true });
        }
    }
}

function pickQueenStrike(state, from, playerId) {
    const rays = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
    let best = null;
    for (const [dr, dc] of rays) {
        for (let dist = 1; dist < 16; dist += 1) {
            const row = from.row + dr * dist;
            const col = from.col + dc * dist;
            if (!isPlayable(state.topology, row, col)) break;
            const target = getPiece(state, row, col);
            if (!target) {
                if (!best) best = { row, col, score: 0 };
                continue;
            }
            if (areAllies(state, playerId, target.ownerId)) break;
            // Under Endless Boundary the king may only strike what it stands beside.
            if (fieldBoundaryActive(state) && dist !== 1) break;
            const score = materialOf(target) + 10;
            if (!best || score > best.score) best = { row, col, score };
            break;
        }
    }
    return best;
}

function pickKnightLeap(state, from, playerId) {
    const jumps = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
    let best = null;
    for (const [dr, dc] of jumps) {
        const row = from.row + dr;
        const col = from.col + dc;
        if (!isPlayable(state.topology, row, col)) continue;
        const target = getPiece(state, row, col);
        if (target && areAllies(state, playerId, target.ownerId)) continue;
        // A leap is never adjacent, so the leash forbids landing on a capture.
        if (target && fieldBoundaryActive(state)) continue;
        const score = target ? materialOf(target) + 5 : 1;
        if (!best || score > best.score) best = { row, col, score };
    }
    return best;
}

function effectBlackStar(state, playerId, empowered, events) {
    const center = boardCenter(state);
    const near = [];
    for (let row = 0; row < state.topology.height; row += 1) {
        for (let col = 0; col < state.topology.width; col += 1) {
            const piece = getPiece(state, row, col);
            if (!piece || piece.type === 'illusion-pawn') continue;
            if (chebyshev({ row, col }, center) <= 2 && chebyshev({ row, col }, center) > 0) {
                near.push({ row, col, piece });
            }
        }
    }
    near.sort((a, b) => chebyshev(a, center) - chebyshev(b, center));
    near.forEach(entry => {
        const next = stepToward(entry, center);
        if (emptySquare(state, next.row, next.col)) {
            pushPiece(state, entry, next, events);
        }
    });
    if (empowered) {
        const cluster = [];
        for (let row = center.row - 1; row <= center.row + 1; row += 1) {
            for (let col = center.col - 1; col <= center.col + 1; col += 1) {
                const piece = getPiece(state, row, col);
                if (piece && !areAllies(state, playerId, piece.ownerId) && piece.type !== 'king') {
                    cluster.push({ row, col });
                }
            }
        }
        if (cluster.length >= 2) {
            cluster.forEach(cell => destroyAt(state, cell.row, cell.col, events));
        }
    }
}

function effectEventCollapse(state, playerId, empowered, events) {
    alliesOf(state, playerId)
        .filter(entry => entry.piece.type === SPECIAL_PIECE_TYPES.CANNON)
        .forEach(entry => fireCannonLine(state, entry, playerId, events, { towardCenter: empowered }));
}

function effectMirrorBarrage(state, playerId, empowered, events) {
    const rooks = alliesOf(state, playerId).filter(entry => entry.piece.type === 'rook');
    const passes = empowered ? 2 : 1;
    for (let pass = 0; pass < passes; pass += 1) {
        rooks.forEach(rook => {
            for (let row = 0; row < state.topology.height; row += 1) {
                const target = getPiece(state, row, rook.col);
                if (target && !areAllies(state, playerId, target.ownerId) && target.type !== 'king'
                    && destroyAt(state, row, rook.col, events, { from: rook })) {
                    events.beams.push({ file: rook.col, row, pass });
                }
            }
        });
    }
}

function effectParadoxStep(state, playerId, empowered, events) {
    if (state.activeDomain?.type === DOMAIN_TYPES.REFRACTED || empowered) {
        alliesOf(state, playerId).forEach(entry => {
            addStatus(state, entry.row, entry.col, 'dual-threat', 1);
            events.echoes.push({ row: entry.row, col: entry.col });
        });
    } else {
        alliesOf(state, playerId).slice(0, 4).forEach(entry => {
            addStatus(state, entry.row, entry.col, 'dual-threat', 1);
            events.echoes.push({ row: entry.row, col: entry.col });
        });
    }
}

function effectLastHorizon(state, playerId, empowered, events, choices) {
    const king = findKing(state, playerId);
    if (!king) return;
    const line = choices?.line || { axis: 'row', index: king.row };
    const domain = state.activeDomain?.type;
    const cells = [];
    if (line.axis === 'row') {
        for (let col = 0; col < state.topology.width; col += 1) cells.push({ row: line.index, col });
    } else {
        for (let row = 0; row < state.topology.height; row += 1) cells.push({ row, col: line.index });
    }

    if (empowered && domain === DOMAIN_TYPES.BOUNDARY) {
        cells.forEach(cell => {
            for (let dr = -1; dr <= 1; dr += 1) {
                for (let dc = -1; dc <= 1; dc += 1) {
                    const row = cell.row + dr;
                    const col = cell.col + dc;
                    if (!isPlayable(state.topology, row, col)) continue;
                    const piece = getPiece(state, row, col);
                    if (piece && !areAllies(state, playerId, piece.ownerId) && piece.type !== 'king') {
                        destroyAt(state, row, col, events);
                    }
                }
            }
        });
    } else if (empowered && domain === DOMAIN_TYPES.GOTHAM) {
        cells.forEach(cell => {
            const piece = getPiece(state, cell.row, cell.col);
            if (!piece || areAllies(state, playerId, piece.ownerId) || piece.type === 'king') return;
            if (!state.banished) state.banished = [];
            state.banished.push({
                piece: { ...piece },
                row: cell.row,
                col: cell.col,
                returnIn: 3,
                ownerId: piece.ownerId
            });
            state.board[cell.row][cell.col] = null;
            events.banished.push({ row: cell.row, col: cell.col, piece });
        });
    } else {
        cells.forEach(cell => {
            const piece = getPiece(state, cell.row, cell.col);
            if (!piece || areAllies(state, playerId, piece.ownerId) || piece.type === 'king') return;
            destroyAt(state, cell.row, cell.col, events);
        });
        if (empowered && domain === DOMAIN_TYPES.BATTLEFIELD) {
            // Wrap echo: destroy the opposite edge cell on the same line.
            if (line.axis === 'row') {
                destroyAt(state, line.index, 0, events);
                destroyAt(state, line.index, state.topology.width - 1, events);
            } else {
                destroyAt(state, 0, line.index, events);
                destroyAt(state, state.topology.height - 1, line.index, events);
            }
        }
        if (empowered && domain === DOMAIN_TYPES.SINGULARITY) {
            const center = boardCenter(state);
            enemiesOf(state, playerId).forEach(entry => {
                if (chebyshev(entry, center) <= 2) {
                    const next = stepToward(entry, center);
                    if (emptySquare(state, next.row, next.col)) pushPiece(state, entry, next, events);
                }
            });
        }
        if (empowered && domain === DOMAIN_TYPES.ROYAL_DECREE) {
            const end = line.axis === 'row'
                ? { row: line.index, col: state.topology.width - 1 - (king.col < state.topology.width / 2 ? 0 : state.topology.width - 1) }
                : { row: state.topology.height - 1 - (king.row < state.topology.height / 2 ? 0 : state.topology.height - 1), col: line.index };
            // Ride to the far empty cell on the line.
            let dest = null;
            if (line.axis === 'row') {
                const cols = king.col < state.topology.width / 2
                    ? [...Array(state.topology.width).keys()].reverse()
                    : [...Array(state.topology.width).keys()];
                for (const col of cols) {
                    if (emptySquare(state, line.index, col) || (king.row === line.index && king.col === col)) {
                        dest = { row: line.index, col };
                        break;
                    }
                }
            } else {
                const rows = king.row < state.topology.height / 2
                    ? [...Array(state.topology.height).keys()].reverse()
                    : [...Array(state.topology.height).keys()];
                for (const row of rows) {
                    if (emptySquare(state, row, line.index) || (king.row === row && king.col === line.index)) {
                        dest = { row, col: line.index };
                        break;
                    }
                }
            }
            if (dest && (dest.row !== king.row || dest.col !== king.col)) {
                const here = findKing(state, playerId);
                if (here && emptySquare(state, dest.row, dest.col)) {
                    pushPiece(state, here, dest, events);
                    events.ridden = dest;
                }
            }
        }
        if (empowered && domain === DOMAIN_TYPES.REFRACTED) {
            // Second pass echo on adjacent parallel line.
            const echo = { ...line, index: line.index + (line.index > 0 ? -1 : 1) };
            const echoCells = [];
            if (echo.axis === 'row') {
                for (let col = 0; col < state.topology.width; col += 1) {
                    echoCells.push({ row: echo.index, col });
                }
            } else {
                for (let row = 0; row < state.topology.height; row += 1) {
                    echoCells.push({ row, col: echo.index });
                }
            }
            echoCells.forEach(cell => {
                const piece = getPiece(state, cell.row, cell.col);
                if (piece && !areAllies(state, playerId, piece.ownerId) && piece.type !== 'king') {
                    destroyAt(state, cell.row, cell.col, events);
                }
            });
        }
    }
    events.line = line;
    events.domain = domain;
}

const EFFECTORS = {
    [TECHNIQUE_IDS.MARCH_ENDLESS_LEGION]: effectMarch,
    [TECHNIQUE_IDS.DRAGONS_HORIZON]: effectDragons,
    [TECHNIQUE_IDS.EVENT_HORIZON]: effectEventHorizon,
    [TECHNIQUE_IDS.GRAVITY_WELL]: effectGravityWell,
    [TECHNIQUE_IDS.JUDGMENT_BELL]: effectJudgmentBell,
    [TECHNIQUE_IDS.SACRED_PROCESSION]: effectSacredProcession,
    [TECHNIQUE_IDS.IMPERIAL_COMMAND]: effectImperialCommand,
    [TECHNIQUE_IDS.KINGS_WRATH]: effectKingsWrath,
    [TECHNIQUE_IDS.BLACK_STAR_COLLAPSE]: effectBlackStar,
    [TECHNIQUE_IDS.EVENT_COLLAPSE]: effectEventCollapse,
    [TECHNIQUE_IDS.MIRROR_BARRAGE]: effectMirrorBarrage,
    [TECHNIQUE_IDS.PARADOX_STEP]: effectParadoxStep,
    [TECHNIQUE_IDS.KINGS_LAST_HORIZON]: effectLastHorizon
};

export function activateTechnique(state, playerId, techniqueId, choices = {}) {
    const def = TECHNIQUE_DEFS[techniqueId];
    if (!def) return { ok: false, reason: 'unknown technique' };
    if (!canActivateTechnique(state, playerId, techniqueId)) {
        return { ok: false, reason: 'technique unavailable' };
    }
    const empowered = insideDomain(state, def);
    const events = {
        removed: [],
        cracked: [],
        moved: [],
        pushed: [],
        illusions: [],
        strikes: [],
        relocated: [],
        marked: [],
        stunned: [],
        immobilized: [],
        bound: [],
        healed: [],
        commands: [],
        wrath: [],
        beams: [],
        echoes: [],
        banished: [],
        blessed: false,
        empowered
    };
    EFFECTORS[techniqueId](state, playerId, empowered, events, choices);
    state.history.push({
        type: 'technique',
        techniqueId,
        actorId: playerId,
        empowered,
        choices
    });
    return {
        ok: true,
        actorId: playerId,
        techniqueId,
        name: def.name,
        empowered,
        domain: def.domain,
        events,
        pendingPromotions: state.pendingPromotions.slice()
    };
}

/** Tick illusions, statuses, and banished returns. Call from finishTurn. */
export function processTechniqueStatuses(state, actorId) {
    const expired = { illusions: [], statuses: [], returned: [] };

    // Illusion pawns fade at the end of any turn.
    for (let row = 0; row < state.topology.height; row += 1) {
        for (let col = 0; col < state.topology.width; col += 1) {
            const piece = getPiece(state, row, col);
            if (piece?.type !== 'illusion-pawn') continue;
            piece.turnsRemaining = (piece.turnsRemaining ?? 1) - 1;
            if (piece.turnsRemaining <= 0) {
                state.board[row][col] = null;
                expired.illusions.push({ row, col });
            }
        }
    }
    state.illusionPawns = (state.illusionPawns || []).filter(entry => {
        const piece = getPiece(state, entry.row, entry.col);
        return piece?.type === 'illusion-pawn';
    });

    state.pieceStatuses = (state.pieceStatuses || []).filter(status => {
        // Stun/immobilize/no-capture tick on the afflicted owner's turn skip —
        // tick globally each finishTurn for simplicity.
        status.turnsRemaining -= 1;
        if (status.turnsRemaining <= 0) {
            expired.statuses.push(status);
            return false;
        }
        return true;
    });

    state.fieldEffects = (state.fieldEffects || []).filter(effect => {
        effect.turnsRemaining -= 1;
        return effect.turnsRemaining > 0;
    });

    const stillBanished = [];
    (state.banished || []).forEach(entry => {
        entry.returnIn -= 1;
        if (entry.returnIn > 0) {
            stillBanished.push(entry);
            return;
        }
        let { row, col } = entry;
        if (getPiece(state, row, col)) {
            const found = findNearestEmpty(state, row, col);
            if (!found) {
                stillBanished.push({ ...entry, returnIn: 1 });
                return;
            }
            row = found.row;
            col = found.col;
        }
        state.board[row][col] = entry.piece;
        expired.returned.push({ row, col, piece: entry.piece });
    });
    state.banished = stillBanished;

    // Apply post-sanctuary immunity when domain just ended is handled elsewhere.
    return expired;
}

function findNearestEmpty(state, row, col) {
    for (let radius = 0; radius < 8; radius += 1) {
        for (let dr = -radius; dr <= radius; dr += 1) {
            for (let dc = -radius; dc <= radius; dc += 1) {
                if (Math.max(Math.abs(dr), Math.abs(dc)) !== radius) continue;
                if (emptySquare(state, row + dr, col + dc)) {
                    return { row: row + dr, col: col + dc };
                }
            }
        }
    }
    return null;
}

/** Legal-move filters for technique statuses. */
export function techniqueMoveFilter(state, from, move, piece) {
    if (hasStatus(state, from.row, from.col, 'immobilized')) return false;
    if (hasStatus(state, from.row, from.col, 'stunned')) return false;
    if (hasStatus(state, from.row, from.col, 'marked')) {
        const mark = getStatusAt(state, from.row, from.col, 'marked')[0];
        if (mark?.meta?.leash && Array.isArray(mark.meta.assassins)) {
            const current = Math.min(...mark.meta.assassins.map(a => chebyshev(from, a)));
            const next = Math.min(...mark.meta.assassins.map(a => chebyshev(move, a)));
            if (next > current) return false;
        }
    }
    const target = getPiece(state, move.row, move.col);
    if (target && hasStatus(state, from.row, from.col, 'no-capture')) {
        if (!areAllies(state, piece.ownerId, target.ownerId)) return false;
    }
    if (hasStatus(state, from.row, from.col, 'no-special-moves')) {
        const special = Object.values(SPECIAL_PIECE_TYPES);
        if (special.includes(piece.type) && piece.type !== SPECIAL_PIECE_TYPES.GOLEM) {
            // Strip exotic leaps: only allow king-step ortho/diag distance 1.
            if (chebyshev(from, move) > 1) return false;
        }
    }
    return true;
}

export function captureIgnoresCheck(state, toRow, toCol) {
    return hasStatus(state, toRow, toCol, 'marked');
}

export function clearMarkedOnCapture(state, row, col) {
    clearStatusAt(state, row, col, 'marked');
}

export function techniqueLabel(id) {
    return TECHNIQUE_DEFS[id]?.name || id;
}
