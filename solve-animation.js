(function () {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, reduceMotion ? Math.min(ms, 70) : ms));

    function getNumber(id) {
        return parseFloat(document.getElementById(id).value);
    }

    function round2(value) {
        return Math.round(value * 100) / 100;
    }

    // Visual-only mirror of the existing data so the animation can explain the process.
    function readProblem() {
        if (!window.LPEngine) return null;
        const result = window.LPEngine.solve();
        if (!result || !result.constraints.length || result.status !== "optimal") return null;
        const first = result.constraints[0] || { a: 1, b: 1, rhs: 1 };
        const second = result.constraints[1] || first;
        return {
            c1: result.objective.c1,
            c2: result.objective.c2,
            a: first.a,
            b: first.b,
            b1: first.rhs,
            c: second.a,
            d: second.b,
            b2: second.rhs,
            constraints: result.constraints,
            maxX: result.maxX,
            titikLayak: result.evaluations.map((point, index) => ({ id: index, x: point.x, y: point.y, z: point.hasil })),
            optimal: result.optimal ? { x: result.optimal.x, y: result.optimal.y, z: result.optimal.hasil } : null,
            status: result.status
        };
    }
    function chartPosition(point, maxX, rect) {
        const pad = 42;
        const width = Math.max(1, rect.width - pad * 2);
        const height = Math.max(1, rect.height - pad * 2);
        return {
            x: pad + (point.x / maxX) * width,
            y: rect.height - pad - (point.y / maxX) * height
        };
    }

    function orderedPolygon(points) {
        const center = points.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
        center.x /= points.length || 1;
        center.y /= points.length || 1;
        return points.slice().sort((first, second) => Math.atan2(first.y - center.y, first.x - center.x) - Math.atan2(second.y - center.y, second.x - center.x));
    }
    function lineEndpoints(kx, ky, rhs, maxX) {
        const points = [];
        const add = (pt) => {
            if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
                points.push({ x: Math.max(0, Math.min(maxX, pt.x)), y: Math.max(0, Math.min(maxX, pt.y)) });
            }
        };
        if (Math.abs(ky) > 0.000001) {
            add({ x: 0, y: rhs / ky });
            add({ x: maxX, y: (rhs - kx * maxX) / ky });
        }
        if (Math.abs(kx) > 0.000001) {
            add({ x: rhs / kx, y: 0 });
            add({ x: (rhs - ky * maxX) / kx, y: maxX });
        }
        return points.slice(0, 2).length === 2 ? points.slice(0, 2) : [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    }

    function createStage(chartContainer) {
        const stage = document.createElement("div");
        stage.className = "solve-stage";
        stage.innerHTML = `
            <div class="solve-grid"></div>
            <svg class="solve-svg" aria-hidden="true">
                <polygon class="solve-region"></polygon>
                <line class="solve-line one"></line>
                <line class="solve-line two"></line>
                <g class="solve-point-layer"></g>
            </svg>
            <div class="solve-panel">
                <h4 class="solve-panel-title">Preparing...</h4>
                <div class="solve-steps"></div>
            </div>
            <div class="solve-progress">
                <div class="solve-progress-text">
                    <span class="solve-progress-label">Preparing...</span>
                    <span class="solve-progress-value">0%</span>
                </div>
                <div class="solve-progress-track"><div class="solve-progress-bar"></div></div>
            </div>
        `;
        chartContainer.appendChild(stage);
        requestAnimationFrame(() => stage.classList.add("is-active"));
        return stage;
    }

    function setProgress(stage, label, percent) {
        stage.querySelector(".solve-progress-label").textContent = label;
        stage.querySelector(".solve-progress-value").textContent = `${percent}%`;
        stage.querySelector(".solve-progress-bar").style.width = `${percent}%`;
    }

    function setPanel(stage, title, html) {
        const panel = stage.querySelector(".solve-panel");
        panel.style.display = "block";
        panel.innerHTML = `<h4 class="solve-panel-title">${title}</h4>${html}`;
        return panel;
    }

    async function animateReading(stage, data) {
        setProgress(stage, "Reading Constraints...", 12);
        const panel = setPanel(stage, "Reading Input", `<div class="solve-steps"></div>`);
        const list = panel.querySelector(".solve-steps");
        const steps = [
            `Reading Objective Function <span>Z = ${data.c1}x1 + ${data.c2}x2</span>`,
            ...data.constraints.map((constraint) => `Reading Constraint ${constraint.id} <span>${constraint.a}x1 + ${constraint.b}x2 ${constraint.op} ${constraint.rhs}</span>`)
        ];

        for (const text of steps) {
            const row = document.createElement("div");
            row.className = "solve-step";
            row.innerHTML = `<span>${text}</span><span class="solve-check">OK</span>`;
            list.appendChild(row);
            requestAnimationFrame(() => row.classList.add("is-visible"));
            await sleep(190);
        }
        await sleep(120);
    }

    async function animateLines(stage, data, chartContainer) {
        setProgress(stage, "Drawing Constraint Lines...", 28);
        setPanel(stage, "Drawing Constraint Lines", `<div class="solve-steps"><div class="solve-step is-visible">Constraint 1</div><div class="solve-step">Constraint 2</div></div>`);
        const rect = chartContainer.getBoundingClientRect();
        const line1 = stage.querySelector(".solve-line.one");
        const line2 = stage.querySelector(".solve-line.two");
        const l1 = lineEndpoints(data.a, data.b, data.b1, data.maxX).map((pt) => chartPosition(pt, data.maxX, rect));
        const l2 = lineEndpoints(data.c, data.d, data.b2, data.maxX).map((pt) => chartPosition(pt, data.maxX, rect));

        [[line1, l1], [line2, l2]].forEach(([line, points]) => {
            line.setAttribute("x1", points[0].x);
            line.setAttribute("y1", points[0].y);
            line.setAttribute("x2", points[1].x);
            line.setAttribute("y2", points[1].y);
        });

        line1.classList.add("is-drawn");
        await sleep(760);
        stage.querySelectorAll(".solve-step")[1].classList.add("is-visible");
        line2.classList.add("is-drawn");
        await sleep(820);
    }

    async function animateRegion(stage, data, chartContainer) {
        setProgress(stage, "Building Feasible Region...", 42);
        setPanel(stage, "Building Feasible Region...", `<div class="solve-steps"><div class="solve-step is-visible">Expanding feasible area under active constraints</div></div>`);
        const rect = chartContainer.getBoundingClientRect();
        const points = orderedPolygon(data.titikLayak).map((point) => chartPosition(point, data.maxX, rect)).map((point) => `${point.x},${point.y}`).join(" ");
        const region = stage.querySelector(".solve-region");
        region.setAttribute("points", points);
        region.classList.add("is-built");
        await sleep(900);
    }

    async function animatePoints(stage, data, chartContainer) {
        setProgress(stage, "Finding Vertices...", 58);
        setPanel(stage, "Finding Corner Points", `<div class="solve-steps"><div class="solve-step is-visible">Corner points appear one by one</div></div>`);
        const rect = chartContainer.getBoundingClientRect();
        const layer = stage.querySelector(".solve-point-layer");

        for (const point of data.titikLayak) {
            const pos = chartPosition(point, data.maxX, rect);
            const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
            group.innerHTML = `<circle class="solve-ring" cx="${pos.x}" cy="${pos.y}" r="10"></circle><circle class="solve-point" cx="${pos.x}" cy="${pos.y}" r="7" fill="#ffffff"></circle>`;
            layer.appendChild(group);

            const label = document.createElement("div");
            label.className = "solve-label";
            label.textContent = `(${point.x}, ${point.y})`;
            label.style.left = `${pos.x + 30}px`;
            label.style.top = `${pos.y - 18}px`;
            stage.appendChild(label);

            requestAnimationFrame(() => {
                group.querySelector(".solve-point").classList.add("is-visible");
                label.classList.add("is-visible");
            });
            await sleep(320);
        }
        await sleep(280);
    }

    async function animateEvaluation(stage, data) {
        setProgress(stage, "Evaluating Objective Function...", 74);
        for (const point of data.titikLayak) {
            const first = round2(data.c1 * point.x);
            const second = round2(data.c2 * point.y);
            const panel = setPanel(stage, "Evaluating Point", `<div class="solve-calc-lines"></div>`);
            const lines = [`(${point.x}, ${point.y})`, `Z = ${data.c1} x ${point.x} + ${data.c2} x ${point.y}`, `Z = ${first} + ${second}`, `Z = ${point.z}`];
            const list = panel.querySelector(".solve-calc-lines");
            for (const line of lines) {
                const row = document.createElement("div");
                row.className = "solve-calc-line";
                row.innerHTML = `<span>${line}</span>`;
                list.appendChild(row);
                requestAnimationFrame(() => row.classList.add("is-visible"));
                await sleep(170);
            }
            await sleep(220);
        }
    }

    async function animateCompare(stage, data) {
        setProgress(stage, "Searching Maximum...", 88);
        const panel = setPanel(stage, "Searching Maximum...", `<div class="solve-compare-list"></div>`);
        const list = panel.querySelector(".solve-compare-list");

        for (const point of data.titikLayak) {
            const row = document.createElement("div");
            row.className = "solve-compare-item";
            row.innerHTML = `<span>Point (${point.x}, ${point.y})</span><strong>Z = ${point.z}</strong>`;
            list.appendChild(row);
            requestAnimationFrame(() => row.classList.add("is-visible"));
            await sleep(170);
        }

        await sleep(260);
        Array.from(list.children).forEach((row, index) => {
            const point = data.titikLayak[index];
            row.style.opacity = point === data.optimal ? "1" : "0.38";
            if (point === data.optimal) {
                row.style.color = "#bbf7d0";
                row.style.textShadow = "0 0 18px rgba(134, 239, 172, 0.6)";
            }
        });
        await sleep(620);
    }

    async function animateOptimal(stage, data) {
        setProgress(stage, "Selecting Optimal Solution...", 96);
        const pointNodes = Array.from(stage.querySelectorAll(".solve-point"));
        const ringNodes = Array.from(stage.querySelectorAll(".solve-ring"));
        const optimalIndex = data.titikLayak.indexOf(data.optimal);
        if (pointNodes[optimalIndex]) {
            pointNodes[optimalIndex].setAttribute("fill", "#f87171");
            pointNodes[optimalIndex].classList.add("is-optimal");
        }
        if (ringNodes[optimalIndex]) {
            ringNodes[optimalIndex].classList.add("is-active");
        }
        setPanel(stage, "Optimal Point Found", `<div class="solve-steps"><div class="solve-step is-visible">Maximum value selected with glowing optimal point</div></div>`);
        await sleep(850);
    }

    async function animateFinal(stage, data) {
        setProgress(stage, "Complete", 100);
        stage.querySelector(".solve-panel").style.display = "none";
        const final = document.createElement("div");
        final.className = "solve-final";
        final.innerHTML = `<div class="solve-final-icon">OK</div><h4>OPTIMAL SOLUTION FOUND</h4><div>Maximum Z<strong>${data.optimal.z}</strong></div><div style="margin-top:12px;">Optimal Point<strong>(${data.optimal.x}, ${data.optimal.y})</strong></div>`;
        stage.appendChild(final);
        requestAnimationFrame(() => final.classList.add("is-visible"));
        await sleep(980);
    }

    function enhanceTableSync() {
        const rows = Array.from(document.querySelectorAll("#tabel-body tr"));
        rows.forEach((row) => {
            row.addEventListener("mouseenter", () => row.classList.add("solve-table-focus"));
            row.addEventListener("mouseleave", () => row.classList.remove("solve-table-focus"));
        });
    }

    async function playSolveAnimation(button) {
        const chartContainer = document.querySelector(".chart-container");
        const data = readProblem();
        if (!chartContainer || !data) {
            window.prosesMaksimalisasi();
            button.disabled = false;
            return;
        }

        chartContainer.classList.add("solve-active");
        const stage = createStage(chartContainer);
        await animateReading(stage, data);
        await animateLines(stage, data, chartContainer);
        await animateRegion(stage, data, chartContainer);
        await animatePoints(stage, data, chartContainer);
        await animateEvaluation(stage, data);
        await animateCompare(stage, data);
        await animateOptimal(stage, data);
        await animateFinal(stage, data);

        window.prosesMaksimalisasi();
        enhanceTableSync();
        stage.classList.remove("is-active");
        window.setTimeout(() => {
            stage.remove();
            chartContainer.classList.remove("solve-active");
            button.disabled = false;
        }, reduceMotion ? 80 : 300);
    }

    function attachSolveButton() {
        const button = document.querySelector('button[onclick="prosesMaksimalisasi()"]');
        if (!button) return;
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (button.disabled) return;
            const rect = button.getBoundingClientRect();
            button.style.setProperty("--solve-ripple-x", `${event.clientX - rect.left}px`);
            button.style.setProperty("--solve-ripple-y", `${event.clientY - rect.top}px`);
            button.classList.add("solve-clicked");
            window.setTimeout(() => button.classList.remove("solve-clicked"), 520);
            button.disabled = true;
            playSolveAnimation(button);
        }, true);
    }

    window.addEventListener("DOMContentLoaded", attachSolveButton);
    window.addEventListener("load", enhanceTableSync);
}());




