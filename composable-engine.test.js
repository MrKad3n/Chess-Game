import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DOMAIN_TYPES,
    SPECIAL_PIECE_TYPES,
    activateDomain,
    applyMove,
    applySnakeMove,
    buildFfaTopology,
    canActivateDomain,
    collapseBattlefield,
    createMatchConfig,
    createMatchState,
    createPiece,
    defaultArmyPlacements,
    eliminatePlayer,
    finishTurn,
    getLegalMoves,
    getPiece,
    getPlayerDeploymentZones,
    getSnakeMoves,
    isPlayable,
    materialScore,
    promote,
    validateArmyPlacements
} from './engine/index.js';

const player = (id, domain = null) => ({ id, domain });
const empty = state => {
    state.board = Array.from(
        { length: state.topology.height },
        () => Array(state.topology.width).fill(null)
    );
    return state;
};

test('config validates format player limits and state is JSON serializable', () => {
    assert.throws(() => createMatchConfig({ format: 'standard', players: [player('one')] }));
    assert.throws(() => createMatchConfig({ format: 'ffa', players: Array.from({ length: 5 }, (_, index) => player(`${index}`)) }));
    const state = createMatchState();
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    assert.equal(state.board[7][4].type, 'king');
    assert.equal(state.board[7][4].ownerId, 'white');
});

test('standard movement, checks, castling, and promotion remain available', () => {
    const state = createMatchState();
    assert.deepEqual(getLegalMoves(state, 6, 4).map(({ row, col }) => [row, col]), [[5, 4], [4, 4]]);
    state.board[7][5] = null;
    state.board[7][6] = null;
    assert(getLegalMoves(state, 7, 4).some(move => move.castle?.side === 'kingside'));

    empty(state);
    state.board[7][4] = createPiece({ ownerId: 'white', color: 'white', type: 'king' });
    state.board[0][4] = createPiece({ ownerId: 'black', color: 'black', type: 'king' });
    state.board[1][0] = createPiece({ ownerId: 'white', color: 'white', type: 'pawn', forward: [-1, 0] });
    assert.equal(applyMove(state, 1, 0, 0, 0).ok, true);
    assert.equal(promote(state, 0, 0, 'queen'), true);
    assert.equal(state.board[0][0].type, 'queen');
});

test('snake replaces each army except its king and moves as a body', () => {
    const state = createMatchState({
        snake: true,
        players: [
            { id: 'white', snake: true },
            { id: 'black', snake: false }
        ]
    });
    assert.equal(state.board.flat().filter(piece => piece?.ownerId === 'white' && piece.type === 'king').length, 1);
    assert.equal(state.board.flat().filter(piece => piece?.ownerId === 'white' && !['king', 'snake'].includes(piece.type)).length, 0);
    assert.equal(state.board.flat().filter(piece => piece?.ownerId === 'white' && piece.type === 'snake').length, 10);
    const head = state.board.flat().find(piece => piece?.ownerId === 'white' && piece.segmentIndex === 0);
    assert(head);
    const move = getSnakeMoves(state, 'white')[0];
    assert.equal(applySnakeMove(state, move.row, move.col).ok, true);
    assert.equal(getPiece(state, move.row, move.col).segmentIndex, 0);
    assert.equal(materialScore(state, 'white'), 0);
    assert.equal(state.board.flat().filter(piece => piece?.ownerId === 'black' && piece.type === 'pawn').length, 8);
});

test('snake segments cannot be captured', () => {
    const state = empty(createMatchState({
        snake: true,
        players: [
            { id: 'white', snake: true },
            { id: 'black', snake: false }
        ]
    }));
    state.board[4][4] = createPiece({
        ownerId: 'white', color: 'white', type: 'snake', snakeId: 'snake:white', segmentIndex: 0
    });
    state.board[4][5] = createPiece({ ownerId: 'black', color: 'black', type: 'rook' });
    state.currentPlayerId = 'black';
    assert(!getLegalMoves(state, 4, 5).some(move => move.row === 4 && move.col === 4));
});

test('FFA is a fixed cross with four orientations and turn order', () => {
    const state = createMatchState({ format: 'ffa' });
    assert.deepEqual([state.topology.height, state.topology.width], [12, 12]);
    assert.equal(isPlayable(buildFfaTopology(), 0, 0), false);
    assert.equal(isPlayable(buildFfaTopology(), 2, 2), true);
    assert.deepEqual(state.players.map(item => item.color), ['white', 'black', 'blue', 'red']);
    assert.deepEqual(state.board[10][2].forward, [-1, 0]);
    assert.deepEqual(state.board[1][2].forward, [1, 0]);
    assert.deepEqual(state.board[9][1].forward, [0, 1]);
    assert.deepEqual(state.board[2][10].forward, [0, -1]);
    finishTurn(state, 'white');
    assert.equal(state.currentPlayerId, 'black');
    finishTurn(state, 'black');
    assert.equal(state.currentPlayerId, 'blue');
});

