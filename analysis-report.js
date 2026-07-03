(function () {
    const tabs = [
        { id: "summary", label: "\uD83D\uDCCA Summary" },
        { id: "graph", label: "\uD83D\uDCC8 Graph Analysis" },
        { id: "model", label: "\uD83D\uDCD0 Mathematical Model" },
        { id: "steps", label: "\uD83D\uDCDD Solution Steps" },
        { id: "evaluation", label: "\uD83D\uDCCB Corner Point Evaluation" },
        { id: "conclusion", label: "\uD83D\uDCA1 Conclusion" }
    ];

    function format(value) {
        if (!Number.isFinite(value)) return "-";
        const rounded = Math.round(value * 100) / 100;
        return Number.isInteger(rounded) ? String(rounded) : String(rounded);
    }

    function getResult() {
        if (window.lpLastResult) return window.lpLastResult;
        return window.LPEngine ? window.LPEngine.solve() : null;
    }

    function getReportData() {
        const result = getResult();
        if (!result) return null;
        const points = result.evaluations.map((point, index) => ({
            index,
            point: point.koordinat,
            x: point.x,
            y: point.y,
            process: point.proses,
            z: point.hasil,
            optimal: result.multiple.some((opt) => Math.abs(opt.x - point.x) < 1e-6 && Math.abs(opt.y - point.y) < 1e-6),
            status: result.multiple.some((opt) => Math.abs(opt.x - point.x) < 1e-6 && Math.abs(opt.y - point.y) < 1e-6) ? "SOLUSI OPTIMAL" : "Layak"
        }));
        const optimal = points.find((point) => point.optimal) || { point: "-", z: 0, x: 0, y: 0, process: "-" };
        return { result, inputs: result.objective, constraints: result.constraints, points, optimal, status: result.status, completedAt: new Date() };
    }

    function ensureReport() {
        let report = document.getElementById("analysisReport");
        if (report) return report;
        report = document.createElement("section");
        report.id = "analysisReport";
        report.className = "analysis-report";
        report.innerHTML = `
            <div class="report-header">
                <div><p class="report-eyebrow">Professional Optimization Workspace</p><h2 class="report-title">Optimization Analysis Report</h2></div>
                <div class="report-meta"><span class="report-chip" data-report-date>Date</span><span class="report-chip" data-report-time>Time</span><span class="report-success">Status: Completed</span></div>
            </div>
            <div class="report-actions">
                <button class="report-action" type="button" data-report-action="pdf">Export PDF</button>
                <button class="report-action" type="button" data-report-action="print">Print Report</button>
                <button class="report-action" type="button" data-report-action="png">Download Graph PNG</button>
                <button class="report-action" type="button" data-report-action="copy">Copy Result</button>
            </div>
            <div class="report-tabs" role="tablist"></div><div class="report-panels"></div>`;
        document.querySelector(".container").appendChild(report);
        buildTabs(report);
        bindActions(report);
        requestAnimationFrame(() => report.classList.add("is-ready"));
        return report;
    }

    function buildTabs(report) {
        const tabList = report.querySelector(".report-tabs");
        const panels = report.querySelector(".report-panels");
        tabs.forEach((tab, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `report-tab${index === 0 ? " is-active" : ""}`;
            button.dataset.tab = tab.id;
            button.textContent = tab.label;
            tabList.appendChild(button);
            const panel = document.createElement("div");
            panel.className = `report-panel${index === 0 ? " is-active" : ""}`;
            panel.dataset.panel = tab.id;
            panels.appendChild(panel);
        });
        tabList.addEventListener("click", (event) => {
            const button = event.target.closest(".report-tab");
            if (button) setActiveTab(report, button.dataset.tab);
        });
    }

    function setActiveTab(report, id) {
        report.querySelectorAll(".report-tab").forEach((tab) => tab.classList.toggle("is-active", tab.dataset.tab === id));
        report.querySelectorAll(".report-panel").forEach((panel) => panel.classList.toggle("is-active", panel.dataset.panel === id));
    }

    function panel(report, id) {
        return report.querySelector(`[data-panel="${id}"]`);
    }

    function bindActions(report) {
        report.addEventListener("click", async (event) => {
            const button = event.target.closest("[data-report-action]");
            if (!button) return;
            const action = button.dataset.reportAction;
            if (action === "print" || action === "pdf") window.print();
            if (action === "png") downloadGraphPng();
            if (action === "copy") await copyResult(button);
        });
    }

    function graphDataUrl() {
        const canvas = document.getElementById("grafikLP");
        try { return canvas ? canvas.toDataURL("image/png", 1) : ""; } catch (error) { return ""; }
    }

    function downloadGraphPng() {
        const url = graphDataUrl();
        if (!url) return;
        const link = document.createElement("a");
        link.href = url;
        link.download = "optimization-graph.png";
        link.click();
    }

    async function copyResult(button) {
        const data = getReportData();
        if (!data) return;
        const text = `Status: ${data.status}
Optimal solution: ${data.optimal.point}
Objective value: ${format(data.optimal.z)}
Feasible points: ${data.points.length}`;
        try { await navigator.clipboard.writeText(text); } catch (error) { return; }
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = "Copy Result"; }, 1200);
    }

    function animateCounter(el, target) {
        if (!Number.isFinite(target)) return;
        const start = performance.now();
        const tick = (now) => {
            const progress = Math.min(1, (now - start) / 720);
            el.textContent = format(target * (1 - Math.pow(1 - progress, 3)));
            if (progress < 1) requestAnimationFrame(tick);
            else el.textContent = format(target);
        };
        requestAnimationFrame(tick);
    }

    function renderReport(options = {}) {
        const data = getReportData();
        if (!data) return;
        const report = ensureReport();
        report.querySelector("[data-report-date]").textContent = data.completedAt.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
        report.querySelector("[data-report-time]").textContent = data.completedAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        report.querySelector(".report-success").textContent = `Status: ${data.status}`;
        renderSummary(report, data);
        renderGraph(report, data);
        renderModel(report, data);
        renderSteps(report);
        renderEvaluation(report, data);
        renderConclusion(report, data);
        setActiveTab(report, "summary");
        if (options.focus) setTimeout(() => report.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }

    function renderSummary(report, data) {
        const objectiveLabel = data.inputs.sense === "min" ? "Minimum Objective Value" : "Maximum Objective Value";
        const items = [[objectiveLabel, data.status === "optimal" ? format(data.optimal.z) : data.status, "Objective result", data.status === "optimal" ? data.optimal.z : null], ["Optimal Point", data.status === "optimal" ? data.optimal.point : "-", "Best feasible decision", null], ["Feasible Points", String(data.points.length), "Corner points evaluated", data.points.length], ["Optimization Status", data.status, "Engine completed", null]];
        panel(report, "summary").innerHTML = `<div class="report-stat-grid">${items.map((item, index) => `<article class="report-card"><div class="report-card-icon">S${index + 1}</div><div class="report-card-label">${item[0]}</div><div class="report-card-value" data-counter="${item[3] === null ? "" : item[3]}">${item[1]}</div><div class="report-card-note">${item[2]}</div></article>`).join("")}</div>`;
        panel(report, "summary").querySelectorAll("[data-counter]").forEach((el) => animateCounter(el, parseFloat(el.dataset.counter)));
    }

    function renderGraph(report, data) {
        const constraints = data.constraints.map((constraint) => `<div class="report-info-item"><div class="report-info-label">Constraint ${constraint.id}</div><div class="report-info-value">${constraint.a}x₁ + ${constraint.b}x₂ ${constraint.op} ${constraint.rhs}</div></div>`).join("");
        const image = graphDataUrl();
        panel(report, "graph").innerHTML = `<div class="report-graph-layout"><div class="report-graph-shot">${image ? `<img src="${image}" alt="Existing optimization graph snapshot">` : `<div class="report-formula-box">Graph snapshot unavailable.</div>`}<span class="report-arrow"></span><span class="report-graph-label">${data.status === "optimal" ? "Optimal Solution" : data.status}</span></div><aside class="report-side"><h4>Graph Analysis</h4><div class="report-info-list"><div class="report-info-item"><div class="report-info-label">Objective Function</div><div class="report-info-value">Z = ${data.inputs.c1}x₁ + ${data.inputs.c2}x₂</div></div>${constraints}<div class="report-info-item"><div class="report-info-label">Optimal Point</div><div class="report-info-value">${data.status === "optimal" ? data.optimal.point : "-"}</div></div><div class="report-info-item"><div class="report-info-label">Objective Value</div><div class="report-info-value">${data.status === "optimal" ? format(data.optimal.z) : data.status}</div></div></div></aside></div>`;
    }

    function renderModel(report, data) {
        const constraints = data.constraints.map((constraint) => `${constraint.a}x₁ + ${constraint.b}x₂ ${constraint.op} ${constraint.rhs}`).join("<br>");
        panel(report, "model").innerHTML = `<div class="report-model-grid"><article class="report-formula-card" style="grid-column: 1 / -1;"><h4>Mathematical Model</h4><div class="math-subject">Objective Function</div><div class="math-display">${data.inputs.sense === "min" ? "Minimize" : "Maximize"}<br>Z = ${data.inputs.c1}x₁ + ${data.inputs.c2}x₂</div><div class="math-subject">Subject To</div><div class="math-display">${constraints}<br>x₁ ≥ 0<br>x₂ ≥ 0</div></article></div>`;
    }

    function renderSteps(report) {
        const steps = [["Read Objective Function", "Identify objective coefficients."], ["Read Constraints", "Parse every dynamic constraint."], ["Generate Candidates", "Build axis and pairwise intersections."], ["Validate Feasibility", "Keep points satisfying all inequalities."], ["Sort Polygon", "Order feasible vertices by angle."], ["Evaluate Objective", "Substitute every vertex into Z."], ["Compare Values", "Find best objective value."], ["Detect Special Cases", "Report infeasible, unbounded, or multiple optima."]];
        panel(report, "steps").innerHTML = `<div class="report-steps">${steps.map((step, index) => `<article class="report-step" style="animation-delay:${index * 45}ms"><div class="report-step-number">${index + 1}</div><h4>${step[0]}</h4><p>${step[1]}</p></article>`).join("")}</div>`;
    }

    function renderEvaluation(report, data) {
        panel(report, "evaluation").innerHTML = `<div class="report-eval-layout"><div class="report-table-wrap"><table class="report-eval-table"><thead><tr><th>Point</th><th>Calculation</th><th>Z</th><th>Status</th></tr></thead><tbody>${data.points.map((point, index) => `<tr data-eval-row="${index}" class="${point.optimal ? "is-selected" : ""}"><td>${point.point}</td><td>${point.process}</td><td>${format(point.z)}</td><td>${point.status}</td></tr>`).join("")}</tbody></table></div><aside class="report-formula-box" data-formula-box></aside></div>`;
        const rows = Array.from(panel(report, "evaluation").querySelectorAll("[data-eval-row]"));
        const show = (index) => {
            const point = data.points[index] || data.optimal;
            rows.forEach((row) => row.classList.toggle("is-selected", Number(row.dataset.evalRow) === index));
            panel(report, "evaluation").querySelector("[data-formula-box]").innerHTML = `<div class="point">Point ${point.point}</div><div class="calc">Z<br>= ${point.process}<br>= ${format(point.z)}</div>`;
        };
        rows.forEach((row) => row.addEventListener("click", () => show(Number(row.dataset.evalRow))));
        show(Math.max(0, data.points.findIndex((point) => point.optimal)));
    }

    function renderConclusion(report, data) {
        const text = data.status === "optimal" ? `The optimal solution is obtained at point <strong>${data.optimal.point}</strong> because this point satisfies every constraint while producing the best objective value of <strong>${format(data.optimal.z)}</strong>. Therefore, <strong>${data.optimal.point}</strong> is the best decision according to the graphical method.` : `The model currently returns <strong>${data.status}</strong>. This means the dynamic constraint system does not produce a finite optimal solution for the current objective.`;
        panel(report, "conclusion").innerHTML = `<article class="report-conclusion"><h4>Conclusion</h4><p>${text}</p></article>`;
    }

    function watchExistingResults() {
        const tbody = document.getElementById("tabel-body");
        if (!tbody) return;
        let hasRendered = false;
        let pending = 0;
        new MutationObserver(() => {
            clearTimeout(pending);
            pending = setTimeout(() => { renderReport({ focus: hasRendered }); hasRendered = true; }, 180);
        }).observe(tbody, { childList: true, subtree: true });
    }

    window.addEventListener("DOMContentLoaded", () => {
        watchExistingResults();
        const inputSection = document.querySelector(".input-section");
        if (inputSection) inputSection.addEventListener("input", () => setTimeout(() => renderReport({ focus: false }), 180));
    });
    window.addEventListener("load", () => setTimeout(() => renderReport({ focus: false }), 450));
}());


