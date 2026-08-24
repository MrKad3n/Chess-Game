import {
    DOMAIN_TYPES,
    FORMATS,
    MATERIAL_VALUES
} from './constants.js';
import { createMatchConfig } from './config.js';
import {
    buildTopology,
    expandTopology,
    isPlayable,
    restoreTopology
} from './topology.js';
import {
    SPECIAL_PIECE_TYPES,
    defaultArmyPlacements
} from './special-pieces.js';
import {
    captureIgnoresCheck,
    clearMarkedOnCapture,
    listReadyTechniques,
    processTechniqueStatuses,
    techniqueMoveFilter
} from './techniques.js';

const clone = value => JSON.parse(JSON.stringify(value));
const squareKey = (row, col) => `${row},${col}`;

export function createPiece({ ownerId, teamId = null, color, type, forward = null, ...extra }) {
    if (!ownerId || !type) throw new TypeError('pieces require ownerId and type');
    return { ownerId, teamId, color, type, ...(forward ? { forward: [...forward] } : {}), ...extra };
}

export const getPlayer = (state, playerId) =>
    state.players.find(player => player.id === playerId) || null;
export const getPiece = (state, row, col) => state.board[row]?.[col] || null;
export const activePlayers = state => state.players.filter(player => !player.eliminated);
export const piecesForPlayer = (state, playerId) => state.board
    .flat()
    .filter(piece => piece?.ownerId === playerId);
export const areAllies = (state, firstId, secondId) => {
    if (firstId === secondId) return true;
    const first = getPlayer(state, firstId);
    const second = getPlayer(state, secondId);
    return Boolean(first?.teamId && first.teamId === second?.teamId);
};

export function materialScore(state, playerId) {
    return piecesForPlayer(state, playerId)
        .reduce((total, piece) => total + (MATERIAL_VALUES[piece.type] || 0), 0);
}

function emptyBoard(topology) {
    return Array.from({ length: topology.height }, () => Array(topology.width).fill(null));
}

function place(state, row, col, player, type, forward, extra = {}) {
    if (!isPlayable(state.topology, row, col)) return;
    state.board[row][col] = createPiece({
        ownerId: player.id,
        teamId: player.teamId,
        color: player.color,
        type,
        forward,
        ...extra
    });
}

function snakeDeploymentSquares(pawnSquares, forward, length = 10) {
    // Classic snake shape: head in front of the king, left along the pawn rank,
    // then one rank forward and right across that rank.
    const center = Math.floor(pawnSquares.length / 2);
    const [dr, dc] = forward;
    const squares = [];
    for (let index = center; index >= 0 && squares.length < Math.min(4, length); index--) {
        squares.push(pawnSquares[index]);
    }
    const turnIndex = Math.max(0, center - 3);
    for (let index = turnIndex; index < pawnSquares.length && squares.length < length; index++) {
        squares.push({
            row: pawnSquares[index].row + dr,
            col: pawnSquares[index].col + dc
        });
    }
    return squares.slice(0, length);
}

function placeArmy(state, player, backSquares, pawnSquares, forward) {
    if (player.snake) {
        const kingSquare = backSquares[4];
        place(state, kingSquare.row, kingSquare.col, player, 'king', forward);
        const snakeId = `snake:${player.id}`;
        snakeDeploymentSquares(pawnSquares, forward).forEach((square, segmentIndex) => {
            if (!isPlayable(state.topology, square.row, square.col)) return;
            place(state, square.row, square.col, player, 'snake', forward, { snakeId, segmentIndex });
        });
        return;
    }

    const deployments = (state.config.options.specialPieces && player.army?.length)
        ? player.army
        : defaultArmyPlacements(backSquares, pawnSquares);

    for (const entry of deployments) {
        if (!entry?.type || entry.type === 'empty') continue;
        const extras = entry.type === SPECIAL_PIECE_TYPES.GOLEM ? { cracked: false } : {};
        if (entry.type === 'pawn' || entry.type === SPECIAL_PIECE_TYPES.SPEARMAN) {
            place(state, entry.row, entry.col, player, entry.type, forward, extras);
        } else {
            place(state, entry.row, entry.col, player, entry.type, forward, extras);
        }
    }

    const kingEntry = deployments.find(entry => entry?.type === 'king');
    if (kingEntry && !player.snake) {
        const sortedBack = [...backSquares].sort((a, b) =>
            (a.row - b.row) || (a.col - b.col));
        // Castling only for classic rectangular back-rank layouts with a king on home.
        if (sortedBack.length === 8
            && kingEntry.row === backSquares[4].row
            && kingEntry.col === backSquares[4].col
            && deployments.some(entry => entry.type === 'rook'
                && entry.row === backSquares[0].row && entry.col === backSquares[0].col)
            && deployments.some(entry => entry.type === 'rook'
                && entry.row === backSquares[7].row && entry.col === backSquares[7].col)) {
            state.castlingRights[player.id] = {
                kingside: true,
                queenside: true,
                kingHome: { ...backSquares[4] },
                kingsideRook: { ...backSquares[7] },
                queensideRook: { ...backSquares[0] },
                axis: {
                    row: backSquares[5].row - backSquares[4].row,
                    col: backSquares[5].col - backSquares[4].col
                }
            };
        }
    }
}

function ffaLayouts() {
    return [
        {
            forward: [-1, 0],
            back: Array.from({ length: 8 }, (_, index) => ({ row: 11, col: index + 2 })),
            pawns: Array.from({ length: 8 }, (_, index) => ({ row: 10, col: index + 2 }))
        },
        {
            forward: [1, 0],
            back: Array.from({ length: 8 }, (_, index) => ({ row: 0, col: index + 2 })),
            pawns: Array.from({ length: 8 }, (_, index) => ({ row: 1, col: index + 2 }))
        },
        {
            forward: [0, 1],
            back: Array.from({ length: 8 }, (_, index) => ({ row: 9 - index, col: 0 })),
            pawns: Array.from({ length: 8 }, (_, index) => ({ row: 9 - index, col: 1 }))
        },
        {
            forward: [0, -1],
            back: Array.from({ length: 8 }, (_, index) => ({ row: index + 2, col: 11 })),
            pawns: Array.from({ length: 8 }, (_, index) => ({ row: index + 2, col: 10 }))
        }
    ];
}

export function getPlayerDeploymentZones(config, playerId) {
    const normalized = config?.version === 1 && config?.players
        ? config
        : createMatchConfig(config);
    const playerIndex = normalized.players.findIndex(player => player.id === playerId);
    if (playerIndex < 0) return null;
    if (normalized.format === FORMATS.STANDARD) {
        const columns = Array.from({ length: 8 }, (_, col) => col);
        return playerIndex === 0
            ? {
                forward: [-1, 0],
                backSquares: columns.map(col => ({ row: 7, col })),
                pawnSquares: columns.map(col => ({ row: 6, col }))
            }
            : {
                forward: [1, 0],
                backSquares: columns.map(col => ({ row: 0, col })),
                pawnSquares: columns.map(col => ({ row: 1, col }))
            };
    }
    if (normalized.format === FORMATS.FFA) {
        const layout = ffaLayouts()[playerIndex];
        return {
            forward: layout.forward,
            backSquares: layout.back,
            pawnSquares: layout.pawns
        };
    }
    const topology = buildTopology(normalized);
    const team = normalized.teams.find(item => item.playerIds.includes(playerId));
    const teamIndex = normalized.teams.findIndex(item => item.id === team.id);
    const lane = topology.lanes[team.id][playerId];
    const columns = Array.from({ length: 8 }, (_, index) => lane * 8 + index);
    const bottom = teamIndex === 0;
    return {
        forward: [bottom ? -1 : 1, 0],
        backSquares: columns.map(col => ({ row: bottom ? 7 : 0, col })),
        pawnSquares: columns.map(col => ({ row: bottom ? 6 : 1, col }))
    };
}

