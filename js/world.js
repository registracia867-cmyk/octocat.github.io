window.BeeGame = window.BeeGame || {};

(function (G) {
    const world = {
        renderer: null,
        scene: null,
        camera: null,
        sunLight: null,
        hemiLight: null,
        skyMat: null,
        sunGlow: null,
        hiveGroup: new THREE.Group(),
        hiveTierGroup: new THREE.Group(),
        honeycombCells: [],
        hiveBeaconMesh: null,
        safeRingMesh: null,
        flowers: [],
        clouds: [],
        npcBees: [],
        helperBees: [],
        particles: [],
        dustPoints: null,
        currentHiveTiers: 0
    };

    const particleGeo = new THREE.SphereGeometry(0.085, 6, 6);

    function spawnParticle(pos, vel, colorHex, life = 0.9, scale = 1) {
        const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 1
        });
        const m = new THREE.Mesh(particleGeo, mat);
        m.position.copy(pos);
        m.scale.setScalar(scale);
        world.scene.add(m);
        world.particles.push({ mesh: m, vel: vel.clone(), life, maxLife: life });
    }

    function initWorld() {
        const canvas = document.getElementById('gameCanvas');
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.outputEncoding = THREE.sRGBEncoding;

        const scene = new THREE.Scene();
        // Мягкий атмосферный туман, скрывающий дальний край гор на расстоянии ~380
        scene.fog = new THREE.FogExp2(0xFFE4B5, 0.0042);

        const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 560);

        world.renderer = renderer;
        world.scene = scene;
        world.camera = camera;

        buildSkyDome();
        buildLights();
        buildEndlessTerrain();
        buildGrass();
        buildTrees();
        buildDistantForest();
        buildClouds();
        buildHiveAndHoneycombs();
        spawnFlowers(48);
        spawnNpcBees();
        buildDust();

        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    function buildSkyDome() {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 256;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0.0, '#1E6091');
        grad.addColorStop(0.35, '#52A5D8');
        grad.addColorStop(0.62, '#FBD38D');
        grad.addColorStop(0.82, '#F6AD55');
        grad.addColorStop(1.0, '#ED8936');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 256);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;

        world.skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, color: 0xFFFFFF });
        const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 24), world.skyMat);
        world.scene.add(sky);

        world.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: G.textures.createGlowSpriteTexture('rgba(255,255,240,1)', 'rgba(255,210,110,0.65)'),
            transparent: true,
            blending: THREE.AdditiveBlending,
            fog: false
        }));
        world.sunGlow.position.set(160, 120, -210);
        world.sunGlow.scale.set(110, 110, 1);
        world.scene.add(world.sunGlow);
    }

    function buildLights() {
        world.hemiLight = new THREE.HemisphereLight(0xFFF5D6, 0x3A6B35, 0.85);
        world.scene.add(world.hemiLight);

        const sunLight = new THREE.DirectionalLight(0xFFE5A8, 1.45);
        sunLight.position.set(55, 65, -65);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.camera.near = 5;
        sunLight.shadow.camera.far = 200;
        const d = 68;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
        sunLight.shadow.bias = -0.0005;
        world.sunLight = sunLight;
        world.scene.add(sunLight);

        const rimLight = new THREE.DirectionalLight(0x90CDF4, 0.35);
        rimLight.position.set(-40, 25, 45);
        world.scene.add(rimLight);
    }

    // Бескрайний ландшафт: детальный луг + холмы и горные хребты до самого горизонта (840x840)
    function buildEndlessTerrain() {
        // 1. Внутренний детальный луг (160x160)
        const innerGeo = new THREE.PlaneGeometry(160, 160, 96, 96);
        innerGeo.rotateX(-Math.PI / 2);
        applyTerrainGeometry(innerGeo, true);

        const innerMesh = new THREE.Mesh(innerGeo, new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.92,
            metalness: 0.02
        }));
        innerMesh.receiveShadow = true;
        world.scene.add(innerMesh);

        // 2. Дальний ландшафт — холмы и горы до горизонта (радиус до 430)
        const outerGeo = new THREE.RingGeometry(74, 440, 96, 36);
        outerGeo.rotateX(-Math.PI / 2);
        applyTerrainGeometry(outerGeo, false);

        const outerMesh = new THREE.Mesh(outerGeo, new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.96,
            metalness: 0.0
        }));
        world.scene.add(outerMesh);
    }

    function applyTerrainGeometry(geo, isInner) {
        const pos = geo.attributes.position;
        const colors = [];
        const cLow = new THREE.Color(0x3B7A28);
        const cMid = new THREE.Color(0x5DA632);
        const cHigh = new THREE.Color(0x88C43F);
        const cPath = new THREE.Color(0x8E7347);
        const cHill = new THREE.Color(0x4A8239);
        const cMountain = new THREE.Color(0x6B7D6A);
        const cPeak = new THREE.Color(0xC8B89A);

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            let y = G.getTerrainHeight(x, z);
            if (!isInner) y -= 0.15; // избегаем z-fighting на стыке
            pos.setY(i, y);

            const dist = Math.hypot(x, z);
            let col = cMid.clone();

            if (dist < 75) {
                if (y > 0.8) col.lerp(cHigh, Math.min(1, (y - 0.8) / 2.2));
                else if (y < -0.3) col.lerp(cLow, Math.min(1, (-y - 0.3) / 1.8));
                if (dist < 7.5) col.lerp(cPath, (1 - dist / 7.5) * 0.55);
            } else {
                const hillT = Math.min(1, (dist - 75) / 140);
                col.lerp(cHill, hillT * 0.75);
                if (y > 10) col.lerp(cMountain, Math.min(1, (y - 10) / 18));
                if (y > 26) col.lerp(cPeak, Math.min(0.7, (y - 26) / 18));
            }

            const noise = (Math.sin(x * 0.65) * Math.cos(z * 0.65)) * 0.035;
            col.offsetHSL(0, 0, noise);
            colors.push(col.r, col.g, col.b);
        }

        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();
    }

    function buildGrass() {
        const count = 950;
        const bladeGeo = new THREE.ConeGeometry(0.11, 0.75, 4);
        bladeGeo.translate(0, 0.37, 0);
        const inst = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({
            color: 0x6AB836,
            roughness: 0.85
        }), count);
        inst.receiveShadow = true;

        const dummy = new THREE.Object3D();
        const color = new THREE.Color();
        for (let i = 0; i < count; i++) {
            const r = 7 + Math.random() * 62;
            const a = Math.random() * Math.PI * 2;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;
            const y = G.getTerrainHeight(x, z);

            dummy.position.set(x, y - 0.05, z);
            dummy.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.3);
            const s = 0.7 + Math.random() * 1.1;
            dummy.scale.set(s, s * (0.8 + Math.random() * 0.7), s);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);

            color.setHSL(0.24 + (Math.random() - 0.5) * 0.06, 0.58, 0.38 + Math.random() * 0.16);
            inst.setColorAt(i, color);
        }
        world.scene.add(inst);
    }

    function buildTrees() {
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6B4423, roughness: 0.9 });
        const leafMats = [
            new THREE.MeshStandardMaterial({ color: 0x2F7D32, roughness: 0.8 }),
            new THREE.MeshStandardMaterial({ color: 0x43A047, roughness: 0.8 }),
            new THREE.MeshStandardMaterial({ color: 0x558B2F, roughness: 0.8 })
        ];

        for (let i = 0; i < 42; i++) {
            const angle = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
            const radius = 58 + Math.random() * 26;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            const y = G.getTerrainHeight(x, z);

            const tree = new THREE.Group();
            tree.position.set(x, y, z);

            const h = 4.8 + Math.random() * 4.5;
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, h, 7), trunkMat);
            trunk.position.y = h / 2;
            trunk.castShadow = true;
            trunk.receiveShadow = true;
            tree.add(trunk);

            const lm = leafMats[i % leafMats.length];
            for (let j = 0; j < 4; j++) {
                const cr = 1.8 + Math.random() * 1.6;
                const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), lm);
                crown.position.set(
                    (Math.random() - 0.5) * 1.8,
                    h + (Math.random() - 0.2) * 1.8,
                    (Math.random() - 0.5) * 1.8
                );
                crown.castShadow = true;
                tree.add(crown);
            }
            world.scene.add(tree);
        }
    }

    // Дальний лес на холмах (320 инстансированных елей/деревьев до радиуса 230 — без потери FPS)
    function buildDistantForest() {
        const count = 320;
        const coneGeo = new THREE.ConeGeometry(2.6, 10.5, 6);
        coneGeo.translate(0, 5.2, 0);
        const mat = new THREE.MeshStandardMaterial({ color: 0x356E2C, roughness: 0.95 });
        const inst = new THREE.InstancedMesh(coneGeo, mat, count);

        const dummy = new THREE.Object3D();
        const col = new THREE.Color();
        for (let i = 0; i < count; i++) {
            const r = 88 + Math.random() * 145;
            const a = Math.random() * Math.PI * 2;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;
            const y = G.getTerrainHeight(x, z);

            dummy.position.set(x, y - 0.5, z);
            const s = 0.8 + Math.random() * 1.3;
            dummy.scale.set(s, s * (0.9 + Math.random() * 0.5), s);
            dummy.rotation.y = Math.random() * Math.PI * 2;
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);

            col.setHSL(0.27 + (Math.random() - 0.5) * 0.05, 0.42, 0.26 + Math.random() * 0.1);
            inst.setColorAt(i, col);
        }
        world.scene.add(inst);
    }

    function buildClouds() {
        const cloudMat = new THREE.MeshStandardMaterial({
            color: 0xFFF8EB,
            roughness: 1,
            emissive: 0xFFE8C2,
            emissiveIntensity: 0.22
        });
        for (let i = 0; i < 20; i++) {
            const g = new THREE.Group();
            const puffs = 3 + Math.floor(Math.random() * 3);
            for (let p = 0; p < puffs; p++) {
                const r = 4.0 + Math.random() * 4.5;
                const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), cloudMat);
                m.position.set((p - puffs / 2) * 4.2, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.5);
                m.scale.set(1.3, 0.72, 1.0);
                g.add(m);
            }
            g.position.set((Math.random() - 0.5) * 360, 42 + Math.random() * 24, (Math.random() - 0.5) * 360);
            world.scene.add(g);
            world.clouds.push({ mesh: g, speed: 0.45 + Math.random() * 0.55 });
        }
    }

    function buildHiveAndHoneycombs() {
        const woodMat = new THREE.MeshStandardMaterial({ map: G.textures.createWoodTexture(), roughness: 0.78 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x5C3317, roughness: 0.7 });
        const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xD97706, roughness: 0.45, metalness: 0.15 });

        const stand = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.3, 12), woodMat);
        stand.position.y = 0.65;
        stand.castShadow = true;
        stand.receiveShadow = true;
        world.hiveGroup.add(stand);

        const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.2, 3.8), woodMat);
        body.position.y = 3.4;
        body.castShadow = true;
        body.receiveShadow = true;
        world.hiveGroup.add(body);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.9, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 6.35;
        roof.castShadow = true;
        world.hiveGroup.add(roof);

        world.hiveGroup.add(world.hiveTierGroup);

        const hiveGlowLight = new THREE.PointLight(0xFFB703, 1.8, 18);
        hiveGlowLight.position.set(0, 3.8, 3.2);
        world.hiveGroup.add(hiveGlowLight);

        const combFrame = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.7, 0.35), goldRimMat);
        combFrame.position.set(0, 3.45, 1.92);
        world.hiveGroup.add(combFrame);

        const combBack = new THREE.Mesh(
            new THREE.BoxGeometry(3.85, 3.45, 0.2),
            new THREE.MeshStandardMaterial({ color: 0x3B230B, roughness: 0.9 })
        );
        combBack.position.set(0, 3.45, 2.02);
        world.hiveGroup.add(combBack);

        const hexR = 0.36;
        const hexCoords = [];
        for (let q = -2; q <= 2; q++) {
            for (let r = -2; r <= 2; r++) {
                if (Math.abs(q + r) <= 2) {
                    const cx = hexR * 1.82 * (q + r * 0.5);
                    const cy = hexR * 1.58 * r;
                    hexCoords.push({ x: cx, y: cy, dist: Math.hypot(cx, cy) });
                }
            }
        }
        hexCoords.sort((a, b) => a.dist - b.dist);

        const cellWallMat = new THREE.MeshStandardMaterial({ color: 0xEAB308, roughness: 0.45, metalness: 0.1 });

        hexCoords.forEach((coord, idx) => {
            const cellGroup = new THREE.Group();
            cellGroup.position.set(coord.x, 3.45 + coord.y, 2.15);

            const outerHex = new THREE.Mesh(
                new THREE.CylinderGeometry(hexR * 0.95, hexR * 0.95, 0.28, 6, 1, true),
                cellWallMat
            );
            outerHex.rotation.x = Math.PI / 2;
            cellGroup.add(outerHex);

            const honeyMat = new THREE.MeshStandardMaterial({
                color: 0xFF9F1C,
                emissive: 0xD97706,
                emissiveIntensity: 0.35,
                roughness: 0.12,
                metalness: 0.15
            });
            const honeyFill = new THREE.Mesh(
                new THREE.CylinderGeometry(hexR * 0.82, hexR * 0.82, 0.26, 6),
                honeyMat
            );
            honeyFill.rotation.x = Math.PI / 2;
            honeyFill.scale.set(1, 0.01, 1);
            honeyFill.visible = false;
            cellGroup.add(honeyFill);

            world.hiveGroup.add(cellGroup);
            world.honeycombCells.push({
                index: idx,
                group: cellGroup,
                honeyMesh: honeyFill,
                honeyMat,
                fill: 0,
                completed: false,
                worldPos: new THREE.Vector3(coord.x, 3.45 + coord.y, 2.25)
            });
        });

        const porch = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 1.2), woodMat);
        porch.position.set(0, 1.55, 2.4);
        porch.castShadow = true;
        porch.receiveShadow = true;
        world.hiveGroup.add(porch);

        const beaconMat = new THREE.MeshBasicMaterial({
            color: 0xFCD34D,
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        world.hiveBeaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.8, 30, 16, 1, true), beaconMat);
        world.hiveBeaconMesh.position.set(0, 19, 0);
        world.hiveGroup.add(world.hiveBeaconMesh);

        const safeRingGeo = new THREE.RingGeometry(G.CONFIG.HIVE_SAFE_RADIUS - 0.25, G.CONFIG.HIVE_SAFE_RADIUS, 48);
        safeRingGeo.rotateX(-Math.PI / 2);
        const safeRingMat = new THREE.MeshBasicMaterial({
            color: 0x34D399,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        world.safeRingMesh = new THREE.Mesh(safeRingGeo, safeRingMat);
        world.safeRingMesh.position.y = 0.08;
        world.hiveGroup.add(world.safeRingMesh);

        world.scene.add(world.hiveGroup);
    }

    // Визуальный рост улья с каждой пройденной рамкой (золотые короны-надстройки)
    function syncHiveTiers(level) {
        const targetTiers = Math.min(8, Math.max(0, level - 1));
        while (world.currentHiveTiers < targetTiers) {
            const tierIdx = world.currentHiveTiers;
            const goldMat = new THREE.MeshStandardMaterial({
                color: 0xFBBF24,
                emissive: 0xB45309,
                emissiveIntensity: 0.35,
                metalness: 0.4,
                roughness: 0.25
            });
            const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1 - tierIdx * 0.08, 0.14, 8, 6), goldMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 7.4 + tierIdx * 0.45;
            world.hiveTierGroup.add(ring);
            world.currentHiveTiers++;
        }
    }

    function setCellFill(index, fill) {
        const cell = world.honeycombCells[index];
        if (!cell) return;
        cell.fill = Math.max(0, Math.min(1, fill));
        if (cell.fill > 0.005) {
            cell.honeyMesh.visible = true;
            cell.honeyMesh.scale.set(1, Math.max(0.05, cell.fill), 1);
            cell.honeyMesh.position.z = (cell.fill - 0.5) * 0.14;
        } else {
            cell.honeyMesh.visible = false;
            cell.honeyMesh.scale.set(1, 0.01, 1);
        }
        cell.completed = cell.fill >= 0.999;
        cell.honeyMat.emissiveIntensity = cell.completed ? 0.75 : 0.35;
    }

    function resetHoneycombs() {
        world.honeycombCells.forEach((_, idx) => setCellFill(idx, 0));
        world.flowers.forEach(f => { f.nectar = f.maxNectar; });
    }

    function spawnFlowers(count = 48) {
        const glowSpriteTex = G.textures.createGlowSpriteTexture('rgba(255,240,140,0.95)', 'rgba(255,190,30,0.45)');
        const stemMat = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.85 });

        const flowerPalettes = [
            { petal: 0xFACC15, center: 0x451A03, count: 10, scale: 1.25 },
            { petal: 0xF472B6, center: 0xFDE047, count: 7, scale: 1.05 },
            { petal: 0xA78BFA, center: 0xFBBF24, count: 8, scale: 1.1 },
            { petal: 0xFB7185, center: 0x1F140E, count: 6, scale: 1.15 },
            { petal: 0x60A5FA, center: 0xFEF08A, count: 9, scale: 1.0 }
        ];

        let seed = 1337;
        function rand() {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        }

        for (let i = 0; i < count; i++) {
            const r = 10 + rand() * 46;
            const a = rand() * Math.PI * 2;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;
            const y = G.getTerrainHeight(x, z);

            const isGolden = i < 6;
            const pal = flowerPalettes[i % flowerPalettes.length];
            const flowerGroup = new THREE.Group();
            flowerGroup.position.set(x, y, z);

            const stemH = (1.2 + rand() * 1.1) * pal.scale;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, stemH, 6), stemMat);
            stem.position.y = stemH / 2;
            stem.castShadow = true;
            flowerGroup.add(stem);

            [-1, 1].forEach(side => {
                const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), stemMat);
                leaf.scale.set(1.5, 0.2, 0.7);
                leaf.position.set(side * 0.25, stemH * 0.45, 0);
                leaf.rotation.z = side * 0.45;
                flowerGroup.add(leaf);
            });

            const head = new THREE.Group();
            head.position.y = stemH;

            const center = new THREE.Mesh(
                new THREE.SphereGeometry(0.32 * pal.scale, 12, 10),
                new THREE.MeshStandardMaterial({
                    color: isGolden ? 0xFFFBEB : pal.center,
                    emissive: isGolden ? 0xF59E0B : 0xB45309,
                    emissiveIntensity: isGolden ? 0.9 : 0.25,
                    roughness: 0.4
                })
            );
            center.scale.set(1, 0.55, 1);
            head.add(center);

            const petalMat = new THREE.MeshStandardMaterial({
                color: isGolden ? 0xFDE047 : pal.petal,
                emissive: isGolden ? 0xF59E0B : pal.petal,
                emissiveIntensity: isGolden ? 0.45 : 0.08,
                roughness: 0.35
            });

            for (let p = 0; p < pal.count; p++) {
                const pa = (p / pal.count) * Math.PI * 2;
                const petal = new THREE.Mesh(new THREE.SphereGeometry(0.26 * pal.scale, 10, 8), petalMat);
                petal.scale.set(1.5, 0.22, 0.72);
                petal.position.set(Math.cos(pa) * 0.48 * pal.scale, 0.04, Math.sin(pa) * 0.48 * pal.scale);
                petal.rotation.y = -pa;
                petal.rotation.z = 0.2;
                petal.castShadow = true;
                head.add(petal);
            }

            const aura = new THREE.Sprite(new THREE.SpriteMaterial({
                map: glowSpriteTex,
                transparent: true,
                opacity: isGolden ? 0.95 : 0.65,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            }));
            aura.position.y = 0.35;
            aura.scale.set(isGolden ? 2.5 : 1.7, isGolden ? 2.5 : 1.7, 1);
            head.add(aura);

            flowerGroup.add(head);
            world.scene.add(flowerGroup);

            world.flowers.push({
                group: flowerGroup,
                head,
                aura,
                worldPos: new THREE.Vector3(x, y + stemH + 0.3, z),
                nectar: isGolden ? 65 : 35,
                maxNectar: isGolden ? 65 : 35,
                isGolden,
                swayPhase: rand() * Math.PI * 2
            });
        }
    }

    function spawnNpcBees() {
        const matBody = new THREE.MeshStandardMaterial({ color: 0xFBBF24, roughness: 0.5 });
        const matWing = new THREE.MeshBasicMaterial({ color: 0xE0F2FE, transparent: true, opacity: 0.65 });
        for (let i = 0; i < 6; i++) {
            const g = new THREE.Group();
            const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), matBody);
            b.scale.set(0.85, 0.85, 1.3);
            g.add(b);
            const w = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 0.2), matWing);
            w.position.y = 0.18;
            g.add(w);
            world.scene.add(g);
            world.npcBees.push({
                group: g,
                wing: w,
                radius: 4.5 + Math.random() * 5,
                speed: 0.4 + Math.random() * 0.5,
                angle: Math.random() * Math.PI * 2,
                height: 2.8 + Math.random() * 3.5
            });
        }
    }

    // Купленные пчёлы-помощники (реально приносят нектар в улей!)
    function syncHelperBees(count) {
        const matBody = new THREE.MeshStandardMaterial({
            color: 0x34D399,
            emissive: 0x059669,
            emissiveIntensity: 0.35,
            roughness: 0.4
        });
        const matWing = new THREE.MeshBasicMaterial({ color: 0xE0F2FE, transparent: true, opacity: 0.7 });

        while (world.helperBees.length < count) {
            const g = new THREE.Group();
            const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), matBody);
            b.scale.set(0.85, 0.85, 1.35);
            g.add(b);
            const w = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.22), matWing);
            w.position.y = 0.2;
            g.add(w);
            g.position.set(0, 4, 4);
            world.scene.add(g);

            world.helperBees.push({
                group: g,
                wing: w,
                targetFlower: world.flowers[Math.floor(Math.random() * world.flowers.length)],
                returning: false,
                carry: 0
            });
        }
    }

    function buildDust() {
        const dustCount = 300;
        const dustGeo = new THREE.BufferGeometry();
        const dustPositions = new Float32Array(dustCount * 3);
        for (let i = 0; i < dustCount; i++) {
            dustPositions[i * 3] = (Math.random() - 0.5) * 130;
            dustPositions[i * 3 + 1] = 1 + Math.random() * 18;
            dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 130;
        }
        dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
        world.dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({
            color: 0xFFF3B0,
            size: 0.26,
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        world.scene.add(world.dustPoints);
    }

    // Плавная смена времени суток (Золотой час -> Закат -> Лунная ночь -> Рассвет)
    const fogDay = new THREE.Color(0xFFE4B5);
    const fogSunset = new THREE.Color(0xF6AD55);
    const fogNight = new THREE.Color(0x1E293B);
    const skyDay = new THREE.Color(0xFFFFFF);
    const skyNight = new THREE.Color(0x3B4B75);

    function updateDayCycle(dt) {
        // Полный цикл = ~4 минуты
        G.state.dayTime = (G.state.dayTime + dt / 240) % 1;
        const t = G.state.dayTime;
        // sunPhase: 1 днём, 0 ночью
        const sunPhase = Math.sin(t * Math.PI * 2) * 0.5 + 0.5;
        const isGolden = Math.abs(sunPhase - 0.5) < 0.25;

        const targetFog = fogNight.clone().lerp(isGolden ? fogSunset : fogDay, sunPhase);
        world.scene.fog.color.lerp(targetFog, dt * 1.5);

        if (world.skyMat) {
            world.skyMat.color.lerp(skyNight.clone().lerp(skyDay, Math.pow(sunPhase, 0.7)), dt * 1.5);
        }
        if (world.sunLight) {
            world.sunLight.intensity = 0.45 + sunPhase * 1.1;
            const angle = t * Math.PI * 2;
            world.sunLight.position.set(Math.cos(angle) * 80, 25 + sunPhase * 55, Math.sin(angle) * 80);
            if (world.sunGlow) {
                world.sunGlow.position.copy(world.sunLight.position).multiplyScalar(2.6);
                world.sunGlow.material.opacity = 0.2 + sunPhase * 0.8;
            }
        }
        if (world.hemiLight) {
            world.hemiLight.intensity = 0.45 + sunPhase * 0.45;
        }
    }

    function updateWorld(dt, elapsed) {
        updateDayCycle(dt);

        const isGoldRain = G.state.activeEvent && G.state.activeEvent.type === 'golden_rain';

        for (const f of world.flowers) {
            f.group.rotation.z = Math.sin(elapsed * 1.6 + f.swayPhase) * 0.06;
            f.group.rotation.x = Math.cos(elapsed * 1.3 + f.swayPhase) * 0.04;
            const regen = isGoldRain ? 6.5 : 2.4;
            if (f.nectar < f.maxNectar) {
                f.nectar = Math.min(f.maxNectar, f.nectar + regen * dt);
            }
            const ratio = f.nectar / f.maxNectar;
            f.aura.material.opacity = ratio * ((f.isGolden || isGoldRain) ? 0.98 : 0.65);
            const s = ((f.isGolden || isGoldRain) ? 2.5 : 1.7) * (0.4 + ratio * 0.6);
            f.aura.scale.set(s, s, 1);
        }

        for (const c of world.clouds) {
            c.mesh.position.x += c.speed * dt;
            if (c.mesh.position.x > 190) c.mesh.position.x = -190;
        }

        const boss = G.bosses ? G.bosses.getActive() : null;

        // КОГДА НА ЛУГУ СУПЕР-БОСС — ВСЕ ПЧЁЛЫ УЛЬЯ ЛЕТЯТ В БОЙ СООБЩА!
        for (let idx = 0; idx < world.npcBees.length; idx++) {
            const nb = world.npcBees[idx];
            nb.angle += nb.speed * (boss ? 2.4 : 1.0) * dt;
            nb.wing.rotation.z = Math.sin(elapsed * 48 + nb.angle) * 0.65;

            if (boss && G.state.started) {
                const orbitR = 6.5 + (idx % 3) * 1.6;
                const tx = boss.pos.x + Math.cos(nb.angle) * orbitR;
                const tz = boss.pos.z + Math.sin(nb.angle) * orbitR;
                const ty = boss.pos.y + boss.aimOffsetY + 1.5 + Math.sin(elapsed * 4 + idx) * 1.2;
                nb.group.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 4.5));
                nb.group.rotation.y = Math.atan2(boss.pos.x - nb.group.position.x, boss.pos.z - nb.group.position.z);

                nb.shootTimer = (nb.shootTimer || 1.2) - dt;
                if (nb.shootTimer <= 0) {
                    nb.shootTimer = 1.4 + Math.random() * 0.9;
                    const aim = boss.pos.clone().add(new THREE.Vector3(0, boss.aimOffsetY, 0));
                    const dir = aim.sub(nb.group.position).normalize();
                    G.bosses.spawnBeeStinger(nb.group.position.clone(), dir, 5, false, true);
                }
            } else {
                nb.group.position.lerp(new THREE.Vector3(
                    Math.cos(nb.angle) * nb.radius,
                    nb.height + Math.sin(elapsed * 3 + nb.angle) * 0.5,
                    Math.sin(nb.angle) * nb.radius
                ), Math.min(1, dt * 4));
                nb.group.rotation.y = -nb.angle;
            }
        }

        // Пчёлы-помощники: либо собирают мёд, либо атакуют Супер-Босса вместе с роем!
        const hivePos = G.CONFIG.HIVE_DEPOSIT_POS;
        for (let idx = 0; idx < world.helperBees.length; idx++) {
            const hb = world.helperBees[idx];
            hb.wing.rotation.z = Math.sin(elapsed * 52) * 0.68;

            if (boss && G.state.started) {
                const ang = elapsed * 2.2 + idx * 1.1;
                const tx = boss.pos.x + Math.cos(ang) * 7.8;
                const tz = boss.pos.z + Math.sin(ang) * 7.8;
                const ty = boss.pos.y + boss.aimOffsetY + 2.2 + Math.cos(elapsed * 3.5 + idx) * 1.1;
                hb.group.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 5));
                hb.group.rotation.y = Math.atan2(boss.pos.x - hb.group.position.x, boss.pos.z - hb.group.position.z);

                hb.shootTimer = (hb.shootTimer || 0.9) - dt;
                if (hb.shootTimer <= 0) {
                    hb.shootTimer = 1.0 + Math.random() * 0.5;
                    const aim = boss.pos.clone().add(new THREE.Vector3(0, boss.aimOffsetY, 0));
                    const dir = aim.sub(hb.group.position).normalize();
                    G.bosses.spawnBeeStinger(hb.group.position.clone(), dir, 9, false, true);
                }
            } else {
                const dest = hb.returning ? hivePos : hb.targetFlower.worldPos;
                const dir = dest.clone().sub(hb.group.position);
                const dist = dir.length();
                if (dist < 1.2) {
                    if (hb.returning) {
                        hb.returning = false;
                        if (G.state.started) {
                            G.player.depositHelperNectar(10);
                        }
                        hb.targetFlower = world.flowers[Math.floor(Math.random() * world.flowers.length)];
                    } else {
                        hb.returning = true;
                    }
                } else {
                    dir.normalize();
                    hb.group.position.addScaledVector(dir, 11.5 * dt);
                    hb.group.rotation.y = Math.atan2(dir.x, dir.z);
                }
            }
        }

        for (let i = world.particles.length - 1; i >= 0; i--) {
            const p = world.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                world.scene.remove(p.mesh);
                p.mesh.material.dispose();
                world.particles.splice(i, 1);
            } else {
                p.mesh.position.addScaledVector(p.vel, dt);
                p.mesh.material.opacity = p.life / p.maxLife;
                p.mesh.scale.setScalar((p.life / p.maxLife) * 1.1);
            }
        }

        if (world.dustPoints) world.dustPoints.rotation.y = elapsed * 0.015;
        if (world.safeRingMesh) {
            world.safeRingMesh.material.opacity = G.state.isChased
                ? 0.45 + Math.sin(elapsed * 8) * 0.2
                : 0.16;
        }
    }

    world.initWorld = initWorld;
    world.spawnParticle = spawnParticle;
    world.setCellFill = setCellFill;
    world.resetHoneycombs = resetHoneycombs;
    world.syncHiveTiers = syncHiveTiers;
    world.syncHelperBees = syncHelperBees;
    world.updateWorld = updateWorld;

    G.world = world;
})(window.BeeGame);
