export const PIECES = {
    white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
    black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' }
};

export const DOMAIN_TYPES = {
    BATTLEFIELD: 'endless-battlefield',
    BOUNDARY: 'endless-boundary',
    GOTHAM: 'gotham-sanctuary',
    ROYAL_DECREE: 'royal-decree',
    SINGULARITY: 'singularity-gambit',
    REFRACTED: 'refracted-rank-infinite-files'
};

const MATERIAL_VALUES = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };

export function createCastlingRights(eligible = true) {
    return {
        white: { kingside: eligible, queenside: eligible },
        black: { kingside: eligible, queenside: eligible }
    };
}

export function createInitialBoard() {
    return [
        ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'],
        Array(8).fill('♟'),
        ...Array.from({ length: 4 }, () => Array(8).fill('')),
        Array(8).fill('♙'),
        ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖']
    ];
}

export function createChuchustuState(domainChoices) {
    return {
        board: createInitialBoard(),
        currentPlayer: 'white',
        domains: {
            white: { type: domainChoices.white, used: false },
            black: { type: domainChoices.black, used: false }
        },
        activeDomain: null,
        clashWindow: null,
        pendingPromotions: [],
        castlingRights: createCastlingRights(),
        singularity: null,
        gameOver: null
    };
}

export function colorOf(piece) {
    if (Object.values(PIECES.white).includes(piece)) return 'white';
    if (Object.values(PIECES.black).includes(piece)) return 'black';
    return null;
}

export function typeOf(piece) {
    for (const color of ['white', 'black']) {
        for (const [type, symbol] of Object.entries(PIECES[color])) {
            if (symbol === piece) return type;
        }
    }
    return null;
}

export function materialScore(board, color) {
    return board.flat().reduce((score, piece) => {
        if (colorOf(piece) !== color) return score;
        return score + (MATERIAL_VALUES[typeOf(piece)] || 0);
    }, 0);
}

export function isExpanded(state) {
    return state.board.length === 12;
}

function ensureCastlingRights(state) {
    if (!state.castlingRights) state.castlingRights = createCastlingRights(false);
    return state.castlingRights;
}

export function castlingLayout(state, color, side) {
    const offset = isExpanded(state) ? 2 : 0;
    const rank = offset + (color === 'white' ? 7 : 0);
    const kingside = side === 'kingside';
    const kingFrom = { row: rank, col: offset + 4 };
    const rookFrom = { row: rank, col: offset + (kingside ? 7 : 0) };
    const kingTo = { row: rank, col: offset + (kingside ? 6 : 2) };
    const rookTo = { row: rank, col: offset + (kingside ? 5 : 3) };
    const min = Math.min(kingFrom.col, rookFrom.col);
    const max = Math.max(kingFrom.col, rookFrom.col);
    const between = [];
    for (let col = min + 1; col < max; col++) between.push({ row: rank, col });
    return {
        side,
        kingFrom,
        kingTo,
        rookFrom,
        rookTo,
        between,
        transit: { row: rank, col: offset + (kingside ? 5 : 3) }
    };
}

export function canActivateDomain(state, color) {
    if (state.gameOver || !state.domains[color] || state.domains[color].used) return false;
    if (!state.activeDomain) return true;
    return state.clashWindow?.responder === color;
}

function expandBoard(state) {
    if (isExpanded(state)) return;
    const expanded = Array.from({ length: 12 }, () => Array(12).fill(''));
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) expanded[row + 2][col + 2] = state.board[row][col];
    }
    state.board = expanded;
}

