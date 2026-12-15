window.BeeGame = window.BeeGame || {};

(function (G) {
    const clock = new THREE.Clock();

    function startSolo() {
        G.state.multiplayer = false;
        const loaded = G.player.loadSoloProgress();
        G.state.started = true;
        G.audio.initAudio();
        G.hornets.syncSoloCount(G.player.level);
        G.ui.showGameHUD(false);
        G.audio.playHarvestFanfare();
        if (loaded) {
            G.ui.showToast(`💾 Прогресс загружен! Уровень ${G.player.level}, 🪙 ${Math.floor(G.player.coins)} мёда!`);
        } else {
            G.ui.showToast('🐝 Взлетаем! Заполни 19 сот до Ур. 2 — на улей нападёт Гигантский Паук!');
        }
    }

    function startFirebaseMultiplayer() {
        const nickname = document.getElementById('inputNickname').value.trim() || `Пчёлка-${Math.floor(10 + Math.random() * 89)}`;
        const roomCode = document.getElementById('inputRoom').value.trim() || 'ISP24';

        G.ui.setNetError('');
        G.ui.setNetStatus('Подключение к Firebase...');
        const btn = document.getElementById('btnJoinFirebase');
        btn.disabled = true;
        btn.textContent = 'Подключение...';

        G.network.joinRoom(
            nickname,
            roomCode,
            (info) => {
                btn.disabled = false;
                G.ui.setNetStatus('');
                btn.innerHTML = '<span>🌐</span> <span>ИГРАТЬ ПО СЕТИ</span>';
                G.state.multiplayer = true;
                G.state.started = true;
                G.audio.initAudio();
                G.ui.showGameHUD(true, info.room);
                G.audio.playHarvestFanfare();
                G.ui.showToast(`🌐 Вы в комнате ${info.room}! Сражайтесь с боссами сообща!`);
            },
            (errMsg) => {
                btn.disabled = false;
                G.ui.setNetStatus('');
                btn.innerHTML = '<span>🌐</span> <span>ИГРАТЬ ПО СЕТИ</span>';
                G.ui.setNetError(errMsg);
            },
            (statusMsg) => G.ui.setNetStatus(statusMsg)
        );
    }

    function copyInviteLink() {
        const url = new URL(window.location.href);
        url.searchParams.set('room', G.state.roomCode);
        const link = url.toString();

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link)
                .then(() => G.ui.showToast('🔗 Ссылка скопирована! Отправь её друзьям'))
                .catch(() => G.ui.showToast(`Код комнаты: ${G.state.roomCode}`));
        } else {
            G.ui.showToast(`Код комнаты: ${G.state.roomCode}`);
        }
    }

    function bindUIEvents() {
        document.getElementById('inputNickname').value = `Пчёлка-${Math.floor(10 + Math.random() * 89)}`;

        const params = new URLSearchParams(window.location.search);
        const roomFromUrl = params.get('room');
        if (roomFromUrl) {
            document.getElementById('inputRoom').value = G.network.sanitizeRoomCode(roomFromUrl);
        }

        // Автоматическая адаптация под мобильные устройства
        G.ui.setMobileMode(G.isMobileDevice());
        window.addEventListener('orientationchange', () => {
            setTimeout(() => G.ui.setMobileMode(G.isMobileDevice()), 200);
        });

        document.getElementById('btnStartSolo').addEventListener('click', startSolo);
        document.getElementById('btnJoinFirebase').addEventListener('click', startFirebaseMultiplayer);
        document.getElementById('copyInviteBtn').addEventListener('click', copyInviteLink);
        document.getElementById('resetSaveBtn').addEventListener('click', () => {
            if (G.state.multiplayer) {
                G.ui.showToast('Сброс доступен только в одиночной игре');
                return;
            }
            G.player.resetSoloProgress();
        });
        document.getElementById('shopBtn').addEventListener('click', () => G.ui.toggleShopModal());
        document.getElementById('closeShopBtn').addEventListener('click', () => G.ui.toggleShopModal());
        document.getElementById('okShopBtn').addEventListener('click', () => G.ui.toggleShopModal());
        document.getElementById('mobileToggleBtn').addEventListener('click', () => G.ui.toggleMobileMode());
        document.getElementById('soundBtn').addEventListener('click', () => G.audio.toggleSound());
        document.getElementById('autoCamBtn').addEventListener('click', () => G.player.toggleAutoCamera());
        document.getElementById('helpBtn').addEventListener('click', () => G.ui.toggleHelpModal());
        document.getElementById('closeHelpBtn').addEventListener('click', () => G.ui.toggleHelpModal());
        document.getElementById('okHelpBtn').addEventListener('click', () => G.ui.toggleHelpModal());
    }

    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();

        G.player.updatePlayerAndCamera(dt, elapsed);
        G.hornets.updateHornets(dt, elapsed);
        G.bosses.updateBosses(dt, elapsed);
        G.events.updateEvents(dt, elapsed);
        G.network.updateNetwork(dt, elapsed);
        G.world.updateWorld(dt, elapsed);

        if (G.state.started) {
            G.ui.updateHUD();
        }

        G.world.renderer.render(G.world.scene, G.world.camera);
    }

    window.addEventListener('load', () => {
        G.world.initWorld();
        G.player.initPlayer();
        G.hornets.syncSoloCount(1);
        bindUIEvents();
        G.ui.updateHUD();
        animate();
    });
})(window.BeeGame);
