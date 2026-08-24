import {
    DOMAIN_TYPES,
    activateDomain,
    applyMove as applyChuchustuMove,
    canActivateDomain,
    createCastlingRights,
    createChuchustuState,
    finishTurn as finishChuchustuTurn,
    getLegalMoves as getChuchustuLegalMoves,
    getSingularityCenters,
    isCheckmate as isChuchustuCheckmate,
    isInCheck as isChuchustuInCheck,
    promote as promoteChuchustuPawn
} from './chess-engine.js';
import { animationSystem } from './js/vfx/animation-system.js';
import { particles } from './js/vfx/particle-engine.js';
import {
    animateMove,
    disintegrateRemovedPieces,
    prepareBoardResize,
    snapshotBoardLayout,
    snapshotMove
} from './js/vfx/board-effects.js';
import {
    playDomainActivation,
    playDomainExpiry,
    playDomainTurn,
    updateDomainPresentation
} from './js/vfx/domain-effects.js';
import { emitSound, SOUND_CUES } from './js/audio/sound-hooks.js';
import './js/audio/web-audio-engine.js';
import { showArcaneDialog } from './js/vfx/dialog-system.js';
import { cancelCutscene } from './js/vfx/cutscene-system.js';
import { domainLabel } from './js/vfx/domain-registry.js';
import { createComposableController } from './js/multiplayer/composable-controller.js';
import { createStoryMode } from './story/story-mode.js';

document.addEventListener('click', event => {
    if (event.target.closest('button:not(:disabled)')) emitSound(SOUND_CUES.CLICK);
});

// Chess pieces represented as Unicode characters
const pieces = {
    white: {
        king: '♔',
        queen: '♕',
        rook: '♖',
        bishop: '♗',
        knight: '♘',
        pawn: '♙'
    },
    black: {
        king: '♚',
        queen: '♛',
        rook: '♜',
        bishop: '♝',
        knight: '♞',
        pawn: '♟'
    }
};

// Game state
let gameMode = null; // 'classic' or 'snake'
let connectionType = null; // 'local' or 'online'
let gameCode = null;
let board = [];
let currentPlayer = 'white';
let selectedSquare = null;
let selectedPiece = null;
let validMoves = [];
let selectedPane = 'center';
let clickedPane = 'center';
let castlingRights = createLegacyCastlingRights();

function createLegacyCastlingRights(eligible = true) {
    return {
        white: { kingside: eligible, queenside: eligible },
        black: { kingside: eligible, queenside: eligible }
    };
}

// Chuchustu mode variables
let domainChoices = {
    white: DOMAIN_TYPES.BATTLEFIELD,
    black: DOMAIN_TYPES.BATTLEFIELD
};
let chuchustuState = null;
let visualEvent = null;
let lastVisualEventId = null;
let lastGameOverKey = null;

particles.init();
particles.setAmbient(false);

// Snake mode variables
let snakePlayer = null; // 'white' or 'black'
let snakeBody = []; // Array of {row, col} positions, [0] is head
let opponentKingPos = null;

// Pawn promotion variables
let pendingPromotion = null; // {row, col, color} when pawn needs promotion
let legacyGameOver = false;

// Online multiplayer variables
let isHost = false;
let myColor = null; // 'white' or 'black'
let opponentConnected = false;
let gameStateChannel = null;
let syncInterval = null;
const GAME_API = '/.netlify/functions/game';
const MODE_TITLES = {
    classic: 'Classic Chess',
    snake: 'Snake Chess',
    chuchustu: 'Chuchustu Chess'
};
let pendingJoin = null;
const composableController = createComposableController({
    showScreen,
    getConnectionType: () => connectionType
});
const storyMode = createStoryMode({ showScreen, composableController });

function createVisualEvent(type, payload = {}) {
    visualEvent = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        type,
        payload,
        createdAt: Date.now()
    };
    lastVisualEventId = visualEvent.id;
    return visualEvent;
}

function announceVisual(text) {
    const announcer = document.getElementById('visual-announcer');
    if (announcer) announcer.textContent = text;
}

function presentGameOver(message) {
    if (!message || lastGameOverKey === message) return;
    lastGameOverKey = message;
    announceVisual(message);
    emitSound(SOUND_CUES.GAME_OVER, { message });
    animationSystem.flash({ color: 'rgba(207, 163, 255, .34)', duration: 0.6 });
    animationSystem.shake({ intensity: 7, duration: 0.55 });
}

async function runVisualEvent(event, context = {}) {
    if (!event) return;
    const payload = event.payload || {};
    try {
    await animationSystem.enqueue(async () => {
        if (event.type === 'move') {
            let moveSnapshot = context.moveSnapshot;
            let castleSnapshot = context.castleSnapshot;
            if (moveSnapshot && context.beforeLayout?.size === 12 && board.length === 8) {
                moveSnapshot = {
                    ...moveSnapshot,
                    to: {
                        row: moveSnapshot.to.row - 2,
                        col: moveSnapshot.to.col - 2
                    }
                };
                if (castleSnapshot) {
                    castleSnapshot = {
                        ...castleSnapshot,
                        to: {
                            row: castleSnapshot.to.row - 2,
                            col: castleSnapshot.to.col - 2
                        }
                    };
                }
            }
            await Promise.all([
                animateMove(moveSnapshot),
                castleSnapshot ? animateMove(castleSnapshot, { silent: true }) : Promise.resolve()
            ]);
            if (context.pullSnapshots?.length) {
                emitSound(SOUND_CUES.SINGULARITY_PULL, {
                    count: context.pullSnapshots.length
                });
                await Promise.all(context.pullSnapshots.map(snapshot =>
                    animateMove(snapshot, { silent: true })
                ));
            }
            if (payload.singularity?.vanished?.length) {
                emitSound(SOUND_CUES.SINGULARITY_VANISH, {
                    count: payload.singularity.vanished.length
                });
                await disintegrateRemovedPieces(
                    context.beforeLayout,
                    payload.singularity.vanished
                );
            }
            if (payload.expired) {
                await playDomainExpiry({
                    type: payload.expired.type,
                    collapse: payload.expired.collapse,
                    beforeLayout: context.beforeLayout
                });
            } else if (payload.activeDomain) {
                playDomainTurn(payload.activeDomain);
            }
            if (payload.check) {
                emitSound(SOUND_CUES.CHECK, { color: payload.currentPlayer });
                animationSystem.shake({ intensity: 3, duration: 0.25 });
            }
        } else if (event.type === 'domain-activate' || event.type === 'domain-clash') {
            await playDomainActivation({
                actor: payload.actor,
                caster: payload.actor,
                domainType: payload.domainType,
                result: payload.result,
                activeDomain: payload.activeDomain,
                gameOver: payload.gameOver || null,
                beforeLayout: context.beforeLayout,
                boardResizeStage: context.boardResizeStage
            });
        } else if (event.type === 'promotion') {
            let promotionMove = context.moveSnapshot;
            if (promotionMove && context.beforeLayout?.size === 12 && board.length === 8) {
                promotionMove = {
                    ...promotionMove,
                    to: { row: promotionMove.to.row - 2, col: promotionMove.to.col - 2 }
                };
            }
            if (context.replayEmbeddedMove && promotionMove) await animateMove(promotionMove);
            if (context.replayEmbeddedMove && context.pullSnapshots?.length) {
                emitSound(SOUND_CUES.SINGULARITY_PULL, {
                    count: context.pullSnapshots.length
                });
                await Promise.all(context.pullSnapshots.map(snapshot =>
                    animateMove(snapshot, { silent: true })
                ));
            }
            if (context.replayEmbeddedMove && payload.move?.singularity?.vanished?.length) {
                emitSound(SOUND_CUES.SINGULARITY_VANISH, {
                    count: payload.move.singularity.vanished.length
                });
                await disintegrateRemovedPieces(
                    context.beforeLayout,
                    payload.move.singularity.vanished
                );
            }
            if (context.replayEmbeddedMove && payload.move?.expired) {
                await playDomainExpiry({
                    type: payload.move.expired.type,
                    collapse: payload.move.expired.collapse,
                    beforeLayout: context.beforeLayout
                });
            }
            const square = document.querySelector(
                `#chessboard .square[data-row="${payload.row}"][data-col="${payload.col}"]`
            );
            particles.burstAtElement(square, {
                count: 42,
                colors: ['#f0d58d', '#b484ff', '#ffffff'],
                speed: 115,
                gravity: -14
            });
            emitSound(SOUND_CUES.PROMOTE, payload);
            await animationSystem.flash({ color: 'rgba(239, 213, 143, .3)', duration: 0.35 });
        }
        updateDomainPresentation(chuchustuState?.activeDomain || null);
    });
    } catch (error) {
        console.error('Visual event failed:', error);
        updateDomainPresentation(chuchustuState?.activeDomain || null);
    }
}

async function saveRemoteState(code, state) {
    const res = await fetch(GAME_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, state })
    });
    if (!res.ok) throw new Error('Failed to save game state');
    return res.json();
}

async function loadRemoteState(code) {
    const res = await fetch(`${GAME_API}?code=${code}`);
    if (!res.ok) return null;
    return res.json();
}

// Menu Navigation
document.querySelectorAll('.menu-btn').forEach(btn => {
    btn.addEventListener('click', async function() {
        const mode = this.getAttribute('data-mode');
        if (mode) {
            gameMode = mode;
            if (gameMode === 'chuchustu') {
                showDomainSetup(connectionType === 'online' ? 'host' : 'local');
            } else if (connectionType === 'online') {
                await setupOnlineGame();
            } else {
                startGame();
            }
        }
    });
});

document.getElementById('local-btn').addEventListener('click', () => {
    if (composableController.gameCode || composableController.lobby) composableController.reset();
    connectionType = 'local';
    gameMode = null;
    document.getElementById('mode-title').textContent = 'Local Play';
    showScreen('connection-menu');
});

document.getElementById('online-btn').addEventListener('click', () => {
    if (composableController.gameCode || composableController.lobby) composableController.reset();
    connectionType = 'online';
    gameMode = null;
    document.getElementById('mode-title').textContent = 'Online Play';
    showScreen('connection-menu');
});

