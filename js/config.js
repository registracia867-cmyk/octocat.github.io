window.BeeGame = window.BeeGame || {};

(function (G) {
    G.CONFIG = {
        MAX_RADIUS: 62,
        HIVE_SAFE_RADIUS: 9.5,
        HIVE_POS: new THREE.Vector3(0, 3.4, 0),
        HIVE_DEPOSIT_POS: new THREE.Vector3(0, 3.5, 2.8),
        HIVE_DEPOSIT_RADIUS: 5.8,
        HIVE_MAX_HP: 600,
        CELL_NECTAR_COST: 35,
        TOTAL_CELLS: 19,
        HORNET_DETECT_RADIUS: 16.5,
        HORNET_LOSE_RADIUS: 27.5,
        HORNET_STING_RADIUS: 1.55,
        SOLO_SAVE_KEY: 'bee3d_solo_save_v3'
    };

    // Супер-боссы появляются при достижении уровней: 2, 3, 4, 5, 6 (и далее циклически на каждом уровне)
    G.BOSS_LEVELS = [
        {
            unlockLevel: 2,
            type: 'spider',
            icon: '🕷️',
            name: 'Гигантский Паук-Крестовик',
            shortName: 'Паук',
            baseHp: 750,
            speed: 9.2,
            hiveDmg: 28,
            reward: 180,
            tip: 'ОСАДА УЛЬЯ! Паук бьёт веером паутины (x3) и крушит улей — бейте сообща!'
        },
        {
            unlockLevel: 3,
            type: 'hornet_king',
            icon: '👑',
            name: 'Король Шершней',
            shortName: 'Шершень',
            baseHp: 1050,
            speed: 12.2,
            hiveDmg: 34,
            reward: 260,
            tip: 'ОСАДА УЛЬЯ! Залпы из 5 ядовитых жал и рывки на улей — жми Турбо (F)!'
        },
        {
            unlockLevel: 4,
            type: 'rhino_beetle',
            icon: '🪲',
            name: 'Бронированный Жук-Носорог',
            shortName: 'Жук',
            baseHp: 1350,
            speed: 9.8,
            hiveDmg: 42,
            reward: 350,
            tip: 'ОСАДА УЛЬЯ! Таранит улей и пускает двойные ударные волны — взлетай выше!'
        },
        {
            unlockLevel: 5,
            type: 'swamp_toad',
            icon: '🐸',
            name: 'Гигантская Болотная Жаба',
            shortName: 'Жаба',
            baseHp: 1700,
            speed: 10.6,
            hiveDmg: 48,
            reward: 450,
            tip: 'ОСАДА УЛЬЯ! Кислотные залпы, прыжки-удары и длинный язык!'
        },
        {
            unlockLevel: 6,
            type: 'storm_raven',
            icon: '🦅',
            name: 'Грозовой Ворон',
            shortName: 'Ворон',
            baseHp: 2100,
            speed: 13.4,
            hiveDmg: 55,
            reward: 600,
            tip: 'ОСАДА УЛЬЯ! Пикирует на улей и мечет залпы из 4 шаровых молний!'
        }
    ];

    // Возвращает спецификацию босса для уровня (уровень 2 -> Паук, 3 -> Король Шершней, ..., 7 -> Паук Ранг 2)
    G.getBossSpecForLevel = function (level) {
        const eff = Math.max(2, level);
        const idx = (eff - 2) % G.BOSS_LEVELS.length;
        const tier = Math.floor((eff - 2) / G.BOSS_LEVELS.length) + 1;
        const base = G.BOSS_LEVELS[idx];
        const tierSuffix = tier > 1 ? ` (Ранг ${tier})` : '';
        return {
            ...base,
            level: eff,
            tier,
            displayName: base.name + tierSuffix,
            maxHp: Math.round(base.baseHp * Math.pow(1.45, tier - 1)),
            speed: base.speed + (tier - 1) * 1.1,
            hiveDmg: Math.round(base.hiveDmg * Math.pow(1.25, tier - 1)),
            reward: Math.round(base.reward * Math.pow(1.35, tier - 1))
        };
    };

    G.isMobileDevice = function () {
        return Boolean(
            ('ontouchstart' in window) ||
            (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
            (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
            window.innerWidth <= 820
        );
    };

    G.state = {
        started: false,
        multiplayer: false,
        roomCode: 'ISP24',
        nickname: 'Пчёлка',
        isChased: false,
        isMobileMode: false,
        hiveHp: 600,
        hiveMaxHp: 600,
        activeEvent: null,
        nectarMultiplier: 1,
        dayTime: 0.12
    };

    G.RANKS = [
        { minCells: 0, name: 'Новичок пасеки' },
        { minCells: 10, name: 'Собиратель' },
        { minCells: 25, name: 'Мастер сот' },
        { minCells: 50, name: 'Хранитель луга' },
        { minCells: 90, name: 'Королева пасеки' },
        { minCells: 150, name: 'Повелитель мёда' },
        { minCells: 250, name: 'Легенда улья' }
    ];

    G.getRankName = function (totalCellsLifetime) {
        let rank = G.RANKS[0].name;
        for (const r of G.RANKS) {
            if (totalCellsLifetime >= r.minCells) rank = r.name;
        }
        return rank;
    };

    G.getTerrainHeight = function (x, z) {
        const dist = Math.hypot(x, z);
        const centerFlat = Math.min(1, Math.max(0, (dist - 7) / 14));
        const meadow = (
            Math.sin(x * 0.055) * Math.cos(z * 0.055) * 2.4 +
            Math.sin(x * 0.12 + z * 0.08) * 0.75 +
            Math.cos(dist * 0.07) * 0.8
        ) * centerFlat;

        if (dist <= 70) return meadow;

        const outerFactor = Math.min(1, (dist - 70) / 130);
        const ridge = (
            Math.sin(x * 0.018 + 0.7) * Math.cos(z * 0.018 - 0.4) * 18 +
            Math.sin(x * 0.036 - z * 0.029) * 9 +
            Math.cos(dist * 0.025) * 6 +
            14
        ) * (outerFactor * outerFactor);

        return meadow + ridge;
    };

    G.angleDiff = function (target, current) {
        let diff = target - current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return diff;
    };
})(window.BeeGame);
