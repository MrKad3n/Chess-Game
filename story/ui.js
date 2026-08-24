/**
 * Story-mode presentation layer: dialogue box, choices, cutscene stage,
 * HUD, journal, and reward toasts. Pure DOM — no story logic lives here.
 */

import { assets } from './assets.js';
import { emitSound, SOUND_CUES } from '../js/audio/sound-hooks.js';
import { currentObjective, formatCrowns } from './state.js';
import { CODEX } from './chapters.js';
import {
    ARMY_COLS,
    BACK_ROW,
    PAWN_ROW,
    PIECE_NOTES,
    armyCost,
    budgetForLevel,
    defaultArmy,
    expToNext,
    pieceCost,
    pieceLabel,
    unlockedPieces,
    validateStoryArmy
} from './progression.js';
import { renderManualHtml } from './manual.js';

const TYPE_SPEED_MS = 18;

const GLYPHS = {
    king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙',
    dragon: '🐉', sentinel: '🛡️', cannon: '💣', assassin: '🗡️', griffin: '🦅',
    golem: '🗿', spearman: '🔱', phoenix: '🔥', 'portal-mage': '🌀'
};

const glyph = type => GLYPHS[type] || '·';
/** 2.5 reads better than 2.50 and 3 better than 3.0. */
const points = value => (Number.isInteger(value) ? `${value}` : value.toFixed(1));

const id = value => document.getElementById(value);

function drawInto(canvas, image, { cover = false } = {}) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!image) return;
    const scale = cover
        ? Math.max(canvas.width / image.width, canvas.height / image.height)
        : Math.min(canvas.width / image.width, canvas.height / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
}

export class StoryView {
    constructor() {
        this.root = id('story-screen');
        this.dialogue = id('story-dialogue');
        this.speaker = id('story-speaker');
        this.text = id('story-text');
        this.portraitBox = id('story-portrait');
        this.portraitCanvas = id('story-portrait-canvas');
        this.choices = id('story-choices');
        this.hint = id('story-advance-hint');
        this.cutscene = id('story-cutscene');
        this.cutsceneCanvas = id('story-cutscene-canvas');
        this.objective = id('story-objective');
        this.crowns = id('story-crowns');
        this.place = id('story-place');
        this.toasts = id('story-toasts');
        this.journal = id('story-journal');
        this.journalBody = id('story-journal-body');
        this.armyPage = id('story-army-page');
        this.manualPage = id('story-manual-page');
        this.tabs = [...this.journal.querySelectorAll('.story-tab')];
        this.resetConfirm = id('story-reset-confirm');
        this.journalButton = id('story-journal-btn');
        this.level = id('story-level');
        this.expBar = id('story-exp-bar');
        this.title = id('story-title-card');

        this.tab = 'notes';
        this.brush = null;
        this.state = null;
        // Set by the story controller so edits can be persisted.
        this.onArmyChange = null;
        this.onReset = null;

        this.tabs.forEach(button => {
            button.addEventListener('click', () => this.setTab(button.dataset.tab));
        });
        id('story-reset-btn').addEventListener('click', () => {
            this.resetConfirm.classList.remove('hidden');
        });
        id('story-reset-cancel').addEventListener('click', () => {
            this.resetConfirm.classList.add('hidden');
        });
        id('story-reset-confirm-btn').addEventListener('click', () => {
            this.resetConfirm.classList.add('hidden');
            this.onReset?.();
        });

        this.typing = null;
        this.waiter = null;
        this.awaitingChoice = false;
        this.skipMode = false;

        this.dialogue.addEventListener('click', () => this.advance());
        this.cutscene.addEventListener('click', () => this.advance());
    }

    /* -------------------------------------------------- input -------- */

    advance() {
        if (this.awaitingChoice) return;
        if (this.typing) {
            this.typing.finish();
            return;
        }
        const waiter = this.waiter;
        this.waiter = null;
        waiter?.();
    }