document.getElementById('story-btn').addEventListener('click', () => {
    if (composableController.gameCode || composableController.lobby || composableController.active) {
        composableController.reset();
    }
    connectionType = 'local';
    gameMode = null;
    storyMode.openMenu();
});

document.getElementById('story-new-btn').addEventListener('click', () => {
    storyMode.startNew();
});

document.getElementById('story-continue-btn').addEventListener('click', () => {
    storyMode.continueSave();
});

document.getElementById('story-back-btn').addEventListener('click', () => {
    showScreen('main-menu');
});

document.getElementById('back-to-main').addEventListener('click', () => {
    if (composableController.gameCode || composableController.lobby || composableController.active) {
        composableController.reset();
    }
    showScreen('main-menu');
});

document.getElementById('back-to-connection').addEventListener('click', () => {
    if (composableController.gameCode || composableController.lobby || composableController.active) {
        composableController.reset();
        showScreen('connection-menu');
        return;
    }
    clearOnlineLobbySession();
    showScreen('connection-menu');
});

document.getElementById('back-from-domains').addEventListener('click', () => {
    if (pendingJoin) {
        pendingJoin = null;
        showScreen('main-menu');
    } else {
        showScreen('connection-menu');
    }
});

document.getElementById('confirm-domains-btn').addEventListener('click', async () => {
    const whiteChoice = document.querySelector('input[name="white-domain"]:checked')?.value;
    const blackChoice = document.querySelector('input[name="black-domain"]:checked')?.value;
    if (!document.getElementById('white-domain-picker').classList.contains('hidden') && whiteChoice) {
        domainChoices.white = whiteChoice;
    }
    if (!document.getElementById('black-domain-picker').classList.contains('hidden') && blackChoice) {
        domainChoices.black = blackChoice;
    }

    if (connectionType === 'local') {
        startGame();
    } else if (pendingJoin) {
        const { code, mode } = pendingJoin;
        pendingJoin = null;
        await completeJoinOnlineGame(code, mode);
    } else {
        await setupOnlineGame();
    }
});

document.getElementById('start-online-btn').addEventListener('click', async () => {
    if (composableController.lobby?.schemaVersion === 2) {
        await composableController.hostStart();
        return;
    }
    if (!opponentConnected) {
        await showArcaneDialog({
            title: 'The Chamber Is Empty',
            message: 'Your opponent has not entered the summoning chamber yet.',
            confirmLabel: 'Keep Waiting'
        });
        return;
    }
    startGame();
});

document.getElementById('copy-link-btn').addEventListener('click', async () => {
    const linkInput = document.getElementById('game-link');
    try {
        await navigator.clipboard.writeText(linkInput.value);
    } catch {
        linkInput.select();
        document.execCommand('copy');
    }
    document.querySelector('.wait-text').textContent = 'Invitation copied. Awaiting your opponent...';
});

document.getElementById('menu-btn').addEventListener('click', async () => {
    if (animationSystem.locked) return;
    const confirmed = await showArcaneDialog({
        title: 'Abandon This Match?',
        message: 'Returning to the main menu will dissolve the current game.',
        confirmLabel: 'Leave Match',
        cancelLabel: 'Continue Playing'
    });
    if (confirmed) {
        showScreen('main-menu');
        resetGameState();
    }
});

function showScreen(screenId) {
    const screens = [...document.querySelectorAll('.menu-screen, #game-screen, #story-screen')];
    const incoming = document.getElementById(screenId);
    const outgoing = screens.find(screen => !screen.classList.contains('hidden') && screen !== incoming);
    emitSound(SOUND_CUES.NAVIGATE, { screen: screenId });
    const activePresentationDomain = () => {
        if (screenId !== 'game-screen') return null;
        if (composableController.active && composableController.state?.activeDomain) {
            const active = composableController.state.activeDomain;
            return {
                type: active.type,
                caster: active.casterId,
                turnsRemaining: active.turnsRemaining
            };
        }
        return chuchustuState?.activeDomain || null;
    };
    if (!outgoing) {
        screens.forEach(screen => screen.classList.toggle('hidden', screen !== incoming));
        updateDomainPresentation(activePresentationDomain());
        return;
    }
    animationSystem.enqueue(
        () => animationSystem.transitionScreen(outgoing, incoming),
        { lock: true }
    ).catch(error => {
        console.error('Screen transition failed:', error);
        incoming.classList.remove('hidden');
    }).finally(() => {
        screens.forEach(screen => {
            if (screen !== incoming) screen.classList.add('hidden');
        });
        updateDomainPresentation(activePresentationDomain());
    });
}

function showDomainSetup(role) {
    const whitePicker = document.getElementById('white-domain-picker');
    const blackPicker = document.getElementById('black-domain-picker');
    whitePicker.classList.toggle('hidden', role === 'joiner');
    blackPicker.classList.toggle('hidden', role === 'host');
    document.getElementById('domain-setup-instructions').textContent =
        role === 'local'
            ? 'Choose one once-per-game domain for each player.'
            : `Choose ${role === 'host' ? "White's" : "Black's"} once-per-game domain.`;
    showScreen('domain-menu');
}

async function setupOnlineGame() {
    clearOnlineLobbySession();
    // Generate a unique game code
    gameCode = generateGameCode();
    isHost = true;
    myColor = 'white'; // Host is always white
    
    const gameUrl = `${window.location.origin}${window.location.pathname}?game=${gameCode}&mode=${gameMode}`;
    document.getElementById('game-link').value = gameUrl;
    
    // Initialize host game state in remote DB
    const gameState = {
        mode: gameMode,
        host: true,
        players: 1,
        joinerReady: false,
        currentPlayer: 'white',
        board: null,
        snakePlayer: null,
        snakeBody: null,
        opponentKingPos: null,
        domainChoices: gameMode === 'chuchustu' ? { white: domainChoices.white, black: null } : null,
        chuchustuState: null,
        visualEvent: null,
        pendingPromotion: null,
        castlingRights: null,
        lastUpdate: Date.now(),
        lastMoveBy: 'initial'
    };
    await saveRemoteState(gameCode, gameState);
    
    console.log('Game created:', gameCode, 'Waiting for player 2...');
    
    showScreen('online-menu');
    
    // Start checking for opponent
    checkForOpponent();
}

function clearOnlineLobbySession() {
    if (window.opponentCheckInterval) {
        clearInterval(window.opponentCheckInterval);
        window.opponentCheckInterval = null;
    }
    gameCode = null;
    isHost = false;
    myColor = null;
    opponentConnected = false;
    const waitText = document.querySelector('.wait-text');
    if (waitText) {
        waitText.textContent = 'Waiting for opponent to join...';
        waitText.style.removeProperty('color');
        waitText.style.removeProperty('animation');
    }
    const startBtn = document.getElementById('start-online-btn');
    if (startBtn) {
        startBtn.style.removeProperty('background');
        startBtn.disabled = false;
    }
}

function generateGameCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function startGame(remoteState = null) {
    showScreen('game-screen');
    
    // Set game mode title
    document.getElementById('game-mode-title').textContent = MODE_TITLES[gameMode];
    
    // Initialize board based on mode
    if (gameMode === 'classic') {
        initClassicGame();
    } else if (gameMode === 'snake') {
        initSnakeGame();
    } else {
        initChuchustuGame(remoteState);
    }
    
    // If online mode, start syncing
    if (connectionType === 'online') {
        startOnlineSync();
        updateOnlineStatus();
    }
}

function resetGameState() {
    cancelCutscene();
    composableController.reset();
    gameMode = null;
    connectionType = null;
    gameCode = null;
    board = [];
    currentPlayer = 'white';
    selectedSquare = null;
    selectedPiece = null;
    validMoves = [];
    selectedPane = 'center';
    clickedPane = 'center';
    castlingRights = createLegacyCastlingRights();
    domainChoices = {
        white: DOMAIN_TYPES.BATTLEFIELD,
        black: DOMAIN_TYPES.BATTLEFIELD
    };
    chuchustuState = null;
    visualEvent = null;
    lastVisualEventId = null;
    lastGameOverKey = null;
    updateDomainPresentation(null);
    pendingJoin = null;
    snakePlayer = null;
    snakeBody = [];
    opponentKingPos = null;
    isHost = false;
    myColor = null;
    opponentConnected = false;
    pendingPromotion = null;
    legacyGameOver = false;
    
    // Clear sync interval
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
    }
    
    // Clear opponent check interval
    if (window.opponentCheckInterval) {
        clearInterval(window.opponentCheckInterval);
        window.opponentCheckInterval = null;
    }
    
    // Remove online status display
    const statusDiv = document.getElementById('online-status');
    if (statusDiv) {
        statusDiv.remove();
    }
    document.getElementById('promotion-menu')?.remove();
}

// Initialize classic chess game
function initClassicGame() {
    castlingRights = createLegacyCastlingRights();
    board = [
        ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'],
        ['♟', '♟', '♟', '♟', '♟', '♟', '♟', '♟'],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['♙', '♙', '♙', '♙', '♙', '♙', '♙', '♙'],
        ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖']
    ];
    
    document.getElementById('snake-info').classList.add('hidden');
    document.getElementById('domain-info').classList.add('hidden');
    renderBoard();
    
    // Update game state if online and host only
    if (connectionType === 'online' && isHost) {
        const timestamp = Date.now();
        const gameState = {
            mode: gameMode,
            host: isHost,
            players: 2,
            currentPlayer: currentPlayer,
            board,
            snakePlayer,
            snakeBody,
            opponentKingPos,
            castlingRights,
            lastUpdate: timestamp,
            lastMoveBy: 'initial',
            message: ''
        };
        saveRemoteState(gameCode, gameState).catch(console.error);
        window.lastSync = timestamp;
        console.log('Host initialized game state');
    }
}

