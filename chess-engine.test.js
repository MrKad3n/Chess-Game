import test from 'node:test';
import assert from 'node:assert/strict';
import {
    PIECES,
    DOMAIN_TYPES,
    activateDomain,
    applyMove,
    canActivateDomain,
    collapseBoard,
    createChuchustuState,
    finishTurn,
    getLegalMoves,
    getPseudoMoves,
    isCheckmate,
    isInCheck,
    materialScore
} from './chess-engine.js';

const choices = {
    white: DOMAIN_TYPES.BATTLEFIELD,
    black: DOMAIN_TYPES.BOUNDARY
};

test('Endless Battlefield expands the board and shifts the position by two', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    assert.equal(state.board.length, 12);
    assert.equal(state.board[9][6], PIECES.white.king);
    assert.equal(state.activeDomain.turnsRemaining, 5);
});

test('the activation turn is excluded and the domain expires after five caster moves', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    finishTurn(state, 'white', { domainCast: true });
    assert.equal(state.activeDomain.turnsRemaining, 5);
    for (let turn = 0; turn < 4; turn++) finishTurn(state, 'white');
    assert.equal(state.activeDomain.turnsRemaining, 1);
    finishTurn(state, 'white');
    assert.equal(state.activeDomain, null);
    assert.equal(state.board.length, 8);
});

test('moving during the response turn closes the clash window', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    state.currentPlayer = 'black';
    const result = applyMove(state, 3, 2, 4, 2);
    assert.equal(result.ok, true);
    assert.equal(state.clashWindow, null);
    assert.equal(canActivateDomain(state, 'black'), false);
});

test('lower material wins a clash and starts the challenger domain', () => {
    const state = createChuchustuState(choices);
    state.board[0][3] = '';
    activateDomain(state, 'white');
    const result = activateDomain(state, 'black');
    assert.equal(result.clash, true);
    assert.equal(result.winner, 'black');
    assert.equal(state.activeDomain.type, DOMAIN_TYPES.BOUNDARY);
    assert.equal(state.board.length, 8);
    assert.equal(state.clashWindow, null);
});

test('a tied clash preserves the first domain', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    const result = activateDomain(state, 'black');
    assert.equal(result.tied, true);
    assert.equal(result.winner, 'white');
    assert.equal(state.activeDomain.caster, 'white');
    assert.equal(state.clashWindow, null);
});

test('same Battlefield replacement keeps the expanded board', () => {
    const state = createChuchustuState({
        white: DOMAIN_TYPES.BATTLEFIELD,
        black: DOMAIN_TYPES.BATTLEFIELD
    });
    state.board[0][3] = '';
    activateDomain(state, 'white');
    state.board[1][1] = PIECES.white.rook;
    const result = activateDomain(state, 'black');
    assert.equal(result.winner, 'black');
    assert.equal(state.board.length, 12);
    assert.equal(state.board[1][1], PIECES.white.rook);
});

test('collapse removes outer pieces and loses for an outer king', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    state.board[9][6] = '';
    state.board[0][0] = PIECES.white.king;
    const result = collapseBoard(state);
    assert.deepEqual(result.lostColors, ['white']);
    assert.equal(state.gameOver.winner, 'black');
    assert.equal(state.board.length, 8);
});

test('collapse queues promotion for a pawn on the restored terminal rank', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    state.board[8][2] = '';
    state.board[2][2] = PIECES.white.pawn;
    collapseBoard(state);
    assert.deepEqual(state.pendingPromotions, [{ row: 0, col: 0, color: 'white' }]);
});

test('collapse discards a pending promotion whose pawn is deleted outside the boundary', () => {
    const state = createChuchustuState(choices);
    activateDomain(state, 'white');
    state.board[8][2] = '';
    state.board[0][2] = PIECES.white.pawn;
    state.pendingPromotions.push({ row: 0, col: 2, color: 'white' });
    collapseBoard(state);
    assert.deepEqual(state.pendingPromotions, []);
});