test('FFA elimination removes the army and last player wins', () => {
    const state = createMatchState({ format: 'ffa' });
    eliminatePlayer(state, 'black');
    assert.equal(state.board.flat().some(piece => piece?.ownerId === 'black'), false);
    eliminatePlayer(state, 'blue');
    eliminatePlayer(state, 'red');
    assert.deepEqual(state.gameOver, { winnerPlayerId: 'white', reason: 'last player standing' });
});

test('Teams topology centers lanes and voids only missing deployment zones', () => {
    const config = createMatchConfig({
        format: 'teams',
        teams: [
            { id: 'A', players: [player('A1')] },
            { id: 'B', players: [player('B1'), player('B2'), player('B3')] }
        ]
    });
    const state = createMatchState(config);
    assert.deepEqual([state.topology.height, state.topology.width], [8, 24]);
    assert.equal(state.topology.lanes.A.A1, 1);
    assert.equal(isPlayable(state.topology, 7, 0), false);
    assert.equal(isPlayable(state.topology, 4, 0), true);
    assert.equal(state.board[7][12].ownerId, 'A1');
});

test('Teams alternate teams while rotating each roster independently', () => {
    const state = createMatchState({
        format: 'teams',
        teams: [
            { id: 'A', players: [player('A1'), player('A2')] },
            { id: 'B', players: [player('B1'), player('B2')] }
        ]
    });
    const order = [state.currentPlayerId];
    for (let index = 0; index < 4; index++) {
        const actor = state.currentPlayerId;
        finishTurn(state, actor);
        order.push(state.currentPlayerId);
    }
    assert.deepEqual(order, ['A1', 'B1', 'A2', 'B2', 'A1']);
});

test('allied pieces block movement and cannot be captured', () => {
    const state = empty(createMatchState({
        format: 'teams',
        teams: [
            { id: 'A', players: [player('A1'), player('A2')] },
            { id: 'B', players: [player('B1')] }
        ]
    }));
    state.board[4][4] = createPiece({ ownerId: 'A1', teamId: 'A', color: 'a', type: 'rook' });
    state.board[4][6] = createPiece({ ownerId: 'A2', teamId: 'A', color: 'b', type: 'pawn', forward: [-1, 0] });
    const moves = getLegalMoves(state, 4, 4);
    assert(moves.some(move => move.row === 4 && move.col === 5));
    assert(!moves.some(move => move.row === 4 && move.col >= 6));
});

test('one global domain accepts any challenger and compares individual material', () => {
    const state = createMatchState({
        format: 'ffa',
        domains: true,
        players: [
            player('white', DOMAIN_TYPES.BATTLEFIELD),
            player('black', DOMAIN_TYPES.BOUNDARY),
            player('blue', DOMAIN_TYPES.GOTHAM)
        ]
    });
    assert.equal(activateDomain(state, 'white').ok, true);
    finishTurn(state, 'white', { domainCast: true });
    finishTurn(state, 'black');
    assert.equal(canActivateDomain(state, 'blue'), true);
    state.board = state.board.map(row => row.map(piece =>
        piece?.ownerId === 'blue' && piece.type === 'queen' ? null : piece));
    const result = activateDomain(state, 'blue');
    assert.equal(result.winnerId, 'blue');
    assert.equal(state.activeDomain.type, DOMAIN_TYPES.GOTHAM);
});

test('Battlefield expands every topology by two per side and restores it', () => {
    const state = createMatchState({
        format: 'ffa',
        domains: true,
        players: [
            player('white', DOMAIN_TYPES.BATTLEFIELD),
            player('black', DOMAIN_TYPES.BOUNDARY)
        ]
    });
    const before = JSON.parse(JSON.stringify(state.topology));
    activateDomain(state, 'white');
    assert.deepEqual([state.topology.height, state.topology.width], [16, 16]);
    assert.equal(state.board[13][8].type, 'king');
    collapseBattlefield(state);
    assert.deepEqual(state.topology, before);
    assert.equal(state.board[11][6].type, 'king');
});

test('Refracted wraps horizontally on rectangular boards', () => {
    const state = empty(createMatchState({
        format: 'teams',
        domains: true,
        teams: [
            { id: 'A', players: [player('A1', DOMAIN_TYPES.REFRACTED), player('A2')] },
            { id: 'B', players: [player('B1')] }
        ]
    }));
    state.board[4][0] = createPiece({ ownerId: 'A1', teamId: 'A', color: 'a', type: 'rook' });
    state.board[4][15] = createPiece({ ownerId: 'B1', teamId: 'B', color: 'b', type: 'pawn', forward: [1, 0] });
    activateDomain(state, 'A1');
    assert(getLegalMoves(state, 4, 0).some(move => move.row === 4 && move.col === 15));
});

