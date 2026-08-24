/**
 * In-journal game manual: rules, piece diagrams, Domains, and Formations.
 */

import { DOMAIN_IDS, domainLabel } from '../js/vfx/domain-registry.js';
import { SPECIAL_PIECE_TYPES } from '../engine/special-pieces.js';
import { ALL_TECHNIQUE_IDS, TECHNIQUE_DEFS } from '../engine/index.js';
import { PIECE_LABELS, PIECE_NOTES } from './progression.js';

const GLYPHS = {
    king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙',
    dragon: '🐉', sentinel: '🛡️', cannon: '💣', assassin: '🗡️', griffin: '🦅',
    golem: '🗿', spearman: '🔱', phoenix: '🔥', 'portal-mage': '🌀'
};

/** Relative cells from a centred piece on a 5×5 diagram (origin at 2,2). */
const DIAGRAMS = {
    pawn: {
        origin: [3, 2],
        quiet: [[2, 2], [1, 2]],
        capture: [[2, 1], [2, 3]],
        note: 'Quiet moves forward; captures on the forward diagonals.'
    },
    spearman: {
        origin: [3, 2],
        quiet: [[2, 2], [1, 2]],
        capture: [[2, 2], [1, 2]],
        note: 'Forward only. One or two squares every turn; captures straight ahead.'
    },
    knight: {
        origin: [2, 2],
        quiet: [[0, 1], [0, 3], [1, 0], [1, 4], [3, 0], [3, 4], [4, 1], [4, 3]],
        capture: [],
        note: 'L-shape: two then one. Jumps over anything in the way.'
    },
    bishop: {
        origin: [2, 2],
        quiet: [[0, 0], [1, 1], [3, 3], [4, 4], [0, 4], [1, 3], [3, 1], [4, 0]],
        capture: [],
        note: 'Any distance on diagonals. Stays on one colour forever.'
    },
    rook: {
        origin: [2, 2],
        quiet: [[0, 2], [1, 2], [3, 2], [4, 2], [2, 0], [2, 1], [2, 3], [2, 4]],
        capture: [],
        note: 'Any distance on ranks and files.'
    },
    queen: {
        origin: [2, 2],
        quiet: [
            [0, 2], [1, 2], [3, 2], [4, 2], [2, 0], [2, 1], [2, 3], [2, 4],
            [0, 0], [1, 1], [3, 3], [4, 4], [0, 4], [1, 3], [3, 1], [4, 0]
        ],
        capture: [],
        note: 'Rook and bishop combined.'
    },
    king: {
        origin: [2, 2],
        quiet: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]],
        capture: [],
        note: 'One square in any direction. Lose it and the duel ends.'
    },
    assassin: {
        origin: [2, 2],
        quiet: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]],
        capture: [[0, 1], [0, 3], [1, 0], [1, 4], [3, 0], [3, 4], [4, 1], [4, 3]],
        note: 'Steps like a king; captures like a knight.'
    },
    cannon: {
        origin: [2, 2],
        quiet: [[0, 2], [1, 2], [3, 2], [4, 2], [2, 0], [2, 1], [2, 3], [2, 4]],
        capture: [[0, 2], [4, 2], [2, 0], [2, 4]],
        note: 'Slides like a rook; captures only by leaping exactly one piece.'
    },
    dragon: {
        origin: [2, 2],
        quiet: [
            [0, 1], [0, 3], [1, 0], [1, 4], [3, 0], [3, 4], [4, 1], [4, 3],
            [0, 0], [1, 1], [3, 3], [4, 4], [0, 4], [1, 3], [3, 1], [4, 0]
        ],
        capture: [],
        note: 'Knight and bishop together.'
    },
    griffin: {
        origin: [2, 2],
        quiet: [
            [1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3],
            [0, 1], [0, 3], [1, 0], [1, 4], [3, 0], [3, 4], [4, 1], [4, 3]
        ],
        capture: [],
        note: 'Knight and king together.'
    },
    sentinel: {
        origin: [2, 2],
        quiet: [
            [0, 2], [1, 2], [3, 2], [4, 2], [2, 0], [2, 1], [2, 3], [2, 4],
            [0, 0], [1, 1], [3, 3], [4, 4], [0, 4], [1, 3], [3, 1], [4, 0]
        ],
        capture: [],
        note: 'Two squares any way, or any distance back toward your king.'
    },
    golem: {
        origin: [2, 2],
        quiet: [[1, 2], [3, 2], [2, 1], [2, 3]],
        capture: [],
        note: 'One square orthogonally. The first blow only cracks it.'
    },
    phoenix: {
        origin: [2, 2],
        quiet: [[0, 1], [0, 3], [1, 0], [1, 4], [3, 0], [3, 4], [4, 1], [4, 3]],
        capture: [],
        note: 'A longer knight leap. Returns three turns after it falls.'
    },
    'portal-mage': {
        origin: [2, 2],
        quiet: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]],
        capture: [],
        note: 'Steps like a king, or swaps places with any friendly piece.'
    }
};