function setupStandard(state) {
    const [white, black] = state.players;
    for (const player of [white, black]) {
        const zone = getPlayerDeploymentZones(state.config, player.id);
        placeArmy(state, player, zone.backSquares, zone.pawnSquares, zone.forward);
    }
}

function setupFfa(state) {
    state.players.forEach(player => {
        const zone = getPlayerDeploymentZones(state.config, player.id);
        placeArmy(state, player, zone.backSquares, zone.pawnSquares, zone.forward);
    });
}

function setupTeams(state) {
    for (const player of state.players) {
        const zone = getPlayerDeploymentZones(state.config, player.id);
        placeArmy(state, player, zone.backSquares, zone.pawnSquares, zone.forward);
    }
}

export function createMatchState(configOrOptions = {}) {
    const config = configOrOptions?.version === 1 && configOrOptions?.players
        ? clone(configOrOptions)
        : createMatchConfig(configOrOptions);
    const topology = buildTopology(config);
    const players = config.players.map(player => ({ ...clone(player), eliminated: false }));
    const state = {
        version: 1,
        config,
        topology,
        board: emptyBoard(topology),
        players,
        currentPlayerId: players[0].id,
        turnNumber: 1,
        teamTurn: null,
        castlingRights: {},
        domains: Object.fromEntries(players.map(player => [
            player.id,
            { type: player.domain, used: false }
        ])),
        activeDomain: null,
        clashWindow: null,
        singularity: null,
        phoenixRespawns: [],
        pendingPromotions: [],
        gameOver: null,
        history: [],
        // Formation techniques: statuses, illusions, banished pieces, per-seat kits.
        pieceStatuses: [],
        illusionPawns: [],
        banished: [],
        fieldEffects: [],
        techniqueKits: {},
        playerFlags: {}
    };
    if (config.format === FORMATS.STANDARD) setupStandard(state);
    else if (config.format === FORMATS.FFA) setupFfa(state);
    else setupTeams(state);
    if (config.format === FORMATS.TEAMS) {
        state.teamTurn = {
            nextTeamId: config.teams[1].id,
            rosterCursors: {
                [config.teams[0].id]: 1 % config.teams[0].playerIds.length,
                [config.teams[1].id]: 0
            }
        };
    }
    return state;
}

function playableTarget(state, row, col) {
    if (row < 0 || row >= state.topology.height) return null;
    let targetCol = col;
    if (state.activeDomain?.type === DOMAIN_TYPES.REFRACTED) {
        targetCol = ((col % state.topology.width) + state.topology.width) % state.topology.width;
    }
    return isPlayable(state.topology, row, targetCol) ? { row, col: targetCol } : null;
}

function boundaryLeashActive(state) {
    if (state.activeDomain?.type === DOMAIN_TYPES.BOUNDARY) return true;
    return (state.fieldEffects || []).some(effect =>
        effect.kind === 'boundary-leash' && effect.turnsRemaining > 0);
}

function captureAllowed(state, piece, target, from, to) {
    if (!target || areAllies(state, piece.ownerId, target.ownerId)) return false;
    // Snake bodies block squares but cannot be captured by any piece or snake.
    if (target.type === 'snake') return false;
    if (target.type === 'illusion-pawn') return false;
    if (state.pieceStatuses?.some(status =>
        status.kind === 'post-sanctuary-immune'
        && status.row === to.row && status.col === to.col)) return false;
    if (state.activeDomain?.type === DOMAIN_TYPES.GOTHAM) return false;
    // Endless Boundary Domain — and Event Horizon's temporary leash — only
    // allow adjacent (Chebyshev 1) captures. Knights cannot capture under it.
    if (boundaryLeashActive(state)) {
        return Math.max(Math.abs(to.row - from.row), Math.abs(to.col - from.col)) === 1;
    }
    return true;
}

function pawnStart(state, piece, row, col) {
    if (piece.forward[0] < 0) return row === state.topology.height - 2 - (state.topology.battlefield ? 2 : 0);
    if (piece.forward[0] > 0) return row === 1 + (state.topology.battlefield ? 2 : 0);
    if (piece.forward[1] > 0) return col === 1 + (state.topology.battlefield ? 2 : 0);
    return col === state.topology.width - 2 - (state.topology.battlefield ? 2 : 0);
}

function pushUnique(moves, seen, move) {
    const key = squareKey(move.row, move.col);
    if (!seen.has(key)) {
        seen.add(key);
        moves.push(move);
    }
}