test('Singularity waits one active-player round and is deterministic', () => {
    const state = empty(createMatchState({
        format: 'ffa',
        domains: true,
        players: [
            player('white', DOMAIN_TYPES.SINGULARITY),
            player('black', DOMAIN_TYPES.BOUNDARY),
            player('blue', DOMAIN_TYPES.GOTHAM)
        ]
    }));
    state.board[4][5] = createPiece({ ownerId: 'white', color: 'white', type: 'knight' });
    activateDomain(state, 'white');
    finishTurn(state, 'white');
    finishTurn(state, 'black');
    assert.equal(state.singularity.hazardCount, 0);
    const result = finishTurn(state, 'blue');
    assert.equal(state.singularity.hazardCount, 1);
    assert.equal(result.singularity.pulled.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
});

test('special piece armies respect point limits and custom placement', () => {
    const zone = getPlayerDeploymentZones({ format: 'standard' }, 'white');
    const army = defaultArmyPlacements(zone.backSquares, zone.pawnSquares)
        .map(entry => entry.type === 'queen'
            ? { ...entry, type: SPECIAL_PIECE_TYPES.DRAGON }
            : entry);
    // Dragon costs 8 vs queen 9, so still under 39.
    assert.equal(validateArmyPlacements(army, { pointLimit: 39 }).ok, true);
    const over = [...army, { row: 5, col: 0, type: SPECIAL_PIECE_TYPES.PHOENIX }];
    assert.equal(validateArmyPlacements(over, { pointLimit: 39 }).ok, false);

    const state = createMatchState({
        specialPieces: true,
        pointLimit: 45,
        players: [
            { id: 'white', army },
            { id: 'black' }
        ]
    });
    assert.equal(state.board[7][3].type, SPECIAL_PIECE_TYPES.DRAGON);
});

test('cannon captures over a screen and golem requires two hits', () => {
    const state = empty(createMatchState({ specialPieces: true }));
    state.board[7][4] = createPiece({ ownerId: 'white', color: 'white', type: 'king' });
    state.board[0][4] = createPiece({ ownerId: 'black', color: 'black', type: 'king' });
    state.board[4][0] = createPiece({ ownerId: 'white', color: 'white', type: SPECIAL_PIECE_TYPES.CANNON });
    state.board[4][2] = createPiece({ ownerId: 'white', color: 'white', type: 'pawn', forward: [-1, 0] });
    state.board[4][5] = createPiece({
        ownerId: 'black', color: 'black', type: SPECIAL_PIECE_TYPES.GOLEM, cracked: false
    });
    assert(getLegalMoves(state, 4, 0).some(move => move.row === 4 && move.col === 5 && move.crackGolem));
    assert.equal(applyMove(state, 4, 0, 4, 5).crackedGolem, true);
    assert.equal(state.board[4][0].type, SPECIAL_PIECE_TYPES.CANNON);
    assert.equal(state.board[4][5].cracked, true);
    state.currentPlayerId = 'white';
    assert.equal(applyMove(state, 4, 0, 4, 5).ok, true);
    assert.equal(state.board[4][5].type, SPECIAL_PIECE_TYPES.CANNON);
});

test('portal mage swaps allies and phoenix respawns after three owner turns', () => {
    const state = empty(createMatchState({ specialPieces: true }));
    state.board[7][4] = createPiece({ ownerId: 'white', color: 'white', type: 'king' });
    state.board[0][4] = createPiece({ ownerId: 'black', color: 'black', type: 'king' });
    state.board[6][4] = createPiece({
        ownerId: 'white', color: 'white', type: SPECIAL_PIECE_TYPES.PORTAL_MAGE
    });
    state.board[5][4] = createPiece({
        ownerId: 'white', color: 'white', type: 'rook'
    });
    assert(getLegalMoves(state, 6, 4).some(move => move.row === 5 && move.col === 4 && move.swap));
    assert.equal(applyMove(state, 6, 4, 5, 4).swapped, true);
    assert.equal(state.board[5][4].type, SPECIAL_PIECE_TYPES.PORTAL_MAGE);
    assert.equal(state.board[6][4].type, 'rook');

    const phoenixState = empty(createMatchState({ specialPieces: true }));
    phoenixState.board[7][4] = createPiece({ ownerId: 'white', color: 'white', type: 'king' });
    phoenixState.board[0][4] = createPiece({ ownerId: 'black', color: 'black', type: 'king' });
    phoenixState.board[4][4] = createPiece({
        ownerId: 'white', color: 'white', type: SPECIAL_PIECE_TYPES.PHOENIX, forward: [-1, 0]
    });
    phoenixState.board[4][3] = createPiece({ ownerId: 'black', color: 'black', type: 'rook' });
    phoenixState.currentPlayerId = 'black';
    assert.equal(applyMove(phoenixState, 4, 3, 4, 4).ok, true);
    assert.equal(phoenixState.phoenixRespawns.length, 1);
    finishTurn(phoenixState, 'white');
    finishTurn(phoenixState, 'black');
    finishTurn(phoenixState, 'white');
    finishTurn(phoenixState, 'black');
    const respawn = finishTurn(phoenixState, 'white');
    assert.equal(respawn.phoenix.length, 1);
    assert.equal(phoenixState.board[7][respawn.phoenix[0].col].type, SPECIAL_PIECE_TYPES.PHOENIX);
});