    waitForAdvance() {
        if (this.skipMode) return Promise.resolve();
        return new Promise(resolve => { this.waiter = resolve; });
    }

    /**
     * Fast-forward mode. Lines that have already started resolve at once and
     * every later line plays through without waiting for input.
     */
    beginSkip() {
        this.skipMode = true;
        this.typing?.finish();
        const waiter = this.waiter;
        this.waiter = null;
        waiter?.();
    }

    endSkip() {
        this.skipMode = false;
    }

    /* ----------------------------------------------- dialogue -------- */

    typeInto(element, value) {
        if (this.skipMode) {
            element.textContent = value;
            return Promise.resolve();
        }
        return new Promise(resolve => {
            element.textContent = '';
            let index = 0;
            let timer = null;
            const finish = () => {
                clearInterval(timer);
                element.textContent = value;
                this.typing = null;
                this.hint.classList.remove('hidden');
                resolve();
            };
            this.typing = { finish };
            this.hint.classList.add('hidden');
            timer = setInterval(() => {
                index += 1;
                element.textContent = value.slice(0, index);
                if (index >= value.length) finish();
            }, TYPE_SPEED_MS);
        });
    }

    async say({ who = null, portrait = null, text = '', italic = false }) {
        this.dialogue.classList.remove('hidden');
        this.dialogue.classList.toggle('narration', italic);
        this.speaker.textContent = who || '';
        this.speaker.classList.toggle('hidden', !who);
        this.portraitBox.classList.toggle('hidden', !portrait);
        if (portrait) drawInto(this.portraitCanvas, assets.get(portrait));
        emitSound(SOUND_CUES.SELECT, { source: 'story-dialogue' });
        await this.typeInto(this.text, text);
        await this.waitForAdvance();
    }

    async choose(prompt, options) {
        this.dialogue.classList.remove('hidden');
        this.dialogue.classList.remove('narration');
        this.speaker.classList.add('hidden');
        this.portraitBox.classList.add('hidden');
        await this.typeInto(this.text, prompt);
        this.hint.classList.add('hidden');
        this.awaitingChoice = true;
        this.choices.innerHTML = '';
        this.choices.classList.remove('hidden');
        return new Promise(resolve => {
            options.forEach((option, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'story-choice';
                button.textContent = option.label;
                button.addEventListener('click', event => {
                    event.stopPropagation();
                    this.choices.classList.add('hidden');
                    this.choices.innerHTML = '';
                    this.awaitingChoice = false;
                    resolve(index);
                });
                this.choices.appendChild(button);
            });
            this.choices.firstElementChild?.focus();
        });
    }

    hideDialogue() {
        this.dialogue.classList.add('hidden');
        this.choices.classList.add('hidden');
        this.choices.innerHTML = '';
        this.text.textContent = '';
        this.awaitingChoice = false;
    }

    /* ---------------------------------------------- cutscenes -------- */

    enterCutscene() {
        this.cutscene.classList.remove('hidden');
        requestAnimationFrame(() => this.cutscene.classList.add('visible'));
        this.resizeCutscene();
    }

    exitCutscene() {
        this.cutscene.classList.remove('visible');
        setTimeout(() => this.cutscene.classList.add('hidden'), 480);
    }

    resizeCutscene() {
        const rect = this.cutscene.getBoundingClientRect();
        this.cutsceneCanvas.width = Math.max(320, Math.round(rect.width));
        this.cutsceneCanvas.height = Math.max(240, Math.round(rect.height));
    }

    setScene(sceneId) {
        this.resizeCutscene();
        drawInto(this.cutsceneCanvas, assets.get(sceneId), { cover: true });
        this.cutsceneCanvas.classList.remove('scene-in');
        void this.cutsceneCanvas.offsetWidth;
        this.cutsceneCanvas.classList.add('scene-in');
    }