export function getPseudoMoves(state, row, col, { attacksOnly = false } = {}) {
    const piece = getPiece(state, row, col);
    if (!piece || piece.type === 'snake' || piece.type === 'illusion-pawn') return [];
    const moves = [];
    const seen = new Set();
    const addQuietOrCapture = (targetRow, targetCol, { capture = true, quiet = true, leap = false } = {}) => {
        const square = playableTarget(state, targetRow, targetCol);
        if (!square || (square.row === row && square.col === col)) return 'stop';
        const target = getPiece(state, square.row, square.col);
        if (!target) {
            if (quiet) pushUnique(moves, seen, square);
            return leap ? 'continue' : 'continue';
        }
        if (capture && captureAllowed(state, piece, target, { row, col }, square)) {
            pushUnique(moves, seen, { ...square, crackGolem: target.type === SPECIAL_PIECE_TYPES.GOLEM && !target.cracked });
        }
        return 'stop';
    };
    const addLeap = (targetRow, targetCol, { captureOnly = false, quietOnly = false } = {}) => {
        const square = playableTarget(state, targetRow, targetCol);
        if (!square || (square.row === row && square.col === col)) return;
        const target = getPiece(state, square.row, square.col);
        if (!target) {
            if (!captureOnly) pushUnique(moves, seen, square);
            return;
        }
        if (!quietOnly && captureAllowed(state, piece, target, { row, col }, square)) {
            pushUnique(moves, seen, {
                ...square,
                crackGolem: target.type === SPECIAL_PIECE_TYPES.GOLEM && !target.cracked
            });
        }
    };
    const addRay = (directions, { max = Infinity, capture = true, quiet = true } = {}) => {
        for (const [dr, dc] of directions) {
            for (let distance = 1; distance <= max; distance++) {
                const result = addQuietOrCapture(row + dr * distance, col + dc * distance, { capture, quiet });
                if (result === 'stop') break;
            }
        }
    };

    const kingSteps = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const knightJumps = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
    const phoenixJumps = [[3, 1], [3, -1], [-3, 1], [-3, -1], [1, 3], [1, -3], [-1, 3], [-1, -3]];
    const rookRays = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    const bishopRays = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    const queenRays = [...rookRays, ...bishopRays];

    // Spearman: only ever goes straight ahead — quiet 1–2 every turn, captures
    // only on the forward file (never the pawn's diagonal bite).
    if (piece.type === SPECIAL_PIECE_TYPES.SPEARMAN) {
        const [dr, dc] = piece.forward || [-1, 0];
        for (const distance of [1, 2]) {
            const square = playableTarget(state, row + dr * distance, col + dc * distance);
            if (!square) break;
            const target = getPiece(state, square.row, square.col);
            if (!target) {
                if (!attacksOnly) pushUnique(moves, seen, square);
                continue;
            }
            if (attacksOnly) {
                pushUnique(moves, seen, square);
            } else if (captureAllowed(state, piece, target, { row, col }, square)) {
                pushUnique(moves, seen, {
                    ...square,
                    crackGolem: target.type === SPECIAL_PIECE_TYPES.GOLEM && !target.cracked
                });
            }
            break;
        }
        return moves;
    }

    if (piece.type === 'pawn') {
        const [dr, dc] = piece.forward || [-1, 0];
        const left = [-dc, dr];
        for (const side of [-1, 1]) {
            const square = playableTarget(state, row + dr + left[0] * side, col + dc + left[1] * side);
            if (!square) continue;
            const target = getPiece(state, square.row, square.col);
            if (attacksOnly) {
                pushUnique(moves, seen, square);
            } else if (captureAllowed(state, piece, target, { row, col }, square)) {
                pushUnique(moves, seen, {
                    ...square,
                    crackGolem: target?.type === SPECIAL_PIECE_TYPES.GOLEM && !target.cracked
                });
            }
        }
        if (attacksOnly) return moves;
        const one = playableTarget(state, row + dr, col + dc);
        if (one && !getPiece(state, one.row, one.col)) {
            pushUnique(moves, seen, one);
            const two = playableTarget(state, row + dr * 2, col + dc * 2);
            if (pawnStart(state, piece, row, col) && two && !getPiece(state, two.row, two.col)) {
                pushUnique(moves, seen, two);
            }
        }
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.CANNON) {
        for (const [dr, dc] of rookRays) {
            let jumped = false;
            for (let distance = 1; distance <= Math.max(state.topology.height, state.topology.width); distance++) {
                const square = playableTarget(state, row + dr * distance, col + dc * distance);
                if (!square) break;
                const target = getPiece(state, square.row, square.col);
                if (!jumped) {
                    if (!target) {
                        if (!attacksOnly) pushUnique(moves, seen, square);
                        continue;
                    }
                    jumped = true;
                    continue;
                }
                if (!target) continue;
                if (attacksOnly || captureAllowed(state, piece, target, { row, col }, square)) {
                    pushUnique(moves, seen, {
                        ...square,
                        crackGolem: target.type === SPECIAL_PIECE_TYPES.GOLEM && !target.cracked
                    });
                }
                break;
            }
        }
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.ASSASSIN) {
        if (attacksOnly) {
            knightJumps.forEach(([dr, dc]) => addLeap(row + dr, col + dc, { captureOnly: true }));
            return moves;
        }
        kingSteps.forEach(([dr, dc]) => addLeap(row + dr, col + dc, { quietOnly: true }));
        knightJumps.forEach(([dr, dc]) => addLeap(row + dr, col + dc, { captureOnly: true }));
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.SENTINEL) {
        for (const [dr, dc] of kingSteps) {
            addLeap(row + dr * 2, col + dc * 2);
            if (!attacksOnly) addLeap(row + dr, col + dc);
        }
        const king = findKing(state, piece.ownerId);
        if (king && (king.row !== row || king.col !== col)) {
            const rowDelta = Math.sign(king.row - row);
            const colDelta = Math.sign(king.col - col);
            // Slide any distance toward the friendly king (orthogonal or diagonal ray).
            if (rowDelta === 0 || colDelta === 0 || Math.abs(king.row - row) === Math.abs(king.col - col)) {
                for (let distance = 1; distance <= Math.max(state.topology.height, state.topology.width); distance++) {
                    const targetRow = row + rowDelta * distance;
                    const targetCol = col + colDelta * distance;
                    if (targetRow === king.row && targetCol === king.col) {
                        addLeap(targetRow, targetCol, { quietOnly: true });
                        break;
                    }
                    const result = addQuietOrCapture(targetRow, targetCol, { capture: true, quiet: !attacksOnly });
                    if (result === 'stop') break;
                }
            }
        }
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.GOLEM) {
        kingSteps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.PORTAL_MAGE) {
        kingSteps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
        if (!attacksOnly) {
            for (let scanRow = 0; scanRow < state.topology.height; scanRow++) {
                for (let scanCol = 0; scanCol < state.topology.width; scanCol++) {
                    const ally = getPiece(state, scanRow, scanCol);
                    if (!ally || ally === piece) continue;
                    if (ally.ownerId !== piece.ownerId) continue;
                    if (ally.type === 'snake') continue;
                    pushUnique(moves, seen, { row: scanRow, col: scanCol, swap: true });
                }
            }
        }
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.PHOENIX) {
        phoenixJumps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.DRAGON) {
        addRay(bishopRays);
        knightJumps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
        return moves;
    }

    if (piece.type === SPECIAL_PIECE_TYPES.GRIFFIN) {
        kingSteps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
        knightJumps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
        return moves;
    }

    const royal = piece.type === 'king' && state.activeDomain?.type === DOMAIN_TYPES.ROYAL_DECREE;
    const activeRays = royal
        ? queenRays
        : piece.type === 'rook' ? rookRays
            : piece.type === 'bishop' ? bishopRays
                : piece.type === 'queen' ? queenRays
                    : null;
    if (activeRays) {
        addRay(activeRays);
        if (!royal) return moves;
    }
    const jumps = piece.type === 'knight' || royal ? knightJumps : kingSteps;
    jumps.forEach(([dr, dc]) => addLeap(row + dr, col + dc));
    return moves;
}

export function findKing(state, playerId) {
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if (piece?.ownerId === playerId && piece.type === 'king') return { row, col };
        }
    }
    return null;
}

function checksEnabled(state) {
    return state.activeDomain?.type !== DOMAIN_TYPES.GOTHAM;
}

export function isSquareUnderAttack(state, row, col, defenderId) {
    if (!checksEnabled(state)) return false;
    for (let fromRow = 0; fromRow < state.topology.height; fromRow++) {
        for (let fromCol = 0; fromCol < state.topology.width; fromCol++) {
            const piece = getPiece(state, fromRow, fromCol);
            if (!piece || areAllies(state, defenderId, piece.ownerId)) continue;
            if (boundaryLeashActive(state)
                && Math.max(Math.abs(row - fromRow), Math.abs(col - fromCol)) > 1) {
                continue;
            }
            if (piece.type === 'snake') {
                if (piece.segmentIndex === 0
                    && Math.abs(row - fromRow) + Math.abs(col - fromCol) === 1) return true;
                continue;
            }
            if (getPseudoMoves(state, fromRow, fromCol, { attacksOnly: true })
                .some(move => move.row === row && move.col === col)) return true;
        }
    }
    return false;
}

