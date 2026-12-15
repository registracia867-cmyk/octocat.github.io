window.BeeGame = window.BeeGame || {};

(function (G) {
    const PLAYER_COLORS = [
        '#FBBF24', '#38BDF8', '#FB7185', '#A78BFA',
        '#34D399', '#F97316', '#F472B6', '#FACC15'
    ];

    const RU_MAP = {
        'А':'A','Б':'B','В':'V','Г':'G','Д':'D','Е':'E','Ё':'E','Ж':'ZH','З':'Z','И':'I','Й':'Y',
        'К':'K','Л':'L','М':'M','Н':'N','О':'O','П':'P','Р':'R','С':'S','Т':'T','У':'U','Ф':'F',
        'Х':'H','Ц':'C','Ч':'CH','Ш':'SH','Щ':'SCH','Ъ':'','Ы':'Y','Ь':'','Э':'E','Ю':'YU','Я':'YA'
    };

    function sanitizeRoomCode(raw) {
        const upper = String(raw || 'ISP24').trim().toUpperCase();
        let translit = '';
        for (const ch of upper) {
            translit += RU_MAP[ch] !== undefined ? RU_MAP[ch] : ch;
        }
        const clean = translit.replace(/[^A-Z0-9_-]/g, '').slice(0, 14);
        return clean || 'ISP24';
    }

    const remotePlayers = new Map();
    let db = null;
    let roomRef = null;
    let myPlayerRef = null;
    let stateSendTimer = 0;
    let hornetSendTimer = 0;
    let bossSendTimer = 0;
    let myContributed = 0;
    let myColor = '#FBBF24';
    let lastKnownLevel = 1;
    let lastCompletedCount = 0;
    let lastStungTs = 0;
    let latestPlayersMap = {};

    const network = {
        myId: null,
        isHost: false,
        connected: false,
        roomCode: 'ISP24'
    };

    function initFirebaseApp() {
        if (db) return true;
        if (typeof firebase === 'undefined') {
            return 'SDK Firebase не загрузился. Проверьте подключение к интернету.';
        }
        const cfg = window.FIREBASE_CONFIG;
        if (!cfg || !cfg.databaseURL || cfg.databaseURL.includes('ВСТАВЬТЕ_СЮДА')) {
            return 'Сначала вставьте ваш databaseURL в файл js/firebase-config.js.';
        }
        try {
            if (!firebase.apps.length) {
                firebase.initializeApp(cfg);
            }
            db = firebase.database();
            return true;
        } catch (err) {
            return 'Ошибка инициализации Firebase: ' + (err.message || err);
        }
    }

    function createRemoteBee(pData) {
        const built = G.player.createBeeMesh(pData.color || '#38BDF8');
        const nameTag = G.textures.createNameTagSprite(pData.name || 'Пчёлка', pData.color || '#38BDF8');
        nameTag.position.set(0, 1.15, 0);
        built.group.add(nameTag);
        built.group.position.set(pData.x || 0, pData.y || 4, pData.z || 10);
        G.world.scene.add(built.group);

        return {
            id: pData.id,
            name: pData.name,
            color: pData.color,
            ...built,
            targetPos: new THREE.Vector3(pData.x || 0, pData.y || 4, pData.z || 10),
            targetYaw: pData.yaw || 0,
            boosting: false,
            nectarRatio: 0
        };
    }

    function removeRemoteBee(id) {
        const rp = remotePlayers.get(id);
        if (rp) {
            G.world.scene.remove(rp.group);
            remotePlayers.delete(id);
        }
    }

    function joinRoom(nickname, rawRoomCode, onSuccess, onError, onStatus) {
        const initRes = initFirebaseApp();
        if (initRes !== true) {
            onError(initRes);
            return;
        }

        const roomCode = sanitizeRoomCode(rawRoomCode);
        const myId = 'bee_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
        myColor = PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)];
        myContributed = 0;

        network.myId = myId;
        network.roomCode = roomCode;
        G.state.roomCode = roomCode;
        G.state.nickname = nickname;

        if (onStatus) onStatus(`Подключение к комнате "${roomCode}" в Firebase...`);

        roomRef = db.ref('rooms/' + roomCode);
        myPlayerRef = roomRef.child('players/' + myId);

        const initialPlayerData = {
            id: myId,
            name: nickname,
            color: myColor,
            x: Number(G.player.pos.x.toFixed(2)),
            y: Number(G.player.pos.y.toFixed(2)),
            z: Number(G.player.pos.z.toFixed(2)),
            yaw: Number(G.player.yaw.toFixed(2)),
            nectar: 0,
            maxNectar: G.player.maxNectar,
            boosting: false,
            contributed: 0,
            updatedAt: firebase.database.ServerValue.TIMESTAMP
        };

        myPlayerRef.onDisconnect().remove();

        myPlayerRef.set(initialPlayerData)
            .then(() => {
                network.connected = true;
                subscribeToRoom();
                onSuccess({ room: roomCode });
            })
            .catch((err) => {
                onError('Не удалось подключиться к Firebase: ' + (err.message || 'проверьте правила доступа'));
            });
    }

    function subscribeToRoom() {
        // 1. Игроки
        roomRef.child('players').on('value', (snap) => {
            const data = snap.val() || {};
            latestPlayersMap = data;

            const ids = Object.keys(data).sort();
            const wasHost = network.isHost;
            network.isHost = ids.length > 0 && ids[0] === network.myId;
            if (network.isHost && !wasHost) {
                G.hornets.syncSoloCount(G.player.level);
            }

            const playersArr = [];
            const activeIds = new Set();

            for (const id of ids) {
                const p = data[id];
                if (!p) continue;
                activeIds.add(id);
                playersArr.push(p);

                if (id === network.myId) continue;

                let rp = remotePlayers.get(id);
                if (!rp) {
                    rp = createRemoteBee(p);
                    remotePlayers.set(id, rp);
                    G.ui.showToast(`🐝 ${p.name || 'Пчёлка'} на лугу!`);
                }
                rp.targetPos.set(p.x || 0, p.y || 4, p.z || 10);
                rp.targetYaw = p.yaw || 0;
                rp.boosting = Boolean(p.boosting);
                rp.nectarRatio = p.maxNectar > 0 ? (p.nectar || 0) / p.maxNectar : 0;
            }

            for (const id of Array.from(remotePlayers.keys())) {
                if (!activeIds.has(id)) {
                    const left = remotePlayers.get(id);
                    if (left) G.ui.showToast(`👋 ${left.name || 'Пчёлка'} покинул(а) луг`);
                    removeRemoteBee(id);
                }
            }

            G.ui.updatePlayersPanel(playersArr, network.myId);
        });

        // 2. Общий улей
        roomRef.child('hive').on('value', (snap) => {
            const hive = snap.val();
            if (!hive) return;

            const cells = Array.isArray(hive.cells) ? hive.cells : new Array(19).fill(0);
            const level = hive.level || 1;
            const totalFilled = cells.filter(v => v >= 0.999).length;

            for (let i = 0; i < 19; i++) {
                G.world.setCellFill(i, cells[i] || 0);
            }

            if (totalFilled > lastCompletedCount && level === lastKnownLevel) {
                G.player.rewardCellComplete();
                G.audio.playCellComplete();
                const cell = G.world.honeycombCells[totalFilled - 1];
                if (cell) G.player.spawnCellBurst(cell.worldPos);
            }

            if (level > lastKnownLevel) {
                G.player.level = level;
                G.player.rewardFrameComplete(level);
                G.audio.playHarvestFanfare();
                G.player.spawnFrameSalute();
                G.ui.showToast(`👑 РАМКА ЗАПОЛНЕНА! Приближается Супер-Босс!`);
                if (network.isHost && !G.bosses.getActive()) {
                    G.bosses.spawnBossForLevel(level);
                }
            }

            lastKnownLevel = level;
            lastCompletedCount = totalFilled;
            G.player.level = level;
            G.player.totalCellsFilled = totalFilled;
            G.world.syncHiveTiers(level);
        });

        // 3. Шершни
        roomRef.child('hornets').on('value', (snap) => {
            if (network.isHost) return;
            const list = snap.val();
            if (Array.isArray(list)) G.hornets.applyNetworkHornets(list);
        });

        // 4. Общий Супер-Босс (все пчёлы видят его и бьют сообща!)
        roomRef.child('boss').on('value', (snap) => {
            const bossData = snap.val();
            G.bosses.applyNetworkBoss(bossData);
        });

        // 5. Укусы
        roomRef.child('stings/' + network.myId).on('value', (snap) => {
            const st = snap.val();
            if (st && st.ts && st.ts > lastStungTs) {
                lastStungTs = st.ts;
                G.player.onStung(st.hx || 0, st.hz || 0);
            }
        });
    }

    function sendDeposit(amount) {
        if (!roomRef || amount <= 0) return;
        myContributed += amount;

        roomRef.child('hive').transaction((hive) => {
            if (!hive) {
                hive = { level: 1, cells: new Array(19).fill(0), lastBy: G.state.nickname };
            }
            if (!Array.isArray(hive.cells) || hive.cells.length < 19) {
                hive.cells = new Array(19).fill(0);
            }
            const idx = hive.cells.findIndex(v => v < 0.999);
            if (idx === -1) return hive;

            hive.cells[idx] = Math.min(1, (hive.cells[idx] || 0) + amount / G.CONFIG.CELL_NECTAR_COST);
            if (hive.cells[idx] >= 0.999) hive.cells[idx] = 1;
            hive.lastBy = G.state.nickname;

            const filledCount = hive.cells.filter(v => v >= 0.999).length;
            if (filledCount >= 19) {
                hive.level = (hive.level || 1) + 1;
                hive.cells = new Array(19).fill(0);
            }
            return hive;
        });
    }

    function publishBossSpawn(bossData) {
        if (!roomRef || !bossData) return;
        roomRef.child('boss').set(bossData);
    }

    // Атомарный урон по общему боссу от любого игрока в комнате
    function sendBossDamage(damage) {
        if (!roomRef || damage <= 0) return;
        roomRef.child('boss').transaction((b) => {
            if (!b || b.hp <= 0) return b;
            b.hp = Math.max(0, b.hp - damage);
            b.lastHitBy = G.state.nickname;
            return b;
        });
    }

    function getOnlineCount() {
        return Math.max(1, Object.keys(latestPlayersMap).length);
    }

    function getHostClients() {
        const list = [];
        for (const id of Object.keys(latestPlayersMap)) {
            if (id === network.myId) continue;
            const p = latestPlayersMap[id];
            if (p) list.push(p);
        }
        return list;
    }

    function notifyClientStung(clientId, hx, hz) {
        if (!roomRef) return;
        roomRef.child('stings/' + clientId).set({
            hx: Number(hx.toFixed(1)),
            hz: Number(hz.toFixed(1)),
            ts: Date.now()
        });
    }

    function updateNetwork(dt, elapsed) {
        if (!G.state.multiplayer || !G.state.started || !network.connected) return;

        stateSendTimer -= dt;
        if (stateSendTimer <= 0 && myPlayerRef) {
            stateSendTimer = 0.08;
            myPlayerRef.update({
                x: Number(G.player.pos.x.toFixed(2)),
                y: Number(G.player.pos.y.toFixed(2)),
                z: Number(G.player.pos.z.toFixed(2)),
                yaw: Number(G.player.yaw.toFixed(2)),
                nectar: Math.round(G.player.nectar),
                maxNectar: G.player.maxNectar,
                boosting: G.player.boosting,
                contributed: Math.round(myContributed)
            });
        }

        if (network.isHost && roomRef) {
            hornetSendTimer -= dt;
            if (hornetSendTimer <= 0) {
                hornetSendTimer = 0.1;
                roomRef.child('hornets').set(G.hornets.serializeHornets());
            }

            const activeBoss = G.bosses.getActive();
            if (activeBoss && activeBoss.hp > 0) {
                bossSendTimer -= dt;
                if (bossSendTimer <= 0) {
                    bossSendTimer = 0.1;
                    roomRef.child('boss').update({
                        x: Number(activeBoss.pos.x.toFixed(2)),
                        y: Number(activeBoss.pos.y.toFixed(2)),
                        z: Number(activeBoss.pos.z.toFixed(2)),
                        yaw: Number(activeBoss.yaw.toFixed(2))
                    });
                }
            }
        }

        for (const rp of remotePlayers.values()) {
            rp.group.position.lerp(rp.targetPos, Math.min(1, dt * 10));
            rp.group.rotation.y += G.angleDiff(rp.targetYaw, rp.group.rotation.y) * Math.min(1, dt * 10);

            const wingAngle = Math.sin(elapsed * (rp.boosting ? 56 : 38)) * 0.7;
            rp.wingL.rotation.z = -wingAngle + 0.15;
            rp.wingR.rotation.z = wingAngle - 0.15;

            const bagScale = 0.01 + rp.nectarRatio * 1.15;
            rp.pollenBags.forEach(b => b.scale.setScalar(bagScale));
        }
    }

    network.sanitizeRoomCode = sanitizeRoomCode;
    network.joinRoom = joinRoom;
    network.sendDeposit = sendDeposit;
    network.publishBossSpawn = publishBossSpawn;
    network.sendBossDamage = sendBossDamage;
    network.getOnlineCount = getOnlineCount;
    network.getHostClients = getHostClients;
    network.notifyClientStung = notifyClientStung;
    network.updateNetwork = updateNetwork;

    G.network = network;
})(window.BeeGame);