const CLASSIC_ORDER = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
const SPECIAL_ORDER = [
    SPECIAL_PIECE_TYPES.SPEARMAN,
    SPECIAL_PIECE_TYPES.ASSASSIN,
    SPECIAL_PIECE_TYPES.CANNON,
    SPECIAL_PIECE_TYPES.DRAGON,
    SPECIAL_PIECE_TYPES.SENTINEL,
    SPECIAL_PIECE_TYPES.GRIFFIN,
    SPECIAL_PIECE_TYPES.GOLEM,
    SPECIAL_PIECE_TYPES.PHOENIX,
    SPECIAL_PIECE_TYPES.PORTAL_MAGE
];

const DOMAIN_BLURBS = {
    [DOMAIN_IDS.BATTLEFIELD]: 'Expands the board by two squares on every side for the Domain’s duration.',
    [DOMAIN_IDS.BOUNDARY]: 'Captures must be adjacent (Chebyshev distance 1) and otherwise legal.',
    [DOMAIN_IDS.GOTHAM]: 'No captures or checks while the sanctuary holds.',
    [DOMAIN_IDS.ROYAL_DECREE]: 'Both kings command queen and knight movement.',
    [DOMAIN_IDS.SINGULARITY]: 'The centre consumes lingerers and pulls nearby pieces inward.',
    [DOMAIN_IDS.REFRACTED]: 'Files wrap through interactive mirrored boards beside the main field.'
};

function keyOf(row, col) {
    return `${row},${col}`;
}

function renderDiagram(type) {
    const spec = DIAGRAMS[type];
    if (!spec) return '';
    const [or, oc] = spec.origin;
    const quiet = new Set(spec.quiet.map(([r, c]) => keyOf(r, c)));
    const capture = new Set(spec.capture.map(([r, c]) => keyOf(r, c)));
    const cells = [];
    for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 5; col += 1) {
            const light = (row + col) % 2 === 0;
            let kind = light ? 'light' : 'dark';
            let mark = '';
            if (row === or && col === oc) {
                kind += ' origin';
                mark = `<span class="manual-glyph">${GLYPHS[type] || '·'}</span>`;
            } else if (capture.has(keyOf(row, col))) {
                kind += ' capture';
                mark = '<span class="manual-dot capture"></span>';
            } else if (quiet.has(keyOf(row, col))) {
                kind += ' quiet';
                mark = '<span class="manual-dot quiet"></span>';
            }
            cells.push(`<div class="manual-cell ${kind}">${mark}</div>`);
        }
    }
    return `
        <div class="manual-diagram" aria-hidden="true">
            <div class="manual-grid">${cells.join('')}</div>
            <p class="manual-diagram-note">${spec.note}</p>
        </div>`;
}

function pieceCard(type) {
    const label = PIECE_LABELS[type] || type;
    const blurb = PIECE_NOTES[type] || '';
    return `
        <article class="manual-piece">
            <header>
                <span class="manual-glyph-lg">${GLYPHS[type] || '·'}</span>
                <div>
                    <h4>${label}</h4>
                    <p>${blurb}</p>
                </div>
            </header>
            ${renderDiagram(type)}
        </article>`;
}

/** 5×5 formation grid with king at center and relative slots filled. */
function renderFormationGrid(formation, unlocked) {
    const origin = 2;
    const slots = new Map(
        (formation || []).map(slot => [keyOf(origin + slot.dr, origin + slot.dc), slot.type])
    );
    const cells = [];
    for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 5; col += 1) {
            const light = (row + col) % 2 === 0;
            let kind = light ? 'light' : 'dark';
            let mark = '';
            if (row === origin && col === origin) {
                kind += ' origin';
                mark = `<span class="manual-glyph">${unlocked ? '♔' : '·'}</span>`;
            } else if (slots.has(keyOf(row, col))) {
                const type = slots.get(keyOf(row, col));
                kind += unlocked ? ' quiet' : ' locked-slot';
                mark = unlocked
                    ? `<span class="manual-glyph">${GLYPHS[type] || '♟'}</span>`
                    : '<span class="manual-dot locked"></span>';
            }
            cells.push(`<div class="manual-cell ${kind}">${mark}</div>`);
        }
    }
    return `<div class="manual-grid" aria-hidden="true">${cells.join('')}</div>`;
}

