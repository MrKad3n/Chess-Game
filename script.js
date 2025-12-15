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

document.getElementById('online-btn').addEventListener('click', () => {
    connectionType = 'online';
    setupOnlineGame();
});

document.getElementById('back-to-main').addEventListener('click', () => {
    showScreen('main-menu');
});

document.getElementById('back-to-connection').addEventListener('click', () => {
    showScreen('connection-menu');
});

document.getElementById('start-online-btn').addEventListener('click', () => {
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

function setupOnlineGame() {
    // Generate a unique game code
    gameCode = generateGameCode();
    const gameUrl = `${window.location.origin}${window.location.pathname}?game=${gameCode}&mode=${gameMode}`;
    document.getElementById('game-link').value = gameUrl;
    showScreen('online-menu');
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
        
        // Initialize snake for white (10 segments)
        snakeBody = [
            {row: 7, col: 0}, {row: 7, col: 1}, {row: 7, col: 2}, {row: 7, col: 3},
            {row: 6, col: 3}, {row: 6, col: 2}, {row: 6, col: 1}, {row: 6, col: 0},
            {row: 5, col: 0}, {row: 5, col: 1}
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
        
        // Initialize snake for black (10 segments)
        snakeBody = [
            {row: 0, col: 0}, {row: 0, col: 1}, {row: 0, col: 2}, {row: 0, col: 3},
            {row: 1, col: 3}, {row: 1, col: 2}, {row: 1, col: 1}, {row: 1, col: 0},
            {row: 2, col: 0}, {row: 2, col: 1}
        ];
        opponentKingPos = {row: 7, col: 4};
    }
    
    // Show snake info
    document.getElementById('snake-info').classList.remove('hidden');
    document.getElementById('snake-player').textContent = 
        snakePlayer.charAt(0).toUpperCase() + snakePlayer.slice(1);
    updateKingLocation();
    
    renderBoard();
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
    const piece = board[row][col];
    
    // If a piece is already selected
    if (selectedSquare) {
        // Try to move the piece
        if (isValidMove(row, col)) {
            movePiece(selectedSquare.row, selectedSquare.col, row, col);
            clearSelection();
            switchPlayer();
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
    if (currentPlayer === snakePlayer) {
        // Snake player's turn - move snake
        if (selectedSquare) {
            if (isValidMove(row, col)) {
                moveSnake(row, col);
                clearSelection();
                
                // Check if snake ate the king
                if (checkSnakeWin()) {
                    document.getElementById('message').textContent = 
                        `${snakePlayer.toUpperCase()} WINS! Snake ate the king!`;
                    return;
                }
                
                switchPlayer();
            } else {
                clearSelection();
                const snakeIndex = snakeBody.findIndex(s => s.row === row && s.col === col);
                if (snakeIndex === 0) {
                    selectSquare(row, col);
                }
            }
        } else {
            // Select snake head
            const snakeIndex = snakeBody.findIndex(s => s.row === row && s.col === col);
            if (snakeIndex === 0) {
                selectSquare(row, col);
            }
        }
    } else {
        // Normal player's turn
        const piece = board[row][col];
        
        if (selectedSquare) {
            if (isValidMove(row, col)) {
                movePiece(selectedSquare.row, selectedSquare.col, row, col);
                
                // Update king position if king moved
                const movedPiece = board[row][col];
                if (movedPiece === pieces.white.king || movedPiece === pieces.black.king) {
                    opponentKingPos = {row, col};
                    updateKingLocation();
                }
                
                clearSelection();
                switchPlayer();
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
    board[toRow][toCol] = board[fromRow][fromCol];
    board[fromRow][fromCol] = '';
    renderBoard();
}

// Move snake
function moveSnake(toRow, toCol) {
    // Add new head position
    snakeBody.unshift({row: toRow, col: toCol});
    
    // Remove tail (last segment)
    snakeBody.pop();
    
    renderBoard();
}

// Calculate valid snake moves
function calculateSnakeMoves() {
    const head = snakeBody[0];
    const moves = [];
    
    // Snake can move one square in any direction (including diagonals)
    const directions = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],           [0, 1],
        [1, -1],  [1, 0],  [1, 1]
    ];
    
    directions.forEach(([dr, dc]) => {
        const newRow = head.row + dr;
        const newCol = head.col + dc;
        
        // Check bounds
        if (newRow < 0 || newRow > 7 || newCol < 0 || newCol > 7) return;
        
        // Check if not already part of snake body (except tail, which will move)
        const isSnakeBody = snakeBody.slice(0, -1).some(s => s.row === newRow && s.col === newCol);
        if (isSnakeBody) return;
        
        moves.push({row: newRow, col: newCol});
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

// Highlight valid moves
function highlightValidMoves(moves) {
    moves.forEach(move => {
        const squares = document.querySelectorAll('.square');
        const index = move.row * 8 + move.col;
        squares[index].classList.add('valid-move');
    });
}

// Calculate valid moves for a piece
function calculateValidMoves(row, col, piece) {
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

// Check URL for game code on load
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const gameParam = urlParams.get('game');
    const modeParam = urlParams.get('mode');
    
    if (gameParam && modeParam) {
        // Joining an online game
        gameCode = gameParam;
        gameMode = modeParam;
        connectionType = 'online';
        startGame();
    }
});