function initChuchustuGame(remoteState = null) {
    if (remoteState?.chuchustuState) {
        domainChoices = remoteState.domainChoices;
        chuchustuState = remoteState.chuchustuState;
        if (!chuchustuState.castlingRights) {
            chuchustuState.castlingRights = createCastlingRights(false);
        }
        if (chuchustuState.activeDomain?.type === DOMAIN_TYPES.SINGULARITY
            && !chuchustuState.singularity) {
            chuchustuState.singularity = { occupants: {}, pliesSincePull: 0 };
        }
    } else {
        chuchustuState = createChuchustuState(domainChoices);
    }
    board = chuchustuState.board;
    currentPlayer = chuchustuState.currentPlayer;
    pendingPromotion = chuchustuState.pendingPromotions[0] || null;
    document.getElementById('snake-info').classList.add('hidden');
    document.getElementById('domain-info').classList.remove('hidden');
    renderBoard();
    updateDomainInfo();

    if (connectionType === 'online' && isHost && !remoteState) {
        updateGameState();
    }
}

function domainDisplayName(type) {
    return domainLabel(type);
}

function updateDomainInfo() {
    const panel = document.getElementById('domain-info');
    panel.classList.toggle('hidden', gameMode !== 'chuchustu');
    if (gameMode !== 'chuchustu' || !chuchustuState) return;

    for (const color of ['white', 'black']) {
        const card = document.getElementById(`${color}-domain-card`);
        card.querySelector('.domain-name').textContent = domainDisplayName(chuchustuState.domains[color].type);
        card.querySelector('.domain-use-status').textContent =
            chuchustuState.domains[color].used ? 'Domain used' : 'Domain ready';
    }

    const active = chuchustuState.activeDomain;
    const status = document.getElementById('active-domain-status');
    if (!active) {
        status.textContent = 'No active domain';
    } else {
        const clashText = chuchustuState.clashWindow
            ? ` — ${chuchustuState.clashWindow.responder} may clash now`
            : '';
        status.textContent =
            `${domainDisplayName(active.type)}: ${active.caster}, ${active.turnsRemaining} turns${clashText}`;
    }

    const activateButton = document.getElementById('activate-domain-btn');
    activateButton.disabled = !canMakeMove()
        || !canActivateDomain(chuchustuState, currentPlayer)
        || Boolean(pendingPromotion)
        || Boolean(chuchustuState.gameOver);
    updateDomainPresentation(chuchustuState.activeDomain);
}

// Initialize snake chess game
function initSnakeGame() {
    castlingRights = createLegacyCastlingRights();
    document.getElementById('domain-info').classList.add('hidden');
    // Randomly choose which player has the snake
    snakePlayer = Math.random() < 0.5 ? 'white' : 'black';
    
    if (snakePlayer === 'white') {
        // White has snake, black has normal pieces
        board = [
            ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'],
            ['♟', '♟', '♟', '♟', '♟', '♟', '♟', '♟'],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '♔', '', '', '']
        ];
        
        // Initialize snake for white (10 segments) - starting in front of king
        snakeBody = [
            {row: 6, col: 4}, {row: 6, col: 3}, {row: 6, col: 2}, {row: 6, col: 1},
            {row: 5, col: 1}, {row: 5, col: 2}, {row: 5, col: 3}, {row: 5, col: 4},
            {row: 5, col: 5}, {row: 5, col: 6}
        ];
        opponentKingPos = {row: 0, col: 4};
    } else {
        // Black has snake, white has normal pieces
        board = [
            ['', '', '', '', '♚', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['♙', '♙', '♙', '♙', '♙', '♙', '♙', '♙'],
            ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖']
        ];
        
        // Initialize snake for black (10 segments) - starting in front of king
        snakeBody = [
            {row: 1, col: 4}, {row: 1, col: 3}, {row: 1, col: 2}, {row: 1, col: 1},
            {row: 2, col: 1}, {row: 2, col: 2}, {row: 2, col: 3}, {row: 2, col: 4},
            {row: 2, col: 5}, {row: 2, col: 6}
        ];
        opponentKingPos = {row: 7, col: 4};
    }
    
    // Show snake info
    document.getElementById('snake-info').classList.remove('hidden');
    document.getElementById('snake-player').textContent = 
        snakePlayer.charAt(0).toUpperCase() + snakePlayer.slice(1);
    updateKingLocation();
    
    renderBoard();
    
    // Update game state if online and host only
    if (connectionType === 'online' && isHost) {
        const timestamp = Date.now();
        const gameState = {
            mode: gameMode,
            host: isHost,
            players: 2,
            currentPlayer: currentPlayer,
            board,
            snakePlayer,
            snakeBody,
            opponentKingPos,
            castlingRights,
            lastUpdate: timestamp,
            lastMoveBy: 'initial',
            message: ''
        };
        saveRemoteState(gameCode, gameState).catch(console.error);
        window.lastSync = timestamp;
        console.log('Host initialized snake game state');
    }
}

function updateKingLocation() {
    if (opponentKingPos) {
        const col = String.fromCharCode(97 + opponentKingPos.col);
        const row = 8 - opponentKingPos.row;
        document.getElementById('king-location').textContent = `${col}${row}`;
    }
}

// Render the board
function renderBoard() {
    const chessboard = document.getElementById('chessboard');
    const boardSize = board.length;
    const refracted = gameMode === 'chuchustu'
        && chuchustuState?.activeDomain?.type === DOMAIN_TYPES.REFRACTED;
    const grids = [
        { element: document.getElementById('mirror-board-left'), pane: 'left', visible: refracted },
        { element: chessboard, pane: 'center', visible: true },
        { element: document.getElementById('mirror-board-right'), pane: 'right', visible: refracted }
    ];
    const squareSize = refracted
        ? `min(${boardSize === 12 ? 34 : 46}px, calc((100vw - 54px) / ${boardSize * 3}))`
        : boardSize === 12
            ? 'min(48px, calc((100vw - 50px) / 12))'
            : 'min(70px, calc((100vw - 50px) / 8))';
    const singularityCenters = gameMode === 'chuchustu' && chuchustuState
        ? getSingularityCenters(chuchustuState)
        : [];

    for (const { element, pane, visible } of grids) {
        if (!element) continue;
        element.classList.toggle('hidden', !visible);
        if (!visible) {
            element.innerHTML = '';
            continue;
        }
        element.innerHTML = '';
        element.style.setProperty('--board-size', boardSize);
        element.style.setProperty('--square-size', squareSize);
        for (let row = 0; row < boardSize; row++) {
            for (let col = 0; col < boardSize; col++) {
                const square = document.createElement('div');
                square.classList.add('square', (row + col) % 2 === 0 ? 'light' : 'dark');
                square.dataset.row = row;
                square.dataset.col = col;
                square.dataset.pane = pane;
                square.setAttribute('role', 'gridcell');
                if (gameMode === 'chuchustu' && boardSize === 12
                    && (row < 2 || row > 9 || col < 2 || col > 9)) {
                    square.classList.add('expanded-zone');
                }
                if (gameMode === 'snake') {
                    const snakeIndex = snakeBody.findIndex(segment => segment.row === row && segment.col === col);
                    if (snakeIndex !== -1) {
                        square.classList.add('snake-segment');
                        if (snakeIndex === 0) square.classList.add('snake-head');
                    }
                }
                const isHazard = chuchustuState?.activeDomain?.type === DOMAIN_TYPES.SINGULARITY
                    && singularityCenters.some(center => center.row === row && center.col === col);
                if (isHazard) {
                    square.classList.add('singularity-hazard');
                    const occupied = chuchustuState.singularity?.occupants?.[`${row},${col}`];
                    if (occupied) square.classList.add('singularity-occupied');
                    square.insertAdjacentHTML('beforeend', '<span class="singularity-core" aria-hidden="true"></span>');
                }
                const piece = board[row][col];
                if (piece) {
                    const color = Object.values(pieces.white).includes(piece) ? 'white' : 'black';
                    const type = Object.entries(pieces[color]).find(([, symbol]) => symbol === piece)?.[0] || '';
                    square.setAttribute('aria-label', `${color} ${type}, row ${row + 1}, column ${col + 1}`);
                    square.insertAdjacentHTML('beforeend',
                        `<span class="piece" data-color="${color}" data-piece="${type}">${piece}</span>`);
                    if (chuchustuState?.activeDomain?.type === DOMAIN_TYPES.BOUNDARY) {
                        square.insertAdjacentHTML('afterbegin', '<span class="piece-barrier" aria-hidden="true"></span>');
                    }
                    if (chuchustuState?.activeDomain?.type === DOMAIN_TYPES.ROYAL_DECREE && type === 'king') {
                        square.classList.add('royal-king');
                    }
                } else {
                    square.setAttribute('aria-label', `Empty square, row ${row + 1}, column ${col + 1}`);
                }
                element.appendChild(square);
            }
        }
    }
    
    updateTurnIndicator();
    if (gameMode === 'chuchustu') updateDomainInfo();
}

document.getElementById('board-viewport').addEventListener('click', handleSquareClick);

// Handle square click
function handleSquareClick(e) {
    const square = e.target.classList.contains('square') ? e.target : e.target.closest('.square');
    if (!square) return;
    if (composableController.active) {
        composableController.handleSquare(square);
        return;
    }
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    clickedPane = square.dataset.pane || 'center';
    
    if (gameMode === 'snake') {
        handleSnakeClick(row, col);
    } else if (gameMode === 'chuchustu') {
        handleChuchustuClick(row, col);
    } else {
        handleClassicClick(row, col);
    }
}

// Handle classic chess click
function handleClassicClick(row, col) {
    if (pendingPromotion) {
        document.getElementById('message').textContent = 'Complete the pawn promotion first.';
        return;
    }
    // Check if player can make a move
    if (!canMakeMove()) {
        document.getElementById('message').textContent = "Wait for your turn!";
        setTimeout(() => document.getElementById('message').textContent = "", 2000);
        return;
    }
    
    const piece = board[row][col];
    
    // If a piece is already selected
    if (selectedSquare) {
        // Try to move the piece
        if (isValidMove(row, col)) {
            console.log(`${myColor} moving piece from ${selectedSquare.row},${selectedSquare.col} to ${row},${col}`);
            const chosenMove = validMoves.find(move => move.row === row && move.col === col);
            const moveFx = snapshotMove(selectedSquare, { row, col });
            const castleFx = chosenMove?.castle
                ? snapshotMove(chosenMove.castle.rookFrom, chosenMove.castle.rookTo)
                : null;
            const event = createVisualEvent('move', {
                from: { ...selectedSquare },
                to: { row, col },
                fromPane: selectedPane,
                toPane: clickedPane,
                captured: moveFx.capturedPiece || null,
                castle: chosenMove?.castle || null
            });
            
            // Switch player first, then save the move
            switchPlayer();
            movePiece(selectedSquare.row, selectedSquare.col, row, col);
            event.payload.check = !pendingPromotion && isInCheck(currentPlayer);
            event.payload.currentPlayer = currentPlayer;
            clearSelection();
            runVisualEvent(event, { moveSnapshot: moveFx, castleSnapshot: castleFx });
        } else {
            // Select a new piece if it belongs to current player
            clearSelection();
            if (piece && isPieceOwnedByCurrentPlayer(piece)) {
                selectSquare(row, col);
            }
        }
    } else {
        // Select a piece if it belongs to current player
        if (piece && isPieceOwnedByCurrentPlayer(piece)) {
            selectSquare(row, col);
        }
    }
}