export function isInCheck(state, playerId) {
    const king = findKing(state, playerId);
    return Boolean(king && isSquareUnderAttack(state, king.row, king.col, playerId));
}

/** Enemy pieces currently attacking the given player's king. */
export function getCheckingPieces(state, playerId) {
    const king = findKing(state, playerId);
    if (!king || !checksEnabled(state)) return [];
    const checkers = [];
    for (let fromRow = 0; fromRow < state.topology.height; fromRow += 1) {
        for (let fromCol = 0; fromCol < state.topology.width; fromCol += 1) {
            const piece = getPiece(state, fromRow, fromCol);
            if (!piece || areAllies(state, playerId, piece.ownerId)) continue;
            if (boundaryLeashActive(state)
                && Math.max(Math.abs(king.row - fromRow), Math.abs(king.col - fromCol)) > 1) {
                continue;
            }
            if (piece.type === 'snake') {
                if (piece.segmentIndex === 0
                    && Math.abs(king.row - fromRow) + Math.abs(king.col - fromCol) === 1) {
                    checkers.push({ row: fromRow, col: fromCol });
                }
                continue;
            }
            if (getPseudoMoves(state, fromRow, fromCol, { attacksOnly: true })
                .some(move => move.row === king.row && move.col === king.col)) {
                checkers.push({ row: fromRow, col: fromCol });
            }
        }
    }
    return checkers;
}

function leavesKingInCheck(state, from, to, playerId) {
    const moving = getPiece(state, from.row, from.col);
    const target = getPiece(state, to.row, to.col);
    if (to.swap) {
        state.board[to.row][to.col] = moving;
        state.board[from.row][from.col] = target;
        const checked = isInCheck(state, playerId);
        state.board[from.row][from.col] = moving;
        state.board[to.row][to.col] = target;
        return checked;
    }
    if (to.crackGolem) {
        // Cracking does not move the attacker; king safety is unchanged.
        return isInCheck(state, playerId);
    }
    state.board[to.row][to.col] = moving;
    state.board[from.row][from.col] = null;
    const checked = isInCheck(state, playerId);
    state.board[from.row][from.col] = moving;
    state.board[to.row][to.col] = target;
    return checked;
}

function castleLeavesKingInCheck(state, from, destination, castle, playerId) {
    const king = getPiece(state, from.row, from.col);
    const rook = getPiece(state, castle.rookFrom.row, castle.rookFrom.col);
    const atDestination = getPiece(state, destination.row, destination.col);
    const atRookDestination = getPiece(state, castle.rookTo.row, castle.rookTo.col);
    state.board[from.row][from.col] = null;
    state.board[castle.rookFrom.row][castle.rookFrom.col] = null;
    state.board[destination.row][destination.col] = king;
    state.board[castle.rookTo.row][castle.rookTo.col] = rook;
    const checked = isInCheck(state, playerId);
    state.board[from.row][from.col] = king;
    state.board[castle.rookFrom.row][castle.rookFrom.col] = rook;
    state.board[destination.row][destination.col] = atDestination;
    state.board[castle.rookTo.row][castle.rookTo.col] = atRookDestination;
    return checked;
}

function castlingMoves(state, row, col, piece) {
    const rights = state.castlingRights[piece.ownerId];
    if (!rights || isInCheck(state, piece.ownerId)) return [];
    const shift = state.topology.battlefield ? 2 : 0;
    const kingHome = { row: rights.kingHome.row + shift, col: rights.kingHome.col + shift };
    if (row !== kingHome.row || col !== kingHome.col) return [];
    const result = [];
    for (const side of ['kingside', 'queenside']) {
        if (!rights[side]) continue;
        const rookBase = rights[`${side}Rook`];
        const rook = { row: rookBase.row + shift, col: rookBase.col + shift };
        const sign = side === 'kingside' ? 1 : -1;
        const direction = {
            row: rights.axis.row * sign,
            col: rights.axis.col * sign
        };
        const transit = { row: row + direction.row, col: col + direction.col };
        const destination = {
            row: row + direction.row * 2,
            col: col + direction.col * 2
        };
        let blocked = false;
        let cursor = { ...transit };
        for (let steps = 0; steps < 8 && (cursor.row !== rook.row || cursor.col !== rook.col); steps++) {
            if (!isPlayable(state.topology, cursor.row, cursor.col)
                || getPiece(state, cursor.row, cursor.col)) blocked = true;
            cursor = {
                row: cursor.row + direction.row,
                col: cursor.col + direction.col
            };
        }
        if (blocked || getPiece(state, rook.row, rook.col)?.type !== 'rook') continue;
        const castle = { side, rookFrom: rook, rookTo: transit };
        if (!isPlayable(state.topology, destination.row, destination.col)
            || leavesKingInCheck(state, { row, col }, transit, piece.ownerId)
            || castleLeavesKingInCheck(state, { row, col }, destination, castle, piece.ownerId)) continue;
        result.push({ ...destination, castle });
    }
    return result;
}

export function getLegalMoves(state, row, col) {
    const piece = getPiece(state, row, col);
    if (!piece || piece.type === 'snake' || piece.type === 'illusion-pawn'
        || getPlayer(state, piece.ownerId)?.eliminated) return [];
    const ordinary = getPseudoMoves(state, row, col)
        .filter(move => {
            if (!techniqueMoveFilter(state, { row, col }, move, piece)) return false;
            const target = getPiece(state, move.row, move.col);
            if (target?.type === 'illusion-pawn') return false;
            if (target && captureIgnoresCheck(state, move.row, move.col)) return true;
            return (target?.type === 'king' && !areAllies(state, piece.ownerId, target.ownerId))
                || !leavesKingInCheck(state, { row, col }, move, piece.ownerId);
        });
    return piece.type === 'king'
        ? [...castlingMoves(state, row, col, piece), ...ordinary]
        : ordinary;
}

export function getSnakeMoves(state, playerId = state.currentPlayerId) {
    const segments = [];
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if (piece?.ownerId === playerId && piece.type === 'snake') segments.push({ row, col, piece });
        }
    }
    const head = segments.find(segment => segment.piece.segmentIndex === 0);
    if (!head) return [];
    const tailIndex = Math.max(...segments.map(segment => segment.piece.segmentIndex));
    const moves = [];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const target = playableTarget(state, head.row + dr, head.col + dc);
        if (!target) continue;
        const occupant = getPiece(state, target.row, target.col);
        if (!occupant
            || (occupant.ownerId === playerId && occupant.type === 'snake' && occupant.segmentIndex === tailIndex)
            || captureAllowed(state, head.piece, occupant, head, target)) moves.push(target);
    }
    return moves.filter(move => {
        const target = getPiece(state, move.row, move.col);
        return target?.type === 'king'
            || !snakeMoveLeavesKingInCheck(state, playerId, move.row, move.col);
    });
}