export function collapseBoard(state) {
    if (!isExpanded(state)) return { removed: [], lostColors: [], promotions: [] };
    const removed = [];
    const lostColors = new Set();
    const survivingPendingPromotions = state.pendingPromotions
        .filter(item => item.row >= 2 && item.row <= 9 && item.col >= 2 && item.col <= 9)
        .map(item => ({ ...item, row: item.row - 2, col: item.col - 2 }));
    for (let row = 0; row < 12; row++) {
        for (let col = 0; col < 12; col++) {
            if (row >= 2 && row <= 9 && col >= 2 && col <= 9) continue;
            const piece = state.board[row][col];
            if (!piece) continue;
            removed.push({ row, col, piece });
            if (typeOf(piece) === 'king') lostColors.add(colorOf(piece));
        }
    }

    state.board = state.board.slice(2, 10).map(row => row.slice(2, 10));
    state.pendingPromotions = survivingPendingPromotions;
    const promotions = [];
    for (let col = 0; col < 8; col++) {
        if (state.board[0][col] === PIECES.white.pawn) promotions.push({ row: 0, col, color: 'white' });
        if (state.board[7][col] === PIECES.black.pawn) promotions.push({ row: 7, col, color: 'black' });
    }
    for (const promotion of promotions) {
        if (!state.pendingPromotions.some(item => item.row === promotion.row && item.col === promotion.col)) {
            state.pendingPromotions.push(promotion);
        }
    }

    const losses = [...lostColors];
    if (losses.length === 1) {
        state.gameOver = {
            winner: losses[0] === 'white' ? 'black' : 'white',
            reason: `${losses[0]}'s king was outside the battlefield`
        };
    } else if (losses.length > 1) {
        state.gameOver = { winner: null, reason: 'both kings were outside the battlefield' };
    }
    return { removed, lostColors: losses, promotions };
}

function stopActiveDomain(state, keepExpanded = false) {
    let collapseResult = null;
    if (state.activeDomain?.type === DOMAIN_TYPES.BATTLEFIELD && !keepExpanded) {
        collapseResult = collapseBoard(state);
    }
    state.activeDomain = null;
    state.clashWindow = null;
    state.singularity = null;
    return collapseResult;
}

function beginDomain(state, color, type) {
    if (type === DOMAIN_TYPES.BATTLEFIELD) expandBoard(state);
    state.activeDomain = { type, caster: color, turnsRemaining: 5 };
    state.singularity = type === DOMAIN_TYPES.SINGULARITY
        ? { occupants: {}, pliesSincePull: 0 }
        : null;
    if (state.singularity) {
        for (const square of getSingularityCenters(state)) {
            const piece = state.board[square.row][square.col];
            if (piece) registerSingularityOccupant(state, square.row, square.col, piece);
        }
    }
    const responder = opposite(color);
    state.clashWindow = state.domains[responder].used
        ? null
        : { responder, incumbent: color };
}

export function activateDomain(state, color) {
    if (!canActivateDomain(state, color)) return { ok: false, reason: 'domain unavailable' };
    const type = state.domains[color].type;
    state.domains[color].used = true;

    if (state.activeDomain && state.clashWindow?.responder === color) {
        const incumbent = state.activeDomain.caster;
        const incumbentScore = materialScore(state.board, incumbent);
        const challengerScore = materialScore(state.board, color);
        if (challengerScore < incumbentScore) {
            const sameBattlefield = state.activeDomain.type === DOMAIN_TYPES.BATTLEFIELD
                && type === DOMAIN_TYPES.BATTLEFIELD;
            const collapse = stopActiveDomain(state, sameBattlefield);
            if (!state.gameOver) beginDomain(state, color, type);
            return {
                ok: true,
                clash: true,
                winner: color,
                scores: { [incumbent]: incumbentScore, [color]: challengerScore },
                collapse
            };
        }
        state.clashWindow = null;
        return {
            ok: true,
            clash: true,
            winner: incumbent,
            tied: challengerScore === incumbentScore,
            scores: { [incumbent]: incumbentScore, [color]: challengerScore }
        };
    }

    beginDomain(state, color, type);
    return { ok: true, clash: false, winner: color };
}

export function closeClashWindow(state, actor) {
    if (state.clashWindow?.responder === actor) state.clashWindow = null;
}

export function finishTurn(state, actor, { domainCast = false } = {}) {
    let expired = null;
    const singularityEvents = { pulled: [], vanished: [] };
    if (!domainCast && state.activeDomain?.type === DOMAIN_TYPES.SINGULARITY) {
        const turnEvents = processSingularityTurn(state, actor);
        singularityEvents.vanished.push(...turnEvents.vanished);
        if (!state.gameOver && state.singularity) {
            state.singularity.pliesSincePull += 1;
            if (state.singularity.pliesSincePull >= 2) {
                state.singularity.pliesSincePull = 0;
                processSingularityPull(state, singularityEvents);
            }
        }
    }
    if (!domainCast && !state.gameOver && state.activeDomain?.caster === actor) {
        state.activeDomain.turnsRemaining -= 1;
        if (state.activeDomain.turnsRemaining === 0) {
            const type = state.activeDomain.type;
            const collapse = stopActiveDomain(state);
            expired = { type, collapse };
        }
    }
    state.currentPlayer = opposite(actor);
    return { expired, gameOver: state.gameOver, singularity: singularityEvents };
}

