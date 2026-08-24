import {
    DEFAULT_POINT_LIMIT,
    DOMAIN_TYPES,
    FORMATS,
    MAX_POINT_LIMIT,
    MIN_POINT_LIMIT,
    SPECIAL_PIECE_LABELS,
    SPECIAL_PIECE_TYPES,
    armyPointTotal,
    createMatchConfig,
    createMatchState,
    defaultArmyPlacements,
    getPlayerDeploymentZones,
    pieceValue,
    validateArmyPlacements,
    activateDomain,
    activateTechnique,
    applyMove,
    applySnakeMove,
    canActivateDomain,
    canActivateTechnique,
    finishTurn,
    getLegalMoves,
    getSingularityCenters,
    getSnakeMoves,
    isPlayable,
    listReadyTechniques,
    promoteWithResult,
    TECHNIQUE_DEFS
} from '../../engine/index.js';
import { domainLabel } from '../vfx/domain-registry.js';
import {
    playDomainActivation,
    playDomainExpiry,
    playDomainTurn,
    updateDomainPresentation
} from '../vfx/domain-effects.js';
import { playTechniqueActivation } from '../vfx/technique-effects.js';
import { animationSystem } from '../vfx/animation-system.js';
import { particles } from '../vfx/particle-engine.js';
import { emitSound, SOUND_CUES } from '../audio/sound-hooks.js';
import { snapshotBoardLayout } from '../vfx/board-effects.js';

const API = '/.netlify/functions/game';
const GLYPHS = {
    king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙',
    dragon: '🐉',
    sentinel: '🛡️',
    cannon: '💣',
    assassin: '🗡️',
    griffin: '🦅',
    golem: '🗿',
    spearman: '🔱',
    phoenix: '🔥',
    'portal-mage': '🌀'
};
const COLORS = ['white', 'black', 'blue', 'red'];
const DOMAINS = Object.values(DOMAIN_TYPES);

const id = value => document.getElementById(value);
const clone = value => JSON.parse(JSON.stringify(value));
const playerId = (() => {
    const stored = localStorage.getItem('chuchustu-player-id');
    const value = stored || crypto.randomUUID();
    localStorage.setItem('chuchustu-player-id', value);
    return value;
})();
const sessionToken = (() => {
    const stored = localStorage.getItem('chuchustu-session-token');
    const value = stored || crypto.randomUUID();
    localStorage.setItem('chuchustu-session-token', value);
    return value;
})();

async function fetchGame(code) {
    const response = await fetch(`${API}?code=${encodeURIComponent(code)}`);
    if (!response.ok) return null;
    return response.json();
}

async function writeGame(code, state, expectedRevision = null) {
    const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, state, expectedRevision })
    });
    if (!response.ok) return null;
    return response.json();
}