function snakeMoveLeavesKingInCheck(state, playerId, toRow, toCol) {
    if (!checksEnabled(state)) return false;
    const segments = [];
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if (piece?.ownerId === playerId && piece.type === 'snake') segments.push({ row, col, piece });
        }
    }
    segments.sort((a, b) => a.piece.segmentIndex - b.piece.segmentIndex);
    const captured = getPiece(state, toRow, toCol);
    const oldPositions = segments.map(segment => ({ row: segment.row, col: segment.col }));
    segments.forEach(segment => { state.board[segment.row][segment.col] = null; });
    segments.forEach((segment, index) => {
        const position = index === 0 ? { row: toRow, col: toCol } : oldPositions[index - 1];
        state.board[position.row][position.col] = segment.piece;
    });
    const checked = isInCheck(state, playerId);
    const occupied = [{ row: toRow, col: toCol }, ...oldPositions];
    occupied.forEach(position => { state.board[position.row][position.col] = null; });
    segments.forEach((segment, index) => {
        state.board[oldPositions[index].row][oldPositions[index].col] = segment.piece;
    });
    if (captured && !(captured.ownerId === playerId && captured.type === 'snake')) {
        state.board[toRow][toCol] = captured;
    }
    return checked;
}

export function getLegalActions(state, playerId = state.currentPlayerId) {
    if (state.gameOver || playerId !== state.currentPlayerId
        || state.pendingPromotions.some(item => item.playerId === playerId)) return [];
    const actions = [];
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if (piece?.ownerId !== playerId || piece.type === 'snake') continue;
            for (const move of getLegalMoves(state, row, col)) {
                actions.push({ type: 'move', from: { row, col }, to: { row: move.row, col: move.col } });
            }
        }
    }
    for (const to of getSnakeMoves(state, playerId)) actions.push({ type: 'snake-move', to });
    if (canActivateDomain(state, playerId)) {
        actions.push({ type: 'activate-domain', domain: state.domains[playerId].type });
    }
    for (const technique of listReadyTechniques(state, playerId)) {
        actions.push({ type: 'activate-technique', techniqueId: technique.id });
    }
    return actions;
}

function promotionReached(state, piece, row, col) {
    if (piece.type !== 'pawn' && piece.type !== SPECIAL_PIECE_TYPES.SPEARMAN) return false;
    const [dr, dc] = piece.forward;
    const inset = state.topology.battlefield ? 2 : 0;
    if (dr < 0) return row === inset;
    if (dr > 0) return row === state.topology.height - 1 - inset;
    if (dc < 0) return col === inset;
    return col === state.topology.width - 1 - inset;
}

function queuePhoenixRespawn(state, piece) {
    if (piece?.type !== SPECIAL_PIECE_TYPES.PHOENIX) return;
    state.phoenixRespawns.push({
        ownerId: piece.ownerId,
        teamId: piece.teamId,
        color: piece.color,
        forward: piece.forward ? [...piece.forward] : null,
        turnsRemaining: 3
    });
}

function processPhoenixRespawns(state, actorId) {
    const events = [];
    state.phoenixRespawns = state.phoenixRespawns.filter(entry => {
        if (entry.ownerId !== actorId) return true;
        entry.turnsRemaining -= 1;
        if (entry.turnsRemaining > 0) return true;
        const player = getPlayer(state, entry.ownerId);
        if (!player || player.eliminated) return false;
        const home = phoenixHomeSquares(state, entry.ownerId);
        const open = home.find(square => !getPiece(state, square.row, square.col)
            && isPlayable(state.topology, square.row, square.col));
        if (!open) {
            entry.turnsRemaining = 1;
            return true;
        }
        state.board[open.row][open.col] = createPiece({
            ownerId: entry.ownerId,
            teamId: entry.teamId,
            color: entry.color,
            type: SPECIAL_PIECE_TYPES.PHOENIX,
            forward: entry.forward
        });
        events.push({ row: open.row, col: open.col, ownerId: entry.ownerId });
        return false;
    });
    return events;
}

function phoenixHomeSquares(state, playerId) {
    const player = getPlayer(state, playerId);
    const squares = [];
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            if (!isPlayable(state.topology, row, col)) continue;
            // Prefer the player's original back-rank lane: squares whose pawn-forward
            // would point into the board from this edge.
            const forward = inferPlayerForward(state, playerId);
            if (!forward) {
                squares.push({ row, col });
                continue;
            }
            const [dr, dc] = forward;
            const edge = dr < 0 ? state.topology.height - 1 - (state.topology.battlefield ? 2 : 0)
                : dr > 0 ? (state.topology.battlefield ? 2 : 0)
                    : dc < 0 ? state.topology.width - 1 - (state.topology.battlefield ? 2 : 0)
                        : (state.topology.battlefield ? 2 : 0);
            if ((dr !== 0 && row === edge) || (dc !== 0 && col === edge)) squares.push({ row, col });
        }
    }
    return squares.sort((a, b) => a.row - b.row || a.col - b.col);
}

function inferPlayerForward(state, playerId) {
    for (const row of state.board) {
        for (const piece of row) {
            if (piece?.ownerId === playerId && piece.forward) return piece.forward;
        }
    }
    const pending = state.phoenixRespawns.find(entry => entry.ownerId === playerId && entry.forward);
    return pending?.forward || [-1, 0];
}

function revokeRights(state, piece, from, captured, to) {
    const rights = state.castlingRights[piece.ownerId];
    if (rights && piece.type === 'king') rights.kingside = rights.queenside = false;
    if (rights && piece.type === 'rook') {
        const shift = state.topology.battlefield ? 2 : 0;
        for (const side of ['kingside', 'queenside']) {
            const home = rights[`${side}Rook`];
            if (from.row === home.row + shift && from.col === home.col + shift) rights[side] = false;
        }
    }
    if (captured?.type === 'rook') {
        const targetRights = state.castlingRights[captured.ownerId];
        const shift = state.topology.battlefield ? 2 : 0;
        if (targetRights) {
            for (const side of ['kingside', 'queenside']) {
                const home = targetRights[`${side}Rook`];
                if (to.row === home.row + shift && to.col === home.col + shift) targetRights[side] = false;
            }
        }
    }
}

function clearPlayerPieces(state, playerId) {
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            if (getPiece(state, row, col)?.ownerId === playerId) state.board[row][col] = null;
        }
    }
    state.pendingPromotions = state.pendingPromotions.filter(item => item.playerId !== playerId);
    state.phoenixRespawns = (state.phoenixRespawns || [])
        .filter(entry => entry.ownerId !== playerId);
}

export function eliminatePlayer(state, playerId, reason = 'king captured') {
    const player = getPlayer(state, playerId);
    if (!player || player.eliminated) return false;
    player.eliminated = true;
    player.eliminationReason = reason;
    clearPlayerPieces(state, playerId);
    updateWinner(state);
    return true;
}

function updateWinner(state) {
    const remaining = activePlayers(state);
    if (state.config.format === FORMATS.TEAMS) {
        const teams = [...new Set(remaining.map(player => player.teamId))];
        if (teams.length <= 1) {
            state.gameOver = { winnerTeamId: teams[0] ?? null, reason: 'last team standing' };
        }
    } else if (state.config.format === FORMATS.FFA && remaining.length <= 1) {
        state.gameOver = { winnerPlayerId: remaining[0]?.id ?? null, reason: 'last player standing' };
    } else if (state.config.format === FORMATS.STANDARD && remaining.length <= 1) {
        state.gameOver = { winnerPlayerId: remaining[0]?.id ?? null, reason: 'checkmate' };
    }
    clearDomainAfterGameOver(state);
}

