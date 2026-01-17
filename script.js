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

// Snake mode variables
let snakePlayer = null; // 'white' or 'black'
let snakeBody = []; // Array of {row, col} positions, [0] is head
let opponentKingPos = null;

// Pawn promotion variables
let pendingPromotion = null; // {row, col, color} when pawn needs promotion

// Online multiplayer variables
let isHost = false;
let myColor = null; // 'white' or 'black'
let opponentConnected = false;
let gameStateChannel = null;
let syncInterval = null;
const GAME_API = '/.netlify/functions/game';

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
    btn.addEventListener('click', function() {
        const mode = this.getAttribute('data-mode');
        if (mode) {
            gameMode = mode;
            document.getElementById('mode-title').textContent = 
                mode === 'classic' ? 'Classic Chess' : 'Snake Chess';
            showScreen('connection-menu');
        }
    });
});

document.getElementById('local-btn').addEventListener('click', () => {
    connectionType = 'local';
    startGame();
});

document.getElementById('online-btn').addEventListener('click', async () => {
    connectionType = 'online';
    await setupOnlineGame();
});

document.getElementById('back-to-main').addEventListener('click', () => {
    showScreen('main-menu');
});

document.getElementById('back-to-connection').addEventListener('click', () => {
    showScreen('connection-menu');
});

document.getElementById('start-online-btn').addEventListener('click', () => {
    if (!opponentConnected) {
        alert('Waiting for opponent to join first!');
        return;
    }
    startGame();
});

document.getElementById('copy-link-btn').addEventListener('click', () => {
    const linkInput = document.getElementById('game-link');
    linkInput.select();
    document.execCommand('copy');
    alert('Link copied to clipboard!');
});

document.getElementById('menu-btn').addEventListener('click', () => {
    if (confirm('Return to main menu? Current game will be lost.')) {
        showScreen('main-menu');
        resetGameState();
    }
});

function showScreen(screenId) {
    document.querySelectorAll('.menu-screen, #game-screen').forEach(screen => {
        screen.classList.add('hidden');
    });
    if (screenId === 'game-screen') {
        document.getElementById('game-screen').classList.remove('hidden');
    } else {
        document.getElementById(screenId).classList.remove('hidden');
    }
}

async function setupOnlineGame() {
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
        lastUpdate: Date.now(),
        lastMoveBy: 'initial'
    };
    await saveRemoteState(gameCode, gameState);
    
    console.log('Game created:', gameCode, 'Waiting for player 2...');
    
    showScreen('online-menu');
    
    // Start checking for opponent
    checkForOpponent();
}

function generateGameCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function startGame() {
    showScreen('game-screen');
    
    // Set game mode title
    const modeTitle = gameMode === 'classic' ? 'Classic Chess' : 'Snake Chess';
    document.getElementById('game-mode-title').textContent = modeTitle;
    
    // Initialize board based on mode
    if (gameMode === 'classic') {
        initClassicGame();
    } else {
        initSnakeGame();
    }
    
    // If online mode, start syncing
    if (connectionType === 'online') {
        startOnlineSync();
        updateOnlineStatus();
    }
}

function resetGameState() {
    gameMode = null;
    connectionType = null;
    gameCode = null;
    board = [];
    currentPlayer = 'white';
    selectedSquare = null;
    selectedPiece = null;
    validMoves = [];
    snakePlayer = null;
    snakeBody = [];
    opponentKingPos = null;
    isHost = false;
    myColor = null;
    opponentConnected = false;
    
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
}

// Initialize classic chess game
function initClassicGame() {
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
            lastUpdate: timestamp,
            lastMoveBy: 'initial',
            message: ''
        };
        saveRemoteState(gameCode, gameState).catch(console.error);
        window.lastSync = timestamp;
        console.log('Host initialized game state');
    }
}

// Initialize snake chess game
function initSnakeGame() {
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
    chessboard.innerHTML = '';
    
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const square = document.createElement('div');
            square.classList.add('square');
            square.classList.add((row + col) % 2 === 0 ? 'light' : 'dark');
            square.dataset.row = row;
            square.dataset.col = col;
            
            // Check if this is a snake segment
            if (gameMode === 'snake') {
                const snakeIndex = snakeBody.findIndex(s => s.row === row && s.col === col);
                if (snakeIndex !== -1) {
                    square.classList.add('snake-segment');
                    if (snakeIndex === 0) {
                        square.classList.add('snake-head');
                    }
                }
            }
            
            const piece = board[row][col];
            if (piece) {
                square.innerHTML = `<span class="piece">${piece}</span>`;
            }
            
            square.addEventListener('click', handleSquareClick);
            chessboard.appendChild(square);
        }
    }
    
    updateTurnIndicator();
}

// Handle square click
function handleSquareClick(e) {
    const square = e.target.classList.contains('square') ? e.target : e.target.closest('.square');
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    
    if (gameMode === 'snake') {
        handleSnakeClick(row, col);
    } else {
        handleClassicClick(row, col);
    }
}