test('Endless Boundary permits movement but only adjacent normal captures', () => {
    const state = createChuchustuState({
        white: DOMAIN_TYPES.BOUNDARY,
        black: DOMAIN_TYPES.BATTLEFIELD
    });
    state.board = Array.from({ length: 8 }, () => Array(8).fill(''));
    state.board[7][4] = PIECES.white.king;
    state.board[0][4] = PIECES.black.king;
    state.board[4][4] = PIECES.white.rook;
    state.board[4][5] = PIECES.black.pawn;
    state.board[4][7] = PIECES.black.rook;
    activateDomain(state, 'white');
    const moves = getPseudoMoves(state, 4, 4);
    assert(moves.some(move => move.row === 4 && move.col === 5));
    assert(!moves.some(move => move.row === 4 && move.col === 7));
    assert(moves.some(move => move.row === 3 && move.col === 4));
});

test('knights cannot capture during Endless Boundary', () => {
    const state = createChuchustuState({
        white: DOMAIN_TYPES.BOUNDARY,
        black: DOMAIN_TYPES.BATTLEFIELD
    });
    state.board = Array.from({ length: 8 }, () => Array(8).fill(''));
    state.board[7][4] = PIECES.white.king;
    state.board[0][4] = PIECES.black.king;
    state.board[4][4] = PIECES.white.knight;
    state.board[2][5] = PIECES.black.pawn;
    activateDomain(state, 'white');
    assert(!getPseudoMoves(state, 4, 4).some(move => move.row === 2 && move.col === 5));
});

test('check detection obeys the active domain capture rule', () => {
    const state = createChuchustuState({
        white: DOMAIN_TYPES.BOUNDARY,
        black: DOMAIN_TYPES.BATTLEFIELD
    });
    state.board = Array.from({ length: 8 }, () => Array(8).fill(''));
    state.board[7][7] = PIECES.white.king;
    state.board[0][0] = PIECES.black.king;
    state.board[0][7] = PIECES.white.rook;
    activateDomain(state, 'white');
    assert.equal(isInCheck(state, 'black'), false);
    state.board[0][7] = '';
    state.board[0][1] = PIECES.white.rook;
    assert.equal(isInCheck(state, 'black'), true);
});

test('checkmate evaluation works on both Battlefield and Boundary boards', () => {
    for (const domain of [DOMAIN_TYPES.BATTLEFIELD, DOMAIN_TYPES.BOUNDARY]) {
        const state = createChuchustuState({ white: domain, black: DOMAIN_TYPES.BATTLEFIELD });
        activateDomain(state, 'white');
        const size = state.board.length;
        state.board = Array.from({ length: size }, () => Array(size).fill(''));
        state.board[0][0] = PIECES.black.king;
        state.board[1][1] = PIECES.white.queen;
        state.board[2][2] = PIECES.white.king;
        assert.equal(isCheckmate(state, 'black'), true);
    }
});

test('material values ignore kings and use standard piece values', () => {
    const state = createChuchustuState(choices);
    assert.equal(materialScore(state.board, 'white'), 39);
    assert.equal(materialScore(state.board, 'black'), 39);
});

test('moves are rejected after the game has ended', () => {
    const state = createChuchustuState(choices);
    state.gameOver = { winner: 'white', reason: 'checkmate' };
    const before = state.board.map(row => [...row]);
    assert.equal(applyMove(state, 6, 0, 5, 0).ok, false);
    assert.deepEqual(state.board, before);
});

function emptyCastlingState() {
    const state = createChuchustuState(choices);
    state.board = Array.from({ length: 8 }, () => Array(8).fill(''));
    state.board[7][4] = PIECES.white.king;
    state.board[7][0] = PIECES.white.rook;
    state.board[7][7] = PIECES.white.rook;
    state.board[0][4] = PIECES.black.king;
    return state;
}