function clearDomainAfterGameOver(state) {
    if (!state.gameOver) return;
    state.activeDomain = null;
    state.clashWindow = null;
    state.singularity = null;
}

function nextTurn(state, actorId) {
    if (state.gameOver) return null;
    if (state.config.format === FORMATS.TEAMS) {
        for (let attempts = 0; attempts < 2; attempts++) {
            const teamId = state.teamTurn.nextTeamId;
            const team = state.config.teams.find(item => item.id === teamId);
            const roster = team.playerIds.filter(id => !getPlayer(state, id).eliminated);
            const other = state.config.teams.find(item => item.id !== teamId);
            state.teamTurn.nextTeamId = other.id;
            if (!roster.length) continue;
            const originalRoster = team.playerIds;
            let cursor = state.teamTurn.rosterCursors[teamId] % originalRoster.length;
            let selected = null;
            for (let count = 0; count < originalRoster.length; count++) {
                const candidate = originalRoster[cursor];
                cursor = (cursor + 1) % originalRoster.length;
                if (!getPlayer(state, candidate).eliminated) {
                    selected = candidate;
                    break;
                }
            }
            state.teamTurn.rosterCursors[teamId] = cursor;
            if (selected) return selected;
        }
        return null;
    }
    const start = state.players.findIndex(player => player.id === actorId);
    for (let offset = 1; offset <= state.players.length; offset++) {
        const candidate = state.players[(start + offset) % state.players.length];
        if (!candidate.eliminated) return candidate.id;
    }
    return null;
}

export function closeClashWindow(state) {
    state.clashWindow = null;
}

export function applyMove(state, fromRow, fromCol, toRow, toCol) {
    if (state.gameOver) return { ok: false, reason: 'game over' };
    if (state.pendingPromotions.some(item => item.playerId === state.currentPlayerId)) {
        return { ok: false, reason: 'promotion required' };
    }
    const piece = getPiece(state, fromRow, fromCol);
    if (!piece || piece.ownerId !== state.currentPlayerId || piece.type === 'snake') {
        return { ok: false, reason: 'not current player piece' };
    }
    const move = getLegalMoves(state, fromRow, fromCol)
        .find(candidate => candidate.row === toRow && candidate.col === toCol);
    if (!move) return { ok: false, reason: 'illegal move' };
    const actorId = state.currentPlayerId;
    const captured = getPiece(state, toRow, toCol);
    let crackedGolem = false;
    let swapped = false;

    if (move.crackGolem && captured?.type === SPECIAL_PIECE_TYPES.GOLEM) {
        captured.cracked = true;
        crackedGolem = true;
        state.history.push({
            type: 'golem-crack',
            actorId,
            from: { row: fromRow, col: fromCol },
            to: { row: toRow, col: toCol }
        });
    } else if (move.swap) {
        state.board[fromRow][fromCol] = captured;
        state.board[toRow][toCol] = piece;
        swapped = true;
        state.history.push({
            type: 'swap',
            actorId,
            from: { row: fromRow, col: fromCol },
            to: { row: toRow, col: toCol }
        });
    } else {
        revokeRights(state, piece, { row: fromRow, col: fromCol }, captured, { row: toRow, col: toCol });
        state.board[fromRow][fromCol] = null;
        state.board[toRow][toCol] = piece;
        if (move.castle) {
            const rook = getPiece(state, move.castle.rookFrom.row, move.castle.rookFrom.col);
            state.board[move.castle.rookFrom.row][move.castle.rookFrom.col] = null;
            state.board[move.castle.rookTo.row][move.castle.rookTo.col] = rook;
        }
        if (captured) {
            clearMarkedOnCapture(state, toRow, toCol);
            queuePhoenixRespawn(state, captured);
        }
        if (captured?.type === 'king') eliminatePlayer(state, captured.ownerId);
        if ((piece.type === 'pawn' || piece.type === SPECIAL_PIECE_TYPES.SPEARMAN)
            && promotionReached(state, piece, toRow, toCol)) {
            state.pendingPromotions.push({ row: toRow, col: toCol, playerId: actorId });
        }
        state.history.push({ type: 'move', actorId, from: { row: fromRow, col: fromCol }, to: { row: toRow, col: toCol } });
    }

    const promotionPending = !crackedGolem && !swapped
        && (piece.type === 'pawn' || piece.type === SPECIAL_PIECE_TYPES.SPEARMAN)
        && promotionReached(state, piece, toRow, toCol);
    const turnResult = promotionPending
        ? { ok: true, promotionPending: true, nextPlayerId: actorId, gameOver: state.gameOver }
        : finishTurn(state, actorId);
    const currentPromotionPending = state.pendingPromotions
        .some(item => item.playerId === state.currentPlayerId);
    if (!state.gameOver && !currentPromotionPending && isCheckmate(state, state.currentPlayerId)) {
        const checkmatedId = state.currentPlayerId;
        eliminatePlayer(state, checkmatedId, 'checkmate');
        if (!state.gameOver) state.currentPlayerId = nextTurn(state, checkmatedId);
        turnResult.gameOver = state.gameOver;
        turnResult.nextPlayerId = state.currentPlayerId;
    } else if (!state.gameOver && !currentPromotionPending
        && state.config.format === FORMATS.STANDARD && isStalemate(state, state.currentPlayerId)) {
        state.gameOver = { winnerPlayerId: null, reason: 'stalemate' };
        clearDomainAfterGameOver(state);
        turnResult.gameOver = state.gameOver;
    }
    return {
        ok: true,
        actorId,
        captured: crackedGolem || swapped ? null : captured,
        crackedGolem,
        swapped,
        promotionPending,
        check: !state.gameOver && isInCheck(state, state.currentPlayerId),
        turnResult,
        gameOver: state.gameOver
    };
}

export function applySnakeMove(state, toRow, toCol, playerId = state.currentPlayerId) {
    if (typeof toRow === 'object') {
        playerId = fromOptional(toCol, state.currentPlayerId);
        toCol = toRow.col;
        toRow = toRow.row;
    }
    if (state.gameOver || playerId !== state.currentPlayerId) return { ok: false, reason: 'not current player' };
    if (state.pendingPromotions.some(item => item.playerId === playerId)) {
        return { ok: false, reason: 'promotion required' };
    }
    const legal = getSnakeMoves(state, playerId).some(move => move.row === toRow && move.col === toCol);
    if (!legal) return { ok: false, reason: 'illegal snake move' };
    const segments = [];
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if (piece?.ownerId === playerId && piece.type === 'snake') segments.push({ row, col, piece });
        }
    }
    segments.sort((a, b) => a.piece.segmentIndex - b.piece.segmentIndex);
    const captured = getPiece(state, toRow, toCol);
    if (captured) queuePhoenixRespawn(state, captured);
    if (captured?.type === 'king') eliminatePlayer(state, captured.ownerId);
    const oldPositions = segments.map(segment => ({ row: segment.row, col: segment.col }));
    segments.forEach(segment => { state.board[segment.row][segment.col] = null; });
    segments.forEach((segment, index) => {
        const position = index === 0 ? { row: toRow, col: toCol } : oldPositions[index - 1];
        state.board[position.row][position.col] = segment.piece;
    });
    state.history.push({ type: 'snake-move', actorId: playerId, to: { row: toRow, col: toCol } });
    const turnResult = finishTurn(state, playerId);
    if (!state.gameOver && isCheckmate(state, state.currentPlayerId)) {
        const checkmatedId = state.currentPlayerId;
        eliminatePlayer(state, checkmatedId, 'checkmate');
        if (!state.gameOver) state.currentPlayerId = nextTurn(state, checkmatedId);
    } else if (!state.gameOver && state.config.format === FORMATS.STANDARD
        && isStalemate(state, state.currentPlayerId)) {
        state.gameOver = { winnerPlayerId: null, reason: 'stalemate' };
        clearDomainAfterGameOver(state);
    }
    turnResult.gameOver = state.gameOver;
    turnResult.nextPlayerId = state.currentPlayerId;
    return { ok: true, actorId: playerId, captured, turnResult, gameOver: state.gameOver };
}