// Handle classic chess click
function handleClassicClick(row, col) {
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
            
            // Switch player first, then save the move
            switchPlayer();
            movePiece(selectedSquare.row, selectedSquare.col, row, col);
            clearSelection();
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
                // Check if snake ate the king first
                if (checkSnakeWin()) {
                    document.getElementById('message').textContent = 
                        `${snakePlayer.toUpperCase()} WINS! Snake ate the king!`;
                    return;
                }
                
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
                const snakeIndex = snakeBody.findIndex(s => s.row === selectedSquare.row && s.col === selectedSquare.col);
                if (snakeIndex === 0) {
                    moveSnake(row, col);
                } else {
                    movePiece(selectedSquare.row, selectedSquare.col, row, col);
                }
                
                clearSelection();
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
                // Update king position if king moved
                const movedPiece = board[selectedSquare.row][selectedSquare.col];
                if (movedPiece === pieces.white.king || movedPiece === pieces.black.king) {
                    opponentKingPos = {row, col};
                    updateKingLocation();
                }
                
                switchPlayer();
                movePiece(selectedSquare.row, selectedSquare.col, row, col);
                clearSelection();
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
    
    if (gameMode === 'snake' && currentPlayer === snakePlayer) {
        // For snake, calculate snake moves
        validMoves = calculateSnakeMoves();
    } else {
        // For normal pieces
        selectedPiece = board[row][col];
        validMoves = calculateValidMoves(row, col, selectedPiece);
    }
    
    // Add visual selection
    const squares = document.querySelectorAll('.square');
    const index = row * 8 + col;
    squares[index].classList.add('selected');
    
    highlightValidMoves(validMoves);
}

// Clear selection
function clearSelection() {
    document.querySelectorAll('.square').forEach(sq => {
        sq.classList.remove('selected', 'valid-move');
    });
    selectedSquare = null;
    selectedPiece = null;
    validMoves = [];
}

