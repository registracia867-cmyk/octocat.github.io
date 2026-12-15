window.BeeGame = window.BeeGame || {};

(function (G) {
    let activeBoss = null;
    const playerProjectiles = [];
    const bossProjectiles = [];
    const shockwaves = [];

    const projGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const bossProjGeo = new THREE.SphereGeometry(0.45, 10, 10);

    // =========================================================================
    // 3D МОДЕЛИ 5 УНИКАЛЬНЫХ СУПЕР-БОССОВ
    // =========================================================================
    function buildGiantSpiderMesh() {
        const group = new THREE.Group();
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x18131A, roughness: 0.65 });
        const bellyMat = new THREE.MeshStandardMaterial({ color: 0x241524, roughness: 0.55 });
        const crossMat = new THREE.MeshStandardMaterial({ color: 0xFACC15, emissive: 0xCA8A04, emissiveIntensity: 0.8 });
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xFF1744, emissive: 0xFF1744, emissiveIntensity: 1.6 });

        // Огромное брюшко паука
        const abdomen = new THREE.Mesh(new THREE.SphereGeometry(2.3, 20, 16), bellyMat);
        abdomen.scale.set(1.05, 0.9, 1.35);
        abdomen.position.set(0, 2.3, -2.2);
        abdomen.castShadow = true;
        group.add(abdomen);

        // Яркий крест крестовика на спине
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.15, 2.1), crossMat);
        cross1.position.set(0, 4.3, -2.2);
        group.add(cross1);
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 0.55), crossMat);
        cross2.position.set(0, 4.3, -2.0);
        group.add(cross2);

        // Головогрудь
        const thorax = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 14), darkMat);
        thorax.position.set(0, 1.9, 0.9);
        thorax.castShadow = true;
        group.add(thorax);

        // 6 светящихся красных глаз + хелицеры (клыки)
        const eyeOffsets = [
            [-0.45, 2.35, 2.15, 0.24], [0.45, 2.35, 2.15, 0.24],
            [-0.85, 2.15, 1.95, 0.16], [0.85, 2.15, 1.95, 0.16],
            [-0.22, 2.65, 2.15, 0.14], [0.22, 2.65, 2.15, 0.14]
        ];
        eyeOffsets.forEach(([ex, ey, ez, r]) => {
            const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), eyeMat);
            e.position.set(ex, ey, ez);
            group.add(e);
        });

        [-1, 1].forEach(side => {
            const fang = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 8), darkMat);
            fang.position.set(side * 0.45, 1.25, 2.25);
            fang.rotation.x = 0.65;
            group.add(fang);
        });

        // 8 анимированных лап
        const legs = [];
        for (let side of [-1, 1]) {
            for (let i = 0; i < 4; i++) {
                const pivot = new THREE.Group();
                pivot.position.set(side * 1.15, 1.85, 1.3 - i * 0.78);

                const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.8, 7), darkMat);
                upper.position.set(side * 1.25, 0.75, 0);
                upper.rotation.z = -side * 1.05;
                upper.castShadow = true;
                pivot.add(upper);

                const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 3.3, 7), darkMat);
                lower.position.set(side * 2.8, -0.45, 0);
                lower.rotation.z = side * 0.35;
                lower.castShadow = true;
                pivot.add(lower);

                group.add(pivot);
                legs.push({ pivot, side, index: i });
            }
        }

        const auraLight = new THREE.PointLight(0xEF4444, 1.8, 16);
        auraLight.position.set(0, 3.2, 0.5);
        group.add(auraLight);

        return { group, legs, hitRadius: 4.0, aimOffsetY: 2.4 };
    }

    function buildHornetKingMesh() {
        const group = new THREE.Group();
        const tex = G.textures.createHornetStripeTexture(true);
        const bodyMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.2 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x160910, roughness: 0.3 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xFACC15, emissive: 0xD97706, emissiveIntensity: 0.5, metalness: 0.6 });
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xE879F9, emissive: 0xC026D3, emissiveIntensity: 1.6 });

        const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 14), bodyMat);
        abdomen.scale.set(0.85, 0.85, 1.85);
        abdomen.position.set(0, 0, -1.7);
        abdomen.castShadow = true;
        group.add(abdomen);

        const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.4, 8), darkMat);
        stinger.rotation.x = -Math.PI / 2;
        stinger.position.set(0, -0.1, -4.6);
        group.add(stinger);

        const thorax = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), darkMat);
        thorax.position.set(0, 0.2, 0.8);
        group.add(thorax);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), darkMat);
        head.position.set(0, 0.15, 2.2);
        group.add(head);

        // Золотая корона
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.16, 8, 6), goldMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.set(0, 1.2, 2.2);
        group.add(crown);

        [-1, 1].forEach(side => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), eyeMat);
            eye.position.set(side * 0.55, 0.3, 2.8);
            group.add(eye);
        });

        const wingMat = new THREE.MeshStandardMaterial({
            color: 0xF5D0FE, emissive: 0x9333EA, emissiveIntensity: 0.35,
            transparent: true, opacity: 0.65, side: THREE.DoubleSide
        });
        function makeWing(side) {
            const pivot = new THREE.Group();
            pivot.position.set(side * 0.7, 1.1, 0.6);
            const g = new THREE.SphereGeometry(1.7, 12, 8);
            g.scale(1.6, 0.05, 0.55);
            g.translate(side * 1.8, 0, -0.3);
            pivot.add(new THREE.Mesh(g, wingMat));
            group.add(pivot);
            return pivot;
        }
        const wingL = makeWing(-1);
        const wingR = makeWing(1);

        const auraLight = new THREE.PointLight(0xC026D3, 2.2, 18);
        group.add(auraLight);

        return { group, wingL, wingR, hitRadius: 3.8, aimOffsetY: 0.5 };
    }

    function buildRhinoBeetleMesh() {
        const group = new THREE.Group();
        const shellMat = new THREE.MeshStandardMaterial({ color: 0x1E293B, roughness: 0.25, metalness: 0.65 });
        const magmaMat = new THREE.MeshStandardMaterial({ color: 0xF97316, emissive: 0xEA580C, emissiveIntensity: 1.2 });

        const shell = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 14), shellMat);
        shell.scale.set(1.05, 0.8, 1.45);
        shell.position.set(0, 2.1, -0.4);
        shell.castShadow = true;
        group.add(shell);

        // Светящееся уязвимое ядро на спине
        const core = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), magmaMat);
        core.scale.set(1, 0.45, 1.4);
        core.position.set(0, 3.85, -0.6);
        group.add(core);

        const head = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 12), shellMat);
        head.position.set(0, 1.65, 2.7);
        group.add(head);

        // Гигантский рог носорога
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 8), shellMat);
        horn.position.set(0, 2.9, 4.1);
        horn.rotation.x = 0.55;
        group.add(horn);

        const legs = [];
        for (let side of [-1, 1]) {
            for (let i = 0; i < 3; i++) {
                const pivot = new THREE.Group();
                pivot.position.set(side * 2.0, 1.3, 1.4 - i * 1.4);
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 1.9, 7), shellMat);
                leg.position.set(side * 0.4, -0.6, 0);
                leg.rotation.z = side * 0.35;
                pivot.add(leg);
                group.add(pivot);
                legs.push({ pivot, side, index: i });
            }
        }

        const auraLight = new THREE.PointLight(0xF97316, 2.0, 18);
        auraLight.position.set(0, 4.0, 0);
        group.add(auraLight);

        return { group, legs, hitRadius: 4.3, aimOffsetY: 2.6 };
    }

    function buildSwampToadMesh() {
        const group = new THREE.Group();
        const skinMat = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.65 });
        const bellyMat = new THREE.MeshStandardMaterial({ color: 0xD9F99D, roughness: 0.7 });
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xFACC15, emissive: 0xEAB308, emissiveIntensity: 0.9 });
        const tongueMat = new THREE.MeshStandardMaterial({ color: 0xF472B6, emissive: 0xDB2777, emissiveIntensity: 0.5 });

        const body = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 14), skinMat);
        body.scale.set(1.2, 0.85, 1.25);
        body.position.set(0, 2.1, 0);
        body.castShadow = true;
        group.add(body);

        const throat = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 12), bellyMat);
        throat.position.set(0, 1.35, 1.9);
        group.add(throat);

        [-1, 1].forEach(side => {
            const eyeBump = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), eyeMat);
            eyeBump.position.set(side * 1.25, 3.65, 1.5);
            group.add(eyeBump);

            const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0x111111 }));
            pupil.position.set(side * 1.32, 3.7, 1.98);
            group.add(pupil);

            const backLeg = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), skinMat);
            backLeg.scale.set(0.8, 0.7, 1.4);
            backLeg.position.set(side * 2.5, 1.0, -1.2);
            group.add(backLeg);
        });

        // Выдвижной язык
        const tongue = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 1, 8), tongueMat);
        tongue.rotation.x = Math.PI / 2;
        tongue.position.set(0, 1.75, 2.8);
        tongue.visible = false;
        group.add(tongue);

        return { group, throat, tongue, hitRadius: 4.2, aimOffsetY: 2.3 };
    }

    function buildStormRavenMesh() {
        const group = new THREE.Group();
        const featherMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.25 });
        const beakMat = new THREE.MeshStandardMaterial({ color: 0xF59E0B, roughness: 0.4 });
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x38BDF8, emissive: 0x0EA5E9, emissiveIntensity: 1.8 });

        const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 14), featherMat);
        body.scale.set(0.85, 0.85, 1.75);
        body.castShadow = true;
        group.add(body);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), featherMat);
        head.position.set(0, 0.75, 2.3);
        group.add(head);

        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.5, 7), beakMat);
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.55, 3.6);
        group.add(beak);

        [-1, 1].forEach(side => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), eyeMat);
            eye.position.set(side * 0.55, 0.9, 2.9);
            group.add(eye);
        });

        function makeWing(side) {
            const pivot = new THREE.Group();
            pivot.position.set(side * 1.1, 0.4, 0.3);
            const w = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 2.0), featherMat);
            w.position.set(side * 2.6, 0, -0.2);
            w.castShadow = true;
            pivot.add(w);
            group.add(pivot);
            return pivot;
        }
        const wingL = makeWing(-1);
        const wingR = makeWing(1);

        const auraLight = new THREE.PointLight(0x38BDF8, 2.4, 20);
        group.add(auraLight);

        return { group, wingL, wingR, hitRadius: 4.2, aimOffsetY: 0.4 };
    }

    function createBossVisual(type) {
        if (type === 'spider') return buildGiantSpiderMesh();
        if (type === 'hornet_king') return buildHornetKingMesh();
        if (type === 'rhino_beetle') return buildRhinoBeetleMesh();
        if (type === 'swamp_toad') return buildSwampToadMesh();
        return buildStormRavenMesh();
    }

    // =========================================================================
    // ПРИЗЫВ И СИНХРОНИЗАЦИЯ СУПЕР-БОССА
    // =========================================================================
    function spawnBossForLevel(level, fromNetworkData = null) {
        removeBossVisual();
        const spec = G.getBossSpecForLevel(level);
        const visual = createBossVisual(spec.type);

        const isFlying = spec.type === 'hornet_king' || spec.type === 'storm_raven';
        const startX = fromNetworkData ? fromNetworkData.x : 0;
        const startZ = fromNetworkData ? fromNetworkData.z : -30;
        const startY = fromNetworkData
            ? fromNetworkData.y
            : (isFlying ? 11.5 : G.getTerrainHeight(startX, startZ));

        visual.group.position.set(startX, startY, startZ);
        G.world.scene.add(visual.group);

        G.state.hiveMaxHp = G.CONFIG.HIVE_MAX_HP;
        G.state.hiveHp = G.CONFIG.HIVE_MAX_HP;

        activeBoss = {
            ...spec,
            ...visual,
            isFlying,
            hp: fromNetworkData ? fromNetworkData.hp : spec.maxHp,
            maxHp: fromNetworkData ? fromNetworkData.maxHp : spec.maxHp,
            pos: new THREE.Vector3(startX, startY, startZ),
            targetPos: new THREE.Vector3(startX, startY, startZ),
            yaw: fromNetworkData ? (fromNetworkData.yaw || 0) : 0,
            attackTimer: 1.8,
            hiveAttackTimer: 2.2,
            hopPhase: 0,
            flashTimer: 0,
            lastQuarterNotified: 4,
            id: fromNetworkData ? fromNetworkData.id : ('boss_' + Date.now())
        };

        G.audio.playBossRoarSound();
        G.ui.showToast(`🚨 ${spec.icon} ${spec.displayName} АТАКУЕТ УЛЕЙ! Защищайте соты всем роем!`);

        // Если мы хост в сети и это не пришло из сети — публикуем босса в Firebase
        if (G.state.multiplayer && !fromNetworkData) {
            G.network.publishBossSpawn(serializeBoss());
        }
    }

    function removeBossVisual() {
        if (activeBoss) {
            G.world.scene.remove(activeBoss.group);
            activeBoss = null;
        }
    }

    function serializeBoss() {
        if (!activeBoss) return null;
        return {
            id: activeBoss.id,
            level: activeBoss.level,
            type: activeBoss.type,
            hp: Math.max(0, Math.round(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            x: Number(activeBoss.pos.x.toFixed(2)),
            y: Number(activeBoss.pos.y.toFixed(2)),
            z: Number(activeBoss.pos.z.toFixed(2)),
            yaw: Number(activeBoss.yaw.toFixed(2))
        };
    }

    function applyNetworkBoss(data) {
        if (!data || data.hp <= 0) {
            if (activeBoss && data && data.hp <= 0) {
                handleBossDefeatedLocal(data.lastHitBy || 'Рой');
            } else if (!data && activeBoss) {
                removeBossVisual();
            }
            return;
        }
        if (!activeBoss || activeBoss.id !== data.id) {
            spawnBossForLevel(data.level || G.player.level, data);
        } else {
            if (data.hp < activeBoss.hp) {
                activeBoss.flashTimer = 0.12;
            }
            activeBoss.hp = data.hp;
            activeBoss.maxHp = data.maxHp;
            if (!G.network.isHost) {
                activeBoss.targetPos.set(data.x, data.y, data.z);
                activeBoss.yaw = data.yaw || 0;
            }
        }
    }

    // Расчёт бонуса «Сила роя» (чем больше пчёл бьёт сообща, тем сильнее урон!)
    function getSwarmSynergy() {
        const onlineBees = G.state.multiplayer ? Math.max(1, G.network.getOnlineCount()) : 1;
        const helperBonus = (G.player.upgrades.helpers || 0) * 0.08;
        return Number((1 + (onlineBees - 1) * 0.25 + helperBonus).toFixed(2));
    }

    // =========================================================================
    // СТРЕЛЬБА ПЧЁЛ (ИГРОКИ + РОЙ УЛЬЯ)
    // =========================================================================
    function spawnBeeStinger(origin, direction, damage, isEmpowered, isFromSwarm = false) {
        const color = isEmpowered ? 0xFDE047 : (isFromSwarm ? 0x34D399 : 0xF59E0B);
        const mat = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(projGeo, mat);
        mesh.position.copy(origin);
        mesh.scale.setScalar(isEmpowered ? 1.45 : (isFromSwarm ? 0.85 : 1.05));
        G.world.scene.add(mesh);

        playerProjectiles.push({
            mesh,
            vel: direction.clone().normalize().multiplyScalar(isFromSwarm ? 30 : 38),
            damage,
            isFromSwarm,
            life: 2.2
        });
    }

    function applyBossDamage(damage, isFromSwarm = false) {
        if (!activeBoss || activeBoss.hp <= 0) return;
        const finalDmg = Math.max(1, Math.round(damage * getSwarmSynergy()));
        activeBoss.flashTimer = 0.14;

        if (!isFromSwarm) G.audio.playBossHitSound();

        if (G.state.multiplayer) {
            // В сети урон идёт атомарной транзакцией в Firebase
            if (!isFromSwarm || G.network.isHost) {
                G.network.sendBossDamage(finalDmg);
            }
        } else {
            activeBoss.hp = Math.max(0, activeBoss.hp - finalDmg);
            checkBossQuarterBonus();
            if (activeBoss.hp <= 0) {
                handleBossDefeatedLocal(G.state.nickname);
            }
        }
    }

    function checkBossQuarterBonus() {
        if (!activeBoss) return;
        const quarter = Math.ceil((activeBoss.hp / activeBoss.maxHp) * 4);
        if (quarter < activeBoss.lastQuarterNotified && activeBoss.hp > 0) {
            activeBoss.lastQuarterNotified = quarter;
            G.player.coins += 20;
            G.ui.showToast(`💥 Босс ослаблен! +20 🪙 мёда всему рою!`);
        }
    }

    function handleBossDefeatedLocal(finisherName) {
        if (!activeBoss) return;
        const bossPos = activeBoss.pos.clone();
        const reward = activeBoss.reward;
        const defeatedName = activeBoss.displayName;
        const nextLevel = activeBoss.level + 1;

        removeBossVisual();

        // Мощный салют победы
        for (let i = 0; i < 60; i++) {
            const v = new THREE.Vector3((Math.random() - 0.5) * 18, 4 + Math.random() * 12, (Math.random() - 0.5) * 18);
            G.world.spawnParticle(bossPos.clone().add(new THREE.Vector3(0, 2, 0)), v, i % 2 ? 0xFDE047 : 0xF43F5E, 1.6, 1.8);
        }

        G.player.coins += reward;
        G.player.bossesDefeated = (G.player.bossesDefeated || 0) + 1;
        G.player.level = Math.max(G.player.level, nextLevel);
        G.player.recalcStats();
        G.world.syncHiveTiers(G.player.level);
        G.hornets.syncSoloCount(G.player.level);

        G.state.hiveHp = G.state.hiveMaxHp;
        G.player.saveSoloProgress();
        G.audio.playBossDefeatSound();
        G.ui.showToast(`🏆 ${defeatedName} ПОВЕРЖЕН! Улей спасён! +${reward} 🪙 мёда!`);
    }

    // =========================================================================
    // АТАКИ БОССОВ (ПАУТИНА, ЖАЛА, УДАРНЫЕ ВОЛНЫ, ЯЗЫК, МОЛНИИ)
    // =========================================================================
    function spawnBossProjectile(origin, targetPos, kind, spreadAngle = 0) {
        const colors = {
            web: 0xE2E8F0,
            venom: 0xC026D3,
            acid: 0x84CC16,
            lightning: 0x38BDF8
        };
        const mat = new THREE.MeshBasicMaterial({ color: colors[kind] || 0xEF4444 });
        const mesh = new THREE.Mesh(bossProjGeo, mat);
        mesh.position.copy(origin);
        mesh.scale.setScalar(kind === 'lightning' ? 1.25 : 1.15);
        G.world.scene.add(mesh);

        const dir = targetPos.clone().sub(origin).normalize();
        if (spreadAngle !== 0) {
            dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle);
        }
        const speed = kind === 'lightning' ? 29 : (kind === 'venom' ? 25 : 22);
        bossProjectiles.push({
            mesh,
            kind,
            vel: dir.multiplyScalar(speed),
            life: 3.8
        });
    }

    function damageHive(amount, bossPos) {
        if (!activeBoss || G.state.hiveHp <= 0) return;
        G.state.hiveHp = Math.max(0, G.state.hiveHp - amount);
        G.audio.playBossHitSound();

        // Вспышка и щепки на улье
        for (let i = 0; i < 12; i++) {
            const v = new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9);
            G.world.spawnParticle(new THREE.Vector3(0, 3.6, 1.5), v, i % 2 ? 0xEF4444 : 0xF59E0B, 0.85, 1.4);
        }

        if (G.state.hiveHp <= 0) {
            // Улей разрушен — босс грабит соты и уходит
            const bossName = activeBoss.displayName;
            removeBossVisual();
            G.player.totalCellsFilled = 0;
            G.world.resetHoneycombs();
            const lostCoins = Math.round(G.player.coins * 0.15);
            G.player.coins = Math.max(0, G.player.coins - lostCoins);
            G.state.hiveHp = G.state.hiveMaxHp;
            G.player.saveSoloProgress();
            G.audio.playStingSound();
            G.ui.flashDamage();
            G.ui.showToast(`💥 ${bossName} прорвал улей! Соты разграблены (-${lostCoins} 🪙). Попробуйте снова!`);
        }
    }

    function spawnShockwave(x, z) {
        const y = G.getTerrainHeight(x, z) + 0.35;
        const geo = new THREE.RingGeometry(1.5, 2.7, 32);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xF97316, transparent: true, opacity: 0.85, side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        G.world.scene.add(mesh);
        shockwaves.push({ mesh, x, y, z, radius: 2.2, maxRadius: 24, hitPlayer: false });
    }

    // =========================================================================
    // ГЛАВНЫЙ ЦИКЛ ОБНОВЛЕНИЯ БОССА И СНАРЯДОВ
    // =========================================================================
    function updateBosses(dt, elapsed) {
        // 1. Обновляем снаряды пчёл
        for (let i = playerProjectiles.length - 1; i >= 0; i--) {
            const p = playerProjectiles[i];
            p.life -= dt;

            // Мягкое самонаведение на активного босса
            if (activeBoss) {
                const aimPoint = activeBoss.pos.clone().add(new THREE.Vector3(0, activeBoss.aimOffsetY, 0));
                const toBoss = aimPoint.sub(p.mesh.position);
                const dist = toBoss.length();
                if (dist < 48) {
                    const desiredVel = toBoss.normalize().multiplyScalar(p.vel.length());
                    p.vel.lerp(desiredVel, Math.min(1, dt * 7.5));
                }
                if (dist < activeBoss.hitRadius) {
                    applyBossDamage(p.damage, p.isFromSwarm);
                    for (let k = 0; k < 4; k++) {
                        const v = new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6);
                        G.world.spawnParticle(p.mesh.position, v, 0xFDE047, 0.45, 1.1);
                    }
                    p.life = 0;
                }
            }

            if (p.life <= 0) {
                G.world.scene.remove(p.mesh);
                p.mesh.material.dispose();
                playerProjectiles.splice(i, 1);
            } else {
                p.mesh.position.addScaledVector(p.vel, dt);
            }
        }

        // 2. Обновляем снаряды босса
        for (let i = bossProjectiles.length - 1; i >= 0; i--) {
            const bp = bossProjectiles[i];
            bp.life -= dt;
            bp.mesh.position.addScaledVector(bp.vel, dt);

            if (G.state.started && bp.mesh.position.distanceTo(G.player.pos) < 1.75) {
                if (bp.kind === 'web') {
                    G.player.applyWebSlow(3.6);
                    G.player.onBossHit(bp.mesh.position.x, bp.mesh.position.z, 0.35);
                } else {
                    G.player.onBossHit(bp.mesh.position.x, bp.mesh.position.z, 0.7);
                }
                bp.life = 0;
            }

            if (bp.life <= 0) {
                G.world.scene.remove(bp.mesh);
                bp.mesh.material.dispose();
                bossProjectiles.splice(i, 1);
            }
        }

        // 3. Обновляем ударные волны (Жук-Носорог)
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.radius += 16 * dt;
            const scale = sw.radius / 2.2;
            sw.mesh.scale.set(scale, 1, scale);
            sw.mesh.material.opacity = Math.max(0, 1 - sw.radius / sw.maxRadius);

            if (!sw.hitPlayer && G.state.started) {
                const distXZ = Math.hypot(G.player.pos.x - sw.x, G.player.pos.z - sw.z);
                const heightAbove = G.player.pos.y - sw.y;
                if (Math.abs(distXZ - sw.radius) < 2.2 && heightAbove < 4.4) {
                    sw.hitPlayer = true;
                    G.player.onBossHit(sw.x, sw.z, 0.75);
                }
            }

            if (sw.radius >= sw.maxRadius) {
                G.world.scene.remove(sw.mesh);
                sw.mesh.geometry.dispose();
                sw.mesh.material.dispose();
                shockwaves.splice(i, 1);
            }
        }

        if (!activeBoss) return;

        const isClient = G.state.multiplayer && !G.network.isHost;

        if (isClient) {
            activeBoss.pos.lerp(activeBoss.targetPos, Math.min(1, dt * 8));
        } else if (G.state.started) {
            // ИИ БОССА: НАСТУПАЕТ ПРЯМО НА УЛЕЙ И АТАКУЕТ ЕГО + ЖЁСТКИЕ ЗАЛПЫ ПО ПЧЁЛАМ!
            const hivePos = G.CONFIG.HIVE_POS;
            const playerPos = G.player.pos;
            const distToHive = Math.hypot(activeBoss.pos.x - hivePos.x, activeBoss.pos.z - hivePos.z) || 1;
            const distToPlayer = Math.hypot(activeBoss.pos.x - playerPos.x, activeBoss.pos.z - playerPos.z) || 1;

            const siegeDist = activeBoss.isFlying ? 8.2 : 6.2;
            if (distToHive > siegeDist) {
                const hx = hivePos.x - activeBoss.pos.x;
                const hz = hivePos.z - activeBoss.pos.z;
                activeBoss.pos.x += (hx / distToHive) * activeBoss.speed * dt;
                activeBoss.pos.z += (hz / distToHive) * activeBoss.speed * dt;
                activeBoss.yaw = Math.atan2(hx, hz);
            } else {
                // Возле улья — медленно кружит вокруг него и бьёт по улью!
                const orbitAng = Math.atan2(activeBoss.pos.z, activeBoss.pos.x) + dt * (activeBoss.isFlying ? 0.65 : 0.35);
                activeBoss.pos.x = Math.cos(orbitAng) * siegeDist;
                activeBoss.pos.z = Math.sin(orbitAng) * siegeDist;
                activeBoss.yaw = Math.atan2(-activeBoss.pos.x, -activeBoss.pos.z);

                activeBoss.hiveAttackTimer -= dt;
                if (activeBoss.hiveAttackTimer <= 0) {
                    activeBoss.hiveAttackTimer = 2.1;
                    damageHive(activeBoss.hiveDmg || 30, activeBoss.pos);
                }
            }

            const groundY = G.getTerrainHeight(activeBoss.pos.x, activeBoss.pos.z);
            if (activeBoss.isFlying) {
                const desiredY = Math.max(groundY + 5.5, 8.2 + Math.sin(elapsed * 2.6) * 2.2);
                activeBoss.pos.y += (desiredY - activeBoss.pos.y) * 2.8 * dt;
            } else if (activeBoss.type === 'swamp_toad') {
                activeBoss.hopPhase += dt * 3.0;
                const hopH = Math.max(0, Math.sin(activeBoss.hopPhase)) * 5.2;
                activeBoss.pos.y = groundY + hopH;
            } else {
                activeBoss.pos.y = groundY;
            }

            // ЖЁСТКИЕ ОСОБЫЕ АТАКИ БОССОВ ПО ПЧЁЛАМ (намного сильнее обычных шершней!)
            activeBoss.attackTimer -= dt;
            if (activeBoss.attackTimer <= 0 && distToPlayer < 52) {
                const origin = activeBoss.pos.clone().add(new THREE.Vector3(0, activeBoss.aimOffsetY, 0));
                if (activeBoss.type === 'spider') {
                    // Веер из 3 липких паутин!
                    spawnBossProjectile(origin, playerPos, 'web', -0.22);
                    spawnBossProjectile(origin, playerPos, 'web', 0);
                    spawnBossProjectile(origin, playerPos, 'web', 0.22);
                    activeBoss.attackTimer = 2.2;
                } else if (activeBoss.type === 'hornet_king') {
                    // Залп из 5 ядовитых жал!
                    [-0.32, -0.16, 0, 0.16, 0.32].forEach(ang => spawnBossProjectile(origin, playerPos, 'venom', ang));
                    activeBoss.attackTimer = 1.9;
                } else if (activeBoss.type === 'rhino_beetle') {
                    // Двойная огненная ударная волна!
                    spawnShockwave(activeBoss.pos.x, activeBoss.pos.z);
                    setTimeout(() => { if (activeBoss) spawnShockwave(activeBoss.pos.x, activeBoss.pos.z); }, 450);
                    activeBoss.attackTimer = 2.8;
                } else if (activeBoss.type === 'swamp_toad') {
                    // Кислотный залп (3 шара) + удар языком!
                    [-0.2, 0, 0.2].forEach(ang => spawnBossProjectile(origin, playerPos, 'acid', ang));
                    if (activeBoss.tongue) {
                        activeBoss.tongue.visible = true;
                        activeBoss.tongue.scale.set(1, 18, 1);
                        activeBoss.tongue.position.z = 11.5;
                        setTimeout(() => { if (activeBoss && activeBoss.tongue) activeBoss.tongue.visible = false; }, 380);
                    }
                    if (distToPlayer < 19 && Math.abs(playerPos.y - (activeBoss.pos.y + 2)) < 5.0) {
                        G.player.onBossHit(activeBoss.pos.x, activeBoss.pos.z, 0.75);
                    }
                    activeBoss.attackTimer = 2.4;
                } else if (activeBoss.type === 'storm_raven') {
                    // Залп из 4 быстрых шаровых молний!
                    [-0.27, -0.09, 0.09, 0.27].forEach(ang => spawnBossProjectile(origin, playerPos, 'lightning', ang));
                    activeBoss.attackTimer = 1.75;
                }
            }

            // Жёсткий контактный удар при столкновении с боссом
            const bodyCenter = activeBoss.pos.clone().add(new THREE.Vector3(0, activeBoss.aimOffsetY, 0));
            if (G.player.pos.distanceTo(bodyCenter) < activeBoss.hitRadius * 0.78) {
                G.player.onBossHit(activeBoss.pos.x, activeBoss.pos.z, 0.75);
            }
        }

        // Анимация 3D-модели босса
        activeBoss.group.position.copy(activeBoss.pos);
        activeBoss.group.rotation.y += G.angleDiff(activeBoss.yaw, activeBoss.group.rotation.y) * Math.min(1, dt * 6);

        if (activeBoss.legs) {
            for (const l of activeBoss.legs) {
                l.pivot.rotation.y = Math.sin(elapsed * 11 + l.index * 1.4 + l.side) * 0.28;
                l.pivot.rotation.x = Math.cos(elapsed * 11 + l.index * 1.4) * 0.14;
            }
        }
        if (activeBoss.wingL && activeBoss.wingR) {
            const spd = activeBoss.type === 'storm_raven' ? 9 : 46;
            const amp = activeBoss.type === 'storm_raven' ? 0.55 : 0.72;
            const ang = Math.sin(elapsed * spd) * amp;
            activeBoss.wingL.rotation.z = -ang;
            activeBoss.wingR.rotation.z = ang;
        }

        // Вспышка при получении урона
        if (activeBoss.flashTimer > 0) {
            activeBoss.flashTimer -= dt;
            const s = activeBoss.flashTimer > 0 ? 1.05 : 1.0;
            activeBoss.group.scale.setScalar(s);
        }
    }

    G.bosses = {
        getActive: () => activeBoss,
        spawnBossForLevel,
        serializeBoss,
        applyNetworkBoss,
        getSwarmSynergy,
        spawnBeeStinger,
        updateBosses
    };
})(window.BeeGame);