function fromOptional(value, fallback) {
    return typeof value === 'string' ? value : fallback;
}

export function getPendingPromotions(state, playerId = null) {
    return state.pendingPromotions.filter(item => playerId == null || item.playerId === playerId);
}

export function promote(state, row, col, pieceType) {
    return promoteWithResult(state, row, col, pieceType).ok;
}

export function promoteWithResult(state, row, col, pieceType) {
    if (!['queen', 'rook', 'bishop', 'knight'].includes(pieceType)) return { ok: false };
    const index = state.pendingPromotions.findIndex(item => item.row === row && item.col === col);
    if (index < 0) return { ok: false };
    const piece = getPiece(state, row, col);
    if (!piece || (piece.type !== 'pawn' && piece.type !== SPECIAL_PIECE_TYPES.SPEARMAN)) {
        return { ok: false };
    }
    const actorId = state.pendingPromotions[index].playerId;
    if (state.currentPlayerId !== actorId) return { ok: false };
    piece.type = pieceType;
    state.pendingPromotions.splice(index, 1);
    let turnResult = null;
    if (!state.pendingPromotions.length && state.currentPlayerId === actorId) {
        if (!state.gameOver && isCheckmate(state, actorId)) {
            eliminatePlayer(state, actorId, 'checkmate');
            if (!state.gameOver) state.currentPlayerId = nextTurn(state, actorId);
            turnResult = {
                ok: true,
                gameOver: state.gameOver,
                nextPlayerId: state.currentPlayerId,
                expired: null,
                singularity: { pulled: [], vanished: [] }
            };
        } else {
            turnResult = finishTurn(state, actorId);
        }
        if (!state.gameOver && isCheckmate(state, state.currentPlayerId)) {
            const checkmatedId = state.currentPlayerId;
            eliminatePlayer(state, checkmatedId, 'checkmate');
            if (!state.gameOver) state.currentPlayerId = nextTurn(state, checkmatedId);
        } else if (!state.gameOver && state.config.format === FORMATS.STANDARD
            && isStalemate(state, state.currentPlayerId)) {
            state.gameOver = { winnerPlayerId: null, reason: 'stalemate' };
            clearDomainAfterGameOver(state);
        }
        turnResult.gameOver = state.gameOver;
        turnResult.nextPlayerId = state.currentPlayerId;
    }
    return { ok: true, actorId, turnResult, gameOver: state.gameOver };
}

export const finishPromotion = promote;

export function isCheckmate(state, playerId) {
    if (!isInCheck(state, playerId)) return false;
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            if (getPiece(state, row, col)?.ownerId === playerId && getLegalMoves(state, row, col).length) return false;
        }
    }
    return getSnakeMoves(state, playerId).length === 0;
}

export function isStalemate(state, playerId) {
    if (!playerId || isInCheck(state, playerId)) return false;
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            if (getPiece(state, row, col)?.ownerId === playerId && getLegalMoves(state, row, col).length) return false;
        }
    }
    return getSnakeMoves(state, playerId).length === 0;
}

export function canActivateDomain(state, playerId) {
    const domain = state.domains[playerId];
    if (state.gameOver || getPlayer(state, playerId)?.eliminated
        || state.pendingPromotions.some(item => item.playerId === playerId)
        || !state.config.options.domains || !domain?.type || domain.used) return false;
    if (!state.activeDomain) return playerId === state.currentPlayerId;
    return playerId === state.currentPlayerId && state.activeDomain.casterId !== playerId;
}

function shiftBoard(state, amount) {
    const next = emptyBoard(state.topology);
    for (let row = 0; row < state.board.length; row++) {
        for (let col = 0; col < state.board[row].length; col++) {
            if (state.board[row][col]) next[row + amount][col + amount] = state.board[row][col];
        }
    }
    state.board = next;
    state.pendingPromotions = state.pendingPromotions.map(item => ({
        ...item,
        row: item.row + amount,
        col: item.col + amount
    }));
}

function beginDomain(state, playerId, type) {
    if (type === DOMAIN_TYPES.BATTLEFIELD && !state.topology.battlefield) {
        state.topology = expandTopology(state.topology);
        shiftBoard(state, 2);
    }
    const duration = Number(state.config?.options?.domainDuration) > 0
        ? Number(state.config.options.domainDuration)
        : 5;
    state.activeDomain = {
        type,
        casterId: playerId,
        turnsRemaining: duration,
        turnsTotal: duration
    };
    state.clashWindow = {
        incumbentId: playerId,
        challengedPlayerIds: [],
        open: true
    };
    state.singularity = type === DOMAIN_TYPES.SINGULARITY
        ? { turnsSinceHazard: 0, occupants: {}, hazardCount: 0 }
        : null;
}

export function collapseBattlefield(state) {
    if (!state.topology.battlefield) return { removed: [], eliminatedPlayerIds: [] };
    const removed = [];
    const lostKings = new Set();
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            if (row >= 2 && row < state.topology.height - 2 && col >= 2 && col < state.topology.width - 2) continue;
            const piece = getPiece(state, row, col);
            if (piece) {
                removed.push({ row, col, piece });
                if (piece.type === 'king') lostKings.add(piece.ownerId);
            }
        }
    }
    const old = state.board;
    state.topology = restoreTopology(state.topology);
    state.board = emptyBoard(state.topology);
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) state.board[row][col] = old[row + 2][col + 2];
    }
    state.pendingPromotions = state.pendingPromotions
        .filter(item => item.row >= 2 && item.col >= 2
            && item.row < old.length - 2 && item.col < old[0].length - 2)
        .map(item => ({ ...item, row: item.row - 2, col: item.col - 2 }));
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if ((piece?.type === 'pawn' || piece?.type === SPECIAL_PIECE_TYPES.SPEARMAN)
                && promotionReached(state, piece, row, col)
                && !state.pendingPromotions.some(item => item.row === row && item.col === col)) {
                state.pendingPromotions.push({ row, col, playerId: piece.ownerId });
            }
        }
    }
    lostKings.forEach(id => eliminatePlayer(state, id, 'king outside battlefield'));
    return { removed, eliminatedPlayerIds: [...lostKings] };
}