    /** Large chapter/location card that fades over the world. */
    showTitleCard(kicker, name, subtitle = '') {
        this.title.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'story-title-inner';
        wrap.innerHTML = `<span class="eyebrow">${kicker}</span><strong>${name}</strong><em>${subtitle}</em>`;
        this.title.appendChild(wrap);
        this.title.classList.remove('hidden');
        this.title.classList.remove('play');
        void this.title.offsetWidth;
        this.title.classList.add('play');
        clearTimeout(this.titleTimer);
        this.titleTimer = setTimeout(() => this.title.classList.add('hidden'), 3200);
    }

    /* ---------------------------------------------------- HUD -------- */

    updateHud(state, mapName) {
        this.state = state;
        this.objective.textContent = currentObjective(state);
        this.crowns.textContent = formatCrowns(state.crowns);
        this.place.textContent = mapName;
        this.level.textContent = String(state.level);
        const progress = Math.min(1, state.exp / expToNext(state.level));
        this.expBar.style.width = `${Math.round(progress * 100)}%`;
        this.journalButton.classList.toggle('attention', Boolean(state.journalAlert));
    }

    toast(message, tone = 'default') {
        const element = document.createElement('div');
        element.className = `story-toast ${tone}`;
        element.textContent = message;
        this.toasts.appendChild(element);
        setTimeout(() => {
            element.classList.add('leaving');
            setTimeout(() => element.remove(), 500);
        }, 2600);
    }

    /* ------------------------------------------------ journal -------- */

    get journalOpen() {
        return !this.journal.classList.contains('hidden');
    }

    openJournal(state, tab = null) {
        this.state = state;
        state.journalAlert = false;
        this.journalButton.classList.remove('attention');
        this.resetConfirm.classList.add('hidden');
        this.journal.classList.remove('hidden');
        this.setTab(tab || this.tab);
    }

    closeJournal() {
        this.journal.classList.add('hidden');
        this.resetConfirm.classList.add('hidden');
    }

    /** Returns true when the journal ends up open. */
    toggleJournal(state) {
        if (this.journalOpen) {
            this.closeJournal();
            return false;
        }
        this.openJournal(state);
        return true;
    }

    setTab(tab) {
        this.tab = tab;
        this.tabs.forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
        this.journalBody.classList.toggle('hidden', tab !== 'notes');
        this.armyPage.classList.toggle('hidden', tab !== 'army');
        this.manualPage?.classList.toggle('hidden', tab !== 'manual');
        if (tab === 'notes') this.renderJournal(this.state);
        else if (tab === 'army') this.renderArmy(this.state);
        else if (tab === 'manual') this.renderManual();
    }

    renderManual() {
        if (!this.manualPage) return;
        this.manualPage.innerHTML = renderManualHtml(this.state);
    }

    renderJournal(state) {
        if (!state) return;
        const unlocked = CODEX.filter(entry => !entry.requires || state.flags[entry.requires]);
        this.journalBody.innerHTML = `
            <section class="journal-block">
                <h3>Objective</h3>
                <p>${currentObjective(state)}</p>
            </section>
            <section class="journal-block">
                <h3>Rank ${state.level}</h3>
                <p>${state.exp} of ${expToNext(state.level)} experience toward rank ${state.level + 1}.
                   You may field ${points(budgetForLevel(state.level))} points of material.</p>
            </section>
            <section class="journal-block">
                <h3>Purse</h3>
                <p>${formatCrowns(state.crowns)} — 1 Gold Crown = 10 Silver = 100 Copper.</p>
            </section>
            ${unlocked.map(entry => `
                <section class="journal-block">
                    <h3>${entry.title}</h3>
                    <p>${entry.body}</p>
                </section>`).join('')}
        `;
    }

    /* --------------------------------------------------- loadout ----- */

