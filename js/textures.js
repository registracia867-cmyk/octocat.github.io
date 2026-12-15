window.BeeGame = window.BeeGame || {};

(function (G) {
    function createBeeStripeTexture(baseColor = '#FBBF24') {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, 256, 256);

        const stripes = [38, 108, 178];
        stripes.forEach(y => {
            const grad = ctx.createLinearGradient(0, y - 6, 0, y + 34);
            grad.addColorStop(0, '#92400E');
            grad.addColorStop(0.2, '#1A140E');
            grad.addColorStop(0.8, '#140F0A');
            grad.addColorStop(1, '#92400E');
            ctx.fillStyle = grad;
            ctx.fillRect(0, y, 256, 30);
        });

        for (let i = 0; i < 1600; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,245,200,0.08)' : 'rgba(0,0,0,0.08)';
            ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createHornetStripeTexture(isBoss = false) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = isBoss ? '#1A050A' : '#140B09';
        ctx.fillRect(0, 0, 256, 256);

        const bands = [45, 115, 185];
        bands.forEach(y => {
            const grad = ctx.createLinearGradient(0, y, 0, y + 28);
            if (isBoss) {
                grad.addColorStop(0, '#9333EA');
                grad.addColorStop(0.5, '#EF4444');
                grad.addColorStop(1, '#7E22CE');
            } else {
                grad.addColorStop(0, '#EF4444');
                grad.addColorStop(0.5, '#F97316');
                grad.addColorStop(1, '#DC2626');
            }
            ctx.fillStyle = grad;
            ctx.fillRect(0, y, 256, 24);
        });

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createWoodTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#8B5A2B';
        ctx.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 3) {
            ctx.fillStyle = `rgba(50, 25, 8, ${0.06 + Math.random() * 0.14})`;
            ctx.fillRect(0, y, 256, 2);
        }
        ctx.strokeStyle = 'rgba(30, 14, 4, 0.45)';
        ctx.lineWidth = 3;
        for (let y = 64; y < 256; y += 64) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(256, y);
            ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createGlowSpriteTexture(innerColor, outerColor) {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        grad.addColorStop(0, innerColor);
        grad.addColorStop(0.4, outerColor);
        grad.addColorStop(1, 'rgba(255, 200, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
    }

    function createNameTagSprite(name, accentColor = '#FBBF24') {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 64;
        const ctx = c.getContext('2d');

        ctx.fillStyle = 'rgba(20, 14, 10, 0.78)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(12, 10, 232, 44, 16);
        else ctx.rect(12, 10, 232, 44);
        ctx.fill();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#FEF3C7';
        ctx.font = 'bold 24px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name.slice(0, 14), 128, 33);

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(2.4, 0.6, 1);
        return sprite;
    }

    function createAlertSprite() {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(64, 64, 48, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 72px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 64, 68);

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
        sprite.scale.set(1.1, 1.1, 1);
        return sprite;
    }

    G.textures = {
        createBeeStripeTexture,
        createHornetStripeTexture,
        createWoodTexture,
        createGlowSpriteTexture,
        createNameTagSprite,
        createAlertSprite
    };
})(window.BeeGame);
