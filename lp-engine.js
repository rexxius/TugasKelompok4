(function () {
    const EPS = 1e-9;
    const COLORS = ["#2563eb", "#f59e0b", "#8b5cf6", "#06b6d4", "#ef4444", "#14b8a6", "#f97316", "#84cc16"];

    function num(id, fallback = 0) {
        const el = document.getElementById(id);
        const value = el ? parseFloat(el.value) : fallback;
        return Number.isFinite(value) ? value : fallback;
    }

    function roundDisplay(value, digits = 6) {
        if (!Number.isFinite(value)) return value;
        const factor = 10 ** digits;
        return Math.round((value + Number.EPSILON) * factor) / factor;
    }

    function fmt(value) {
        if (!Number.isFinite(value)) return "-";
        const rounded = roundDisplay(value);
        return Number.isInteger(rounded) ? String(rounded) : String(rounded);
    }

    function normalizeOperator(op) {
        if (op === ">=" || op === "≥" || op === "ge") return ">=";
        if (op === "=" || op === "eq") return "=";
        return "<=";
    }

    function normalizeSense(sense) {
        return sense === "min" ? "min" : "max";
    }

    function canonicalConstraint(raw, index = 0) {
        const a = Number(raw.a);
        const b = Number(raw.b);
        const rhs = Number(raw.rhs);
        return {
            id: raw.id || index + 1,
            a: Number.isFinite(a) ? a : 0,
            b: Number.isFinite(b) ? b : 0,
            op: normalizeOperator(raw.op),
            rhs: Number.isFinite(rhs) ? rhs : 0
        };
    }

    function canonicalObjective(raw = {}) {
        const c1 = Number(raw.c1);
        const c2 = Number(raw.c2);
        return {
            c1: Number.isFinite(c1) ? c1 : 0,
            c2: Number.isFinite(c2) ? c2 : 0,
            sense: normalizeSense(raw.sense)
        };
    }

    function defaultConstraintsFromLegacy() {
        return [
            { a: num("k1_x1", 1), b: num("k1_x2", 2), op: "<=", rhs: num("b1", 8) },
            { a: num("k2_x1", 3), b: num("k2_x2", 2), op: "<=", rhs: num("b2", 12) }
        ];
    }

    function initDynamicConstraints() {
        const inputSection = document.querySelector(".input-section");
        if (!inputSection || document.getElementById("constraintsList")) return;

        const legacyGroups = Array.from(inputSection.querySelectorAll(".input-group")).slice(1);
        const initial = defaultConstraintsFromLegacy();
        const manager = document.createElement("div");
        manager.className = "constraint-manager";
        manager.innerHTML = `
            <div class="constraint-header">
                <label>Sistem Kendala Dinamis</label>
                <div class="constraint-actions">
                    <button type="button" class="constraint-mini-btn" id="addConstraintBtn">+ Add Constraint</button>
                    <button type="button" class="constraint-mini-btn" id="removeConstraintBtn">- Remove Constraint</button>
                </div>
            </div>
            <div id="constraintsList"></div>
        `;

        legacyGroups.forEach((group) => group.remove());
        const solveButton = inputSection.querySelector('button[onclick="prosesMaksimalisasi()"]');
        inputSection.insertBefore(manager, solveButton);

        initial.forEach((constraint) => addConstraintRow(constraint));
        document.getElementById("addConstraintBtn").addEventListener("click", () => addConstraintRow({ a: 1, b: 1, op: "<=", rhs: 10 }));
        document.getElementById("removeConstraintBtn").addEventListener("click", removeConstraintRow);
    }

    function addConstraintRow(values) {
        const list = document.getElementById("constraintsList");
        if (!list) return;
        const index = list.children.length + 1;
        const row = document.createElement("div");
        row.className = "input-group constraint-row";
        row.innerHTML = `
            <label>Kendala ${index} (a·x1 + b·x2 ${normalizeOperator(values.op)} rhs)</label>
            <div class="row-inputs dynamic-row-inputs">
                <span>a:</span><input type="number" step="any" class="constraint-x1" value="${values.a}">
                <span>b:</span><input type="number" step="any" class="constraint-x2" value="${values.b}">
                <select class="constraint-op" aria-label="Operator kendala">
                    <option value="le">≤</option>
                    <option value="ge">≥</option>
                    <option value="eq">=</option>
                </select>
                <input type="number" step="any" class="constraint-rhs" value="${values.rhs}">
            </div>
        `;
        row.querySelector(".constraint-op").value = normalizeOperator(values.op) === ">=" ? "ge" : normalizeOperator(values.op) === "=" ? "eq" : "le";
        list.appendChild(row);
        renumberConstraints();
    }

    function removeConstraintRow() {
        const list = document.getElementById("constraintsList");
        if (!list || list.children.length <= 1) return;
        list.lastElementChild.remove();
        renumberConstraints();
    }

    function renumberConstraints() {
        Array.from(document.querySelectorAll(".constraint-row")).forEach((row, index) => {
            const op = normalizeOperator(row.querySelector(".constraint-op").value);
            row.querySelector("label").textContent = `Kendala ${index + 1} (a·x1 + b·x2 ${op} rhs)`;
        });
    }

    function parseObjective() {
        const senseControl = document.getElementById("optimizationSense");
        return canonicalObjective({ c1: num("c1", 3), c2: num("c2", 5), sense: senseControl && senseControl.value === "min" ? "min" : "max" });
    }

    function parseConstraints() {
        const rows = Array.from(document.querySelectorAll(".constraint-row"));
        const constraints = rows.length ? rows.map((row, index) => canonicalConstraint({
            id: index + 1,
            a: parseFloat(row.querySelector(".constraint-x1").value),
            b: parseFloat(row.querySelector(".constraint-x2").value),
            op: row.querySelector(".constraint-op").value,
            rhs: parseFloat(row.querySelector(".constraint-rhs").value)
        }, index)) : defaultConstraintsFromLegacy().map(canonicalConstraint);
        return removeDuplicateConstraints(constraints);
    }

    function normalizedBoundaryKey(constraint) {
        const norm = Math.hypot(constraint.a, constraint.b);
        if (norm <= EPS) return null;
        let a = constraint.a / norm;
        let b = constraint.b / norm;
        let rhs = constraint.rhs / norm;
        if (a < -EPS || (Math.abs(a) <= EPS && b < -EPS)) {
            a = -a;
            b = -b;
            rhs = -rhs;
        }
        return [a, b, rhs].map((v) => Math.round(v / EPS)).join(":");
    }

    function sameBoundary(first, second) {
        const normFirst = Math.hypot(first.a, first.b);
        const normSecond = Math.hypot(second.a, second.b);
        if (normFirst <= EPS || normSecond <= EPS) return false;
        const cross = first.a * second.b - second.a * first.b;
        if (Math.abs(cross) > EPS * Math.max(1, normFirst, normSecond)) return false;
        return Math.abs(first.a * second.rhs - second.a * first.rhs) <= EPS * Math.max(1, Math.abs(first.rhs), Math.abs(second.rhs)) &&
            Math.abs(first.b * second.rhs - second.b * first.rhs) <= EPS * Math.max(1, Math.abs(first.rhs), Math.abs(second.rhs));
    }

    function equivalentConstraint(first, second) {
        if (!sameBoundary(first, second)) return false;
        if (first.op === "=" && second.op === "=") return true;
        const sameNormal = first.a * second.a + first.b * second.b >= 0;
        if (sameNormal) return first.op === second.op;
        return (first.op === "<=" && second.op === ">=") || (first.op === ">=" && second.op === "<=");
    }

    function removeDuplicateConstraints(constraints) {
        const unique = [];
        constraints.forEach((constraint) => {
            const normalized = canonicalConstraint(constraint, unique.length);
            if (Math.hypot(normalized.a, normalized.b) <= EPS) {
                unique.push(normalized);
                return;
            }
            const duplicate = unique.some((item) => equivalentConstraint(item, normalized));
            if (!duplicate) unique.push(normalized);
        });
        return unique;
    }

    function intersectLines(first, second) {
        const det = first.a * second.b - second.a * first.b;
        const scale = Math.max(1, Math.hypot(first.a, first.b), Math.hypot(second.a, second.b));
        if (Math.abs(det) <= EPS * scale) return null;
        return {
            x: (first.rhs * second.b - second.rhs * first.b) / det,
            y: (first.a * second.rhs - second.a * first.rhs) / det
        };
    }

    function intersectWithXAxis(constraint) {
        if (Math.abs(constraint.a) <= EPS) return null;
        return { x: constraint.rhs / constraint.a, y: 0 };
    }

    function intersectWithYAxis(constraint) {
        if (Math.abs(constraint.b) <= EPS) return null;
        return { x: 0, y: constraint.rhs / constraint.b };
    }

    function generateCandidateVertices(constraints) {
        const candidates = [{ x: 0, y: 0 }];
        constraints.forEach((constraint) => {
            candidates.push(intersectWithXAxis(constraint));
            candidates.push(intersectWithYAxis(constraint));
        });
        for (let i = 0; i < constraints.length; i += 1) {
            for (let j = i + 1; j < constraints.length; j += 1) {
                candidates.push(intersectLines(constraints[i], constraints[j]));
            }
        }
        return candidates.filter((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y));
    }

    function satisfiesConstraint(point, constraint) {
        const value = constraint.a * point.x + constraint.b * point.y;
        const tolerance = EPS * Math.max(1, Math.abs(value), Math.abs(constraint.rhs));
        if (constraint.op === ">=") return value >= constraint.rhs - tolerance;
        if (constraint.op === "=") return Math.abs(value - constraint.rhs) <= tolerance;
        return value <= constraint.rhs + tolerance;
    }

    function isFeasible(point, constraints) {
        return point.x >= -EPS && point.y >= -EPS && constraints.every((constraint) => satisfiesConstraint(point, constraint));
    }

    function removeDuplicateVertices(vertices) {
        const unique = [];
        vertices.forEach((point) => {
            const cleaned = { x: Math.abs(point.x) <= EPS ? 0 : point.x, y: Math.abs(point.y) <= EPS ? 0 : point.y };
            if (!unique.some((item) => Math.hypot(item.x - cleaned.x, item.y - cleaned.y) <= EPS)) unique.push(cleaned);
        });
        return unique;
    }

    function sortVertices(vertices) {
        if (vertices.length <= 2) return vertices.slice();
        const center = vertices.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 });
        center.x /= vertices.length;
        center.y /= vertices.length;
        return vertices.slice().sort((first, second) => Math.atan2(first.y - center.y, first.x - center.x) - Math.atan2(second.y - center.y, second.x - center.x));
    }

    function activeBoundaryDirections(constraints) {
        const directions = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
        constraints.forEach((constraint) => {
            if (Math.hypot(constraint.a, constraint.b) > EPS) {
                directions.push({ x: constraint.b, y: -constraint.a });
                directions.push({ x: -constraint.b, y: constraint.a });
            }
        });
        return directions;
    }

    function directionFeasible(direction, constraints) {
        if (direction.x < -EPS || direction.y < -EPS) return false;
        return constraints.every((constraint) => {
            const value = constraint.a * direction.x + constraint.b * direction.y;
            const tolerance = EPS * Math.max(1, Math.abs(value));
            if (constraint.op === ">=") return value >= -tolerance;
            if (constraint.op === "=") return Math.abs(value) <= tolerance;
            return value <= tolerance;
        });
    }

    function isUnbounded(objective, constraints, feasibleVertices) {
        if (!feasibleVertices.length) return false;
        return activeBoundaryDirections(constraints).some((direction) => {
            const len = Math.hypot(direction.x, direction.y);
            if (len <= EPS) return false;
            const d = { x: direction.x / len, y: direction.y / len };
            if (!directionFeasible(d, constraints)) return false;
            const improvement = objective.c1 * d.x + objective.c2 * d.y;
            return objective.sense === "min" ? improvement < -EPS : improvement > EPS;
        });
    }
    function findAlternateOptimalRays(objective, constraints, status) {
        if (status !== "optimal") return [];
        return activeBoundaryDirections(constraints)
            .map((direction) => {
                const len = Math.hypot(direction.x, direction.y);
                return len <= EPS ? null : { x: direction.x / len, y: direction.y / len };
            })
            .filter((direction) => direction && directionFeasible(direction, constraints))
            .filter((direction, index, all) => all.findIndex((item) => Math.hypot(item.x - direction.x, item.y - direction.y) <= EPS) === index)
            .filter((direction) => Math.abs(objective.c1 * direction.x + objective.c2 * direction.y) <= EPS);
    }

    function evaluateObjective(vertices, objective) {
        return vertices.map((point) => {
            const z = objective.c1 * point.x + objective.c2 * point.y;
            return {
                x: point.x,
                y: point.y,
                z,
                koordinat: `(${fmt(point.x)}, ${fmt(point.y)})`,
                proses: `${fmt(objective.c1)}(${fmt(point.x)}) + ${fmt(objective.c2)}(${fmt(point.y)})`,
                hasil: z
            };
        });
    }

    function findOptimal(evaluations, sense = "max") {
        if (!evaluations.length) return { optimal: null, multiple: [] };
        const compare = sense === "min" ? (a, b) => a.hasil < b.hasil - EPS : (a, b) => a.hasil > b.hasil + EPS;
        let optimal = evaluations[0];
        evaluations.forEach((item) => { if (compare(item, optimal)) optimal = item; });
        const tolerance = EPS * Math.max(1, Math.abs(optimal.hasil));
        const multiple = evaluations.filter((item) => Math.abs(item.hasil - optimal.hasil) <= tolerance);
        return { optimal, multiple };
    }

    function lineSegmentForBox(constraint, maxX) {
        if (Math.abs(constraint.a) <= EPS && Math.abs(constraint.b) <= EPS) return [];
        const points = [];
        const add = (point) => {
            if (Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= -EPS && point.x <= maxX + EPS && point.y >= -EPS && point.y <= maxX + EPS && !points.some((p) => Math.hypot(p.x - point.x, p.y - point.y) <= EPS)) {
                points.push({ x: Math.max(0, Math.min(maxX, point.x)), y: Math.max(0, Math.min(maxX, point.y)) });
            }
        };
        if (Math.abs(constraint.b) > EPS) {
            add({ x: 0, y: constraint.rhs / constraint.b });
            add({ x: maxX, y: (constraint.rhs - constraint.a * maxX) / constraint.b });
        }
        if (Math.abs(constraint.a) > EPS) {
            add({ x: constraint.rhs / constraint.a, y: 0 });
            add({ x: (constraint.rhs - constraint.b * maxX) / constraint.a, y: maxX });
        }
        return points.slice(0, 2);
    }

    function solveModel(rawObjective, rawConstraints) {
        const objective = canonicalObjective(rawObjective);
        const constraints = removeDuplicateConstraints(rawConstraints.map(canonicalConstraint));
        const candidates = generateCandidateVertices(constraints);
        const feasibleVertices = sortVertices(removeDuplicateVertices(candidates.filter((point) => isFeasible(point, constraints))));
        const evaluations = evaluateObjective(feasibleVertices, objective);
        const optimum = findOptimal(evaluations, objective.sense);
        const status = !feasibleVertices.length ? "infeasible" : isUnbounded(objective, constraints, feasibleVertices) ? "unbounded" : "optimal";
        const optimal = status === "optimal" ? optimum.optimal : null;
        const multiple = status === "optimal" ? optimum.multiple : [];
        const alternateRays = findAlternateOptimalRays(objective, constraints, status);
        const maxCoord = Math.max(8, ...feasibleVertices.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))), ...constraints.flatMap((c) => [Math.abs(c.rhs / (Math.abs(c.a) > EPS ? c.a : 1)), Math.abs(c.rhs / (Math.abs(c.b) > EPS ? c.b : 1))]).filter(Number.isFinite)) + 1;
        return { objective, constraints, candidates, feasibleVertices, evaluations, optimal, multiple, alternateRays, status, maxX: Math.min(Math.max(maxCoord, 6), 100) };
    }

    function solve() {
        return solveModel(parseObjective(), parseConstraints());
    }

    function updateTable(result) {
        const tbody = document.getElementById("tabel-body");
        if (!tbody) return;
        tbody.innerHTML = "";
        if (result.status === "infeasible" || result.status === "unbounded") {
            const message = result.status === "infeasible" ? "No Feasible Solution" : "Unbounded Solution";
            tbody.innerHTML = `<tr class="optimal-highlight"><td colspan="4">${message}</td></tr>`;
            return;
        }
        result.evaluations.forEach((item) => {
            const isOptimal = result.multiple.some((point) => Math.hypot(point.x - item.x, point.y - item.y) <= EPS);
            const statusText = isOptimal ? (result.multiple.length > 1 || result.alternateRays.length ? "SOLUSI OPTIMAL GANDA" : "SOLUSI OPTIMAL (MAKSIMUM)") : "Layak";
            tbody.innerHTML += `<tr ${isOptimal ? 'class="optimal-highlight"' : ""}><td>${item.koordinat}</td><td>${item.proses}</td><td>${fmt(item.hasil)}</td><td>${statusText}</td></tr>`;
        });
    }

    function drawChart(result) {
        const ctx = document.getElementById("grafikLP").getContext("2d");
        if (typeof grafikInstansi !== "undefined" && grafikInstansi) grafikInstansi.destroy();
        const constraintDatasets = result.constraints.map((constraint, index) => ({
            label: `Kendala ${constraint.id} (${fmt(constraint.a)}x1 + ${fmt(constraint.b)}x2 ${constraint.op} ${fmt(constraint.rhs)})`,
            data: lineSegmentForBox(constraint, result.maxX),
            borderColor: COLORS[index % COLORS.length],
            backgroundColor: COLORS[index % COLORS.length],
            borderWidth: 2,
            pointRadius: 3,
            fill: false,
            tension: 0
        }));
        const polygon = result.status === "optimal" && !result.alternateRays.length && result.feasibleVertices.length ? [...result.feasibleVertices, result.feasibleVertices[0]] : [];
        const title = result.status === "infeasible" ? "No Feasible Solution" : result.status === "unbounded" ? "Unbounded Solution" : `Grafik Optimasi: Nilai ${result.objective.sense === "min" ? "Minimum" : "Maksimum"} Z = ${fmt(result.optimal.hasil)} di titik (${fmt(result.optimal.x)}, ${fmt(result.optimal.y)})`;
        grafikInstansi = new Chart(ctx, {
            type: "line",
            data: { datasets: [
                ...constraintDatasets,
                { label: "Daerah Layak (Feasible Region)", data: polygon, borderColor: "rgba(46, 204, 113, 0.65)", backgroundColor: "rgba(46, 204, 113, 0.28)", fill: "shape", pointRadius: 0, tension: 0 },
                { label: "Titik Sudut", data: result.evaluations.map((p) => ({ x: p.x, y: p.y })), backgroundColor: "#111827", borderColor: "#111827", pointRadius: 4, showLine: false },
                { label: "Titik Optimal", data: result.status === "optimal" ? result.multiple.map((p) => ({ x: p.x, y: p.y })) : [], backgroundColor: "red", borderColor: "red", pointRadius: 8, showLine: false }
            ] },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                parsing: false,
                scales: {
                    x: { type: "linear", position: "bottom", title: { display: true, text: "Sumbu x1" }, min: 0, max: result.maxX },
                    y: { type: "linear", title: { display: true, text: "Sumbu x2" }, min: 0, max: result.maxX }
                },
                plugins: { title: { display: true, text: title, font: { size: 14, weight: "bold" } } }
            }
        });
    }

    function solveAndRender() {
        const result = solve();
        window.lpLastResult = result;
        updateTable(result);
        drawChart(result);
        document.dispatchEvent(new CustomEvent("lp:updated", { detail: result }));
        return result;
    }

    window.LPEngine = { EPS, initDynamicConstraints, parseObjective, parseConstraints, intersectLines, intersectWithXAxis, intersectWithYAxis, generateCandidateVertices, isFeasible, removeDuplicateVertices, sortVertices, evaluateObjective, findOptimal, findAlternateOptimalRays, solveModel, solve, solveAndRender, fmt };
    window.LPEngineCore = window.LPEngine;
    window.addEventListener("DOMContentLoaded", initDynamicConstraints);
}());