function handleChuchustuClick(row, col) {
    if (!canMakeMove() || chuchustuState.gameOver || pendingPromotion) {
        document.getElementById('message').textContent =
            pendingPromotion ? 'Complete the pawn promotion first.' : 'Wait for your turn!';
        return;
    }

    const piece = board[row][col];
    if (selectedSquare) {
        if (isValidMove(row, col)) {
            const chosenMove = validMoves.find(move => move.row === row && move.col === col);
            const moveFx = snapshotMove(selectedSquare, { row, col }, {
                fromPane: selectedPane,
                toPane: clickedPane
            });
            const castleFx = chosenMove?.castle
                ? snapshotMove(chosenMove.castle.rookFrom, chosenMove.castle.rookTo, {
                    fromPane: selectedPane,
                    toPane: clickedPane
                })
                : null;
            const beforeLayout = snapshotBoardLayout();
            const result = applyChuchustuMove(
                chuchustuState,
                selectedSquare.row,
                selectedSquare.col,
                row,
                col
            );
            if (!result.ok) {
                clearSelection();
                return;
            }
            const singularity = result.turnResult?.singularity || { pulled: [], vanished: [] };
            const pullSnapshots = singularity.pulled.map(pull => snapshotMove(pull.from, pull.to));
            const event = createVisualEvent('move', {
                from: { ...selectedSquare },
                to: { row, col },
                fromPane: selectedPane,
                toPane: clickedPane,
                captured: moveFx.capturedPiece || null,
                check: result.check,
                currentPlayer: chuchustuState.currentPlayer,
                activeDomain: chuchustuState.activeDomain ? { ...chuchustuState.activeDomain } : null,
                expired: result.turnResult?.expired || null,
                gameOver: result.gameOver || null,
                castle: result.castle || null,
                kingCaptured: result.kingCaptured || false,
                singularity
            });
            clearSelection();
            syncChuchustuGlobals();
            renderBoard();
            showChuchustuResult(result);
            if (connectionType === 'online') updateGameState();
            runVisualEvent(event, {
                moveSnapshot: moveFx,
                castleSnapshot: castleFx,
                pullSnapshots,
                beforeLayout
            })
                .then(showNextChuchustuPromotion);
        } else {
            clearSelection();
            if (piece && isPieceOwnedByCurrentPlayer(piece)) selectSquare(row, col);
        }
    } else if (piece && isPieceOwnedByCurrentPlayer(piece)) {
        selectSquare(row, col);
    }
}

function syncChuchustuGlobals() {
    board = chuchustuState.board;
    currentPlayer = chuchustuState.currentPlayer;
    pendingPromotion = chuchustuState.pendingPromotions[0] || null;
}

function showChuchustuResult(result, prefix = '') {
    const message = document.getElementById('message');
    message.style.color = 'var(--violet-300)';
    message.style.fontSize = '';
    if (chuchustuState.gameOver) {
        const winner = chuchustuState.gameOver.winner;
        message.textContent = winner
            ? `${winner.toUpperCase()} WINS! ${chuchustuState.gameOver.reason}.`
            : `DRAW: ${chuchustuState.gameOver.reason}.`;
        presentGameOver(message.textContent);
        message.style.color = 'var(--danger)';
        return;
    }
    if (result?.gameOver) return;
    if (result?.turnResult?.expired) {
        message.textContent = `${prefix}${domainDisplayName(result.turnResult.expired.type)} ended.`;
    } else if (result?.check) {
        message.textContent = `${currentPlayer.toUpperCase()} is in CHECK!`;
        message.style.color = 'var(--gold-300)';
    } else if (prefix) {
        message.textContent = prefix;
        message.style.color = 'var(--violet-300)';
    } else {
        message.textContent = '';
    }
}

function showNextChuchustuPromotion() {
    pendingPromotion = chuchustuState.pendingPromotions[0] || null;
    if (pendingPromotion) {
        if (connectionType === 'local' || pendingPromotion.color === myColor) {
            showPromotionMenu(pendingPromotion.row, pendingPromotion.col, pendingPromotion.color);
        } else {
            document.getElementById('message').textContent =
                `Waiting for ${pendingPromotion.color} to choose a promotion.`;
        }
    }
}

document.getElementById('activate-domain-btn').addEventListener('click', () => {
    if (gameMode !== 'chuchustu' || !canMakeMove() || pendingPromotion) return;
    const actor = currentPlayer;
    const beforeLayout = snapshotBoardLayout();
    const domainType = chuchustuState.domains[actor].type;
    const previousDomainType = chuchustuState.activeDomain?.type || null;
    const result = activateDomain(chuchustuState, actor);
    if (!result.ok) return;
    const turnResult = finishChuchustuTurn(chuchustuState, actor, { domainCast: true });
    const event = createVisualEvent(result.clash ? 'domain-clash' : 'domain-activate', {
        actor,
        domainType,
        result,
        activeDomain: chuchustuState.activeDomain ? { ...chuchustuState.activeDomain } : null,
        gameOver: chuchustuState.gameOver
    });
    if (chuchustuState.activeDomain?.type === DOMAIN_TYPES.BATTLEFIELD
        && beforeLayout?.size !== chuchustuState.board.length) {
        document.body.classList.add('domain-cutscene-pending');
    }
    if (chuchustuState.activeDomain?.type === DOMAIN_TYPES.REFRACTED
        && previousDomainType !== DOMAIN_TYPES.REFRACTED) {
        document.body.classList.add('domain-layout-pending');
    }
    syncChuchustuGlobals();
    clearSelection();
    renderBoard();
    const boardResizeStage = document.body.classList.contains('domain-cutscene-pending')
        ? prepareBoardResize(beforeLayout, 'expand')
        : null;

    let text;
    if (result.clash) {
        text = result.tied
            ? `DOMAIN CLASH tied — ${result.winner}'s first domain remains active.`
            : `DOMAIN CLASH! ${result.winner.toUpperCase()} wins with less material.`;
    } else {
        text = `${actor.toUpperCase()} activated ${domainDisplayName(chuchustuState.activeDomain?.type || domainChoices[actor])}.`;
    }
    showChuchustuResult({ turnResult }, text);
    if (connectionType === 'online') updateGameState();
    announceVisual(text);
    runVisualEvent(event, { beforeLayout, boardResizeStage }).then(showNextChuchustuPromotion);
});

// Handle snake chess click
function handleSnakeClick(row, col) {
    // Check if player can make a move
    if (!canMakeMove()) {
        document.getElementById('message').textContent = "Wait for your turn!";
        setTimeout(() => document.getElementById('message').textContent = "", 2000);
        return;
    }
    
    if (currentPlayer === snakePlayer) {
        // Snake player's turn - move snake or their king/pieces
        const piece = board[row][col];
        const isKing = piece === (snakePlayer === 'white' ? pieces.white.king : pieces.black.king);
        
        if (selectedSquare) {
            if (isValidMove(row, col)) {
                const chosenMove = validMoves.find(move => move.row === row && move.col === col);
                const moveFx = snapshotMove(selectedSquare, { row, col });
                const castleFx = chosenMove?.castle
                    ? snapshotMove(chosenMove.castle.rookFrom, chosenMove.castle.rookTo)
                    : null;
                const event = createVisualEvent('move', {
                    from: { ...selectedSquare },
                    to: { row, col },
                    captured: moveFx.capturedPiece || null,
                    castle: chosenMove?.castle || null
                });
                const snakeIndex = snakeBody.findIndex(
                    segment => segment.row === selectedSquare.row && segment.col === selectedSquare.col
                );
                const capturesKing = snakeIndex === 0
                    && row === opponentKingPos.row
                    && col === opponentKingPos.col;
                
                // Check if snake is eating an opponent piece
                const targetPiece = board[row][col];
                if (targetPiece) {
                    // Piece is eaten, remove it from the board
                    board[row][col] = '';
                }
                
                // Check if king moved
                const movedPiece = board[selectedSquare.row][selectedSquare.col];
                if (movedPiece === pieces.white.king || movedPiece === pieces.black.king) {
                    opponentKingPos = {row, col};
                    updateKingLocation();
                }
                
                switchPlayer();
                
                // Move snake or regular piece
                if (snakeIndex === 0) {
                    moveSnake(row, col);
                } else {
                    movePiece(selectedSquare.row, selectedSquare.col, row, col);
                }
                
                clearSelection();
                runVisualEvent(event, { moveSnapshot: moveFx, castleSnapshot: castleFx });
                if (capturesKing) {
                    legacyGameOver = true;
                    document.getElementById('message').textContent =
                        `${snakePlayer.toUpperCase()} WINS! Snake ate the king!`;
                    presentGameOver(document.getElementById('message').textContent);
                    if (connectionType === 'online') updateGameState();
                }
            } else {
                clearSelection();
                const snakeIndex = snakeBody.findIndex(s => s.row === row && s.col === col);
                // Allow selection of snake head or own king/pieces
                if (snakeIndex === 0 || isKing || (piece && isPieceOwnedByCurrentPlayer(piece))) {
                    selectSquare(row, col);
                }
            }
        } else {
            // Select snake head, king, or any own piece
            const snakeIndex = snakeBody.findIndex(s => s.row === row && s.col === col);
            if (snakeIndex === 0 || isKing || (piece && isPieceOwnedByCurrentPlayer(piece))) {
                selectSquare(row, col);
            }
        }
    } else {
        // Normal player's turn
        const piece = board[row][col];
        
        if (selectedSquare) {
            if (isValidMove(row, col)) {
                const chosenMove = validMoves.find(move => move.row === row && move.col === col);
                const moveFx = snapshotMove(selectedSquare, { row, col });
                const castleFx = chosenMove?.castle
                    ? snapshotMove(chosenMove.castle.rookFrom, chosenMove.castle.rookTo)
                    : null;
                const event = createVisualEvent('move', {
                    from: { ...selectedSquare },
                    to: { row, col },
                    captured: moveFx.capturedPiece || null,
                    castle: chosenMove?.castle || null
                });
                // Update king position if king moved
                const movedPiece = board[selectedSquare.row][selectedSquare.col];
                if (movedPiece === pieces.white.king || movedPiece === pieces.black.king) {
                    opponentKingPos = {row, col};
                    updateKingLocation();
                }
                
                switchPlayer();
                movePiece(selectedSquare.row, selectedSquare.col, row, col);
                event.payload.check = !pendingPromotion && isInCheck(currentPlayer);
                event.payload.currentPlayer = currentPlayer;
                clearSelection();
                runVisualEvent(event, { moveSnapshot: moveFx, castleSnapshot: castleFx });
            } else {
                clearSelection();
                if (piece && isPieceOwnedByCurrentPlayer(piece)) {
                    selectSquare(row, col);
                }
            }
        } else {
            if (piece && isPieceOwnedByCurrentPlayer(piece)) {
                selectSquare(row, col);
            }
        }
    }
}

