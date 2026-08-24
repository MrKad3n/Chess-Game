/**
 * Story opponent.
 *
 * A deliberately compact one-ply evaluator: it grabs material, avoids obvious
 * recaptures, likes checks, and pushes forward. Strong enough to feel like a
 * real duel, weak enough to lose to a thoughtful player.
 *
 * It drives the existing board UI by calling the controller's own square
 * handler, so every move gets the same animations, sounds, and rule checks a
 * human move would.
 */

import {
    MATERIAL_VALUES,
    applyMove,
    canActivateDomain,
    getLegalMoves,
    getPiece,
    isInCheck,
    isSquareUnderAttack,
    listReadyTechniques
} from '../engine/index.js';

const THINK_MIN_MS = 520;
const THINK_MAX_MS = 1100;

const clone = value => (typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value)));

const valueOf = piece => (piece ? (MATERIAL_VALUES[piece.type] ?? 1) : 0);

function centreBonus(state, row, col) {
    const midRow = (state.topology.height - 1) / 2;
    const midCol = (state.topology.width - 1) / 2;
    const distance = Math.abs(row - midRow) + Math.abs(col - midCol);
    return Math.max(0, 3 - distance * 0.25);
}

function scoreMove(state, from, to, foeId, heroId) {
    const mover = getPiece(state, from.row, from.col);
    const target = getPiece(state, to.row, to.col);
    const gain = valueOf(target);

    const next = clone(state);
    const result = applyMove(next, from.row, from.col, to.row, to.col);
    if (!result?.ok) return null;

    if (next.gameOver) {
        const won = next.gameOver.winnerPlayerId === foeId;
        return { score: won ? 1e6 : -1e6, result };
    }

    let score = gain * 10;

    // Punish hanging the piece we just moved, but still allow favourable trades.
    const landing = to.row < next.topology.height && to.col < next.topology.width
        ? { row: to.row, col: to.col }
        : null;
    if (landing && isSquareUnderAttack(next, landing.row, landing.col, foeId)) {
        score -= valueOf(mover) * 8.5;
    }

    if (isInCheck(next, heroId)) score += 5;

    // Pawns and pawn-likes want to advance; everything wants the middle.
    const forward = mover?.forward?.[0] || 0;
    if (forward) score += (to.row - from.row) * forward * 0.6;
    score += centreBonus(state, to.row, to.col) * 0.4;

    score += Math.random() * 0.8;
    return { score, result };
}

/**
 * Drives one computer seat. `foeId` is the seat being played, `heroId` is the
 * human (kept off the AI's clock), and `targetId` is the king it wants to
 * hound — the hero for enemies, an enemy for a scripted ally.
 */
export function createStoryAi({ controller, foeId, heroId, techniques = [], targetId = null }) {
    let timer = null;
    let acting = false;
    let previousPromote = null;
    const target = targetId || heroId;

    function squareElement(row, col) {
        return document.getElementById('chessboard')
            ?.querySelector(`.square[data-row="${row}"][data-col="${col}"]`);
    }

    function bestMove(state) {
        let best = null;
        for (let row = 0; row < state.topology.height; row += 1) {
            for (let col = 0; col < state.topology.width; col += 1) {
                const piece = getPiece(state, row, col);
                if (!piece || piece.ownerId !== foeId) continue;
                const moves = getLegalMoves(state, row, col);
                for (const move of moves) {
                    const evaluated = scoreMove(state, { row, col }, move, foeId, target);
                    if (!evaluated) continue;
                    if (!best || evaluated.score > best.score) {
                        best = { score: evaluated.score, from: { row, col }, to: { row: move.row, col: move.col } };
                    }
                }
            }
        }
        return best;
    }

    /** Runs a controller action as the scripted seat rather than the human one. */
    function asScripted(action) {
        controller.scriptedTurn = true;
        try {
            action();
        } finally {
            controller.scriptedTurn = false;
        }
    }

    async function act() {
        const state = controller.state;
        if (!state || state.gameOver) return;
        if (state.currentPlayerId !== foeId) return;
        controller.scriptedTurn = true;
        const ready = controller.canAct();
        controller.scriptedTurn = false;
        if (!ready) return;

        acting = true;
        try {
            await new Promise(resolve => setTimeout(
                resolve,
                THINK_MIN_MS + Math.random() * (THINK_MAX_MS - THINK_MIN_MS)
            ));
            if (controller.state !== state || state.gameOver) return;

            // Formation techniques first — Act I bosses demo these instead of Domains.
            if (state.config.options.techniques && state.turnNumber >= 3) {
                const readyTechs = listReadyTechniques(state, foeId);
                if (readyTechs.length) {
                    // Prefer a formation the boss was scripted to showcase.
                    const preferred = readyTechs.find(def => techniques.includes(def.id))
                        || readyTechs[0];
                    controller.scriptedTurn = true;
                    try {
                        await controller.castTechnique(preferred.id);
                    } finally {
                        controller.scriptedTurn = false;
                    }
                    return;
                }
            }

            // Domains only when the battle actually enables them (act-end later).
            if (state.config.options.domains
                && canActivateDomain(state, foeId)
                && state.turnNumber >= 4) {
                asScripted(() => controller.castDomain());
                return;
            }

            const choice = bestMove(state);
            if (!choice) return;

            const fromElement = squareElement(choice.from.row, choice.from.col);
            if (!fromElement) return;

            asScripted(() => {
                controller.handleSquare(fromElement);
                // Selecting re-renders the board, so the destination must be re-queried.
                const landing = squareElement(choice.to.row, choice.to.col);
                if (landing) controller.handleSquare(landing);
            });
        } finally {
            acting = false;
        }
    }

    return {
        start() {
            // Several seats can be scripted at once, so chain onto whatever
            // promotion handler an earlier driver installed.
            previousPromote = controller.autoPromote;
            const inherited = previousPromote;
            controller.autoPromote = pending => (pending.playerId === foeId
                ? 'queen'
                : (typeof inherited === 'function' ? inherited(pending) : null));
            controller.restrictToPlayerId = heroId;
            clearInterval(timer);
            timer = setInterval(() => {
                if (acting) return;
                act().catch(error => console.error('Story opponent failed to move:', error));
            }, 300);
        },

        stop() {
            clearInterval(timer);
            timer = null;
            acting = false;
            controller.autoPromote = previousPromote || null;
            previousPromote = null;
            controller.restrictToPlayerId = null;
            controller.scriptedTurn = false;
        }
    };
}