test('legal kingside and queenside castling move both pieces', () => {
    for (const [side, kingCol, rookCol] of [['kingside', 6, 5], ['queenside', 2, 3]]) {
        const state = emptyCastlingState();
        const castle = getLegalMoves(state, 7, 4).find(move => move.castle?.side === side);
        assert(castle);
        const result = applyMove(state, 7, 4, 7, kingCol);
        assert.equal(result.ok, true);
        assert.equal(state.board[7][kingCol], PIECES.white.king);
        assert.equal(state.board[7][rookCol], PIECES.white.rook);
        assert.deepEqual(state.castlingRights.white, { kingside: false, queenside: false });
    }
});

test('castling is rejected when blocked or while crossing attacked squares', () => {
    const blocked = emptyCastlingState();
    blocked.board[7][5] = PIECES.white.bishop;
    assert(!getLegalMoves(blocked, 7, 4).some(move => move.castle?.side === 'kingside'));

    const attacked = emptyCastlingState();
    attacked.board[0][5] = PIECES.black.rook;
    assert(!getLegalMoves(attacked, 7, 4).some(move => move.castle?.side === 'kingside'));
});

test('castling is rejected from check and onto an attacked final square', () => {
    const checked = emptyCastlingState();
    checked.board[0][4] = '';
    checked.board[0][0] = PIECES.black.king;
    checked.board[0][4] = PIECES.black.rook;
    assert(!getLegalMoves(checked, 7, 4).some(move => move.castle));

    const finalAttacked = emptyCastlingState();
    finalAttacked.board[0][4] = '';
    finalAttacked.board[0][0] = PIECES.black.king;
    finalAttacked.board[0][6] = PIECES.black.rook;
    assert(!getLegalMoves(finalAttacked, 7, 4).some(move => move.castle?.side === 'kingside'));
});

test('moving a king or home rook permanently revokes castling rights', () => {
    const kingState = emptyCastlingState();
    assert.equal(applyMove(kingState, 7, 4, 6, 4).ok, true);
    assert.deepEqual(kingState.castlingRights.white, { kingside: false, queenside: false });

    const rookState = emptyCastlingState();
    assert.equal(applyMove(rookState, 7, 7, 6, 7).ok, true);
    assert.equal(rookState.castlingRights.white.kingside, false);
    assert.equal(rookState.castlingRights.white.queenside, true);
});

test('capturing an eligible rook on its home square revokes that side', () => {
    const state = emptyCastlingState();
    state.board[0][7] = PIECES.black.rook;
    state.currentPlayer = 'black';
    assert.equal(applyMove(state, 0, 7, 7, 7).ok, true);
    assert.equal(state.castlingRights.white.kingside, false);
});

test('Battlefield castling uses shifted coordinates and rights survive collapse', () => {
    const state = emptyCastlingState();
    activateDomain(state, 'white');
    const castle = getLegalMoves(state, 9, 6).find(move => move.castle?.side === 'kingside');
    assert.deepEqual({ row: castle.row, col: castle.col }, { row: 9, col: 8 });
    collapseBoard(state);
    assert.equal(state.castlingRights.white.kingside, true);
});

test('Battlefield castling applies both shifted pieces', () => {
    const state = emptyCastlingState();
    activateDomain(state, 'white');
    assert.equal(applyMove(state, 9, 6, 9, 8).ok, true);
    assert.equal(state.board[9][8], PIECES.white.king);
    assert.equal(state.board[9][7], PIECES.white.rook);
    assert.equal(state.board[9][9], '');
});

test('Battlefield castling simulates the rook move against beyond-edge attacks', () => {
    const state = emptyCastlingState();
    activateDomain(state, 'white');
    state.board[9][11] = PIECES.black.rook;
    assert(!getLegalMoves(state, 9, 6).some(move => move.castle?.side === 'kingside'));
});