// Select a square
function selectSquare(row, col) {
    selectedSquare = { row, col };
    selectedPane = clickedPane;
    
    if (gameMode === 'snake' && currentPlayer === snakePlayer) {
        // For snake, calculate snake moves
        validMoves = calculateSnakeMoves();
    } else if (gameMode === 'chuchustu') {
        selectedPiece = board[row][col];
        validMoves = getChuchustuLegalMoves(chuchustuState, row, col);
    } else {
        // For normal pieces
        selectedPiece = board[row][col];
        validMoves = calculateValidMoves(row, col, selectedPiece);
    }
    
    // Add visual selection
    document.querySelectorAll(`.square[data-row="${row}"][data-col="${col}"]`)
        .forEach(square => square.classList.add('selected'));
    const selectedElement = document.querySelector(
        `#chessboard .square[data-row="${row}"][data-col="${col}"]`
    );
    emitSound(SOUND_CUES.SELECT, { piece: selectedPiece, row, col });
    particles.burstAtElement(selectedElement, {
        count: 7,
        colors: ['#c6a8ff', '#efd58f'],
        speed: 28,
        life: 0.45,
        size: 1.8,
        gravity: -8
    });
    
    highlightValidMoves(validMoves);
}

// Clear selection
function clearSelection() {
    document.querySelectorAll('.square').forEach(sq => {
        sq.classList.remove('selected', 'valid-move', 'valid-capture', 'valid-wrap');
    });
    selectedSquare = null;
    selectedPiece = null;
    validMoves = [];
    selectedPane = 'center';
}

// Move piece
function revokeLegacyCastlingRights(piece, fromRow, fromCol, targetPiece, toRow, toCol) {
    const color = Object.values(pieces.white).includes(piece) ? 'white' : 'black';
    if (piece === pieces[color].king) {
        castlingRights[color].kingside = false;
        castlingRights[color].queenside = false;
    } else if (piece === pieces[color].rook) {
        for (const side of ['kingside', 'queenside']) {
            const home = legacyCastlingLayout(color, side).rookFrom;
            if (fromRow === home.row && fromCol === home.col) castlingRights[color][side] = false;
        }
    }
    if (targetPiece === pieces.white.rook || targetPiece === pieces.black.rook) {
        const targetColor = targetPiece === pieces.white.rook ? 'white' : 'black';
        for (const side of ['kingside', 'queenside']) {
            const home = legacyCastlingLayout(targetColor, side).rookFrom;
            if (toRow === home.row && toCol === home.col) castlingRights[targetColor][side] = false;
        }
    }
}

function movePiece(fromRow, fromCol, toRow, toCol) {
    console.log(`Moving piece: board before:`, JSON.stringify(board));
    const movingPiece = board[fromRow][fromCol];
    const targetPiece = board[toRow][toCol];
    const movingColor = Object.values(pieces.white).includes(movingPiece) ? 'white' : 'black';
    const castle = movingPiece === pieces[movingColor].king && Math.abs(toCol - fromCol) === 2
        ? legacyCastlingLayout(movingColor, toCol > fromCol ? 'kingside' : 'queenside')
        : null;
    revokeLegacyCastlingRights(movingPiece, fromRow, fromCol, targetPiece, toRow, toCol);
    if (castle) {
        board[castle.kingFrom.row][castle.kingFrom.col] = '';
        board[castle.rookFrom.row][castle.rookFrom.col] = '';
        board[castle.kingTo.row][castle.kingTo.col] = movingPiece;
        board[castle.rookTo.row][castle.rookTo.col] = pieces[movingColor].rook;
    } else {
        board[toRow][toCol] = movingPiece;
        board[fromRow][fromCol] = '';
    }
    console.log(`Moving piece: board after:`, JSON.stringify(board));
    console.log(`After move, currentPlayer is now: ${currentPlayer}`);
    if (targetPiece === pieces.white.king || targetPiece === pieces.black.king) {
        legacyGameOver = true;
        pendingPromotion = null;
        renderBoard();
        const winner = movingColor === 'white' ? 'White' : 'Black';
        const message = `CHECKMATE! ${winner} wins by capturing the king!`;
        document.getElementById('message').textContent = message;
        document.getElementById('message').style.color = 'var(--danger)';
        document.getElementById('message').style.fontSize = '1.5em';
        presentGameOver(message);
        if (connectionType === 'online') updateGameState();
        return;
    }
    
    // Check for pawn promotion
    const movedPiece = board[toRow][toCol];
    const isWhitePawn = movedPiece === pieces.white.pawn && toRow === 0;
    const isBlackPawn = movedPiece === pieces.black.pawn && toRow === 7;
    
    if (isWhitePawn || isBlackPawn) {
        const color = isWhitePawn ? 'white' : 'black';
        pendingPromotion = {row: toRow, col: toCol, color};
        showPromotionMenu(toRow, toCol, color);
    }
    
    renderBoard();
    // Only check for check/checkmate if not in promotion (to avoid skipping promotion)
    if (pendingPromotion) {
        if (connectionType === 'online') updateGameState();
        return;
    }
    
    // Check for check or checkmate
    const opponentColor = currentPlayer; // After switchPlayer(), currentPlayer is the opponent
    if (isCheckmate(opponentColor)) {
        legacyGameOver = true;
        const winner = opponentColor === 'white' ? 'Black' : 'White';
        document.getElementById('message').textContent = `CHECKMATE! ${winner} wins!`;
        presentGameOver(document.getElementById('message').textContent);
        document.getElementById('message').style.color = 'var(--danger)';
        document.getElementById('message').style.fontSize = '1.5em';
        
    } else if (isInCheck(opponentColor)) {
        document.getElementById('message').textContent = `${opponentColor.toUpperCase()} is in CHECK!`;
        document.getElementById('message').style.color = 'var(--gold-300)';
    } else {
        document.getElementById('message').textContent = '';
    }
    
    // Update game state AFTER rendering if online
    if (connectionType === 'online') {
        updateGameState();
    }
}

// Move snake
function moveSnake(toRow, toCol) {
    // Add new head position
    snakeBody.unshift({row: toRow, col: toCol});
    
    // Remove tail (last segment)
    snakeBody.pop();
    
    console.log(`After snake move, currentPlayer is now: ${currentPlayer}`);
    
    renderBoard();
    
    // Update game state if online
    if (connectionType === 'online') {
        updateGameState();
    }
}

// Calculate valid snake moves
function calculateSnakeMoves() {
    const head = snakeBody[0];
    const moves = [];
    const whitePieces = Object.values(pieces.white);
    const snakePlayerColor = snakePlayer;
    const snakeIsWhite = snakePlayerColor === 'white';
    
    // Snake can move one square up, down, left, or right
    const directions = [
        [-1, 0],  // up
        [1, 0],   // down
        [0, -1],  // left
        [0, 1]    // right
    ];
    
    directions.forEach(([dr, dc]) => {
        const newRow = head.row + dr;
        const newCol = head.col + dc;
        
        // Check bounds
        if (newRow < 0 || newRow > 7 || newCol < 0 || newCol > 7) return;
        
        // Check if not already part of snake body (except tail, which will move)
        const isSnakeBody = snakeBody.slice(0, -1).some(s => s.row === newRow && s.col === newCol);
        if (isSnakeBody) return;
        
        // Check if square has a piece
        const piece = board[newRow][newCol];
        if (piece) {
            const isWhitePiece = whitePieces.includes(piece);
            
            // Snake can only eat opponent pieces, not its own
            if (isWhitePiece === snakeIsWhite) return; // Same color, can't move there
            
            // Opponent piece - can capture (including the king)
            moves.push({row: newRow, col: newCol});
        } else {
            // Empty square
            moves.push({row: newRow, col: newCol});
        }
    });
    
    return moves;
}

// Check if snake wins by eating the king
function checkSnakeWin() {
    const head = snakeBody[0];
    return head.row === opponentKingPos.row && head.col === opponentKingPos.col;
}

// Switch player
function switchPlayer() {
    currentPlayer = currentPlayer === 'white' ? 'black' : 'white';
    updateTurnIndicator();
}

// Update turn indicator
function updateTurnIndicator() {
    const turnElement = document.getElementById('current-turn');
    turnElement.textContent = `${currentPlayer.charAt(0).toUpperCase() + currentPlayer.slice(1)}'s Turn`;
    turnElement.classList.remove('turn-change');
    requestAnimationFrame(() => turnElement.classList.add('turn-change'));
}