export function promote(state, row, col, pieceType) {
    const pendingIndex = state.pendingPromotions.findIndex(item => item.row === row && item.col === col);
    if (pendingIndex === -1 || !['queen', 'rook', 'bishop', 'knight'].includes(pieceType)) return false;
    const { color } = state.pendingPromotions[pendingIndex];
    state.board[row][col] = PIECES[color][pieceType];
    state.pendingPromotions.splice(pendingIndex, 1);
    return true;
}

function opposite(color) {
    return color === 'white' ? 'black' : 'white';
}

function inBounds(board, row, col) {
    return row >= 0 && col >= 0 && row < board.length && col < board.length;
}

function wrapCol(state, col) {
    const size = state.board.length;
    return ((col % size) + size) % size;
}

function targetCoordinates(state, row, col) {
    if (row < 0 || row >= state.board.length) return null;
    if (state.activeDomain?.type === DOMAIN_TYPES.REFRACTED) {
        return { row, col: wrapCol(state, col) };
    }
    return inBounds(state.board, row, col) ? { row, col } : null;
}

function captureAllowed(state, fromRow, fromCol, toRow, toCol) {
    if (state.activeDomain?.type === DOMAIN_TYPES.GOTHAM) return false;
    if (state.activeDomain?.type !== DOMAIN_TYPES.BOUNDARY) return true;
    return Math.max(Math.abs(toRow - fromRow), Math.abs(toCol - fromCol)) === 1;
}

function checksEnabled(state) {
    return state.activeDomain?.type !== DOMAIN_TYPES.GOTHAM;
}

export function getSingularityCenters(state) {
    const middleLow = Math.floor((state.board.length - 1) / 2);
    const middleHigh = middleLow + 1;
    return [
        { row: middleLow, col: middleLow },
        { row: middleLow, col: middleHigh },
        { row: middleHigh, col: middleLow },
        { row: middleHigh, col: middleHigh }
    ];
}

function singularityKey(row, col) {
    return `${row},${col}`;
}

function isSingularityCenter(state, row, col) {
    return getSingularityCenters(state)
        .some(center => center.row === row && center.col === col);
}

function registerSingularityOccupant(state, row, col, piece) {
    if (!state.singularity || !isSingularityCenter(state, row, col) || !piece) return;
    state.singularity.occupants[singularityKey(row, col)] = {
        color: colorOf(piece),
        piece: typeOf(piece),
        ownerTurns: 0
    };
}

function resolveKingLoss(state, loser, reason = 'checkmate') {
    state.gameOver = {
        winner: loser === 'white' ? 'black' : 'white',
        reason
    };
    state.activeDomain = null;
    state.clashWindow = null;
    state.singularity = null;
}

function processSingularityTurn(state, actor) {
    const events = { pulled: [], vanished: [] };
    if (state.activeDomain?.type !== DOMAIN_TYPES.SINGULARITY || !state.singularity) return events;

    for (const center of getSingularityCenters(state)) {
        const key = singularityKey(center.row, center.col);
        const piece = state.board[center.row][center.col];
        if (!piece) {
            delete state.singularity.occupants[key];
            continue;
        }
        let occupant = state.singularity.occupants[key];
        if (!occupant || occupant.color !== colorOf(piece) || occupant.piece !== typeOf(piece)) {
            registerSingularityOccupant(state, center.row, center.col, piece);
            occupant = state.singularity.occupants[key];
        }
        if (occupant.color !== actor) continue;
        occupant.ownerTurns += 1;
        if (occupant.ownerTurns <= 1) continue;
        state.board[center.row][center.col] = '';
        delete state.singularity.occupants[key];
        events.vanished.push({ ...center, piece, reason: 'singularity' });
        if (typeOf(piece) === 'king') {
            resolveKingLoss(state, actor, 'checkmate');
            return events;
        }
    }
    return events;
}