test('Boundary attack semantics apply to castling transit squares', () => {
    const state = createChuchustuState({
        white: DOMAIN_TYPES.BOUNDARY,
        black: DOMAIN_TYPES.BATTLEFIELD
    });
    state.board = emptyCastlingState().board;
    state.board[0][5] = PIECES.black.rook;
    activateDomain(state, 'white');
    assert(getLegalMoves(state, 7, 4).some(move => move.castle?.side === 'kingside'));
});

test('missing legacy castling rights default to forfeited', () => {
    const state = emptyCastlingState();
    delete state.castlingRights;
    assert(!getLegalMoves(state, 7, 4).some(move => move.castle));
});

function stateForDomain(type) {
    return createChuchustuState({ white: type, black: DOMAIN_TYPES.BATTLEFIELD });
}

function clearBoard(state) {
    state.board = Array.from({ length: state.board.length }, () => Array(state.board.length).fill(''));
    state.board[7][7] = PIECES.white.king;
    state.board[0][7] = PIECES.black.king;
    return state;
}

test('capturing a king immediately ends the game as checkmate', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.BATTLEFIELD));
    state.board[1][0] = PIECES.white.rook;
    state.board[0][7] = '';
    state.board[0][0] = PIECES.black.king;
    const result = applyMove(state, 1, 0, 0, 0);
    assert.equal(result.ok, true);
    assert.equal(result.kingCaptured, true);
    assert.deepEqual(state.gameOver, { winner: 'white', reason: 'checkmate' });
    assert.equal(applyMove(state, 7, 7, 6, 7).ok, false);
});

test('capturing the enemy king wins even while the mover is checked', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.BATTLEFIELD));
    state.board[0][7] = '';
    state.board[0][4] = PIECES.black.king;
    state.board[1][4] = PIECES.white.rook;
    state.board[7][0] = PIECES.black.rook;
    assert.equal(isInCheck(state, 'white'), true);
    const result = applyMove(state, 1, 4, 0, 4);
    assert.equal(result.ok, true);
    assert.equal(result.kingCaptured, true);
    assert.equal(state.gameOver.winner, 'white');
});

test('Gotham Sanctuary forbids captures and suppresses checks', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.GOTHAM));
    state.board[4][4] = PIECES.white.rook;
    state.board[4][6] = PIECES.black.pawn;
    activateDomain(state, 'white');
    const moves = getPseudoMoves(state, 4, 4);
    assert(!moves.some(move => move.row === 4 && move.col === 6));
    assert(moves.some(move => move.row === 4 && move.col === 5));
    assert.equal(applyMove(state, 4, 4, 4, 6).ok, false);

    state.board[0][7] = '';
    state.board[0][0] = PIECES.black.king;
    state.board[0][1] = PIECES.white.rook;
    assert.equal(isInCheck(state, 'black'), false);
    state.activeDomain = null;
    assert.equal(isInCheck(state, 'black'), true);
    assert.equal(applyMove(state, 4, 4, 4, 6).ok, true);
});

test('Royal Decree gives kings queen rays and knight jumps', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.ROYAL_DECREE));
    state.board[7][7] = '';
    state.board[4][4] = PIECES.white.king;
    activateDomain(state, 'white');
    const moves = getPseudoMoves(state, 4, 4);
    assert(moves.some(move => move.row === 4 && move.col === 7));
    assert(moves.some(move => move.row === 2 && move.col === 5));
});

test('Royal Decree king cannot land on a guarded square and may still castle', () => {
    const guarded = clearBoard(stateForDomain(DOMAIN_TYPES.ROYAL_DECREE));
    guarded.board[7][7] = '';
    guarded.board[4][4] = PIECES.white.king;
    guarded.board[0][5] = PIECES.black.rook;
    activateDomain(guarded, 'white');
    assert(!getLegalMoves(guarded, 4, 4).some(move => move.row === 4 && move.col === 5));

    const castle = emptyCastlingState();
    castle.board[0][4] = '';
    castle.board[0][0] = PIECES.black.king;
    castle.domains.white.type = DOMAIN_TYPES.ROYAL_DECREE;
    activateDomain(castle, 'white');
    assert(getLegalMoves(castle, 7, 4).some(move => move.castle?.side === 'kingside'));
    assert.equal(applyMove(castle, 7, 4, 7, 6).ok, true);
    assert.equal(castle.board[7][5], PIECES.white.rook);
});

