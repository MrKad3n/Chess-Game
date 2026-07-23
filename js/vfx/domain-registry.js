export const DOMAIN_IDS = Object.freeze({
    BATTLEFIELD: 'endless-battlefield',
    BOUNDARY: 'endless-boundary',
    GOTHAM: 'gotham-sanctuary',
    ROYAL_DECREE: 'royal-decree',
    SINGULARITY: 'singularity-gambit',
    REFRACTED: 'refracted-rank-infinite-files'
});

export const DOMAIN_REGISTRY = Object.freeze({
    [DOMAIN_IDS.BATTLEFIELD]: {
        label: 'Endless Battlefield',
        bodyClass: 'domain-battlefield-active',
        colors: ['#8acbff', '#765cff', '#ffffff'],
        ambient: 1.6,
        turnShake: { intensity: 4, duration: .25, pattern: 'rumble' }
    },
    [DOMAIN_IDS.BOUNDARY]: {
        label: 'Endless Boundary',
        bodyClass: 'domain-boundary-active',
        colors: ['#d9fbff', '#9adff5', '#a486ff'],
        ambient: .35,
        turnShake: { intensity: 4, duration: .22, pattern: 'pulse' }
    },
    [DOMAIN_IDS.GOTHAM]: {
        label: 'Gotham Sanctuary',
        bodyClass: 'domain-gotham-active',
        colors: ['#ffb45f', '#607a9b', '#d8e2ef'],
        ambient: .9,
        turnShake: { intensity: 5, duration: .3, pattern: 'pulse' }
    },
    [DOMAIN_IDS.ROYAL_DECREE]: {
        label: 'Royal Decree',
        bodyClass: 'domain-royal-active',
        colors: ['#efd58f', '#fff7d6', '#bb8347'],
        ambient: 1.1,
        turnShake: { intensity: 6, duration: .25, pattern: 'vertical' }
    },
    [DOMAIN_IDS.SINGULARITY]: {
        label: 'Singularity Gambit',
        bodyClass: 'domain-singularity-active',
        colors: ['#9c78ff', '#49257c', '#e7dcff'],
        ambient: 1.4,
        turnShake: { intensity: 8, duration: .35, pattern: 'glitch' }
    },
    [DOMAIN_IDS.REFRACTED]: {
        label: 'Refracted Rank: Infinite Files',
        bodyClass: 'domain-refracted-active',
        colors: ['#96ffea', '#c3a2ff', '#ffffff'],
        ambient: 1.2,
        turnShake: { intensity: 7, duration: .28, pattern: 'horizontal' }
    }
});

export function getDomainProfile(type) {
    return DOMAIN_REGISTRY[type] || null;
}

export function domainLabel(type) {
    return getDomainProfile(type)?.label || 'Unknown Domain';
}