// Move piece
function movePiece(fromRow, fromCol, toRow, toCol) {
    console.log(`Moving piece: board before:`, JSON.stringify(board));
    board[toRow][toCol] = board[fromRow][fromCol];
    board[fromRow][fromCol] = '';
    console.log(`Moving piece: board after:`, JSON.stringify(board));
    console.log(`After move, currentPlayer is now: ${currentPlayer}`);
    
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
        return; // Don't update game state yet, wait for promotion selection
    }
    
    // Check for check or checkmate
    const opponentColor = currentPlayer; // After switchPlayer(), currentPlayer is the opponent
    if (isCheckmate(opponentColor)) {
        const winner = opponentColor === 'white' ? 'Black' : 'White';
        document.getElementById('message').textContent = `CHECKMATE! ${winner} wins!`;
        document.getElementById('message').style.color = '#e74c3c';
        document.getElementById('message').style.fontSize = '1.5em';
        
        // Stop the game
        if (syncInterval) {
            clearInterval(syncInterval);
            syncInterval = null;
        }
    } else if (isInCheck(opponentColor)) {
        document.getElementById('message').textContent = `${opponentColor.toUpperCase()} is in CHECK!`;
        document.getElementById('message').style.color = '#e67e22';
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
    
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece && opponentPieces.includes(piece)) {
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
        const squares = document.querySelectorAll('.square');
        const index = move.row * 8 + move.col;
        squares[index].classList.add('valid-move');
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
    
    const menu = document.createElement('div');
    menu.id = 'promotion-menu';
    menu.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: white;
        border: 3px solid #333;
        border-radius: 10px;
        padding: 30px;
        z-index: 2000;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    `;
    
    const title = document.createElement('div');
    title.textContent = 'Promote Pawn';
    title.style.cssText = 'font-size: 1.5em; font-weight: bold; margin-bottom: 20px; text-align: center;';
    menu.appendChild(title);
    
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; gap: 10px; justify-content: center;';
    
    const promotionPieces = [
        {name: 'Queen', symbol: color === 'white' ? pieces.white.queen : pieces.black.queen},
        {name: 'Rook', symbol: color === 'white' ? pieces.white.rook : pieces.black.rook},
        {name: 'Bishop', symbol: color === 'white' ? pieces.white.bishop : pieces.black.bishop},
        {name: 'Knight', symbol: color === 'white' ? pieces.white.knight : pieces.black.knight}
    ];
    
    promotionPieces.forEach(piece => {
        const button = document.createElement('button');
        button.style.cssText = `
            padding: 15px 20px;
            font-size: 2em;
            border: 2px solid #333;
            background: #f0d9b5;
            border-radius: 5px;
            cursor: pointer;
            transition: all 0.2s;
        `;
        button.innerHTML = piece.symbol;
        button.onmouseover = () => {
            button.style.background = '#baca44';
            button.style.transform = 'scale(1.1)';
        };
        button.onmouseout = () => {
            button.style.background = '#f0d9b5';
            button.style.transform = 'scale(1)';
        };
        button.onclick = () => promotePawn(row, col, piece.symbol);
        buttonContainer.appendChild(button);
    });
    
    menu.appendChild(buttonContainer);
    document.body.appendChild(menu);
}

function promotePawn(row, col, newPiece) {
    board[row][col] = newPiece;
    pendingPromotion = null;
    
    renderBoard();
    
    // Remove promotion menu
    const menu = document.getElementById('promotion-menu');
    if (menu) menu.remove();
    
    // Now check for check or checkmate with the promoted piece
    const opponentColor = currentPlayer;
    if (isCheckmate(opponentColor)) {
        const winner = opponentColor === 'white' ? 'Black' : 'White';
        document.getElementById('message').textContent = `CHECKMATE! ${winner} wins!`;
        document.getElementById('message').style.color = '#e74c3c';
        document.getElementById('message').style.fontSize = '1.5em';
        
        // Stop the game
        if (syncInterval) {
            clearInterval(syncInterval);
            syncInterval = null;
        }
    } else if (isInCheck(opponentColor)) {
        document.getElementById('message').textContent = `${opponentColor.toUpperCase()} is in CHECK!`;
        document.getElementById('message').style.color = '#e67e22';
    } else {
        document.getElementById('message').textContent = '';
    }
    
    // Update game state if online
    if (connectionType === 'online') {
        updateGameState();
    }
}

// Reset game
document.getElementById('reset-btn').addEventListener('click', () => {
    currentPlayer = 'white';
    clearSelection();
    document.getElementById('message').textContent = '';
    
    if (gameMode === 'classic') {
        initClassicGame();
    } else {
        initSnakeGame();
    }
});

// Online multiplayer functions
function checkForOpponent() {
    if (!isHost || opponentConnected) return;
    
    const checkInterval = setInterval(async () => {
        const gameState = await loadRemoteState(gameCode);
        if (gameState && gameState.state && gameState.state.players >= 2) {
            opponentConnected = true;
            clearInterval(checkInterval);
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
    
    const serverState = await loadRemoteState(gameCode);
    if (!serverState || !serverState.state) {
        alert('Game not found! The host may not have created it yet.');
        return;
    }
    const gameState = serverState.state;
    gameState.players = 2;
    gameState.joinerReady = true;
    await saveRemoteState(gameCode, gameState);
    opponentConnected = true;
    
    console.log('Joined game:', gameCode, 'Players:', gameState.players);
    
    const waitForBoard = setInterval(async () => {
        const state = await loadRemoteState(gameCode);
        if (state && state.state && state.state.board) {
            clearInterval(waitForBoard);
            startGame();
        }
    }, 300);
    
    setTimeout(() => {
        clearInterval(waitForBoard);
        if (!board || board.length === 0) {
            alert('Timeout waiting for game to start. Host needs to click "Start Game".');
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
    
    if (!gameState.board) return;
    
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
    window.lastSync = gameState.lastUpdate;
    currentPlayer = gameState.currentPlayer;
    
    try {
        board = gameState.board;
        snakeBody = gameState.snakeBody;
        opponentKingPos = gameState.opponentKingPos;
        snakePlayer = gameState.snakePlayer;
        
        renderBoard();
        updateTurnIndicator();
        
        if (gameState.message) {
            document.getElementById('message').textContent = gameState.message;
            if (gameState.message.includes('CHECKMATE')) {
                document.getElementById('message').style.color = '#e74c3c';
                document.getElementById('message').style.fontSize = '1.5em';
            } else if (gameState.message.includes('CHECK')) {
                document.getElementById('message').style.color = '#e67e22';
            }
        }
        
        if (gameMode === 'snake') {
            updateKingLocation();
        }
    } catch (e) {
        console.error('Error syncing game state:', e);
    }
}

function updateGameState() {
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
    statusDiv.style.cssText = 'position: fixed; top: 10px; right: 10px; background: white; padding: 10px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.2); z-index: 1000;';
    statusDiv.innerHTML = `
        <div style="font-size: 0.9em; color: #333;">
            <strong>Online Mode</strong><br>
            You are: <span style="color: ${myColor === 'white' ? '#667eea' : '#333'}; font-weight: bold;">${myColor.toUpperCase()}</span><br>
            <span id="connection-status">Connected ✓</span>
        </div>
    `;
    document.body.appendChild(statusDiv);
}

function canMakeMove() {
    // In online mode, only allow moves when it's your turn
    if (connectionType === 'online') {
        return currentPlayer === myColor;
    }
    return true;
}

// Check URL for game code on load
window.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const gameParam = urlParams.get('game');
    const modeParam = urlParams.get('mode');
    
    if (gameParam && modeParam) {
        // Joining an online game
        await joinOnlineGame(gameParam, modeParam);
    }
});
