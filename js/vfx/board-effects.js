import { animationSystem } from './animation-system.js';
import { particles } from './particle-engine.js';
import { emitSound, SOUND_CUES } from '../audio/sound-hooks.js';

const paneSelector = pane => pane === 'left'
    ? '#mirror-board-left'
    : pane === 'right' ? '#mirror-board-right' : '#chessboard';
const squareSelector = (row, col, pane = 'center') =>
    `${paneSelector(pane)} .square[data-row="${row}"][data-col="${col}"]`;
const STRUCTURED_GLYPHS = {
    king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙', snake: '◆'
};
const pieceText = piece => typeof piece === 'string'
    ? piece
    : STRUCTURED_GLYPHS[piece?.type] || '';

function copyRect(rect) {
    return rect ? {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom
    } : null;
}

function createPieceGhost(text, rect, className = '') {
    text = pieceText(text);
    if (!text || !rect) return null;
    const ghost = document.createElement('div');
    ghost.className = `piece-ghost ${className}`;
    ghost.textContent = text;
    Object.assign(ghost.style, {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        fontSize: `${rect.height * 0.62}px`
    });
    document.body.appendChild(ghost);
    return ghost;
}

export function snapshotMove(from, to, { fromPane = 'center', toPane = 'center' } = {}) {
    const source = document.querySelector(squareSelector(from.row, from.col, fromPane));
    const target = document.querySelector(squareSelector(to.row, to.col, toPane));
    return {
        from,
        to,
        fromPane,
        toPane,
        sourceRect: copyRect(source?.getBoundingClientRect()),
        targetRect: copyRect(target?.getBoundingClientRect()),
        movingPiece: source?.querySelector('.piece')?.textContent || '',
        capturedPiece: target?.querySelector('.piece')?.textContent || ''
    };
}

