window.BeeGame = window.BeeGame || {};

(function (G) {
    let soundEnabled = true;
    let audioReady = false;
    let chimeSynth = null;
    let honeySynth = null;
    let dangerSynth = null;

    const nectarNotes = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'];
    let lastNectarSoundTime = 0;
    let lastAlertTime = 0;
    let lastShootTime = 0;

    function initAudio() {
        if (audioReady || !soundEnabled || typeof Tone === 'undefined') return;
        try {
            Tone.start();
            chimeSynth = new Tone.Synth({
                oscillator: { type: 'sine' },
                envelope: { attack: 0.01, decay: 0.14, sustain: 0.02, release: 0.25 }
            }).toDestination();
            chimeSynth.volume.value = -13;

            honeySynth = new Tone.PolySynth(Tone.Synth, {
                oscillator: { type: 'triangle' },
                envelope: { attack: 0.02, decay: 0.2, sustain: 0.1, release: 0.35 }
            }).toDestination();
            honeySynth.volume.value = -11;

            dangerSynth = new Tone.Synth({
                oscillator: { type: 'sawtooth' },
                envelope: { attack: 0.01, decay: 0.18, sustain: 0.05, release: 0.2 }
            }).toDestination();
            dangerSynth.volume.value = -16;

            audioReady = true;
        } catch (e) {
            console.warn('Audio init skipped:', e);
        }
    }

    function playNectarTick(fillRatio) {
        if (!soundEnabled || !audioReady) return;
        const now = performance.now();
        if (now - lastNectarSoundTime < 140) return;
        lastNectarSoundTime = now;
        try {
            const idx = Math.min(nectarNotes.length - 1, Math.floor(fillRatio * nectarNotes.length));
            chimeSynth.triggerAttackRelease(nectarNotes[idx], '32n');
        } catch (e) {}
    }

    function playHoneyDeposit() {
        if (!soundEnabled || !audioReady) return;
        try {
            honeySynth.triggerAttackRelease(['C5', 'E5', 'G5'], '16n', Tone.now());
        } catch (e) {}
    }

    function playCellComplete() {
        if (!soundEnabled || !audioReady) return;
        try {
            const t = Tone.now();
            chimeSynth.triggerAttackRelease('G5', '16n', t);
            chimeSynth.triggerAttackRelease('C6', '8n', t + 0.08);
        } catch (e) {}
    }

    function playHarvestFanfare() {
        if (!soundEnabled || !audioReady) return;
        try {
            const t = Tone.now();
            honeySynth.triggerAttackRelease(['C5', 'E5', 'G5'], '8n', t);
            honeySynth.triggerAttackRelease(['D5', 'F#5', 'A5'], '8n', t + 0.16);
            honeySynth.triggerAttackRelease(['E5', 'G#5', 'B5', 'E6'], '2n', t + 0.34);
        } catch (e) {}
    }

    function playUpgradeSound() {
        if (!soundEnabled || !audioReady) return;
        try {
            const t = Tone.now();
            chimeSynth.triggerAttackRelease('E5', '16n', t);
            chimeSynth.triggerAttackRelease('A5', '16n', t + 0.07);
            chimeSynth.triggerAttackRelease('E6', '8n', t + 0.14);
        } catch (e) {}
    }

    function playShootSound(empowered) {
        if (!soundEnabled || !audioReady) return;
        const now = performance.now();
        if (now - lastShootTime < 80) return;
        lastShootTime = now;
        try {
            chimeSynth.triggerAttackRelease(empowered ? 'A5' : 'E5', '64n');
        } catch (e) {}
    }

    function playBossHitSound() {
        if (!soundEnabled || !audioReady) return;
        try {
            dangerSynth.triggerAttackRelease('D3', '32n');
        } catch (e) {}
    }

    function playBossRoarSound() {
        if (!soundEnabled || !audioReady) return;
        try {
            const t = Tone.now();
            dangerSynth.triggerAttackRelease('E2', '4n', t);
            dangerSynth.triggerAttackRelease('C2', '2n', t + 0.18);
        } catch (e) {}
    }

    function playBossDefeatSound() {
        if (!soundEnabled || !audioReady) return;
        try {
            const t = Tone.now();
            honeySynth.triggerAttackRelease(['C5', 'E5', 'G5'], '8n', t);
            honeySynth.triggerAttackRelease(['F5', 'A5', 'C6'], '8n', t + 0.14);
            honeySynth.triggerAttackRelease(['G5', 'B5', 'D6'], '8n', t + 0.28);
            honeySynth.triggerAttackRelease(['C5', 'E5', 'G5', 'C6'], '2n', t + 0.44);
        } catch (e) {}
    }

    function playHornetAlert() {
        if (!soundEnabled || !audioReady) return;
        const now = performance.now();
        if (now - lastAlertTime < 1800) return;
        lastAlertTime = now;
        try {
            const t = Tone.now();
            dangerSynth.triggerAttackRelease('A3', '16n', t);
            dangerSynth.triggerAttackRelease('Eb4', '16n', t + 0.12);
        } catch (e) {}
    }

    function playStingSound() {
        if (!soundEnabled || !audioReady) return;
        try {
            const t = Tone.now();
            dangerSynth.triggerAttackRelease('G2', '8n', t);
            dangerSynth.triggerAttackRelease('C2', '4n', t + 0.08);
        } catch (e) {}
    }

    function toggleSound() {
        soundEnabled = !soundEnabled;
        const btn = document.getElementById('soundBtn');
        if (btn) btn.textContent = soundEnabled ? '🔊' : '🔇';
        if (soundEnabled) initAudio();
        if (G.ui) G.ui.showToast(soundEnabled ? '🔊 Звуки луга включены' : '🔇 Звук выключен');
    }

    G.audio = {
        initAudio,
        playNectarTick,
        playHoneyDeposit,
        playCellComplete,
        playHarvestFanfare,
        playUpgradeSound,
        playShootSound,
        playBossHitSound,
        playBossRoarSound,
        playBossDefeatSound,
        playHornetAlert,
        playStingSound,
        toggleSound
    };
})(window.BeeGame);
