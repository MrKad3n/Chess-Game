import { FORMATS } from './constants.js';

const keyOf = (row, col) => `${row},${col}`;

function baseTopology(height, width, voidSquares = []) {
    return {
        height,
        width,
        voids: [...new Set(voidSquares.map(square => keyOf(square.row, square.col)))].sort(),
        battlefield: false,
        base: null
    };
}

export function buildStandardTopology() {
    return baseTopology(8, 8);
}

export function buildFfaTopology() {
    const voids = [];
    for (const row of [0, 1, 10, 11]) {
        for (const col of [0, 1, 10, 11]) {
            if ((row < 2) === (col < 2) || (row < 2) === (col > 9)) {
                voids.push({ row, col });
            }
        }
    }
    return baseTopology(12, 12, voids);
}

function centeredSlots(count, total) {
    const start = Math.floor((total - count) / 2);
    return Array.from({ length: count }, (_, index) => start + index);
}

export function buildTeamsTopology(config) {
    const [first, second] = config.teams;
    const maximum = Math.max(first.playerIds.length, second.playerIds.length);
    const width = maximum * 8;
    const voids = [];
    for (const team of [first, second]) {
        const occupied = new Set(centeredSlots(team.playerIds.length, maximum));
        const rows = team === first ? [6, 7] : [0, 1];
        for (let slot = 0; slot < maximum; slot++) {
            if (occupied.has(slot)) continue;
            for (const row of rows) {
                for (let col = slot * 8; col < slot * 8 + 8; col++) voids.push({ row, col });
            }
        }
    }
    return {
        ...baseTopology(8, width, voids),
        lanes: {
            [first.id]: Object.fromEntries(first.playerIds.map((id, index) => [
                id, centeredSlots(first.playerIds.length, maximum)[index]
            ])),
            [second.id]: Object.fromEntries(second.playerIds.map((id, index) => [
                id, centeredSlots(second.playerIds.length, maximum)[index]
            ]))
        }
    };
}

export function buildTopology(config) {
    if (config.format === FORMATS.FFA) return buildFfaTopology();
    if (config.format === FORMATS.TEAMS) return buildTeamsTopology(config);
    return buildStandardTopology();
}

export function isVoid(topology, row, col) {
    return topology.voids.includes(keyOf(row, col));
}

export function isPlayable(topology, row, col) {
    return row >= 0 && col >= 0
        && row < topology.height && col < topology.width
        && !isVoid(topology, row, col);
}

export function expandTopology(topology) {
    if (topology.battlefield) return topology;
    const base = JSON.parse(JSON.stringify(topology));
    return {
        ...topology,
        height: topology.height + 4,
        width: topology.width + 4,
        voids: topology.voids.map(key => {
            const [row, col] = key.split(',').map(Number);
            return keyOf(row + 2, col + 2);
        }),
        ...(topology.lanes ? {
            lanes: Object.fromEntries(Object.entries(topology.lanes).map(([team, lanes]) => [
                team,
                Object.fromEntries(Object.entries(lanes).map(([id, slot]) => [id, slot]))
            ]))
        } : {}),
        battlefield: true,
        base
    };
}

export function restoreTopology(topology) {
    return topology.battlefield ? JSON.parse(JSON.stringify(topology.base)) : topology;
}
