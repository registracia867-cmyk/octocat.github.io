window.BeeGame = window.BeeGame || {};

(function (G) {
    let nextEventCooldown = 28;
    let royalFlower = null;

    function spawnRoyalFlower() {
        removeRoyalFlower();
        const angle = Math.random() * Math.PI * 2;
        const r = 18 + Math.random() * 28;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        const y = G.getTerrainHeight(x, z);

        const group = new THREE.Group();
        group.position.set(x, y, z);

        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.2, 3.2, 8),
            new THREE.MeshStandardMaterial({ color: 0x16A34A, roughness: 0.7 })
        );
        stem.position.y = 1.6;
        group.add(stem);

        const head = new THREE.Group();
        head.position.y = 3.2;

        const center = new THREE.Mesh(
            new THREE.SphereGeometry(0.65, 16, 12),
            new THREE.MeshStandardMaterial({
                color: 0xFFFFFF,
                emissive: 0xF59E0B,
                emissiveIntensity: 1.2
            })
        );
        head.add(center);

        const petalColors = [0xF43F5E, 0xF59E0B, 0xFACC15, 0x34D399, 0x38BDF8, 0xA855F7];
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const pMat = new THREE.MeshStandardMaterial({
                color: petalColors[i % petalColors.length],
                emissive: petalColors[i % petalColors.length],
                emissiveIntensity: 0.5
            });
            const p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), pMat);
            p.scale.set(1.8, 0.22, 0.75);
            p.position.set(Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05);
            p.rotation.y = -a;
            head.add(p);
        }

        // Высокий радужный луч, чтобы цветок было видно с любого края луга
        const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 1.4, 34, 14, 1, true),
            new THREE.MeshBasicMaterial({
                color: 0xF472B6,
                transparent: true,
                opacity: 0.32,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            })
        );
        beam.position.y = 17;
        head.add(beam);

        group.add(head);
        G.world.scene.add(group);

        royalFlower = {
            group,
            head,
            worldPos: new THREE.Vector3(x, y + 3.4, z),
            claimed: false
        };
    }

    function removeRoyalFlower() {
        if (royalFlower) {
            G.world.scene.remove(royalFlower.group);
            royalFlower = null;
        }
    }

    function startRandomEvent() {
        const roll = Math.random();
        if (roll < 0.38) {
            G.state.activeEvent = {
                type: 'golden_rain',
                icon: '🌟',
                title: 'Золотой дождь пыльцы! Все цветы дают x2 нектара!',
                timeLeft: 26
            };
            G.state.nectarMultiplier = 2;
            G.audio.playHarvestFanfare();
            G.ui.showToast('🌟 Событие: Золотой дождь пыльцы (x2 нектара)!');
        } else if (roll < 0.74) {
            G.state.activeEvent = {
                type: 'royal_flower',
                icon: '🌺',
                title: 'Расцвёл Королевский цветок! Лети на розовый луч за бонусом!',
                timeLeft: 32
            };
            spawnRoyalFlower();
            G.audio.playHarvestFanfare();
            G.ui.showToast('🌺 На лугу расцвёл Королевский цветок (+45 🪙 и полный нектар)!');
        } else {
            G.state.activeEvent = {
                type: 'boss_raid',
                icon: '👑🐝',
                title: 'КОРОЛЬ ШЕРШНЕЙ на лугу! За каждую соту x2 мёда!',
                timeLeft: 28
            };
            G.hornets.setBossActive(true);
            G.audio.playHornetAlert();
            G.ui.showToast('⚠️ КОРОЛЬ ШЕРШНЕЙ прилетел! Сдавай соты за двойную награду!');
        }
    }

    function endCurrentEvent() {
        if (!G.state.activeEvent) return;
        const type = G.state.activeEvent.type;
        G.state.activeEvent = null;
        G.state.nectarMultiplier = 1;
        if (type === 'royal_flower') removeRoyalFlower();
        if (type === 'boss_raid') G.hornets.setBossActive(false);
        nextEventCooldown = 30 + Math.random() * 18;
    }

    function updateEvents(dt, elapsed) {
        if (!G.state.started) return;

        if (royalFlower && !royalFlower.claimed) {
            royalFlower.head.rotation.y = elapsed * 1.4;
            if (G.player.pos.distanceTo(royalFlower.worldPos) < 4.2) {
                royalFlower.claimed = true;
                G.player.nectar = G.player.maxNectar;
                G.player.coins += 45;
                G.audio.playHarvestFanfare();
                G.ui.showToast('🌺 Королевский цветок собран! Полный нектар и +45 🪙 мёда!');
                for (let i = 0; i < 24; i++) {
                    const v = new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9);
                    G.world.spawnParticle(royalFlower.worldPos, v, i % 2 ? 0xF472B6 : 0xFDE047, 1.1, 1.5);
                }
                endCurrentEvent();
                return;
            }
        }

        if (G.state.activeEvent) {
            G.state.activeEvent.timeLeft -= dt;
            if (G.state.activeEvent.timeLeft <= 0) {
                endCurrentEvent();
            }
        } else {
            nextEventCooldown -= dt;
            if (nextEventCooldown <= 0) {
                startRandomEvent();
            }
        }
    }

    G.events = {
        updateEvents
    };
})(window.BeeGame);