    renderArmy(state) {
        if (!state) return;
        const available = unlockedPieces(state.level, state.pieces);
        const budget = budgetForLevel(state.level);
        const spent = armyCost(state.army);
        const check = validateStoryArmy(state.army, state.level, state.pieces);
        if (this.brush && !available.includes(this.brush)) this.brush = null;

        const cell = (row, col) => {
            const piece = state.army.find(entry => entry.row === row && entry.col === col);
            const type = piece?.type || '';
            return `<button class="army-cell${type ? ' filled' : ''}" data-row="${row}" data-col="${col}"
                        type="button" title="${type ? pieceLabel(type) : 'Empty square'}">
                        <span class="army-glyph">${type ? glyph(type) : ''}</span>
                    </button>`;
        };
        const rank = row => Array.from({ length: ARMY_COLS }, (unused, col) => cell(row, col)).join('');

        this.armyPage.innerHTML = `
            <div class="army-summary${check.ok ? '' : ' invalid'}">
                <div>
                    <span class="eyebrow">Material</span>
                    <strong>${points(spent)} / ${points(budget)}</strong>
                </div>
                <p>${check.ok
                    ? 'Pick a form, then tap a square. Tap a filled square with the same form to clear it.'
                    : check.reason}</p>
            </div>
            <div class="army-board">
                <div class="army-rank">${rank(PAWN_ROW)}</div>
                <div class="army-rank">${rank(BACK_ROW)}</div>
            </div>
            <div class="army-palette">
                ${available.map(type => {
                    const cost = pieceCost(type);
                    const affordable = cost === 0 || spent + cost <= budget;
                    return `<button class="army-piece${this.brush === type ? ' selected' : ''}${affordable ? '' : ' costly'}"
                                data-piece="${type}" type="button" title="${PIECE_NOTES[type] || ''}">
                                <span class="army-glyph">${glyph(type)}</span>
                                <span class="army-name">${pieceLabel(type)}</span>
                                <span class="army-cost">${cost ? points(cost) : '—'}</span>
                            </button>`;
                }).join('')}
            </div>
            <p class="army-note">${this.brush ? (PIECE_NOTES[this.brush] || '') : 'Your king must always be on the board.'}</p>
            <button id="army-restore" class="back-btn" type="button">Restore suggested army</button>
        `;

        this.armyPage.querySelectorAll('.army-piece').forEach(button => {
            button.addEventListener('click', () => {
                this.brush = this.brush === button.dataset.piece ? null : button.dataset.piece;
                emitSound(SOUND_CUES.SELECT, { source: 'story-army' });
                this.renderArmy(state);
            });
        });
        this.armyPage.querySelectorAll('.army-cell').forEach(button => {
            button.addEventListener('click', () => {
                this.placePiece(state, Number(button.dataset.row), Number(button.dataset.col));
            });
        });
        this.armyPage.querySelector('#army-restore').addEventListener('click', () => {
            state.army = defaultArmy(state.level, state.pieces);
            this.onArmyChange?.();
            this.renderArmy(state);
        });
    }

    placePiece(state, row, col) {
        const index = state.army.findIndex(entry => entry.row === row && entry.col === col);
        const existing = index >= 0 ? state.army[index] : null;
        const budget = budgetForLevel(state.level);

        // No brush, or the same form again: clear the square instead.
        if (!this.brush || existing?.type === this.brush) {
            if (!existing) return;
            if (existing.type === 'king') {
                this.toast('Your king has to stand somewhere.', 'warn');
                return;
            }
            state.army.splice(index, 1);
        } else {
            const cost = pieceCost(this.brush);
            const refund = existing ? pieceCost(existing.type) : 0;
            if (existing?.type === 'king') {
                this.toast('Move the king by placing it elsewhere first.', 'warn');
                return;
            }
            if (armyCost(state.army) - refund + cost > budget) {
                this.toast('Not enough material for that.', 'warn');
                return;
            }
            // Only one king: placing it relocates the one you already have.
            if (this.brush === 'king') {
                state.army = state.army.filter(entry => entry.type !== 'king');
            }
            const next = state.army.filter(entry => !(entry.row === row && entry.col === col));
            next.push({ row, col, type: this.brush });
            state.army = next;
        }

        emitSound(SOUND_CUES.MOVE, { source: 'story-army' });
        this.onArmyChange?.();
        this.renderArmy(state);
    }
}