function processSingularityPull(state, events) {
    if (state.activeDomain?.type !== DOMAIN_TYPES.SINGULARITY || !state.singularity || state.gameOver) return;
    const centers = getSingularityCenters(state);
    const sources = [];
    for (let row = 0; row < state.board.length; row++) {
        for (let col = 0; col < state.board.length; col++) {
            const piece = state.board[row][col];
            if (!piece || isSingularityCenter(state, row, col)) continue;
            const candidates = centers
                .map(center => ({
                    ...center,
                    distance: Math.max(Math.abs(center.row - row), Math.abs(center.col - col))
                }))
                .filter(center => center.distance === 1)
                .sort((a, b) => a.distance - b.distance || a.row - b.row || a.col - b.col);
            if (candidates.length) sources.push({ row, col, piece, target: candidates[0] });
        }
    }
    sources.sort((a, b) => a.row - b.row || a.col - b.col);
    for (const source of sources) {
        if (state.board[source.row][source.col] !== source.piece) continue;
        const { row, col } = source.target;
        if (state.board[row][col]) continue;
        state.board[source.row][source.col] = '';
        state.board[row][col] = source.piece;
        registerSingularityOccupant(state, row, col, source.piece);
        events.pulled.push({
            from: { row: source.row, col: source.col },
            to: { row, col },
            piece: source.piece
        });
    }
}

export function getPseudoMoves(state, row, col, piece = state.board[row]?.[col]) {
    if (!piece) return [];
    const board = state.board;
    const color = colorOf(piece);
    const type = typeOf(piece);
    const moves = [];
    const moveKeys = new Set();
    const pushMove = move => {
        const key = `${move.row},${move.col}`;
        if (moveKeys.has(key)) return;
        moveKeys.add(key);
        moves.push(move);
    };
    const addTarget = (toRow, toCol) => {
        const targetSquare = targetCoordinates(state, toRow, toCol);
        if (!targetSquare) return 'stop';
        if (targetSquare.row === row && targetSquare.col === col) return 'stop';
        const target = board[targetSquare.row][targetSquare.col];
        if (!target) {
            pushMove(targetSquare);
            return 'continue';
        }
        if (colorOf(target) !== color
            && captureAllowed(state, row, col, targetSquare.row, targetSquare.col)) {
            pushMove(targetSquare);
        }
        return 'stop';
    };

    if (type === 'pawn') {
        const direction = color === 'white' ? -1 : 1;
        const startRow = color === 'white' ? board.length - 2 - (isExpanded(state) ? 2 : 0) : 1 + (isExpanded(state) ? 2 : 0);
        const oneRow = row + direction;
        if (inBounds(board, oneRow, col) && !board[oneRow][col]) {
            pushMove({ row: oneRow, col });
            const twoRow = row + direction * 2;
            if (row === startRow && inBounds(board, twoRow, col) && !board[twoRow][col]) {
                pushMove({ row: twoRow, col });
            }
        }
        for (const dc of [-1, 1]) {
            const toRow = row + direction;
            const targetSquare = targetCoordinates(state, toRow, col + dc);
            const target = targetSquare ? board[targetSquare.row][targetSquare.col] : '';
            if (target && colorOf(target) !== color
                && captureAllowed(state, row, col, targetSquare.row, targetSquare.col)) {
                pushMove(targetSquare);
            }
        }
        return moves;
    }

    const rays = {
        rook: [[0, 1], [0, -1], [1, 0], [-1, 0]],
        bishop: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
        queen: [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    };
    const royalKing = type === 'king' && state.activeDomain?.type === DOMAIN_TYPES.ROYAL_DECREE;
    const activeRays = royalKing ? rays.queen : rays[type];
    if (activeRays) {
        for (const [dr, dc] of activeRays) {
            for (let distance = 1; distance < board.length; distance++) {
                if (addTarget(row + dr * distance, col + dc * distance) === 'stop') break;
            }
        }
        if (!royalKing) return moves;
    }

    const jumps = type === 'knight' || royalKing
        ? [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]
        : [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dr, dc] of jumps) addTarget(row + dr, col + dc);
    return moves;
}

export function findKing(state, color) {
    const symbol = PIECES[color].king;
    for (let row = 0; row < state.board.length; row++) {
        const col = state.board[row].indexOf(symbol);
        if (col !== -1) return { row, col };
    }
    return null;
}