// Check if piece is owned by current player
function isPieceOwnedByCurrentPlayer(piece) {
    const whitePieces = Object.values(pieces.white);
    const blackPieces = Object.values(pieces.black);
    
    if (currentPlayer === 'white') {
        return whitePieces.includes(piece);
    } else {
        return blackPieces.includes(piece);
    }
}

// Check if move is valid
function isValidMove(row, col) {
    return validMoves.some(move => move.row === row && move.col === col);
}

// Find king position for a given color
function findKing(color) {
    const kingPiece = color === 'white' ? pieces.white.king : pieces.black.king;
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            if (board[row][col] === kingPiece) {
                return { row, col };
            }
        }
    }
    return null;
}

// Check if a square is under attack by opponent
function isSquareUnderAttack(row, col, byColor) {
    const opponentPieces = byColor === 'white' ? Object.values(pieces.white) : Object.values(pieces.black);
    if (gameMode === 'snake' && byColor === snakePlayer && snakeBody[0]) {
        const head = snakeBody[0];
        if (Math.abs(head.row - row) + Math.abs(head.col - col) === 1) return true;
    }
    
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece && opponentPieces.includes(piece)) {
                if (piece === pieces[byColor].pawn) {
                    const direction = byColor === 'white' ? -1 : 1;
                    if (row === r + direction && Math.abs(col - c) === 1) return true;
                    continue;
                }
                // Get all possible moves for this piece
                const possibleMoves = calculatePieceMoves(r, c, piece, byColor);
                if (possibleMoves.some(move => move.row === row && move.col === col)) {
                    return true;
                }
            }
        }
    }
    return false;
}

// Calculate moves without check validation (to avoid infinite recursion)
function calculatePieceMoves(row, col, piece, pieceColor) {
    const moves = [];
    const whitePieces = Object.values(pieces.white);
    const isWhite = pieceColor === 'white';
    
    const isSnakeSegment = (r, c) => {
        return gameMode === 'snake' && snakeBody.some(s => s.row === r && s.col === c);
    };
    
    const canMoveTo = (r, c) => {
        if (r < 0 || r > 7 || c < 0 || c > 7) return false;
        // Can't move through or capture snake segments
        if (isSnakeSegment(r, c)) return false;
        const targetPiece = board[r][c];
        if (!targetPiece) return true;
        const targetIsWhite = whitePieces.includes(targetPiece);
        return isWhite !== targetIsWhite;
    };
    
    // Pawn moves
    if (piece === pieces.white.pawn || piece === pieces.black.pawn) {
        const direction = isWhite ? -1 : 1;
        
        if (row + direction >= 0 && row + direction <= 7 && !board[row + direction][col]) {
            moves.push({ row: row + direction, col });
            const startRow = isWhite ? 6 : 1;
            if (row === startRow && !board[row + 2 * direction][col]) {
                moves.push({ row: row + 2 * direction, col });
            }
        }
        
        [-1, 1].forEach(dc => {
            const newCol = col + dc;
            const newRow = row + direction;
            if (newRow >= 0 && newRow <= 7 && newCol >= 0 && newCol <= 7) {
                const targetPiece = board[newRow][newCol];
                if (targetPiece && whitePieces.includes(targetPiece) !== isWhite) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        });
    }
    
    // Rook moves
    if (piece === pieces.white.rook || piece === pieces.black.rook) {
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                if (canMoveTo(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol });
                    if (board[newRow][newCol]) break;
                } else break;
            }
        });
    }
    
    // Bishop moves
    if (piece === pieces.white.bishop || piece === pieces.black.bishop) {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                if (canMoveTo(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol });
                    if (board[newRow][newCol]) break;
                } else break;
            }
        });
    }
    
    // Queen moves
    if (piece === pieces.white.queen || piece === pieces.black.queen) {
        [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                if (canMoveTo(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol });
                    if (board[newRow][newCol]) break;
                } else break;
            }
        });
    }
    
    // Knight moves
    if (piece === pieces.white.knight || piece === pieces.black.knight) {
        [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
            const newRow = row + dr;
            const newCol = col + dc;
            if (canMoveTo(newRow, newCol)) {
                moves.push({ row: newRow, col: newCol });
            }
        });
    }
    
    // King moves
    if (piece === pieces.white.king || piece === pieces.black.king) {
        [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
            const newRow = row + dr;
            const newCol = col + dc;
            // Check bounds
            if (newRow < 0 || newRow > 7 || newCol < 0 || newCol > 7) return;
            
            const targetPiece = board[newRow][newCol];
            // Can move to empty square
            if (!targetPiece) {
                moves.push({ row: newRow, col: newCol });
            } else {
                // Can capture opponent pieces (including snake segments which aren't in board)
                const targetIsWhite = whitePieces.includes(targetPiece);
                if (isWhite !== targetIsWhite) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        });
    }
    
    return moves;
}

// Check if current player's king is in check
function isInCheck(color) {
    const kingPos = findKing(color);
    if (!kingPos) return false;
    
    const opponentColor = color === 'white' ? 'black' : 'white';
    return isSquareUnderAttack(kingPos.row, kingPos.col, opponentColor);
}

// Simulate a move and check if it leaves king in check
function wouldBeInCheck(fromRow, fromCol, toRow, toCol, color) {
    // Save current state
    const originalPiece = board[toRow][toCol];
    const movingPiece = board[fromRow][fromCol];
    
    // Make the move temporarily
    board[toRow][toCol] = movingPiece;
    board[fromRow][fromCol] = '';
    
    // Check if king is in check
    const inCheck = isInCheck(color);
    
    // Restore board
    board[fromRow][fromCol] = movingPiece;
    board[toRow][toCol] = originalPiece;
    
    return inCheck;
}

function legacyCastlingLayout(color, side) {
    const row = color === 'white' ? 7 : 0;
    const kingside = side === 'kingside';
    return {
        side,
        kingFrom: { row, col: 4 },
        kingTo: { row, col: kingside ? 6 : 2 },
        rookFrom: { row, col: kingside ? 7 : 0 },
        rookTo: { row, col: kingside ? 5 : 3 },
        transit: { row, col: kingside ? 5 : 3 },
        between: (kingside ? [5, 6] : [1, 2, 3]).map(col => ({ row, col }))
    };
}

function legacyCastleLeavesKingInCheck(color, layout) {
    const king = board[layout.kingFrom.row][layout.kingFrom.col];
    const rook = board[layout.rookFrom.row][layout.rookFrom.col];
    board[layout.kingFrom.row][layout.kingFrom.col] = '';
    board[layout.rookFrom.row][layout.rookFrom.col] = '';
    board[layout.kingTo.row][layout.kingTo.col] = king;
    board[layout.rookTo.row][layout.rookTo.col] = rook;
    const checked = isInCheck(color);
    board[layout.kingTo.row][layout.kingTo.col] = '';
    board[layout.rookTo.row][layout.rookTo.col] = '';
    board[layout.kingFrom.row][layout.kingFrom.col] = king;
    board[layout.rookFrom.row][layout.rookFrom.col] = rook;
    return checked;
}

function legacyCastleTransitLeavesKingInCheck(color, layout) {
    const king = board[layout.kingFrom.row][layout.kingFrom.col];
    const target = board[layout.transit.row][layout.transit.col];
    board[layout.kingFrom.row][layout.kingFrom.col] = '';
    board[layout.transit.row][layout.transit.col] = king;
    const checked = isInCheck(color);
    board[layout.kingFrom.row][layout.kingFrom.col] = king;
    board[layout.transit.row][layout.transit.col] = target;
    return checked;
}

function getLegacyCastlingMoves(row, col, color) {
    const kingSymbol = pieces[color].king;
    const rookSymbol = pieces[color].rook;
    const opponent = color === 'white' ? 'black' : 'white';
    if (board[row]?.[col] !== kingSymbol || isInCheck(color)) return [];
    const isSnakeSquare = square => gameMode === 'snake'
        && snakeBody.some(segment => segment.row === square.row && segment.col === square.col);
    const moves = [];
    for (const side of ['kingside', 'queenside']) {
        if (!castlingRights[color]?.[side]) continue;
        const layout = legacyCastlingLayout(color, side);
        if (row !== layout.kingFrom.row || col !== layout.kingFrom.col) continue;
        if (board[layout.rookFrom.row][layout.rookFrom.col] !== rookSymbol) continue;
        if (layout.between.some(square => board[square.row][square.col] || isSnakeSquare(square))) continue;
        if (legacyCastleTransitLeavesKingInCheck(color, layout)) continue;
        if (isSquareUnderAttack(layout.kingTo.row, layout.kingTo.col, opponent)) continue;
        if (legacyCastleLeavesKingInCheck(color, layout)) continue;
        moves.push({ ...layout.kingTo, castle: layout });
    }
    return moves;
}

// Check if current player is in checkmate
function isCheckmate(color) {
    // Must be in check first
    if (!isInCheck(color)) return false;
    
    const playerPieces = color === 'white' ? Object.values(pieces.white) : Object.values(pieces.black);
    
    // Check if any legal move can get out of check
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece && playerPieces.includes(piece)) {
                const moves = calculatePieceMoves(row, col, piece, color);
                for (const move of moves) {
                    if (!wouldBeInCheck(row, col, move.row, move.col, color)) {
                        return false; // Found a legal move
                    }
                }
            }
        }
    }
    
    return true; // No legal moves, it's checkmate
}

// Highlight valid moves
function highlightValidMoves(moves) {
    moves.forEach(move => {
        document.querySelectorAll(`.square[data-row="${move.row}"][data-col="${move.col}"]`)
            .forEach(square => {
                square.classList.add('valid-move');
                if (board[move.row]?.[move.col]) square.classList.add('valid-capture');
                if (gameMode === 'chuchustu'
                    && chuchustuState?.activeDomain?.type === DOMAIN_TYPES.REFRACTED) {
                    square.classList.add('valid-wrap');
                }
            });
    });
}

// Calculate valid moves for a piece (with check validation)
function calculateValidMoves(row, col, piece) {
    const whitePieces = Object.values(pieces.white);
    const isWhite = whitePieces.includes(piece);
    const pieceColor = isWhite ? 'white' : 'black';
    
    // Get all possible moves
    const possibleMoves = calculatePieceMoves(row, col, piece, pieceColor);
    
    // Filter out moves that would leave king in check
    const legalMoves = possibleMoves.filter(move => {
        return !wouldBeInCheck(row, col, move.row, move.col, pieceColor);
    });
    if (piece === pieces[pieceColor].king) {
        legalMoves.push(...getLegacyCastlingMoves(row, col, pieceColor));
    }
    
    return legalMoves;
}