function stopDomain(state, keepBattlefield = false) {
    const collapse = state.topology.battlefield && !keepBattlefield ? collapseBattlefield(state) : null;
    state.activeDomain = null;
    state.clashWindow = null;
    state.singularity = null;
    return collapse;
}

export function activateDomain(state, playerId) {
    if (!canActivateDomain(state, playerId)) return { ok: false, reason: 'domain unavailable' };
    const type = state.domains[playerId].type;
    state.domains[playerId].used = true;
    if (!state.activeDomain) {
        beginDomain(state, playerId, type);
        state.history.push({ type: 'domain', actorId: playerId, domain: type });
        return { ok: true, clash: false, winnerId: playerId };
    }
    const incumbentId = state.activeDomain.casterId;
    const incumbentScore = materialScore(state, incumbentId);
    const challengerScore = materialScore(state, playerId);
    state.clashWindow.challengedPlayerIds.push(playerId);
    if (challengerScore < incumbentScore) {
        const sameBattlefield = state.activeDomain.type === DOMAIN_TYPES.BATTLEFIELD
            && type === DOMAIN_TYPES.BATTLEFIELD;
        const collapse = stopDomain(state, sameBattlefield);
        if (!state.gameOver) beginDomain(state, playerId, type);
        return { ok: true, clash: true, winnerId: playerId, scores: { [incumbentId]: incumbentScore, [playerId]: challengerScore }, collapse };
    }
    const eligible = activePlayers(state).filter(player =>
        player.id !== incumbentId
        && !state.domains[player.id].used
        && state.domains[player.id].type);
    if (!eligible.length) state.clashWindow = null;
    return {
        ok: true,
        clash: true,
        winnerId: incumbentId,
        tied: challengerScore === incumbentScore,
        scores: { [incumbentId]: incumbentScore, [playerId]: challengerScore }
    };
}

function singularityCenters(state) {
    const lowRow = Math.floor((state.topology.height - 1) / 2);
    const lowCol = Math.floor((state.topology.width - 1) / 2);
    return [
        { row: lowRow, col: lowCol },
        { row: lowRow, col: lowCol + 1 },
        { row: lowRow + 1, col: lowCol },
        { row: lowRow + 1, col: lowCol + 1 }
    ].filter(square => isPlayable(state.topology, square.row, square.col));
}

export const getSingularityCenters = singularityCenters;

function processSingularity(state, actorId) {
    const events = { pulled: [], vanished: [] };
    if (!state.singularity || state.gameOver) return events;
    const centers = singularityCenters(state);
    for (const center of centers) {
        const key = squareKey(center.row, center.col);
        const piece = getPiece(state, center.row, center.col);
        if (!piece) {
            delete state.singularity.occupants[key];
            continue;
        }
        const occupant = state.singularity.occupants[key];
        if (!occupant || occupant.ownerId !== piece.ownerId || occupant.type !== piece.type) {
            state.singularity.occupants[key] = { ownerId: piece.ownerId, type: piece.type, ownerTurns: 0 };
        }
        const tracked = state.singularity.occupants[key];
        if (piece.ownerId === actorId && ++tracked.ownerTurns > 1) {
            state.board[center.row][center.col] = null;
            delete state.singularity.occupants[key];
            events.vanished.push({ ...center, piece });
            if (piece.type === 'king') eliminatePlayer(state, piece.ownerId, 'singularity');
            if (state.gameOver) return events;
        }
    }
    state.singularity.turnsSinceHazard++;
    const roundLength = activePlayers(state).length;
    if (state.singularity.turnsSinceHazard < roundLength || state.gameOver) return events;
    state.singularity.turnsSinceHazard = 0;
    state.singularity.hazardCount++;
    const candidates = [];
    for (let row = 0; row < state.topology.height; row++) {
        for (let col = 0; col < state.topology.width; col++) {
            const piece = getPiece(state, row, col);
            if (!piece || centers.some(center => center.row === row && center.col === col)) continue;
            const targets = centers
                .filter(center => Math.max(Math.abs(center.row - row), Math.abs(center.col - col)) === 1)
                .sort((a, b) => a.row - b.row || a.col - b.col);
            if (targets.length) candidates.push({ row, col, piece, target: targets[0] });
        }
    }
    candidates.sort((a, b) => a.row - b.row || a.col - b.col);
    for (const candidate of candidates) {
        const target = candidate.target;
        if (getPiece(state, candidate.row, candidate.col) !== candidate.piece
            || getPiece(state, target.row, target.col)) continue;
        state.board[candidate.row][candidate.col] = null;
        state.board[target.row][target.col] = candidate.piece;
        state.singularity.occupants[squareKey(target.row, target.col)] = {
            ownerId: candidate.piece.ownerId,
            type: candidate.piece.type,
            ownerTurns: 0
        };
        events.pulled.push({ from: { row: candidate.row, col: candidate.col }, to: target, piece: candidate.piece });
    }
    return events;
}

export function finishTurn(state, actorId = state.currentPlayerId, {
    domainCast = false,
    skipStatusTicks = false
} = {}) {
    // domainCast / technique casts skip status & domain countdown on the cast frame.
    const skipTicks = domainCast || skipStatusTicks;
    if (actorId !== state.currentPlayerId && !skipTicks) {
        return { ok: false, reason: 'not current player' };
    }
    const singularity = !skipTicks && state.activeDomain?.type === DOMAIN_TYPES.SINGULARITY
        ? processSingularity(state, actorId)
        : { pulled: [], vanished: [] };
    const phoenix = !skipTicks && !state.gameOver
        ? processPhoenixRespawns(state, actorId)
        : [];
    const techniqueTick = !skipTicks && !state.gameOver
        ? processTechniqueStatuses(state, actorId)
        : { illusions: [], statuses: [], returned: [] };
    let expired = null;
    if (!skipTicks && !state.gameOver && state.activeDomain?.casterId === actorId) {
        state.activeDomain.turnsRemaining--;
        if (state.activeDomain.turnsRemaining <= 0) {
            const type = state.activeDomain.type;
            const collapse = stopDomain(state);
            // Sacred Procession post-sanctuary immunity activates when the Domain falls.
            Object.entries(state.playerFlags || {}).forEach(([id, flags]) => {
                if (flags?.postSanctuaryImmune) {
                    for (let row = 0; row < state.topology.height; row += 1) {
                        for (let col = 0; col < state.topology.width; col += 1) {
                            const piece = getPiece(state, row, col);
                            if (piece?.ownerId === id) {
                                state.pieceStatuses.push({
                                    row, col, kind: 'post-sanctuary-immune', turnsRemaining: 1, meta: {}
                                });
                            }
                        }
                    }
                    flags.postSanctuaryImmune = false;
                }
            });
            expired = { type, collapse };
        }
    }
    if (!state.gameOver) {
        state.currentPlayerId = nextTurn(state, actorId);
        state.turnNumber++;
    }
    return {
        ok: true,
        expired,
        singularity,
        phoenix,
        techniqueTick,
        gameOver: state.gameOver,
        nextPlayerId: state.currentPlayerId
    };
}