export function isSquareUnderAttack(state, row, col, byColor) {
    if (!checksEnabled(state)) return false;
    for (let fromRow = 0; fromRow < state.board.length; fromRow++) {
        for (let fromCol = 0; fromCol < state.board.length; fromCol++) {
            const piece = state.board[fromRow][fromCol];
            if (colorOf(piece) !== byColor) continue;
            if (state.activeDomain?.type === DOMAIN_TYPES.BOUNDARY
                && Math.max(Math.abs(row - fromRow), Math.abs(col - fromCol)) > 1) {
                continue;
            }
            if (typeOf(piece) === 'pawn') {
                const direction = byColor === 'white' ? -1 : 1;
                for (const dc of [-1, 1]) {
                    const target = targetCoordinates(state, fromRow + direction, fromCol + dc);
                    if (target?.row === row && target.col === col
                        && captureAllowed(state, fromRow, fromCol, row, col)) return true;
                }
                continue;
            }
            if (getPseudoMoves(state, fromRow, fromCol, piece).some(move => move.row === row && move.col === col)) {
                return true;
            }
        }
    }
    return false;
}

export function isInCheck(state, color) {
    if (!checksEnabled(state)) return false;
    const king = findKing(state, color);
    return king ? isSquareUnderAttack(state, king.row, king.col, opposite(color)) : false;
}

function moveLeavesKingInCheck(state, fromRow, fromCol, toRow, toCol, color) {
    const target = state.board[toRow][toCol];
    const moving = state.board[fromRow][fromCol];
    state.board[toRow][toCol] = moving;
    state.board[fromRow][fromCol] = '';
    const checked = isInCheck(state, color);
    state.board[fromRow][fromCol] = moving;
    state.board[toRow][toCol] = target;
    return checked;
}

function castleLeavesKingInCheck(state, color, layout) {
    const king = state.board[layout.kingFrom.row][layout.kingFrom.col];
    const rook = state.board[layout.rookFrom.row][layout.rookFrom.col];
    state.board[layout.kingFrom.row][layout.kingFrom.col] = '';
    state.board[layout.rookFrom.row][layout.rookFrom.col] = '';
    state.board[layout.kingTo.row][layout.kingTo.col] = king;
    state.board[layout.rookTo.row][layout.rookTo.col] = rook;
    const checked = isInCheck(state, color);
    state.board[layout.kingTo.row][layout.kingTo.col] = '';
    state.board[layout.rookTo.row][layout.rookTo.col] = '';
    state.board[layout.kingFrom.row][layout.kingFrom.col] = king;
    state.board[layout.rookFrom.row][layout.rookFrom.col] = rook;
    return checked;
}

function castleTransitLeavesKingInCheck(state, color, layout) {
    const king = state.board[layout.kingFrom.row][layout.kingFrom.col];
    const target = state.board[layout.transit.row][layout.transit.col];
    state.board[layout.kingFrom.row][layout.kingFrom.col] = '';
    state.board[layout.transit.row][layout.transit.col] = king;
    const checked = isInCheck(state, color);
    state.board[layout.kingFrom.row][layout.kingFrom.col] = king;
    state.board[layout.transit.row][layout.transit.col] = target;
    return checked;
}

function getCastlingMoves(state, row, col, color) {
    const rights = ensureCastlingRights(state)[color];
    const opponent = opposite(color);
    if (isInCheck(state, color)) return [];
    const moves = [];
    for (const side of ['kingside', 'queenside']) {
        if (!rights[side]) continue;
        const layout = castlingLayout(state, color, side);
        if (row !== layout.kingFrom.row || col !== layout.kingFrom.col) continue;
        if (state.board[layout.kingFrom.row][layout.kingFrom.col] !== PIECES[color].king) continue;
        if (state.board[layout.rookFrom.row][layout.rookFrom.col] !== PIECES[color].rook) continue;
        if (layout.between.some(square => state.board[square.row][square.col])) continue;
        if (castleTransitLeavesKingInCheck(state, color, layout)) continue;
        if (isSquareUnderAttack(state, layout.kingTo.row, layout.kingTo.col, opponent)) continue;
        if (castleLeavesKingInCheck(state, color, layout)) continue;
        moves.push({ ...layout.kingTo, castle: layout });
    }
    return moves;
}

export function getLegalMoves(state, row, col) {
    const piece = state.board[row]?.[col];
    const color = colorOf(piece);
    if (!piece || !color) return [];
    const ordinary = getPseudoMoves(state, row, col, piece)
        .filter(move => typeOf(state.board[move.row][move.col]) === 'king'
            || !moveLeavesKingInCheck(state, row, col, move.row, move.col, color));
    if (typeOf(piece) !== 'king') return ordinary;
    return getCastlingMoves(state, row, col, color).concat(ordinary);
}