test('Singularity Gambit lets a piece escape once but removes it after a second owner turn', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.SINGULARITY));
    state.board[3][2] = PIECES.white.rook;
    activateDomain(state, 'white');
    assert.equal(applyMove(state, 3, 2, 3, 3).ok, true);
    assert.equal(state.board[3][3], PIECES.white.rook);
    assert.equal(applyMove(state, 0, 7, 0, 6).ok, true);
    const result = applyMove(state, 7, 7, 7, 6);
    assert.equal(result.ok, true);
    assert.equal(state.board[3][3], '');
    assert.equal(result.turnResult.singularity.vanished[0].piece, PIECES.white.rook);
});

test('Singularity Gambit pulls adjacent pieces after a full round', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.SINGULARITY));
    state.board[3][2] = PIECES.white.knight;
    activateDomain(state, 'white');
    assert.equal(applyMove(state, 7, 7, 7, 6).ok, true);
    const result = applyMove(state, 0, 7, 0, 6);
    assert.equal(result.ok, true);
    assert.equal(state.board[3][3], PIECES.white.knight);
    assert.deepEqual(result.turnResult.singularity.pulled[0].from, { row: 3, col: 2 });
});

test('a king swallowed by Singularity Gambit loses as by checkmate', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.SINGULARITY));
    state.board[7][7] = '';
    state.board[3][3] = PIECES.white.king;
    activateDomain(state, 'white');
    finishTurn(state, 'white');
    finishTurn(state, 'black');
    finishTurn(state, 'white');
    assert.deepEqual(state.gameOver, { winner: 'black', reason: 'checkmate' });
});

test('Refracted Rank wraps rook, knight, and pawn moves across files', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.REFRACTED));
    state.board[4][0] = PIECES.white.rook;
    state.board[4][7] = PIECES.black.pawn;
    state.board[5][7] = PIECES.white.knight;
    state.board[3][7] = PIECES.white.pawn;
    state.board[2][0] = PIECES.black.bishop;
    activateDomain(state, 'white');
    assert(getPseudoMoves(state, 4, 0).some(move => move.row === 4 && move.col === 7));
    assert(getPseudoMoves(state, 5, 7).some(move => move.row === 7 && move.col === 0));
    assert(getPseudoMoves(state, 3, 7).some(move => move.row === 2 && move.col === 0));
});

test('Refracted Rank applies wrapped attacks and preserves standard castling', () => {
    const attacked = clearBoard(stateForDomain(DOMAIN_TYPES.REFRACTED));
    attacked.board[0][7] = PIECES.black.king;
    attacked.board[0][0] = PIECES.white.rook;
    activateDomain(attacked, 'white');
    assert.equal(isInCheck(attacked, 'black'), true);

    const castle = emptyCastlingState();
    castle.domains.white.type = DOMAIN_TYPES.REFRACTED;
    activateDomain(castle, 'white');
    assert(getLegalMoves(castle, 7, 4).some(move => move.castle?.side === 'kingside'));
    assert.equal(applyMove(castle, 7, 4, 7, 6).ok, true);
    assert.equal(castle.board[7][5], PIECES.white.rook);
});

test('Singularity state survives JSON serialization without Maps', () => {
    const state = clearBoard(stateForDomain(DOMAIN_TYPES.SINGULARITY));
    state.board[3][3] = PIECES.white.rook;
    activateDomain(state, 'white');
    finishTurn(state, 'white');
    const restored = JSON.parse(JSON.stringify(state));
    assert.deepEqual(restored.singularity.occupants['3,3'], {
        color: 'white',
        piece: 'rook',
        ownerTurns: 1
    });
});