export async function animateMove(snapshot, { silent = false } = {}) {
    if (!snapshot?.sourceRect) return;
    const target = document.querySelector(
        squareSelector(snapshot.to.row, snapshot.to.col, snapshot.toPane)
    );
    const piece = target?.querySelector('.piece');
    const targetRect = target?.getBoundingClientRect() || snapshot.targetRect;
    const dx = snapshot.sourceRect.left - targetRect.left;
    const dy = snapshot.sourceRect.top - targetRect.top;
    const distance = Math.hypot(dx, dy);
    const duration = Math.min(0.5, 0.2 + distance / 1300);

    if (snapshot.capturedPiece && snapshot.targetRect) {
        const ghost = createPieceGhost(snapshot.capturedPiece, snapshot.targetRect, 'is-captured');
        particles.disintegrate(snapshot.targetRect, '#d9c4ff', 38);
        if (!silent) emitSound(SOUND_CUES.CAPTURE, { piece: snapshot.capturedPiece });
        animationSystem.flash({ color: 'rgba(164, 105, 255, .32)', duration: 0.22 });
        if (ghost) {
            animationSystem.animate(ghost, {
                opacity: 0,
                scale: 1.28,
                rotate: 12,
                duration: 0.34,
                ease: 'power2.out'
            }).finally(() => ghost.remove());
        }
    } else {
        if (!silent) emitSound(SOUND_CUES.MOVE, { piece: snapshot.movingPiece });
    }

    if (!piece || !targetRect) return;
    if (animationSystem.gsap) {
        animationSystem.gsap.set(piece, { x: dx, y: dy, scale: 1.08, zIndex: 12 });
        await animationSystem.animate(piece, {
            x: 0,
            y: 0,
            scale: 1,
            duration,
            ease: 'power3.out',
            clearProps: 'transform,zIndex'
        });
    } else {
        const animation = piece.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(1.08)` },
            { transform: 'translate(0, 0) scale(1)' }
        ], { duration: animationSystem.duration(duration) * 1000, easing: 'cubic-bezier(.22,.8,.2,1)' });
        await animation.finished;
    }
}

export function snapshotBoardLayout() {
    const board = document.getElementById('chessboard');
    if (!board) return null;
    const squares = new Map();
    board.querySelectorAll('.square').forEach(square => {
        squares.set(`${square.dataset.row}:${square.dataset.col}`, {
            rect: copyRect(square.getBoundingClientRect()),
            piece: square.querySelector('.piece')?.textContent || ''
        });
    });
    return {
        size: Number(getComputedStyle(board).getPropertyValue('--board-size')) || Math.sqrt(squares.size),
        width: Number(getComputedStyle(board).getPropertyValue('--board-width'))
            || Number(getComputedStyle(board).getPropertyValue('--board-size'))
            || Math.sqrt(squares.size),
        height: Number(getComputedStyle(board).getPropertyValue('--board-height'))
            || Number(getComputedStyle(board).getPropertyValue('--board-size'))
            || Math.sqrt(squares.size),
        rect: copyRect(board.getBoundingClientRect()),
        squares
    };
}

export function prepareBoardResize(before, direction) {
    if (!before) return;
    const expanding = direction === 'expand';
    const board = document.getElementById('chessboard');
    const squares = [...document.querySelectorAll('#chessboard .square')];
    const newTiles = [];
    const movingTiles = [];

    for (const square of squares) {
        const row = Number(square.dataset.row);
        const col = Number(square.dataset.col);
        const oldKey = expanding ? `${row - 2}:${col - 2}` : `${row + 2}:${col + 2}`;
        const old = before.squares.get(oldKey);
        if (!old) {
            newTiles.push(square);
            continue;
        }
        const nextRect = square.getBoundingClientRect();
        movingTiles.push({
            element: square,
            x: old.rect.left + old.rect.width / 2 - (nextRect.left + nextRect.width / 2),
            y: old.rect.top + old.rect.height / 2 - (nextRect.top + nextRect.height / 2),
            scaleX: old.rect.width / nextRect.width,
            scaleY: old.rect.height / nextRect.height
        });
    }

    const stage = { board, squares, newTiles, movingTiles, expanding };
    if (animationSystem.gsap) {
        board?.classList.add('board-resize-staged');
        movingTiles.forEach(item => animationSystem.gsap.set(item.element, {
            x: item.x,
            y: item.y,
            scaleX: item.scaleX,
            scaleY: item.scaleY,
            transformOrigin: 'center'
        }));
        animationSystem.gsap.set(newTiles, {
            opacity: 0,
            scale: expanding ? 0.3 : 1.15,
            filter: 'brightness(2.3)'
        });
    }
    return stage;
}

export async function animateBoardResize(before, direction, preparedStage = null) {
    const stage = preparedStage || prepareBoardResize(before, direction);
    if (!stage) return;
    const { board, squares, newTiles, movingTiles, expanding } = stage;

    if (animationSystem.gsap) {
        try {
            await animationSystem.timeline(tl => {
                tl.to(movingTiles.map(item => item.element), {
                    x: 0,
                    y: 0,
                    scaleX: 1,
                    scaleY: 1,
                    duration: animationSystem.duration(0.9),
                    ease: 'expo.inOut',
                    stagger: { from: 'center', amount: 0.12 }
                }, 0);
                tl.to(newTiles, {
                    opacity: 1,
                    scale: 1,
                    filter: 'brightness(1)',
                    duration: animationSystem.duration(0.65),
                    ease: 'back.out(1.5)',
                    stagger: { from: 'center', amount: 0.35 }
                }, 0.2);
            }, { fallbackDuration: 0.9 });
        } finally {
            movingTiles.forEach(item => item.element.style.removeProperty('transform'));
            newTiles.forEach(element => {
                element.style.removeProperty('transform');
                element.style.removeProperty('filter');
                element.style.removeProperty('opacity');
            });
            board?.classList.remove('board-resize-staged');
        }
    } else {
        await animationSystem.animate(squares, { opacity: 1, duration: 0.35 });
    }
}

export async function disintegrateRemovedPieces(layout, removed = []) {
    if (!layout || !removed?.length) return;
    const ghosts = [];
    for (const item of removed) {
        let data = layout.squares.get(`${item.row}:${item.col}`);
        if (!data && layout.rect) {
            const width = layout.width || layout.size;
            const height = layout.height || layout.size;
            const cellWidth = layout.rect.width / width;
            const cellHeight = layout.rect.height / height;
            const mappedRow = Math.max(0, Math.min(height - 1,
                item.row < 2 ? 0 : item.row >= height + 2 ? height - 1 : item.row - 2));
            const mappedCol = Math.max(0, Math.min(width - 1,
                item.col < 2 ? 0 : item.col >= width + 2 ? width - 1 : item.col - 2));
            data = {
                rect: {
                    left: layout.rect.left + mappedCol * cellWidth,
                    top: layout.rect.top + mappedRow * cellHeight,
                    width: cellWidth,
                    height: cellHeight
                }
            };
        }
        if (!data?.rect || !item.piece) continue;
        const ghost = createPieceGhost(item.piece, data.rect, 'is-disintegrating');
        if (ghost) ghosts.push(ghost);
        const color = typeof item.piece === 'string'
            ? (item.piece.charCodeAt(0) < 9820 ? '#f5dc9a' : '#af84ff')
            : ({ blue: '#55b8ff', red: '#ff6262', white: '#f5dc9a' }[item.piece.color] || '#af84ff');
        particles.disintegrate(data.rect, color, 46);
    }
    await animationSystem.animate(ghosts, {
        opacity: 0,
        y: -18,
        scale: 0.72,
        rotate: -8,
        duration: 0.72,
        stagger: 0.035,
        ease: 'power2.in'
    });
    ghosts.forEach(ghost => ghost.remove());
}

export function pulseTurn() {
    const board = document.getElementById('board-stage');
    if (!board) return;
    board.classList.remove('turn-pulse');
    requestAnimationFrame(() => board.classList.add('turn-pulse'));
    setTimeout(() => board.classList.remove('turn-pulse'), 800);
}