// Old calculateValidMoves logic (keeping for reference, can be removed)
function calculateValidMovesOld(row, col, piece) {
    const moves = [];
    const whitePieces = Object.values(pieces.white);
    const isWhite = whitePieces.includes(piece);
    
    // Helper function to check if square is empty or has opponent piece
    const canMoveTo = (r, c) => {
        if (r < 0 || r > 7 || c < 0 || c > 7) return false;
        const targetPiece = board[r][c];
        if (!targetPiece) return true;
        return isPieceOwnedByCurrentPlayer(targetPiece) === false;
    };
    
    // Pawn moves
    if (piece === pieces.white.pawn || piece === pieces.black.pawn) {
        const direction = isWhite ? -1 : 1;
        
        // Move forward one square
        if (row + direction >= 0 && row + direction <= 7 && !board[row + direction][col]) {
            moves.push({ row: row + direction, col });
            
            // Move forward two squares from starting position
            const startRow = isWhite ? 6 : 1;
            if (row === startRow && !board[row + 2 * direction][col]) {
                moves.push({ row: row + 2 * direction, col });
            }
        }
        
        // Capture diagonally
        [-1, 1].forEach(dc => {
            const newCol = col + dc;
            const newRow = row + direction;
            if (newRow >= 0 && newRow <= 7 && newCol >= 0 && newCol <= 7) {
                const targetPiece = board[newRow][newCol];
                if (targetPiece && !isPieceOwnedByCurrentPlayer(targetPiece)) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        });
    }
    
    // Rook moves
    if (piece === pieces.white.rook || piece === pieces.black.rook) {
        // Horizontal and vertical
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                if (canMoveTo(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol });
                    if (board[newRow][newCol]) break; // Stop if piece captured
                } else {
                    break;
                }
            }
        });
    }
    
    // Bishop moves
    if (piece === pieces.white.bishop || piece === pieces.black.bishop) {
        // Diagonals
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                if (canMoveTo(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol });
                    if (board[newRow][newCol]) break;
                } else {
                    break;
                }
            }
        });
    }
    
    // Queen moves (combination of rook and bishop)
    if (piece === pieces.white.queen || piece === pieces.black.queen) {
        [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                if (canMoveTo(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol });
                    if (board[newRow][newCol]) break;
                } else {
                    break;
                }
            }
        });
    }
    
    // Knight moves
    if (piece === pieces.white.knight || piece === pieces.black.knight) {
        [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
            const newRow = row + dr;
            const newCol = col + dc;
            if (canMoveTo(newRow, newCol)) {
                moves.push({ row: newRow, col: newCol });
            }
        });
    }
    
    // King moves
    if (piece === pieces.white.king || piece === pieces.black.king) {
        [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => {
            const newRow = row + dr;
            const newCol = col + dc;
            if (canMoveTo(newRow, newCol)) {
                moves.push({ row: newRow, col: newCol });
            }
        });
    }
    
    return moves;
}

// Pawn promotion functions
function showPromotionMenu(row, col, color) {
    const existingMenu = document.getElementById('promotion-menu');
    if (existingMenu) existingMenu.remove();
    document.getElementById('current-turn').textContent =
        `${color.charAt(0).toUpperCase() + color.slice(1)} is Promoting`;
    
    const menu = document.createElement('div');
    menu.id = 'promotion-menu';
    menu.className = 'promotion-menu glass-panel';
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', 'Promote pawn');
    
    const title = document.createElement('div');
    title.textContent = 'Promote Pawn';
    title.className = 'promotion-title';
    menu.appendChild(title);
    
    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'promotion-options';
    
    const promotionPieces = [
        {name: 'Queen', type: 'queen', symbol: color === 'white' ? pieces.white.queen : pieces.black.queen},
        {name: 'Rook', type: 'rook', symbol: color === 'white' ? pieces.white.rook : pieces.black.rook},
        {name: 'Bishop', type: 'bishop', symbol: color === 'white' ? pieces.white.bishop : pieces.black.bishop},
        {name: 'Knight', type: 'knight', symbol: color === 'white' ? pieces.white.knight : pieces.black.knight}
    ];
    
    promotionPieces.forEach(piece => {
        const button = document.createElement('button');
        button.className = 'promotion-option';
        button.setAttribute('aria-label', `Promote to ${piece.name}`);
        button.innerHTML = piece.symbol;
        button.onclick = () => {
            if (!animationSystem.locked) promotePawn(row, col, piece.symbol, piece.type);
        };
        buttonContainer.appendChild(button);
    });
    
    menu.appendChild(buttonContainer);
    document.body.appendChild(menu);
    animationSystem.animate(menu, {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: 0.32,
        ease: 'back.out(1.4)'
    });
    buttonContainer.querySelector('button')?.focus();
}

function promotePawn(row, col, newPiece, pieceType) {
    if (gameMode === 'chuchustu') {
        const promotionColor = chuchustuState.pendingPromotions
            .find(item => item.row === row && item.col === col)?.color;
        if (!promoteChuchustuPawn(chuchustuState, row, col, pieceType)) return;
        const precedingMove = visualEvent?.type === 'move' ? visualEvent.payload : null;
        const moveEventId = visualEvent?.type === 'move' ? visualEvent.id : null;
        const event = createVisualEvent('promotion', {
            row,
            col,
            color: promotionColor,
            pieceType,
            move: precedingMove,
            moveEventId
        });
        const menu = document.getElementById('promotion-menu');
        if (menu) menu.remove();
        syncChuchustuGlobals();
        if (!chuchustuState.gameOver && isChuchustuCheckmate(chuchustuState, currentPlayer)) {
            chuchustuState.gameOver = {
                winner: currentPlayer === 'white' ? 'black' : 'white',
                reason: 'checkmate'
            };
            chuchustuState.activeDomain = null;
            chuchustuState.clashWindow = null;
        }
        renderBoard();
        showChuchustuResult({ check: isChuchustuInCheck(chuchustuState, currentPlayer) });
        showNextChuchustuPromotion();
        if (connectionType === 'online') updateGameState();
        runVisualEvent(event);
        return;
    }

    board[row][col] = newPiece;
    const promotionColor = Object.values(pieces.white).includes(newPiece) ? 'white' : 'black';
    const precedingMove = visualEvent?.type === 'move' ? visualEvent.payload : null;
    const moveEventId = visualEvent?.type === 'move' ? visualEvent.id : null;
    const event = createVisualEvent('promotion', {
        row,
        col,
        color: promotionColor,
        pieceType,
        move: precedingMove,
        moveEventId
    });
    pendingPromotion = null;
    
    renderBoard();
    
    // Remove promotion menu
    const menu = document.getElementById('promotion-menu');
    if (menu) menu.remove();
    
    // Now check for check or checkmate with the promoted piece
    const opponentColor = currentPlayer;
    if (isCheckmate(opponentColor)) {
        legacyGameOver = true;
        const winner = opponentColor === 'white' ? 'Black' : 'White';
        document.getElementById('message').textContent = `CHECKMATE! ${winner} wins!`;
        presentGameOver(document.getElementById('message').textContent);
        document.getElementById('message').style.color = 'var(--danger)';
        document.getElementById('message').style.fontSize = '1.5em';
        
    } else if (isInCheck(opponentColor)) {
        document.getElementById('message').textContent = `${opponentColor.toUpperCase()} is in CHECK!`;
        document.getElementById('message').style.color = 'var(--gold-300)';
    } else {
        document.getElementById('message').textContent = '';
    }
    
    // Update game state if online
    if (connectionType === 'online') {
        updateGameState();
    }
    runVisualEvent(event);
}

// Reset game
document.getElementById('reset-btn').addEventListener('click', () => {
    if (animationSystem.locked) return;
    if (composableController.active) {
        composableController.resetMatch().then(reset => {
            if (!reset) document.getElementById('message').textContent =
                'Only the host can start a new online game.';
        });
        return;
    }
    if (connectionType === 'online' && !isHost) {
        document.getElementById('message').textContent = 'Only the host can start a new online game.';
        return;
    }
    visualEvent = null;
    lastVisualEventId = null;
    lastGameOverKey = null;
    updateDomainPresentation(null);
    currentPlayer = 'white';
    pendingPromotion = null;
    legacyGameOver = false;
    document.getElementById('promotion-menu')?.remove();
    clearSelection();
    document.getElementById('message').textContent = '';
    
    if (gameMode === 'classic') {
        initClassicGame();
    } else if (gameMode === 'snake') {
        initSnakeGame();
    } else {
        chuchustuState = null;
        initChuchustuGame();
    }
});

// Online multiplayer functions
function checkForOpponent() {
    if (!isHost || opponentConnected) return;
    if (window.opponentCheckInterval) clearInterval(window.opponentCheckInterval);
    
    const checkInterval = setInterval(async () => {
        const gameState = await loadRemoteState(gameCode);
        if (gameState && gameState.state && gameState.state.players >= 2) {
            opponentConnected = true;
            if (gameMode === 'chuchustu' && gameState.state.domainChoices?.black) {
                domainChoices.black = gameState.state.domainChoices.black;
            }
            clearInterval(checkInterval);
            window.opponentCheckInterval = null;
            const waitText = document.querySelector('.wait-text');
            if (waitText) {
                waitText.textContent = 'Opponent connected! Click Start Game to begin.';
                waitText.style.color = '#27ae60';
                waitText.style.animation = 'none';
            }
            const startBtn = document.getElementById('start-online-btn');
            if (startBtn) {
                startBtn.style.background = 'linear-gradient(135deg, #27ae60 0%, #229954 100%)';
                startBtn.disabled = false;
            }
        }
    }, 500);
    window.opponentCheckInterval = checkInterval;
}