function code() {
    return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function domainOptions(selected = DOMAINS[0]) {
    return DOMAINS.map(domain =>
        `<option value="${domain}" ${domain === selected ? 'selected' : ''}>${domainLabel(domain)}</option>`
    ).join('');
}

function playerName(player) {
    return player.name || player.id;
}

export function createComposableController({ showScreen, getConnectionType }) {
    const controller = {
        active: false,
        state: null,
        configDraft: null,
        selected: null,
        moves: [],
        gameCode: null,
        lobby: null,
        poll: null,
        pollInFlight: false,
        lastVisualId: null,
        localPlayerId: null,
        armyDrafts: {},
        armyBuilderSeatId: null,
        armyBuilderSelectedType: 'pawn',
        onMatchEnd: null,
        matchEndSent: false,
        autoPromote: null,
        restrictToPlayerId: null,
        scriptedTurn: false,
        // Story mode blocks play until the book-opening stage finishes.
        presentationBlocked: false,
        onPresentationSync: null,
        onPresentationMove: null,

        init() {
            document.querySelectorAll('input[name="match-format"]').forEach(input =>
                input.addEventListener('change', () => this.updateFormatFields()));
            id('enable-special-pieces').addEventListener('change', () => this.updateFormatFields());
            id('configure-players-btn').addEventListener('click', () => this.configurePlayers());
            id('confirm-loadouts-btn').addEventListener('click', () => this.confirmLoadouts());
            id('back-to-match-setup').addEventListener('click', () => {
                if (this.gameCode || this.lobby) this.reset();
                showScreen('connection-menu');
            });
            id('activate-domain-btn').addEventListener('click', () => this.castDomain());
            id('activate-technique-btn')?.addEventListener('click', () => this.openTechniqueMenu());
            id('technique-choice-cancel')?.addEventListener('click', () => this.hideTechniqueChoice());
            id('technique-list')?.addEventListener('click', event => {
                const chip = event.target.closest('[data-technique]');
                if (chip) this.castTechnique(chip.dataset.technique);
            });
            id('loadout-list').addEventListener('click', event => {
                const seatId = event.target.closest('[data-claim-seat]')?.dataset.claimSeat;
                if (seatId) this.claimSeat(seatId);
                const buildSeat = event.target.closest('[data-build-army]')?.dataset.buildArmy;
                if (buildSeat) this.openArmyBuilder(buildSeat);
            });
            id('loadout-list').addEventListener('change', event => {
                if (!event.target.classList.contains('loadout-snake')) return;
                const card = event.target.closest('.loadout-card');
                card?.querySelector('.army-build-actions')?.classList.toggle('hidden', event.target.checked);
            });
            id('confirm-army-btn').addEventListener('click', () => this.saveArmyBuilder());
            id('back-from-army-builder').addEventListener('click', () => showScreen('loadout-menu'));
            id('army-piece-palette').addEventListener('click', event => {
                const type = event.target.closest('[data-piece-type]')?.dataset.pieceType;
                if (!type) return;
                this.armyBuilderSelectedType = type;
                this.renderArmyBuilder();
            });
            id('army-builder-board').addEventListener('click', event => {
                const square = event.target.closest('[data-row][data-col]');
                if (!square) return;
                this.placeArmyPiece(Number(square.dataset.row), Number(square.dataset.col));
            });
            this.updateFormatFields();
        },

        updateFormatFields() {
            const format = document.querySelector('input[name="match-format"]:checked')?.value || FORMATS.STANDARD;
            id('ffa-count-wrap').classList.toggle('hidden', format !== FORMATS.FFA);
            id('team-a-count-wrap').classList.toggle('hidden', format !== FORMATS.TEAMS);
            id('team-b-count-wrap').classList.toggle('hidden', format !== FORMATS.TEAMS);
            const special = id('enable-special-pieces').checked;
            id('point-limit-wrap').classList.toggle('hidden', !special);
        },

        readDraft() {
            const format = document.querySelector('input[name="match-format"]:checked')?.value || FORMATS.STANDARD;
            const specialPieces = id('enable-special-pieces').checked;
            let pointLimit = Number(id('army-point-limit').value) || DEFAULT_POINT_LIMIT;
            pointLimit = Math.max(MIN_POINT_LIMIT, Math.min(MAX_POINT_LIMIT, pointLimit));
            return {
                format,
                domains: id('enable-domains').checked,
                snake: id('enable-snakes').checked,
                specialPieces,
                pointLimit: specialPieces ? pointLimit : DEFAULT_POINT_LIMIT,
                ffaCount: Number(id('ffa-player-count').value),
                teamA: Number(id('team-a-count').value),
                teamB: Number(id('team-b-count').value)
            };
        },

        seatDefinitions(draft) {
            if (draft.format === FORMATS.STANDARD) {
                return COLORS.slice(0, 2).map((color, index) => ({
                    id: `seat-${index + 1}`, color, teamId: null, label: color
                }));
            }
            if (draft.format === FORMATS.FFA) {
                return COLORS.slice(0, draft.ffaCount).map((color, index) => ({
                    id: `seat-${index + 1}`, color, teamId: null, label: color
                }));
            }
            const seats = [];
            for (let index = 0; index < draft.teamA; index++) {
                seats.push({ id: `A${index + 1}`, color: 'white', teamId: 'A', label: `Team A · Player ${index + 1}` });
            }
            for (let index = 0; index < draft.teamB; index++) {
                seats.push({ id: `B${index + 1}`, color: 'black', teamId: 'B', label: `Team B · Player ${index + 1}` });
            }
            return seats;
        },

        configurePlayers() {
            this.configDraft = this.readDraft();
            this.armyDrafts = {};
            const online = getConnectionType() === 'online';
            const seats = this.seatDefinitions(this.configDraft);
            for (const seat of seats) {
                this.armyDrafts[seat.id] = this.defaultArmyForSeat(seat.id);
            }
            const visible = online ? seats.slice(0, 1) : seats;
            id('loadout-list').innerHTML = visible.map((seat, index) =>
                this.loadoutCard(seat, index, this.configDraft)
            ).join('');
            id('confirm-loadouts-btn').classList.remove('hidden');
            id('confirm-loadouts-btn').textContent = online ? 'Create Online Lobby' : 'Start Local Match';
            showScreen('loadout-menu');
        },

        draftConfigForZones() {
            const draft = this.configDraft;
            if (draft.format !== FORMATS.TEAMS) {
                return createMatchConfig({
                    format: draft.format,
                    snake: draft.snake,
                    domains: draft.domains,
                    specialPieces: draft.specialPieces,
                    pointLimit: draft.pointLimit,
                    players: this.seatDefinitions(draft).map(seat => ({
                        id: seat.id,
                        color: seat.color,
                        teamId: seat.teamId
                    }))
                });
            }
            return createMatchConfig({
                format: FORMATS.TEAMS,
                snake: draft.snake,
                domains: draft.domains,
                specialPieces: draft.specialPieces,
                pointLimit: draft.pointLimit,
                teams: [
                    {
                        id: 'A',
                        color: 'white',
                        players: this.seatDefinitions(draft)
                            .filter(seat => seat.teamId === 'A')
                            .map(seat => ({ id: seat.id, color: seat.color, teamId: 'A' }))
                    },
                    {
                        id: 'B',
                        color: 'black',
                        players: this.seatDefinitions(draft)
                            .filter(seat => seat.teamId === 'B')
                            .map(seat => ({ id: seat.id, color: seat.color, teamId: 'B' }))
                    }
                ]
            });
        },

        defaultArmyForSeat(seatId) {
            const zone = getPlayerDeploymentZones(this.draftConfigForZones(), seatId);
            return defaultArmyPlacements(zone.backSquares, zone.pawnSquares);
        },

        loadoutCard(seat, index, draft, values = {}) {
            const army = values.army || this.armyDrafts[seat.id] || this.defaultArmyForSeat(seat.id);
            this.armyDrafts[seat.id] = army;
            const points = armyPointTotal(army);
            const snakeChecked = values.snake ? 'checked' : '';
            return `<fieldset class="loadout-card" data-seat="${seat.id}" data-color="${seat.color}" data-team="${seat.teamId || ''}">
                <legend>${seat.label.replace(/\b\w/g, letter => letter.toUpperCase())}</legend>
                <label>Player name <input class="loadout-name" maxlength="24" value="${values.name || `Player ${index + 1}`}"></label>
                ${draft.snake ? `<label class="loadout-toggle"><input class="loadout-snake" type="checkbox" ${snakeChecked}> Use Snake Army</label>` : ''}
                ${draft.domains ? `<label>Domain <select class="loadout-domain">${domainOptions(values.domain)}</select></label>` : ''}
                ${draft.specialPieces ? `<div class="army-build-actions ${values.snake ? 'hidden' : ''}">
                    <p class="army-points">${points} / ${draft.pointLimit} points</p>
                    <button type="button" class="menu-btn secondary-btn" data-build-army="${seat.id}">Edit Army</button>
                </div>` : ''}
            </fieldset>`;
        },

        readLoadouts() {
            return [...id('loadout-list').querySelectorAll('.loadout-card')].map(card => {
                const snake = Boolean(card.querySelector('.loadout-snake')?.checked);
                return {
                    id: card.dataset.seat,
                    name: card.querySelector('.loadout-name').value.trim() || card.dataset.seat,
                    color: card.dataset.color,
                    teamId: card.dataset.team || null,
                    snake,
                    domain: card.querySelector('.loadout-domain')?.value || null,
                    army: (!snake && this.configDraft?.specialPieces)
                        ? (this.armyDrafts[card.dataset.seat] || this.defaultArmyForSeat(card.dataset.seat))
                        : null
                };
            });
        },

        buildConfig(players) {
            const draft = this.configDraft;
            if (draft.format !== FORMATS.TEAMS) {
                return createMatchConfig({
                    format: draft.format,
                    snake: draft.snake,
                    domains: draft.domains,
                    specialPieces: draft.specialPieces,
                    pointLimit: draft.pointLimit,
                    players
                });
            }
            return createMatchConfig({
                format: FORMATS.TEAMS,
                snake: draft.snake,
                domains: draft.domains,
                specialPieces: draft.specialPieces,
                pointLimit: draft.pointLimit,
                teams: [
                    { id: 'A', color: 'white', players: players.filter(player => player.teamId === 'A') },
                    { id: 'B', color: 'black', players: players.filter(player => player.teamId === 'B') }
                ]
            });
        },

        async confirmLoadouts() {
            if (getConnectionType() === 'online') {
                const loadout = this.readLoadouts()[0];
                if (!this.validateLoadoutArmy(loadout)) return;
                await this.createLobby(loadout);
                return;
            }
            const loadouts = this.readLoadouts();
            for (const loadout of loadouts) {
                if (!this.validateLoadoutArmy(loadout)) return;
            }
            const config = this.buildConfig(loadouts);
            this.startMatch(createMatchState(config), null);
        },

        validateLoadoutArmy(loadout) {
            if (!this.configDraft?.specialPieces || loadout.snake) return true;
            const zone = getPlayerDeploymentZones(this.draftConfigForZones(), loadout.id);
            const check = validateArmyPlacements(loadout.army || [], {
                pointLimit: this.configDraft.pointLimit,
                requiredSquares: [...zone.backSquares, ...zone.pawnSquares],
                specialPiecesEnabled: true
            });
            if (!check.ok) {
                alert(`${loadout.name}: ${check.reason}`);
                return false;
            }
            return true;
        },

        openArmyBuilder(seatId) {
            this.armyBuilderSeatId = seatId;
            this.armyDrafts[seatId] = this.ensureSingleKing(
                this.armyDrafts[seatId] || this.defaultArmyForSeat(seatId),
                seatId
            );
            this.armyBuilderSelectedType = 'pawn';
            id('army-builder-title').textContent = `Army Builder · ${seatId}`;
            this.renderArmyBuilder();
            showScreen('army-builder-menu');
        },

        renderArmyBuilder() {
            const seatId = this.armyBuilderSeatId;
            const army = this.ensureSingleKing(this.armyDrafts[seatId] || [], seatId);
            this.armyDrafts[seatId] = army;
            const limit = this.configDraft.pointLimit;
            const total = armyPointTotal(army);
            const remaining = Math.round((limit - total) * 10) / 10;
            id('army-builder-budget').textContent = `${total} / ${limit} points · ${remaining} remaining`;
            id('army-builder-budget').classList.toggle('over-budget', total > limit);

            const palette = [
                { type: 'empty', label: 'Empty', value: 0 },
                { type: 'king', label: 'King (required)', value: 0 },
                ...['queen', 'rook', 'bishop', 'knight', 'pawn'].map(type => ({
                    type, label: type[0].toUpperCase() + type.slice(1), value: pieceValue(type)
                })),
                ...Object.values(SPECIAL_PIECE_TYPES).map(type => ({
                    type,
                    label: SPECIAL_PIECE_LABELS[type],
                    value: pieceValue(type)
                }))
            ];
            id('army-piece-palette').innerHTML = palette.map(item =>
                `<button type="button" class="palette-piece ${this.armyBuilderSelectedType === item.type ? 'selected' : ''}"
                    data-piece-type="${item.type}">
                    <span>${GLYPHS[item.type] || '·'}</span>
                    <strong>${item.label}</strong>
                    <small>${item.value} pts</small>
                </button>`
            ).join('');

            const zone = getPlayerDeploymentZones(this.draftConfigForZones(), seatId);
            const squares = [...zone.backSquares, ...zone.pawnSquares];
            const byKey = Object.fromEntries(army.map(entry => [`${entry.row},${entry.col}`, entry]));
            id('army-builder-board').innerHTML = squares.map(square => {
                const entry = byKey[`${square.row},${square.col}`];
                const type = entry?.type || 'empty';
                return `<button type="button" class="army-square ${type === 'king' ? 'army-king-square' : ''}"
                    data-row="${square.row}" data-col="${square.col}"
                    title="${type === 'king' ? 'King (required)' : `${square.row},${square.col}`}">
                    <span>${GLYPHS[type] || ''}</span>
                    <small>${type === 'empty' ? '' : (SPECIAL_PIECE_LABELS[type] || type)}</small>
                </button>`;
            }).join('');
        },

        placeArmyPiece(row, col) {
            const seatId = this.armyBuilderSeatId;
            let army = [...(this.armyDrafts[seatId] || [])];
            const index = army.findIndex(entry => entry.row === row && entry.col === col);
            const current = index >= 0 ? army[index] : null;
            const type = this.armyBuilderSelectedType;

            // Never clear or replace the king in place — move it by selecting King, then another square.
            if (current?.type === 'king' && type !== 'king') {
                id('army-builder-budget').textContent =
                    `${armyPointTotal(army)} / ${this.configDraft.pointLimit} points · select King, then another square to move it`;
                return;
            }

            if (type === 'empty') {
                if (index >= 0) army.splice(index, 1);
            } else if (type === 'king') {
                army = army.filter(entry => entry.type !== 'king'
                    && !(entry.row === row && entry.col === col));
                army.push({ row, col, type: 'king' });
            } else if (index >= 0) {
                army[index] = { row, col, type };
            } else {
                army.push({ row, col, type });
            }

            this.armyDrafts[seatId] = this.ensureSingleKing(army, seatId);
            this.renderArmyBuilder();
        },

        ensureSingleKing(army, seatId) {
            const kings = army.filter(entry => entry?.type === 'king');
            if (kings.length === 1) return army;
            const cleaned = army.filter(entry => entry?.type !== 'king');
            if (kings.length > 1) {
                cleaned.push({ row: kings[0].row, col: kings[0].col, type: 'king' });
                return cleaned;
            }
            const zone = getPlayerDeploymentZones(this.draftConfigForZones(), seatId);
            const home = zone.backSquares[4] || zone.backSquares[0];
            const occupied = cleaned.findIndex(entry => entry.row === home.row && entry.col === home.col);
            if (occupied >= 0) cleaned.splice(occupied, 1);
            cleaned.push({ row: home.row, col: home.col, type: 'king' });
            return cleaned;
        },

        saveArmyBuilder() {
            const seatId = this.armyBuilderSeatId;
            const army = this.ensureSingleKing(this.armyDrafts[seatId] || [], seatId);
            this.armyDrafts[seatId] = army;
            const zone = getPlayerDeploymentZones(this.draftConfigForZones(), seatId);
            const check = validateArmyPlacements(army, {
                pointLimit: this.configDraft.pointLimit,
                requiredSquares: [...zone.backSquares, ...zone.pawnSquares],
                specialPiecesEnabled: true
            });
            if (!check.ok) {
                alert(check.reason);
                return;
            }
            const card = id('loadout-list').querySelector(`[data-seat="${seatId}"]`);
            const points = card?.querySelector('.army-points');
            if (points) points.textContent = `${check.total} / ${this.configDraft.pointLimit} points`;
            showScreen('loadout-menu');
        },

        async createLobby(hostLoadout) {
            const seats = this.seatDefinitions(this.configDraft).map((seat, index) => ({
                ...seat,
                playerId: index === 0 ? playerId : null,
                sessionToken: index === 0 ? sessionToken : null,
                lastSeenAt: index === 0 ? Date.now() : null,
                ready: index === 0,
                loadout: index === 0 ? hostLoadout : null
            }));
            this.gameCode = code();
            this.localPlayerId = playerId;
            this.lobby = {
                schemaVersion: 2,
                phase: 'lobby',
                revision: 0,
                hostPlayerId: playerId,
                draft: clone(this.configDraft),
                seats,
                matchState: null,
                updatedAt: Date.now()
            };
            const saved = await writeGame(this.gameCode, this.lobby);
            if (!saved) {
                alert('The online lobby could not be created. Check your connection and try again.');
                this.reset();
                return;
            }
            id('game-link').value = `${location.origin}${location.pathname}?game=${this.gameCode}`;
            showScreen('online-menu');
            this.renderLobby();
            this.startLobbyPolling();
        },

        async join(codeValue) {
            let remote = await fetchGame(codeValue);
            let lobby = remote?.state;
            if (!lobby || lobby.schemaVersion !== 2) return false;
            this.gameCode = codeValue;
            this.lobby = lobby;
            this.configDraft = lobby.draft;
            this.localPlayerId = playerId;
            let seat = lobby.seats.find(item => item.playerId === playerId);
            if (lobby.phase === 'playing') {
                if (seat && lobby.matchState) {
                    this.startMatch(lobby.matchState, playerId);
                } else {
                    alert('This match has already started.');
                }
                return true;
            }
            if (!seat) {
                const openSeats = lobby.seats.filter(item => !item.playerId);
                if (!openSeats.length) {
                    alert('This game is full.');
                    return true;
                }
                id('loadout-list').innerHTML = `<div class="seat-choice-grid">${openSeats.map(item =>
                    `<button type="button" class="seat-choice" data-claim-seat="${item.id}">
                        <strong>${item.label}</strong><small>${item.teamId ? `Team ${item.teamId}` : item.color}</small>
                    </button>`
                ).join('')}</div>`;
                id('confirm-loadouts-btn').classList.add('hidden');
                showScreen('loadout-menu');
                return true;
            }
            if (lobby.hostPlayerId === playerId || seat.ready) {
                id('game-link').value = `${location.origin}${location.pathname}?game=${this.gameCode}`;
                showScreen('online-menu');
                this.renderLobby();
                this.startLobbyPolling();
                return true;
            }
            this.showJoinerLoadout(seat);
            return true;
        },

        showJoinerLoadout(seat) {
            id('confirm-loadouts-btn').classList.remove('hidden');
            if (seat.loadout?.army) this.armyDrafts[seat.id] = seat.loadout.army;
            else if (this.lobby?.draft?.specialPieces) {
                this.armyDrafts[seat.id] = this.defaultArmyForSeat(seat.id);
            }
            id('loadout-list').innerHTML = this.loadoutCard(seat, 0, this.lobby.draft, seat.loadout || {});
            id('confirm-loadouts-btn').textContent = 'Ready Up';
            showScreen('loadout-menu');
        },

        async claimSeat(seatId) {
            let seat = null;
            for (let attempt = 0; attempt < 3 && !seat; attempt++) {
                const remote = await fetchGame(this.gameCode);
                const lobby = remote?.state;
                if (!lobby || lobby.phase !== 'lobby') break;
                const candidate = lobby.seats.find(item => item.id === seatId && !item.playerId);
                if (!candidate) break;
                const expectedRevision = lobby.revision || 0;
                candidate.playerId = playerId;
                candidate.sessionToken = sessionToken;
                candidate.lastSeenAt = Date.now();
                candidate.ready = false;
                lobby.revision = expectedRevision + 1;
                const saved = await writeGame(this.gameCode, lobby, expectedRevision);
                if (saved) {
                    this.lobby = lobby;
                    seat = candidate;
                }
            }
            if (!seat) {
                alert('That seat was just claimed. Choose another open seat.');
                const remote = await fetchGame(this.gameCode);
                if (remote?.state) {
                    this.lobby = remote.state;
                    const openSeats = this.lobby.seats.filter(item => !item.playerId);
                    id('loadout-list').innerHTML = `<div class="seat-choice-grid">${openSeats.map(item =>
                        `<button type="button" class="seat-choice" data-claim-seat="${item.id}">${item.label}</button>`
                    ).join('')}</div>`;
                }
                return;
            }
            this.showJoinerLoadout(seat);
        },

        async readyJoiner() {
            const remote = await fetchGame(this.gameCode);
            if (!remote?.state) return;
            const lobby = remote.state;
            this.configDraft = lobby.draft;
            const loadout = {
                ...this.readLoadouts()[0],
                id: lobby.seats.find(item => item.playerId === playerId)?.id
            };
            if (!this.validateLoadoutArmy(loadout)) return;
            const expectedRevision = lobby.revision || 0;
            const seat = lobby.seats.find(item => item.playerId === playerId);
            if (!seat) return;
            seat.loadout = { ...loadout, id: seat.id, color: seat.color, teamId: seat.teamId };
            seat.ready = true;
            seat.lastSeenAt = Date.now();
            lobby.revision = expectedRevision + 1;
            const saved = await writeGame(this.gameCode, lobby, expectedRevision);
            if (!saved) {
                alert('The lobby changed while saving. Please choose Ready again.');
                return;
            }
            this.lobby = lobby;
            id('game-link').value = `${location.origin}${location.pathname}?game=${this.gameCode}`;
            showScreen('online-menu');
            this.renderLobby();
            this.startLobbyPolling();
        },

        renderLobby() {
            if (!this.lobby) return;
            const ready = this.lobby.seats.filter(seat => seat.ready).length;
            id('online-roster').innerHTML = this.lobby.seats.map(seat =>
                `<div class="online-seat ${seat.ready ? 'ready' : ''}">
                    <i style="--seat-color:var(--player-${seat.color})"></i>
                    <span>${seat.loadout?.name || seat.label}</span>
                    <small>${seat.playerId ? (seat.ready ? 'Ready' : 'Choosing…') : 'Open'}</small>
                </div>`
            ).join('');
            id('start-online-btn').classList.toggle('hidden', this.lobby.hostPlayerId !== playerId);
            id('start-online-btn').disabled = ready !== this.lobby.seats.length;
            document.querySelector('.wait-text').textContent =
                `${ready}/${this.lobby.seats.length} players ready`;
        },

        startLobbyPolling() {
            clearInterval(this.poll);
            this.poll = setInterval(async () => {
                if (this.pollInFlight) return;
                this.pollInFlight = true;
                try {
                const remote = await fetchGame(this.gameCode);
                if (!remote?.state) return;
                this.lobby = remote.state;
                if (this.lobby.phase === 'playing' && this.lobby.matchState) {
                    this.startMatch(this.lobby.matchState, playerId);
                    return;
                }
                this.renderLobby();
                } finally {
                    this.pollInFlight = false;
                }
            }, 700);
        },

        async hostStart() {
            if (!this.lobby || this.lobby.hostPlayerId !== playerId
                || this.lobby.seats.some(seat => !seat.ready || !seat.loadout)) return false;
            this.configDraft = this.lobby.draft;
            const players = this.lobby.seats.map(seat => ({
                ...seat.loadout,
                id: seat.id,
                color: seat.color,
                teamId: seat.teamId
            }));
            for (const loadout of players) {
                if (!this.validateLoadoutArmy(loadout)) return false;
            }
            let config;
            try {
                config = this.buildConfig(players);
            } catch (error) {
                alert(error.message || 'Invalid army configuration.');
                return false;
            }
            const previousLobby = clone(this.lobby);
            this.lobby.phase = 'playing';
            this.lobby.matchState = createMatchState(config);
            const expectedRevision = this.lobby.revision || 0;
            this.lobby.revision = expectedRevision + 1;
            const saved = await writeGame(this.gameCode, this.lobby, expectedRevision);
            if (!saved) {
                this.lobby = previousLobby;
                alert('The lobby changed before the match started. Wait for it to refresh and try again.');
                const remote = await fetchGame(this.gameCode);
                if (remote?.state) this.lobby = remote.state;
                this.renderLobby();
                return false;
            }
            this.startMatch(this.lobby.matchState, playerId);
            return true;
        },

        startMatch(state, onlinePlayerId, options = {}) {
            clearInterval(this.poll);
            this.active = true;
            this.matchEndSent = false;
            this.state = clone(state);
            this.localPlayerId = onlinePlayerId;
            this.selected = null;
            this.moves = [];
            particles.maxParticles = state.topology.width * state.topology.height > 200 ? 280 : 520;
            // Story duels stay on the overworld; keep the rules board off-screen.
            if (!options.stayOnScreen) showScreen('game-screen');
            id('game-mode-title').textContent = {
                [FORMATS.STANDARD]: 'Standard Chess',
                [FORMATS.FFA]: 'Free for All',
                [FORMATS.TEAMS]: 'Team Chess'
            }[state.config.format];
            id('domain-info').classList.toggle('hidden', !state.config.options.domains);
            id('white-domain-card').classList.toggle('hidden', state.config.options.domains);
            id('black-domain-card').classList.toggle('hidden', state.config.options.domains);
            id('multiplayer-domain-cards').classList.toggle('hidden', !state.config.options.domains);
            id('technique-info')?.classList.toggle('hidden', !state.config.options.techniques);
            id('snake-info').classList.add('hidden');
            this.render();
            if (onlinePlayerId) this.startGamePolling();
        },

        canAct() {
            if (!this.active || this.state.gameOver) return false;
            if (this.presentationBlocked) return false;
            if (animationSystem.locked
                || document.body.classList.contains('cinematic-running')
                || this.state.pendingPromotions.length) return false;
            // Story duels pin the human to one seat; the scripted opponent
            // announces its own turns instead of clicking.
            if (this.restrictToPlayerId && !this.scriptedTurn
                && this.state.currentPlayerId !== this.restrictToPlayerId) return false;
            if (!this.localPlayerId) return true;
            const seat = this.lobby?.seats.find(item => item.playerId === this.localPlayerId);
            return seat?.id === this.state.currentPlayerId;
        },

        handleSquare(square) {
            if (!this.canAct() || square.classList.contains('square-void')) return;
            const row = Number(square.dataset.row);
            const col = Number(square.dataset.col);
            const piece = this.state.board[row]?.[col];
            if (this.selected && this.moves.some(move => move.row === row && move.col === col)) {
                const selectedPiece = this.state.board[this.selected.row][this.selected.col];
                const sourceElement = id('chessboard').querySelector(
                    `.square[data-row="${this.selected.row}"][data-col="${this.selected.col}"]`
                );
                const rect = sourceElement?.getBoundingClientRect();
                const beforeLayout = snapshotBoardLayout();
                const sourceRect = rect ? {
                    left: rect.left, top: rect.top, width: rect.width, height: rect.height
                } : null;
                const from = { ...this.selected };
                const result = selectedPiece?.type === 'snake'
                    ? applySnakeMove(this.state, row, col)
                    : applyMove(this.state, this.selected.row, this.selected.col, row, col);
                this.selected = null;
                this.moves = [];
                if (result.ok) {
                    this.finishAction({
                        type: selectedPiece?.type === 'snake' ? 'snake' : 'move',
                        from,
                        to: { row, col },
                        sourceRect,
                        beforeLayout,
                        result
                    });
                    return;
                }
            }
            if (piece?.ownerId === this.state.currentPlayerId
                && (piece.type !== 'snake' || piece.segmentIndex === 0)) {
                this.selected = { row, col };
                this.moves = piece.type === 'snake'
                    ? getSnakeMoves(this.state, piece.ownerId)
                    : getLegalMoves(this.state, row, col);
            } else {
                this.selected = null;
                this.moves = [];
            }
            this.render();
        },

        async finishAction(event) {
            let persisted = true;
            this.render();
            this.onPresentationSync?.(this);
            if (event?.type === 'move' || event?.type === 'snake') {
                this.onPresentationMove?.(event);
            }
            this.animateEvent(event, event.sourceRect);
            if (event.type === 'move' || event.type === 'snake') {
                emitSound(event.result?.captured ? SOUND_CUES.CAPTURE : SOUND_CUES.MOVE, {
                    actorId: event.result?.actorId,
                    type: event.type
                });
                if (event.result?.check) {
                    emitSound(SOUND_CUES.CHECK, {
                        actorId: event.result?.actorId,
                        currentPlayerId: this.state?.currentPlayerId
                    });
                }
            } else if (event.type === 'promotion') {
                emitSound(SOUND_CUES.PROMOTE, { promotion: event.promotion });
                if (event.result?.check) {
                    emitSound(SOUND_CUES.CHECK, {
                        actorId: event.result?.actorId,
                        currentPlayerId: this.state?.currentPlayerId
                    });
                }
            }
            if (event.result?.turnResult && this.state.activeDomain) {
                playDomainTurn(this.state.activeDomain);
            }
            if (event.result?.turnResult?.expired) {
                playDomainExpiry({
                    type: event.result.turnResult.expired.type,
                    collapse: event.result.turnResult.expired.collapse,
                    beforeLayout: event.beforeLayout || null
                });
            }
            if (this.state.gameOver) {
                const winner = this.state.gameOver.winnerPlayerId || this.state.gameOver.winnerTeamId || 'No one';
                id('message').textContent = `${winner} wins — ${this.state.gameOver.reason}`;
            }
            if (this.gameCode && this.lobby) {
                const expectedRevision = this.lobby.revision || 0;
                const nextLobby = clone(this.lobby);
                nextLobby.matchState = clone(this.state);
                nextLobby.visualEvent = {
                    ...event,
                    sourceRect: undefined,
                    beforeLayout: undefined,
                    id: crypto.randomUUID(),
                    at: Date.now()
                };
                nextLobby.revision = expectedRevision + 1;
                const saved = await writeGame(this.gameCode, nextLobby, expectedRevision);
                if (saved) {
                    this.lobby = nextLobby;
                    this.lastVisualId = nextLobby.visualEvent.id;
                } else {
                    persisted = false;
                    const remote = await fetchGame(this.gameCode);
                    if (remote?.state?.matchState) {
                        this.lobby = remote.state;
                        this.state = clone(remote.state.matchState);
                        this.render();
                    }
                    id('message').textContent = 'The match changed remotely; your local action was rolled back.';
                }
            }
            this.showPromotionIfNeeded();
            this.emitMatchEnd();
            return persisted;
        },

        /** Notifies an external driver (story mode) once, when the match resolves. */
        emitMatchEnd() {
            if (!this.state?.gameOver || this.matchEndSent) return;
            this.matchEndSent = true;
            const listener = this.onMatchEnd;
            if (typeof listener === 'function') listener(this.state.gameOver);
        },

        animateEvent(event, sourceRect) {
            if (!sourceRect || !event?.to) return;
            const target = id('chessboard').querySelector(
                `.square[data-row="${event.to.row}"][data-col="${event.to.col}"]`
            );
            const token = target?.querySelector('.piece, .snake-token');
            const targetRect = target?.getBoundingClientRect();
            if (!token || !targetRect) return;
            token.animate([
                {
                    transform: `translate(${sourceRect.left - targetRect.left}px, ${sourceRect.top - targetRect.top}px) scale(1.05)`,
                    filter: 'brightness(1.5)'
                },
                { transform: 'translate(0,0) scale(1)', filter: '' }
            ], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
            if (event.result?.captured) {
                particles.burstAtElement(target, {
                    count: 24,
                    colors: ['#ffffff', '#b484ff', '#efcf82'],
                    speed: 90,
                    life: .7
                });
                animationSystem.flash({ color: 'rgba(210,180,255,.2)', duration: .22 });
            }
        },

        showPromotionIfNeeded() {
            const pending = this.state.pendingPromotions[0];
            id('composable-promotion')?.remove();
            if (!pending) return;
            if (this.localPlayerId) {
                const seat = this.lobby?.seats.find(item => item.playerId === this.localPlayerId);
                if (seat?.id !== pending.playerId) return;
            }
            // Scripted opponents (story mode) resolve their own promotions.
            const automatic = this.autoPromote?.(pending);
            if (automatic) {
                const beforeLayout = snapshotBoardLayout();
                const result = promoteWithResult(this.state, pending.row, pending.col, automatic);
                if (result.ok) {
                    this.finishAction({ type: 'promotion', promotion: automatic, result, beforeLayout });
                    return;
                }
            }
            // Match the classic promotion dialog: glass panel + animated fade-in.
            // Without the opacity animation the menu stays invisible (CSS starts at 0)
            // and pendingPromotions blocks every subsequent turn, including the AI.
            const menu = document.createElement('div');
            menu.id = 'composable-promotion';
            menu.className = 'promotion-menu glass-panel';
            menu.setAttribute('role', 'dialog');
            menu.setAttribute('aria-modal', 'true');
            menu.setAttribute('aria-label', 'Promote pawn');
            menu.innerHTML = `
                <div class="promotion-title">Promote Pawn</div>
                <div class="promotion-options">
                    ${['queen', 'rook', 'bishop', 'knight'].map(type => `
                        <button class="promotion-option" type="button" data-type="${type}"
                            aria-label="Promote to ${type}">${GLYPHS[type]}</button>
                    `).join('')}
                </div>`;
            const applyPromotion = type => {
                if (!type) return;
                // Always allow this click — a pending promotion freezes canAct()
                // for both players, so VFX lock must not block resolving it.
                const beforeLayout = snapshotBoardLayout();
                const result = promoteWithResult(this.state, pending.row, pending.col, type);
                if (!result.ok) return;
                menu.remove();
                this.finishAction({ type: 'promotion', promotion: type, result, beforeLayout });
            };
            menu.addEventListener('click', event => {
                applyPromotion(event.target.closest('button')?.dataset.type);
            });
            document.body.appendChild(menu);
            animationSystem.animate(menu, {
                opacity: 1,
                scale: 1,
                y: 0,
                duration: 0.32,
                ease: 'back.out(1.4)'
            });
            menu.querySelector('button')?.focus();
        },

        castDomain() {
            if (!this.canAct() || !canActivateDomain(this.state, this.state.currentPlayerId)) return;
            const actorId = this.state.currentPlayerId;
            const beforeLayout = snapshotBoardLayout();
            const result = activateDomain(this.state, actorId);
            if (!result.ok) return;
            // Casting consumes the player's turn; domainCast prevents the timer decrement on cast.
            finishTurn(this.state, actorId, { domainCast: true });
            const visualEvent = {
                type: result.clash ? 'domain-clash' : 'domain',
                actorId,
                domainType: this.state.domains[actorId].type,
                result
            };
            const context = {
                domainType: this.state.domains[actorId].type,
                caster: actorId,
                result,
                activeDomain: this.state.activeDomain
                    ? { ...this.state.activeDomain, caster: this.state.activeDomain.casterId }
                    : null,
                gameOver: this.state.gameOver,
                beforeLayout
            };
            this.finishAction(visualEvent).then(persisted => {
                if (!persisted) return;
                if (this.state.activeDomain?.type === DOMAIN_TYPES.BATTLEFIELD) {
                    document.body.classList.add('domain-cutscene-pending');
                } else if (this.state.activeDomain?.type === DOMAIN_TYPES.REFRACTED) {
                    document.body.classList.add('domain-layout-pending');
                }
                playDomainActivation(context);
            });
        },

        openTechniqueMenu() {
            const ready = listReadyTechniques(this.state, this.state.currentPlayerId);
            if (!this.canAct() || !ready.length) return;
            if (ready.length === 1) {
                this.castTechnique(ready[0].id);
                return;
            }
            this.showTechniqueChoice({
                title: 'Choose a Formation',
                blurb: 'Your king anchors the pattern. Firing a technique ends your turn.',
                options: ready.map(def => ({
                    label: def.name,
                    detail: def.blurb,
                    value: def.id
                }))
            }).then(id => {
                if (id) this.castTechnique(id);
            });
        },

        hideTechniqueChoice() {
            id('technique-choice')?.classList.add('hidden');
            this._techniqueChoiceResolve?.(null);
            this._techniqueChoiceResolve = null;
        },

        showTechniqueChoice({ title, blurb, options }) {
            const root = id('technique-choice');
            const list = id('technique-choice-options');
            if (!root || !list) return Promise.resolve(null);
            id('technique-choice-title').textContent = title;
            id('technique-choice-blurb').textContent = blurb || '';
            list.innerHTML = '';
            return new Promise(resolve => {
                this._techniqueChoiceResolve = resolve;
                options.forEach(option => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.innerHTML = `<strong>${option.label}</strong><br><small>${option.detail || ''}</small>`;
                    button.addEventListener('click', () => {
                        root.classList.add('hidden');
                        this._techniqueChoiceResolve = null;
                        resolve(option.value);
                    });
                    list.appendChild(button);
                });
                root.classList.remove('hidden');
            });
        },

        async gatherTechniqueChoices(techniqueId) {
            const def = TECHNIQUE_DEFS[techniqueId];
            if (!def?.needs?.length) return {};
            const choices = {};
            const playerId = this.state.currentPlayerId;

            if (def.needs.includes('targets')) {
                const enemies = [];
                for (let row = 0; row < this.state.topology.height; row += 1) {
                    for (let col = 0; col < this.state.topology.width; col += 1) {
                        const piece = this.state.board[row][col];
                        if (!piece || piece.ownerId === playerId || piece.type === 'king') continue;
                        enemies.push({
                            label: `${SPECIAL_PIECE_LABELS[piece.type] || piece.type} @ ${row},${col}`,
                            value: { row, col }
                        });
                    }
                }
                const picked = [];
                for (let i = 0; i < Math.min(3, enemies.length); i += 1) {
                    const remaining = enemies.filter(entry =>
                        !picked.some(item => item.row === entry.value.row && item.col === entry.value.col));
                    if (!remaining.length) break;
                    const value = await this.showTechniqueChoice({
                        title: `Judgment Bell — bind ${i + 1} of 3`,
                        blurb: 'Choose an enemy piece to bind.',
                        options: [
                            ...remaining.map(entry => ({ label: entry.label, detail: '', value: entry.value })),
                            { label: 'Done selecting', detail: 'Use fewer than three', value: null }
                        ]
                    });
                    if (!value) break;
                    picked.push(value);
                }
                choices.targets = picked;
            }

            if (def.needs.includes('ally')) {
                const allies = [];
                for (let row = 0; row < this.state.topology.height; row += 1) {
                    for (let col = 0; col < this.state.topology.width; col += 1) {
                        const piece = this.state.board[row][col];
                        if (!piece || piece.ownerId !== playerId || piece.type === 'king') continue;
                        allies.push({
                            label: `${SPECIAL_PIECE_LABELS[piece.type] || piece.type} @ ${row},${col}`,
                            value: { row, col }
                        });
                    }
                }
                if (allies.length) {
                    choices.ally = await this.showTechniqueChoice({
                        title: 'Imperial Command',
                        blurb: 'Choose a friendly piece to move twice.',
                        options: allies.map(entry => ({ label: entry.label, detail: '', value: entry.value }))
                    });
                }
            }

            if (def.needs.includes('line')) {
                const axis = await this.showTechniqueChoice({
                    title: "King's Last Horizon",
                    blurb: 'Annihilate every non-king on a line.',
                    options: [
                        { label: 'Current rank (row)', detail: 'Horizontal beam', value: 'row' },
                        { label: 'Current file (column)', detail: 'Vertical beam', value: 'file' }
                    ]
                });
                if (axis) {
                    let king = null;
                    for (let row = 0; row < this.state.topology.height; row += 1) {
                        for (let col = 0; col < this.state.topology.width; col += 1) {
                            const piece = this.state.board[row][col];
                            if (piece?.ownerId === playerId && piece.type === 'king') {
                                king = { row, col };
                            }
                        }
                    }
                    choices.line = {
                        axis,
                        index: axis === 'row' ? king.row : king.col
                    };
                }
            }

            return choices;
        },

        async castTechnique(techniqueId) {
            if (!this.canAct() || !canActivateTechnique(this.state, this.state.currentPlayerId, techniqueId)) {
                return;
            }
            const actorId = this.state.currentPlayerId;
            const choices = await this.gatherTechniqueChoices(techniqueId);
            if (!canActivateTechnique(this.state, actorId, techniqueId)) return;

            this.presentationBlocked = true;
            let resolved = null;
            try {
                resolved = await playTechniqueActivation({
                    techniqueId,
                    actorId,
                    apply: () => {
                        if (!canActivateTechnique(this.state, actorId, techniqueId)) {
                            return { ok: false };
                        }
                        const result = activateTechnique(this.state, actorId, techniqueId, choices || {});
                        if (!result.ok) return result;
                        finishTurn(this.state, actorId, { skipStatusTicks: true });
                        // Sync the board before impact particles read square positions.
                        this.render();
                        return result;
                    },
                    afterApply: async result => {
                        if (!result?.ok) return;
                        const visualEvent = {
                            type: 'technique',
                            actorId,
                            techniqueId,
                            result
                        };
                        await this.finishAction(visualEvent);
                    }
                });
            } finally {
                this.presentationBlocked = false;
                this.render();
            }
            return resolved;
        },

        render() {
            const boardElement = id('chessboard');
            const left = id('mirror-board-left');
            const right = id('mirror-board-right');
            left.classList.add('hidden');
            right.classList.add('hidden');
            const topology = this.state.topology;
            const singularities = this.state.activeDomain?.type === DOMAIN_TYPES.SINGULARITY
                ? getSingularityCenters(this.state)
                : [];
            boardElement.innerHTML = '';
            boardElement.style.setProperty('--board-width', topology.width);
            boardElement.style.setProperty('--board-height', topology.height);
            boardElement.style.setProperty('--board-size', topology.width);
            boardElement.style.setProperty(
                '--square-size',
                `min(58px, max(26px, calc((100vw - 54px) / ${Math.max(topology.width, 8)})))`
            );
            boardElement.classList.toggle('wide-board', topology.width > 12);

            // Selecting your king outlines every cell in a ready formation.
            const formationCells = new Set();
            const selectedPiece = this.selected
                ? this.state.board[this.selected.row]?.[this.selected.col]
                : null;
            if (selectedPiece?.type === 'king'
                && selectedPiece.ownerId === this.state.currentPlayerId
                && this.state.config.options.techniques) {
                listReadyTechniques(this.state, this.state.currentPlayerId).forEach(def => {
                    def.formation.forEach(slot => {
                        formationCells.add(
                            `${this.selected.row + slot.dr},${this.selected.col + slot.dc}`
                        );
                    });
                    formationCells.add(`${this.selected.row},${this.selected.col}`);
                });
            }

            for (let row = 0; row < topology.height; row++) {
                for (let col = 0; col < topology.width; col++) {
                    const square = document.createElement('div');
                    square.className = `square ${(row + col) % 2 ? 'dark' : 'light'}`;
                    square.dataset.row = row;
                    square.dataset.col = col;
                    square.dataset.pane = 'center';
                    if (!isPlayable(topology, row, col)) {
                        square.classList.add('square-void');
                        if (this.state.config.format === FORMATS.TEAMS) square.classList.add('deployment-void');
                        square.setAttribute('aria-hidden', 'true');
                        boardElement.appendChild(square);
                        continue;
                    }
                    const piece = this.state.board[row][col];
                    if (singularities.some(item => item.row === row && item.col === col)) {
                        square.classList.add('singularity-hazard');
                        square.insertAdjacentHTML('beforeend', '<span class="singularity-core" aria-hidden="true"></span>');
                    }
                    if (piece) {
                        const ownerIndex = this.state.players.findIndex(player => player.id === piece.ownerId);
                        square.insertAdjacentHTML('beforeend', piece.type === 'snake'
                            ? `<span class="snake-token ${piece.segmentIndex === 0 ? 'snake-head-token' : ''}" data-color="${piece.color}" data-owner-index="${ownerIndex}"></span>`
                            : `<span class="piece" data-color="${piece.color}" data-owner="${piece.ownerId}" data-owner-index="${ownerIndex}" data-piece="${piece.type}">${GLYPHS[piece.type] || piece.type[0].toUpperCase()}</span>`);
                        if (piece.type === 'golem') {
                            square.classList.add('golem-piece');
                            if (piece.cracked) square.classList.add('golem-cracked');
                        }
                        if (this.state.activeDomain?.type === DOMAIN_TYPES.BOUNDARY) {
                            square.insertAdjacentHTML('afterbegin', '<span class="piece-barrier" aria-hidden="true"></span>');
                        }
                        if (this.state.activeDomain?.type === DOMAIN_TYPES.ROYAL_DECREE && piece.type === 'king') {
                            square.classList.add('royal-king');
                        }
                        square.setAttribute('aria-label', `${playerName(this.state.players.find(player => player.id === piece.ownerId))} ${piece.type}`);
                    }
                    if (this.selected?.row === row && this.selected.col === col) square.classList.add('selected');
                    if (formationCells.has(`${row},${col}`)) square.classList.add('formation-ready');
                    const legal = this.moves.find(move => move.row === row && move.col === col);
                    if (legal) {
                        if (legal.swap) square.classList.add('valid-swap');
                        else if (legal.crackGolem) square.classList.add('valid-crack');
                        else square.classList.add(piece ? 'valid-capture' : 'valid-move');
                    }
                    boardElement.appendChild(square);
                }
            }
            if (this.state.activeDomain?.type === DOMAIN_TYPES.REFRACTED) {
                for (const [mirror, pane] of [[left, 'left'], [right, 'right']]) {
                    mirror.classList.remove('hidden');
                    mirror.innerHTML = boardElement.innerHTML;
                    mirror.style.cssText = boardElement.style.cssText;
                    mirror.querySelectorAll('.square').forEach(square => { square.dataset.pane = pane; });
                }
            }
            this.renderRoster();
            updateDomainPresentation(this.state.activeDomain
                ? {
                    type: this.state.activeDomain.type,
                    caster: this.state.activeDomain.casterId,
                    turnsRemaining: this.state.activeDomain.turnsRemaining
                }
                : null);
            this.onPresentationSync?.(this);
        },

        renderRoster() {
            id('current-turn').textContent = this.state.gameOver
                ? 'Match Complete'
                : `${playerName(this.state.players.find(player => player.id === this.state.currentPlayerId))}'s Turn`;
            id('player-roster').innerHTML = this.state.players.map(player =>
                `<div class="roster-player ${player.id === this.state.currentPlayerId ? 'active' : ''} ${player.eliminated ? 'eliminated' : ''}"
                    data-color="${player.color}">
                    <i></i><span>${playerName(player)}</span>
                    <small>${player.snake ? 'Snake' : 'Army'}${player.teamId ? ` · Team ${player.teamId}` : ''}</small>
                </div>`
            ).join('');
            const button = id('activate-domain-btn');
            if (button) button.disabled = !this.canAct()
                || !canActivateDomain(this.state, this.state.currentPlayerId);
            id('multiplayer-domain-cards').innerHTML = this.state.config.options.domains
                ? this.state.players.map(player => {
                    const domain = this.state.domains[player.id];
                    return `<div class="domain-player-card ${player.eliminated ? 'eliminated' : ''}">
                        <strong>${playerName(player)}</strong>
                        <span class="domain-name">${domainLabel(domain?.type)}</span>
                        <span class="domain-use-status">${domain?.used ? 'Domain spent' : 'Ready'}</span>
                    </div>`;
                }).join('')
                : '';
            id('active-domain-status').textContent = this.state.activeDomain
                ? `${domainLabel(this.state.activeDomain.type)} — ${this.state.activeDomain.turnsRemaining} caster turns`
                : 'No domain is active.';

            const techRoot = id('technique-info');
            const techBtn = id('activate-technique-btn');
            const techList = id('technique-list');
            const techStatus = id('technique-status');
            const techniquesOn = Boolean(this.state.config.options.techniques);
            techRoot?.classList.toggle('hidden', !techniquesOn);
            if (techniquesOn) {
                const ready = this.canAct()
                    ? listReadyTechniques(this.state, this.state.currentPlayerId)
                    : [];
                if (techBtn) techBtn.disabled = !ready.length;
                if (techStatus) {
                    techStatus.textContent = ready.length
                        ? `${ready.length} formation${ready.length === 1 ? '' : 's'} ready`
                        : 'No formation ready';
                }
                if (techList) {
                    techList.innerHTML = ready.map(def =>
                        `<button class="technique-chip" type="button" data-technique="${def.id}">${def.name}</button>`
                    ).join('');
                }
            }
        },

        startGamePolling() {
            clearInterval(this.poll);
            this.poll = setInterval(async () => {
                if (this.pollInFlight) return;
                this.pollInFlight = true;
                try {
                const remote = await fetchGame(this.gameCode);
                if (!remote?.state?.matchState) return;
                if ((remote.state.revision || 0) <= (this.lobby?.revision || 0)) return;
                const event = remote.state.visualEvent;
                const beforeLayout = snapshotBoardLayout();
                if (event?.id !== this.lastVisualId && (event?.type === 'domain' || event?.type === 'domain-clash')) {
                    const revealedDomain = remote.state.matchState.activeDomain?.type || event.domainType;
                    if (revealedDomain === DOMAIN_TYPES.BATTLEFIELD) {
                        document.body.classList.add('domain-cutscene-pending');
                    } else if (revealedDomain === DOMAIN_TYPES.REFRACTED) {
                        document.body.classList.add('domain-layout-pending');
                    }
                }
                let sourceRect = null;
                if (event?.id !== this.lastVisualId && event?.from) {
                    const source = id('chessboard').querySelector(
                        `.square[data-row="${event.from.row}"][data-col="${event.from.col}"]`
                    );
                    const rect = source?.getBoundingClientRect();
                    if (rect) sourceRect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
                }
                this.lobby = remote.state;
                this.state = clone(remote.state.matchState);
                this.render();
                if (event?.id !== this.lastVisualId) {
                    this.lastVisualId = event?.id || null;
                    if (event?.type === 'domain' || event?.type === 'domain-clash') {
                        await playDomainActivation({
                            domainType: event.domainType,
                            caster: event.actorId,
                            result: event.result,
                            activeDomain: this.state.activeDomain
                                ? { ...this.state.activeDomain, caster: this.state.activeDomain.casterId }
                                : null,
                            gameOver: this.state.gameOver,
                            beforeLayout
                        });
                    } else {
                        this.animateEvent(event, sourceRect);
                        if (event?.result?.turnResult?.expired) {
                            await playDomainExpiry({
                                type: event.result.turnResult.expired.type,
                                collapse: event.result.turnResult.expired.collapse,
                                beforeLayout
                            });
                        }
                    }
                }
                this.showPromotionIfNeeded();
                } finally {
                    this.pollInFlight = false;
                }
            }, 500);
        },

        async resetMatch() {
            if (!this.active) return false;
            if (this.gameCode && this.lobby?.hostPlayerId !== playerId) return false;
            this.state = createMatchState(this.state.config);
            await this.finishAction({ type: 'reset' });
            return true;
        },

        reset() {
            clearInterval(this.poll);
            this.poll = null;
            this.pollInFlight = false;
            this.active = false;
            this.matchEndSent = false;
            this.onMatchEnd = null;
            this.autoPromote = null;
            this.restrictToPlayerId = null;
            this.scriptedTurn = false;
            this.presentationBlocked = false;
            this.onPresentationSync = null;
            this.onPresentationMove = null;
            this.state = null;
            this.lobby = null;
            this.gameCode = null;
            this.selected = null;
            this.moves = [];
            this.armyDrafts = {};
            this.armyBuilderSeatId = null;
            id('composable-promotion')?.remove();
            id('player-roster').innerHTML = '';
            particles.maxParticles = 520;
            id('multiplayer-domain-cards').innerHTML = '';
            id('multiplayer-domain-cards').classList.add('hidden');
            id('white-domain-card').classList.remove('hidden');
            id('black-domain-card').classList.remove('hidden');
        }
    };

    // Joiners use the same loadout confirmation button after claiming a seat.
    id('confirm-loadouts-btn').addEventListener('click', event => {
        if (controller.gameCode && controller.lobby?.hostPlayerId !== playerId) {
            event.stopImmediatePropagation();
            controller.readyJoiner();
        }
    }, true);

    controller.init();
    return controller;
}