function affinityLabel(def) {
    if (def.universal) return 'Universal signature';
    if (!def.domain) return 'Unknown affinity';
    return domainLabel(def.domain) || def.domain;
}

function formationCard(def, unlocked, witnessed = false) {
    const status = unlocked
        ? '<span class="manual-lock-tag open">Unlocked</span>'
        : witnessed
            ? '<span class="manual-lock-tag">Witnessed — study it at the Academy</span>'
            : def.demoBy
                ? `<span class="manual-lock-tag">Demonstrated by ${def.demoBy}</span>`
                : def.universal
                    ? '<span class="manual-lock-tag">Signature ultimate</span>'
                    : '<span class="manual-lock-tag">Locked</span>';
    const blurb = unlocked
        ? (def.blurb || '')
        : witnessed
            ? 'You have seen this shape used against you, but you cannot read it yet. '
                + 'The Royal Academy teaches how formations are recognised.'
            : def.universal
                ? 'A king-centered ultimate. Unlock conditions arrive later in the story.'
                : def.demoBy
                    ? `Defeat ${def.demoBy} to learn this formation.`
                    : 'Not yet demonstrated.';
    return `
        <article class="manual-piece manual-formation ${unlocked ? 'unlocked' : 'locked'}">
            <header>
                <div class="manual-formation-preview">
                    ${renderFormationGrid(def.formation, unlocked)}
                </div>
                <div>
                    <h4>${unlocked ? def.name : '??????'}</h4>
                    <p class="manual-affinity">${affinityLabel(def)}</p>
                    <p>${blurb}</p>
                    ${status}
                </div>
            </header>
        </article>`;
}

export function renderManualHtml(state = null) {
    // Formations recorded by defeating a boss stay unreadable until the
    // Academy's first lesson explains what the shapes mean.
    const trained = Boolean(state?.flags?.['technique-training']);
    const recorded = new Set(Array.isArray(state?.techniques) ? state.techniques : []);
    const unlocked = trained ? recorded : new Set();
    const classic = CLASSIC_ORDER.map(pieceCard).join('');
    const special = SPECIAL_ORDER.map(pieceCard).join('');
    const domains = Object.keys(DOMAIN_BLURBS).map(id => `
        <section class="journal-block">
            <h3>${domainLabel(id)}</h3>
            <p>${DOMAIN_BLURBS[id]}</p>
        </section>`).join('');
    const formations = ALL_TECHNIQUE_IDS
        .map(id => TECHNIQUE_DEFS[id])
        .map(def => formationCard(def, unlocked.has(def.id), !trained && recorded.has(def.id)))
        .join('');
    const formationNote = trained
        ? 'Bosses demonstrate formations first — defeat them to unlock the technique for yourself.'
        : 'You have watched Chessmasters snap their armies into shapes and change the whole board. '
            + 'Nobody has taught you how yet; the Royal Academy of Kingsreach does.';

    return `
        <section class="journal-block">
            <h3>Basic Rules</h3>
            <p>Players take turns moving one piece. White moves first. Capture by landing on an enemy piece.
               Put the enemy king under attack and they must resolve it. If they cannot, it is checkmate and you win.
               Special forms and Domain Expansions bend those rules — never the win condition.</p>
            <p>Select a piece to see its legal squares. Bright green is a quiet move; warm red is a capture.
               When your king is in check, the pieces attacking it burn red until the check ends.</p>
        </section>
        <section class="journal-block">
            <h3>Classic Pieces</h3>
            <p>The six forms every Concord army starts from. Diagrams show quiet moves in pale gold and captures in red.</p>
        </section>
        <div class="manual-piece-list">${classic}</div>
        <section class="journal-block">
            <h3>Special Pieces</h3>
            <p>Unlocked through rank and story. Strange armies win legends.</p>
        </section>
        <div class="manual-piece-list">${special}</div>
        <section class="journal-block">
            <h3>Formations</h3>
            <p>King-centered patterns that fire board-wide techniques. The king must not stand on the rim.
               Casting a technique ends your turn. Uses are unlimited while the formation holds.
               ${formationNote}</p>
        </section>
        <div class="manual-piece-list">${formations}</div>
        <section class="journal-block">
            <h3>Domain Expansions</h3>
            <p>Once per duel, a Chessmaster may open a Domain. In story battles Domains last seven caster turns.
               While active they rewrite the board — then they fall. Act I chapter finales use Formations instead.</p>
        </section>
        ${domains}
        <section class="journal-block">
            <h3>Legend</h3>
            <p><span class="manual-swatch quiet"></span> Quiet move &nbsp;
               <span class="manual-swatch capture"></span> Capture</p>
        </section>`;
}
