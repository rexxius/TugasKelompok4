(function () {
    const landing = document.getElementById("lpLandingScreen");
    const startButton = document.getElementById("lpStartButton");
    const symbolField = document.querySelector(".lp-symbol-field");
    const particleField = document.querySelector(".lp-particles");
    const canvas = document.getElementById("lp-three-canvas");
    const teamMenu = document.getElementById("lpTeamMenu");
    const teamToggle = document.getElementById("lpTeamToggle");
    const mainContainer = document.querySelector(".container");
    const mathSymbols = ["\u2211", "\u03c0", "\u221a", "\u222b", "\u0394", "\u221e", "*", "\u2212", "\u00d7", "\u00f7", "x", "y", "z"];

    if (!landing || !startButton) {
        return;
    }

    function createAppBackground() {
        if (document.querySelector(".app-background")) {
            return;
        }

        const background = document.createElement("div");
        background.className = "app-background";
        background.setAttribute("aria-hidden", "true");
        background.innerHTML = `
            <div class="app-bg-aurora"></div>
            <div class="app-bg-grid"></div>
            <div class="app-bg-lines"></div>
            <div class="app-bg-particles"></div>
            <div class="app-bg-symbols"></div>
        `;
        document.body.prepend(background);

        const appSymbols = background.querySelector(".app-bg-symbols");
        const appParticles = background.querySelector(".app-bg-particles");

        mathSymbols.forEach((symbol, index) => {
            const span = document.createElement("span");
            span.className = "app-bg-symbol";
            span.textContent = symbol;
            span.style.left = `${6 + ((index * 19) % 88)}%`;
            span.style.top = `${8 + ((index * 29) % 84)}%`;
            span.style.fontSize = `${16 + ((index * 5) % 20)}px`;
            span.style.setProperty("--duration", `${12 + (index % 7)}s`);
            span.style.setProperty("--delay", `${index * -0.62}s`);
            span.style.setProperty("--travel-x", `${index % 2 === 0 ? 18 : -18}px`);
            span.style.setProperty("--travel-y", `${index % 3 === 0 ? -28 : 24}px`);
            span.style.setProperty("--rotate-a", `${index * 16}deg`);
            span.style.setProperty("--rotate-b", `${index * 16 + 22}deg`);
            appSymbols.appendChild(span);
        });

        for (let i = 0; i < 28; i += 1) {
            const particle = document.createElement("span");
            particle.className = "app-bg-particle";
            particle.style.left = `${(i * 31) % 100}%`;
            particle.style.top = `${(i * 43) % 100}%`;
            particle.style.setProperty("--size", `${2 + (i % 3)}px`);
            particle.style.setProperty("--duration", `${10 + (i % 9)}s`);
            particle.style.setProperty("--delay", `${i * -0.33}s`);
            particle.style.setProperty("--travel-x", `${i % 2 === 0 ? 36 : -36}px`);
            particle.style.setProperty("--travel-y", `${i % 3 === 0 ? -32 : 30}px`);
            appParticles.appendChild(particle);
        }
    }
    function initTeamMenu() {
        if (!teamMenu || !teamToggle) return;
        const closeMenu = () => {
            teamMenu.classList.remove("is-open");
            teamToggle.setAttribute("aria-expanded", "false");
        };
        teamToggle.addEventListener("click", (event) => {
            event.stopPropagation();
            const isOpen = teamMenu.classList.toggle("is-open");
            teamToggle.setAttribute("aria-expanded", String(isOpen));
        });
        document.addEventListener("click", (event) => {
            if (!teamMenu.contains(event.target)) closeMenu();
        });
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") closeMenu();
        });
    }

    function createFloatingElements() {
        if (symbolField) {
            mathSymbols.forEach((symbol, index) => {
                const span = document.createElement("span");
                span.className = "lp-symbol";
                span.textContent = symbol;
                span.style.left = `${8 + ((index * 17) % 84)}%`;
                span.style.top = `${10 + ((index * 23) % 78)}%`;
                span.style.fontSize = `${18 + ((index * 7) % 24)}px`;
                span.style.setProperty("--duration", `${9 + (index % 6)}s`);
                span.style.setProperty("--delay", `${index * -0.7}s`);
                span.style.setProperty("--travel-x", `${index % 2 === 0 ? 22 : -22}px`);
                span.style.setProperty("--travel-y", `${index % 3 === 0 ? -34 : 28}px`);
                span.style.setProperty("--rotate-a", `${index * 18}deg`);
                span.style.setProperty("--rotate-b", `${index * 18 + 28}deg`);
                symbolField.appendChild(span);
            });
        }

        if (particleField) {
            for (let i = 0; i < 34; i += 1) {
                const particle = document.createElement("span");
                particle.className = "lp-particle";
                particle.style.left = `${(i * 29) % 100}%`;
                particle.style.top = `${(i * 47) % 100}%`;
                particle.style.setProperty("--size", `${2 + (i % 4)}px`);
                particle.style.setProperty("--duration", `${8 + (i % 8)}s`);
                particle.style.setProperty("--delay", `${i * -0.28}s`);
                particle.style.setProperty("--travel-x", `${i % 2 === 0 ? 42 : -42}px`);
                particle.style.setProperty("--travel-y", `${i % 3 === 0 ? -38 : 36}px`);
                particleField.appendChild(particle);
            }
        }
    }

    function initThreeScene() {
        if (!canvas || !window.THREE) {
            return null;
        }

        const scene = new THREE.Scene();
        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "high-performance"
        });
        const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
        const group = new THREE.Group();
        const clock = new THREE.Clock();

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        scene.add(group);
        camera.position.set(4.2, 3.2, 6.2);
        camera.lookAt(0, 0, 0);

        const cyan = new THREE.Color("#67e8f9");
        const purple = new THREE.Color("#a78bfa");
        const blue = new THREE.Color("#38bdf8");

        scene.add(new THREE.AmbientLight(0xffffff, 0.35));

        const keyLight = new THREE.PointLight(0x67e8f9, 1.7, 18);
        keyLight.position.set(3.5, 4.5, 5);
        scene.add(keyLight);

        const rimLight = new THREE.PointLight(0xa78bfa, 1.25, 18);
        rimLight.position.set(-4, -2.8, 4.5);
        scene.add(rimLight);

        const grid = new THREE.GridHelper(7, 18, 0x67e8f9, 0x334155);
        grid.material.transparent = true;
        grid.material.opacity = 0.3;
        grid.position.y = -1.25;
        group.add(grid);

        const axes = new THREE.AxesHelper(3.1);
        axes.material.transparent = true;
        axes.material.opacity = 0.8;
        group.add(axes);

        const cube = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(2.15, 2.15, 2.15)),
            new THREE.LineBasicMaterial({
                color: cyan,
                transparent: true,
                opacity: 0.72
            })
        );
        cube.rotation.set(0.42, 0.66, 0.12);
        group.add(cube);

        const polyhedron = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.92, 1),
            new THREE.MeshStandardMaterial({
                color: 0x7dd3fc,
                emissive: 0x312e81,
                emissiveIntensity: 0.34,
                metalness: 0.22,
                roughness: 0.32,
                transparent: true,
                opacity: 0.78,
                wireframe: true
            })
        );
        polyhedron.position.set(0.6, 0.3, 0.05);
        group.add(polyhedron);

        const planeGeometry = new THREE.PlaneGeometry(4.4, 2.6, 14, 8);
        const planeMaterial = new THREE.MeshBasicMaterial({
            color: 0x8b5cf6,
            transparent: true,
            opacity: 0.12,
            side: THREE.DoubleSide,
            wireframe: true
        });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.rotation.set(Math.PI * 0.36, 0.12, -0.42);
        plane.position.set(-0.3, -0.1, -0.25);
        group.add(plane);

        const wavePoints = [];
        for (let i = 0; i <= 96; i += 1) {
            const x = -3 + (i / 96) * 6;
            wavePoints.push(new THREE.Vector3(x, Math.sin(x * 1.8) * 0.34 + 0.72, Math.cos(x * 1.35) * 0.28));
        }

        const wave = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(wavePoints),
            new THREE.LineBasicMaterial({
                color: blue,
                transparent: true,
                opacity: 0.92
            })
        );
        group.add(wave);

        const vectorMaterial = new THREE.LineBasicMaterial({
            color: purple,
            transparent: true,
            opacity: 0.78
        });
        const vectors = new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, 0, 0), new THREE.Vector3(2.4, 1.1, 0.6),
                new THREE.Vector3(0, 0, 0), new THREE.Vector3(-1.7, 1.4, -0.8),
                new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.8, -1.0, 1.8)
            ]),
            vectorMaterial
        );
        group.add(vectors);

        const pointGeometry = new THREE.SphereGeometry(0.055, 12, 12);
        const pointMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (let i = 0; i < 22; i += 1) {
            const point = new THREE.Mesh(pointGeometry, pointMaterial);
            point.position.set(
                Math.cos(i * 1.7) * (1.1 + (i % 4) * 0.22),
                Math.sin(i * 1.25) * 0.78,
                Math.sin(i * 1.55) * 1.35
            );
            group.add(point);
        }

        function resizeRenderer() {
            const bounds = canvas.getBoundingClientRect();
            const width = Math.max(1, Math.floor(bounds.width));
            const height = Math.max(1, Math.floor(bounds.height));
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        }

        let frameId = 0;

        function animate() {
            const elapsed = clock.getElapsedTime();
            group.rotation.y = elapsed * 0.18;
            group.rotation.x = Math.sin(elapsed * 0.32) * 0.08;
            cube.rotation.x += 0.006;
            cube.rotation.y += 0.008;
            polyhedron.rotation.x -= 0.009;
            polyhedron.rotation.y += 0.012;
            plane.position.y = -0.12 + Math.sin(elapsed * 0.7) * 0.08;
            camera.position.x = 4.2 + Math.sin(elapsed * 0.22) * 0.32;
            camera.position.y = 3.2 + Math.cos(elapsed * 0.2) * 0.18;
            camera.lookAt(0, 0, 0);
            renderer.render(scene, camera);
            frameId = requestAnimationFrame(animate);
        }

        resizeRenderer();
        window.addEventListener("resize", resizeRenderer, { passive: true });

        frameId = requestAnimationFrame(animate);

        return {
            dispose() {
                cancelAnimationFrame(frameId);
                window.removeEventListener("resize", resizeRenderer);
                renderer.dispose();
                planeGeometry.dispose();
                planeMaterial.dispose();
            }
        };
    }

    document.body.classList.add("has-landing-screen");
    createAppBackground();
    initTeamMenu();
    createFloatingElements();

    let threeScene = null;
    window.addEventListener("load", () => {
        threeScene = initThreeScene();
    }, { once: true });

    startButton.addEventListener("click", (event) => {
        const rect = startButton.getBoundingClientRect();
        startButton.style.setProperty("--ripple-x", `${event.clientX - rect.left}px`);
        startButton.style.setProperty("--ripple-y", `${event.clientY - rect.top}px`);
        startButton.classList.add("lp-ripple");

        window.setTimeout(() => {
            startButton.classList.remove("lp-ripple");
        }, 560);

        document.body.classList.add("app-starting");
        landing.classList.add("lp-exit");

        window.setTimeout(() => {
            landing.setAttribute("aria-hidden", "true");
            landing.remove();
            document.body.classList.remove("has-landing-screen");
            document.body.classList.add("app-started");
            if (mainContainer) {
                mainContainer.classList.add("lp-main-reveal");
            }
            if (threeScene) {
                threeScene.dispose();
            }
        }, 1120);
    });
}());