export function isCheckmate(state, color) {
    if (!isInCheck(state, color)) return false;
    for (let row = 0; row < state.board.length; row++) {
        for (let col = 0; col < state.board.length; col++) {
            if (colorOf(state.board[row][col]) === color && getLegalMoves(state, row, col).length) return false;
        }
    }
    return true;
}

function revokeCastlingRightsForMove(state, piece, fromRow, fromCol, targetPiece, toRow, toCol) {
    const rights = ensureCastlingRights(state);
    const color = colorOf(piece);
    if (typeOf(piece) === 'king') {
        rights[color].kingside = false;
        rights[color].queenside = false;
    } else if (typeOf(piece) === 'rook') {
        for (const side of ['kingside', 'queenside']) {
            const home = castlingLayout(state, color, side).rookFrom;
            if (fromRow === home.row && fromCol === home.col) rights[color][side] = false;
        }
    }
    if (typeOf(targetPiece) === 'rook') {
        const targetColor = colorOf(targetPiece);
        for (const side of ['kingside', 'queenside']) {
            const home = castlingLayout(state, targetColor, side).rookFrom;
            if (toRow === home.row && toCol === home.col) rights[targetColor][side] = false;
        }
    }
}

export function applyMove(state, fromRow, fromCol, toRow, toCol) {
    if (state.gameOver) return { ok: false, reason: 'game over' };
    const piece = state.board[fromRow]?.[fromCol];
    if (!piece || colorOf(piece) !== state.currentPlayer) return { ok: false };
    const legalMove = getLegalMoves(state, fromRow, fromCol)
        .find(move => move.row === toRow && move.col === toCol);
    if (!legalMove) return { ok: false };
    closeClashWindow(state, state.currentPlayer);
    const targetPiece = state.board[toRow][toCol];
    revokeCastlingRightsForMove(state, piece, fromRow, fromCol, targetPiece, toRow, toCol);
    if (legalMove.castle) {
        const { kingFrom, kingTo, rookFrom, rookTo } = legalMove.castle;
        state.board[kingFrom.row][kingFrom.col] = '';
        state.board[rookFrom.row][rookFrom.col] = '';
        state.board[kingTo.row][kingTo.col] = piece;
        state.board[rookTo.row][rookTo.col] = PIECES[state.currentPlayer].rook;
    } else {
        state.board[toRow][toCol] = piece;
        state.board[fromRow][fromCol] = '';
    }
    if (state.singularity) {
        delete state.singularity.occupants[singularityKey(fromRow, fromCol)];
        registerSingularityOccupant(state, toRow, toCol, piece);
    }
    const actor = state.currentPlayer;
    const kingCaptured = typeOf(targetPiece) === 'king';
    if (kingCaptured) {
        resolveKingLoss(state, colorOf(targetPiece), 'checkmate');
        state.currentPlayer = opposite(actor);
        return {
            ok: true,
            actor,
            turnResult: {
                expired: null,
                gameOver: state.gameOver,
                singularity: { pulled: [], vanished: [] }
            },
            check: false,
            gameOver: state.gameOver,
            castle: null,
            kingCaptured: true
        };
    }
    const promotionRow = colorOf(piece) === 'white' ? 0 : state.board.length - 1;
    if (typeOf(piece) === 'pawn' && toRow === promotionRow) {
        state.pendingPromotions.push({ row: toRow, col: toCol, color: colorOf(piece) });
    }
    const turnResult = finishTurn(state, actor);
    const opponent = state.currentPlayer;
    if (!state.gameOver && state.pendingPromotions.length === 0 && isCheckmate(state, opponent)) {
        state.gameOver = { winner: actor, reason: 'checkmate' };
        state.activeDomain = null;
        state.clashWindow = null;
        state.singularity = null;
    }
    const check = state.pendingPromotions.length === 0 && isInCheck(state, opponent);
    return {
        ok: true,
        actor,
        turnResult,
        check,
        gameOver: state.gameOver,
        castle: legalMove.castle || null,
        kingCaptured: false
    };
}

// The structured multiplayer engine is namespaced so every legacy export above
// keeps its original name and behavior.
export { createMatchConfig, createMatchState } from './engine/index.js';
export * as composableEngine from './engine/index.js';