async function joinOnlineGame(code, mode) {
    gameCode = code;
    gameMode = mode;
    connectionType = 'online';
    isHost = false;
    myColor = 'black'; // Joiner is always black

    if (mode === 'chuchustu') {
        pendingJoin = { code, mode };
        showDomainSetup('joiner');
        return;
    }

    await completeJoinOnlineGame(code, mode);
}

async function completeJoinOnlineGame(code, mode) {
    gameCode = code;
    gameMode = mode;
    connectionType = 'online';
    isHost = false;
    myColor = 'black';
    
    const serverState = await loadRemoteState(gameCode);
    if (!serverState || !serverState.state) {
        await showArcaneDialog({
            title: 'Summoning Failed',
            message: 'The game could not be found. The host may not have created it yet.',
            confirmLabel: 'Return'
        });
        return;
    }
    const gameState = serverState.state;
    if (gameMode === 'chuchustu') {
        domainChoices.white = gameState.domainChoices?.white || DOMAIN_TYPES.BATTLEFIELD;
        gameState.domainChoices = {
            white: domainChoices.white,
            black: domainChoices.black
        };
    }
    gameState.players = 2;
    gameState.joinerReady = true;
    await saveRemoteState(gameCode, gameState);
    opponentConnected = true;
    
    console.log('Joined game:', gameCode, 'Players:', gameState.players);
    
    const waitForBoard = setInterval(async () => {
        const state = await loadRemoteState(gameCode);
        if (state && state.state && state.state.board) {
            clearInterval(waitForBoard);
            if (gameMode === 'chuchustu') {
                startGame(state.state);
            } else {
                startGame();
            }
        }
    }, 300);
    
    setTimeout(async () => {
        clearInterval(waitForBoard);
        if (!board || board.length === 0) {
            await showArcaneDialog({
                title: 'The Link Faded',
                message: 'The host did not begin the game in time. Ask them to start the match and try again.',
                confirmLabel: 'Understood'
            });
        }
    }, 10000);
}

function startOnlineSync() {
    // Only read game state, don't continuously write
    syncInterval = setInterval(async () => {
        await readOpponentMove();
    }, 400);
}

async function readOpponentMove() {
    const serverState = await loadRemoteState(gameCode);
    const gameState = serverState?.state;
    if (!gameState) return;
    
    if (!gameState.board && !(gameMode === 'chuchustu' && gameState.chuchustuState?.board)) return;
    if (animationSystem.locked) return;
    
    // Only update local state if remote state is newer than our last sync
    if (gameState.lastUpdate <= (window.lastSync || 0)) {
        return;
    }
    
    // Skip if this was our own move
    if (gameState.lastMoveBy === myColor) {
        console.log(`${myColor} skipping sync - this is our own move (${gameState.lastUpdate})`);
        window.lastSync = gameState.lastUpdate;
        return;
    }
    
    console.log(`${myColor} reading opponent's (${gameState.lastMoveBy}) move from remote`);
    currentPlayer = gameState.currentPlayer;
    const incomingVisualEvent = gameState.visualEvent?.id !== lastVisualEventId
        ? gameState.visualEvent
        : null;
    const previousDomainType = chuchustuState?.activeDomain?.type || null;
    const beforeLayout = incomingVisualEvent ? snapshotBoardLayout() : null;
    const replayEmbeddedMove = incomingVisualEvent?.type === 'promotion'
        && incomingVisualEvent.payload?.move
        && incomingVisualEvent.payload.moveEventId !== lastVisualEventId;
    const visualMove = incomingVisualEvent?.type === 'move'
        ? incomingVisualEvent.payload
        : replayEmbeddedMove ? incomingVisualEvent.payload.move : null;
    const moveSnapshot = visualMove
        ? snapshotMove(visualMove.from, visualMove.to, {
            fromPane: visualMove.fromPane || 'center',
            toPane: visualMove.toPane || 'center'
        })
        : null;
    const castleSnapshot = visualMove?.castle
        ? snapshotMove(visualMove.castle.rookFrom, visualMove.castle.rookTo, {
            fromPane: visualMove.fromPane || 'center',
            toPane: visualMove.toPane || 'center'
        })
        : null;
    const pullSnapshots = (visualMove?.singularity?.pulled || [])
        .map(pull => snapshotMove(pull.from, pull.to));
    if ((incomingVisualEvent?.type === 'domain-activate'
            || incomingVisualEvent?.type === 'domain-clash')
        && incomingVisualEvent.payload?.activeDomain?.type === DOMAIN_TYPES.BATTLEFIELD
        && beforeLayout?.size !== gameState.chuchustuState?.board?.length) {
        document.body.classList.add('domain-cutscene-pending');
    }
    if ((incomingVisualEvent?.type === 'domain-activate'
            || incomingVisualEvent?.type === 'domain-clash')
        && incomingVisualEvent.payload?.activeDomain?.type === DOMAIN_TYPES.REFRACTED
        && previousDomainType !== DOMAIN_TYPES.REFRACTED) {
        document.body.classList.add('domain-layout-pending');
    }
    
    try {
        if (gameMode === 'chuchustu' && gameState.chuchustuState) {
            domainChoices = gameState.domainChoices;
            chuchustuState = gameState.chuchustuState;
            if (!chuchustuState.castlingRights) {
                chuchustuState.castlingRights = createCastlingRights(false);
            }
            if (chuchustuState.activeDomain?.type === DOMAIN_TYPES.SINGULARITY
                && !chuchustuState.singularity) {
                chuchustuState.singularity = { occupants: {}, pliesSincePull: 0 };
            }
            syncChuchustuGlobals();
        } else {
            board = gameState.board;
            pendingPromotion = gameState.pendingPromotion || null;
            castlingRights = gameState.castlingRights || createLegacyCastlingRights(false);
        }
        snakeBody = gameState.snakeBody;
        opponentKingPos = gameState.opponentKingPos;
        snakePlayer = gameState.snakePlayer;
        
        renderBoard();
        const boardResizeStage = document.body.classList.contains('domain-cutscene-pending')
            ? prepareBoardResize(beforeLayout, 'expand')
            : null;
        updateTurnIndicator();
        if (gameMode !== 'chuchustu'
            && pendingPromotion && pendingPromotion.color === myColor
            && !document.getElementById('promotion-menu')) {
            showPromotionMenu(pendingPromotion.row, pendingPromotion.col, pendingPromotion.color);
        }
        
        const terminalMessage = Boolean(gameState.message)
            && (gameState.message.includes('CHECKMATE')
                || gameState.message.includes('WINS')
                || gameState.message.includes('DRAW'));
        if (!terminalMessage) {
            if (gameMode !== 'chuchustu') legacyGameOver = false;
            lastGameOverKey = null;
        }
        if (gameState.message) {
            document.getElementById('message').textContent = gameState.message;
            if (terminalMessage) {
                legacyGameOver = gameMode !== 'chuchustu';
                document.getElementById('message').style.color = 'var(--danger)';
                document.getElementById('message').style.fontSize = '1.5em';
                presentGameOver(gameState.message);
            } else if (gameState.message.includes('CHECK')) {
                document.getElementById('message').style.color = 'var(--gold-300)';
            }
        } else {
            document.getElementById('message').textContent = '';
            document.getElementById('message').style.color = 'var(--violet-300)';
            document.getElementById('message').style.fontSize = '';
        }
        
        if (gameMode === 'snake') {
            updateKingLocation();
        } else if (gameMode === 'chuchustu') {
            updateDomainInfo();
        }
        let visualPromise = Promise.resolve();
        if (incomingVisualEvent) {
            visualEvent = incomingVisualEvent;
            lastVisualEventId = incomingVisualEvent.id;
            visualPromise = runVisualEvent(incomingVisualEvent, {
                beforeLayout,
                boardResizeStage,
                moveSnapshot,
                castleSnapshot,
                pullSnapshots,
                replayEmbeddedMove
            });
        }
        if (gameMode === 'chuchustu') visualPromise.then(showNextChuchustuPromotion);
        window.lastSync = gameState.lastUpdate;
    } catch (e) {
        console.error('Error syncing game state:', e);
    }
}

function updateGameState() {
    const timestamp = Math.max(Date.now(), (window.lastSync || 0) + 1);
    
    const gameState = {
        mode: gameMode,
        host: isHost,
        players: 2,
        currentPlayer: currentPlayer,
        board,
        domainChoices: gameMode === 'chuchustu' ? domainChoices : null,
        chuchustuState: gameMode === 'chuchustu' ? chuchustuState : null,
        visualEvent,
        pendingPromotion,
        castlingRights: gameMode === 'chuchustu' ? null : castlingRights,
        snakePlayer,
        snakeBody,
        opponentKingPos,
        lastUpdate: timestamp,
        lastMoveBy: myColor,
        message: document.getElementById('message').textContent
    };
    saveRemoteState(gameCode, gameState).catch(console.error);
    window.lastSync = timestamp;
    console.log(`${myColor} updated game state at ${timestamp}`);
}

function updateOnlineStatus() {
    const statusDiv = document.createElement('div');
    statusDiv.id = 'online-status';
    statusDiv.className = `online-status glass-panel player-${myColor}`;
    statusDiv.innerHTML = `
        <div>
            <strong>Online Mode</strong><br>
            You are: <span class="online-color">${myColor.toUpperCase()}</span><br>
            <span id="connection-status">Connected</span>
        </div>
    `;
    document.body.appendChild(statusDiv);
}

function canMakeMove() {
    if (animationSystem.locked || pendingPromotion || legacyGameOver) return false;
    // In online mode, only allow moves when it's your turn
    if (connectionType === 'online') {
        return currentPlayer === myColor;
    }
    return true;
}

animationSystem.onLockChange(locked => {
    document.getElementById('game-screen').setAttribute('aria-busy', String(locked));
    document.querySelectorAll('.promotion-option').forEach(button => {
        button.disabled = locked;
    });
    if (gameMode === 'chuchustu' && chuchustuState) updateDomainInfo();
});

// Check URL for game code on load
window.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const gameParam = urlParams.get('game');
    const modeParam = urlParams.get('mode');
    
    if (gameParam && !modeParam) {
        connectionType = 'online';
        await composableController.join(gameParam);
    } else if (gameParam && modeParam) {
        // Joining an online game
        await joinOnlineGame(gameParam, modeParam);
    }
});
