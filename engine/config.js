import { COLORS, DOMAIN_VALUES, FORMATS } from './constants.js';
import {
    DEFAULT_POINT_LIMIT,
    MAX_POINT_LIMIT,
    MIN_POINT_LIMIT,
    validateArmyPlacements
} from './special-pieces.js';

const normalizeFormat = value => {
    const key = String(value || FORMATS.STANDARD).toLowerCase().replace(/[^a-z]/g, '');
    if (key === 'freeforall' || key === 'ffa') return FORMATS.FFA;
    if (key === 'team' || key === 'teams') return FORMATS.TEAMS;
    if (key === 'standard' || key === 'standard2p') return FORMATS.STANDARD;
    throw new RangeError(`unknown format: ${value}`);
};

function clampPointLimit(value) {
    const limit = Number(value ?? DEFAULT_POINT_LIMIT);
    if (!Number.isFinite(limit)) return DEFAULT_POINT_LIMIT;
    return Math.max(MIN_POINT_LIMIT, Math.min(MAX_POINT_LIMIT, Math.round(limit)));
}

function normalizedPlayer(player, index, teamId = null) {
    const source = typeof player === 'string' ? { id: player } : (player || {});
    return {
        id: String(source.id ?? `player-${index + 1}`),
        name: String(source.name ?? source.id ?? `Player ${index + 1}`),
        teamId: source.teamId == null ? teamId : String(source.teamId),
        color: source.color || COLORS[index],
        domain: source.domain ?? null,
        snake: Boolean(source.snake),
        army: Array.isArray(source.army) ? source.army : null,
        ownerIndex: index
    };
}

export function createMatchConfig(options = {}) {
    const format = normalizeFormat(options.format);
    const snake = Boolean(options.snake ?? options.snakeEnabled);
    const domains = Boolean(options.domains ?? options.domainsEnabled);
    const specialPieces = Boolean(options.specialPieces ?? options.specialPiecesEnabled);
    const pointLimit = specialPieces
        ? clampPointLimit(options.pointLimit ?? options.armyPointLimit)
        : DEFAULT_POINT_LIMIT;
    let players;
    let teams = null;

    if (format === FORMATS.TEAMS) {
        const rawTeams = options.teams || [
            { id: 'A', players: options.teamA || [] },
            { id: 'B', players: options.teamB || [] }
        ];
        if (!Array.isArray(rawTeams) || rawTeams.length !== 2) {
            throw new RangeError('Teams requires exactly two teams');
        }
        let colorIndex = 0;
        teams = rawTeams.map((team, teamIndex) => {
            const id = String(team.id ?? (teamIndex ? 'B' : 'A'));
            const roster = (team.players || []).map(player =>
                normalizedPlayer(player, colorIndex++, id));
            if (roster.length < 1 || roster.length > 4) {
                throw new RangeError('Teams supports 1-4 players per team');
            }
            return {
                id,
                color: team.color || (teamIndex === 0 ? 'white' : 'black'),
                playerIds: roster.map(player => player.id),
                roster
            };
        });
        players = teams.flatMap(team => team.roster);
        const teamColors = Object.fromEntries(teams.map(team => [team.id, team.color]));
        players.forEach(player => {
            player.color = teamColors[player.teamId];
        });
        teams = teams.map(({ roster, ...team }) => team);
    } else {
        const defaults = format === FORMATS.STANDARD
            ? [{ id: 'white' }, { id: 'black' }]
            : [{ id: 'white' }, { id: 'black' }, { id: 'blue' }, { id: 'red' }];
        const rawPlayers = options.players || defaults;
        const minimum = 2;
        const maximum = format === FORMATS.STANDARD ? 2 : 4;
        if (!Array.isArray(rawPlayers) || rawPlayers.length < minimum || rawPlayers.length > maximum) {
            throw new RangeError(`${format} supports ${minimum}-${maximum} players`);
        }
        players = rawPlayers.map((player, index) => normalizedPlayer(player, index));
    }

    const ids = new Set(players.map(player => player.id));
    if (ids.size !== players.length) throw new RangeError('player ids must be unique');
    players.forEach((player, index) => {
        player.color = format === FORMATS.FFA
            ? COLORS[index]
            : (player.color || COLORS[index] || `${player.teamId || 'player'}-${index + 1}`);
        if (!COLORS.includes(player.color) && format !== FORMATS.TEAMS) {
            throw new RangeError(`unsupported color: ${player.color}`);
        }
        if (player.domain != null && !DOMAIN_VALUES.includes(player.domain)) {
            throw new RangeError(`unsupported domain: ${player.domain}`);
        }
        if (!domains) player.domain = null;
        if (!snake) player.snake = false;
        if (player.snake) player.army = null;
        if (!specialPieces) player.army = null;
        if (specialPieces && player.army && !player.snake) {
            const check = validateArmyPlacements(player.army, {
                pointLimit,
                specialPiecesEnabled: true
            });
            if (!check.ok) throw new RangeError(`${player.id}: ${check.reason}`);
        }
    });

    const domainDuration = Number(options.domainDuration);
    const techniques = Boolean(options.techniques ?? options.techniquesEnabled);
    const techniquesUnlocked = Array.isArray(options.techniquesUnlocked)
        ? options.techniquesUnlocked.map(String)
        : [];
    return {
        version: 1,
        format,
        options: {
            snake,
            domains,
            specialPieces,
            pointLimit,
            techniques,
            techniquesUnlocked,
            ...(Number.isFinite(domainDuration) && domainDuration > 0
                ? { domainDuration: Math.round(domainDuration) }
                : {})
        },
        players,
        teams
    };
}
