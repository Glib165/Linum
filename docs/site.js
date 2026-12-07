// Живе тло внутрішніх сторінок Linum і поява блоків під час прокручування.
//
// Тло вибирає атрибут data-field на <body>:
//   dust     пил: частинки повільно дрейфують і з'єднуються лініями, курсор їх притягує
//   net      нейромережа (Linum Intelligence): шари вузлів, сигнали біжать зліва направо
//   neurons  живі нейрони (Linum BioCore): клітини з дендритами, імпульси передаються по аксонах
// Якщо людина просить менше руху (prefers-reduced-motion), малюємо один нерухомий кадр.

(function () {
    "use strict";

    // ---------- Поява блоків ----------
    const reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        const revealObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("shown");
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { rootMargin: "0px 0px -8% 0px" });
        reveals.forEach(function (el) { revealObserver.observe(el); });
    } else {
        reveals.forEach(function (el) { el.classList.add("shown"); });
    }

    // ---------- Полотно ----------
    const canvas = document.getElementById("field");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");
    const mode = document.body.dataset.field || "dust";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rootStyle = getComputedStyle(document.body);
    const accent = (rootStyle.getPropertyValue("--accent") || "#5AA9DA").trim();

    function rgb(hex) {
        const h = hex.replace("#", "");
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    const [AR, AG, AB] = rgb(accent.length === 7 ? accent : "#5AA9DA");
    function col(a) { return "rgba(" + AR + "," + AG + "," + AB + "," + a + ")"; }
    function white(a) { return "rgba(235,235,235," + a + ")"; }

    let W = 0, H = 0, DPR = 1, narrow = false;
    const pointer = { x: -9999, y: -9999 };
    window.addEventListener("pointermove", function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
    window.addEventListener("pointerleave", function () { pointer.x = -9999; pointer.y = -9999; });

    function rand(a, b) { return a + Math.random() * (b - a); }

    // Де малювати головну фігуру: на широкому екрані праворуч від тексту, на вузькому на весь екран
    function area() {
        if (narrow) return { x0: W * 0.04, x1: W * 0.96, y0: H * 0.08, y1: H * 0.62 };
        return { x0: W * 0.46, x1: W * 0.97, y0: H * 0.12, y1: H * 0.9 };
    }

    // ---------- Пил ----------
    let dust = [];
    function makeDust() {
        const n = Math.round(Math.min(170, W * H / 9000));
        dust = [];
        for (let i = 0; i < n; i++) {
            dust.push({ x: rand(0, W), y: rand(0, H), vx: rand(-0.15, 0.15), vy: rand(-0.15, 0.15), r: rand(0.6, 1.8) });
        }
    }
    function drawDust() {
        ctx.clearRect(0, 0, W, H);
        const link = narrow ? 80 : 120;
        for (const p of dust) {
            const dx = pointer.x - p.x, dy = pointer.y - p.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 40000) { p.vx += dx * 0.00003; p.vy += dy * 0.00003; }
            p.vx *= 0.995; p.vy *= 0.995;
            p.x += p.vx + 0.05; p.y += p.vy;
            if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
            if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10;
        }
        ctx.lineWidth = 1;
        for (let i = 0; i < dust.length; i++) {
            const a = dust[i];
            for (let j = i + 1; j < dust.length; j++) {
                const b = dust[j];
                const dx = a.x - b.x, dy = a.y - b.y;
                const d = Math.hypot(dx, dy);
                if (d < link) {
                    ctx.strokeStyle = col(0.16 * (1 - d / link));
                    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
                }
            }
        }
        for (const p of dust) {
            ctx.fillStyle = white(0.55);
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
    }

    // ---------- Нейромережа ----------
    let layers = [], edges = [], pulses = [];
    function makeNet() {
        const A = area();
        const sizes = narrow ? [3, 5, 6, 5, 3] : [4, 7, 9, 9, 7, 4];
        layers = sizes.map(function (count, li) {
            const x = A.x0 + (A.x1 - A.x0) * (li / (sizes.length - 1));
            const nodes = [];
            for (let k = 0; k < count; k++) {
                const y = A.y0 + (A.y1 - A.y0) * ((k + 0.5) / count);
                nodes.push({ x: x, y: y, bx: x, by: y, glow: 0, ph: rand(0, 6.28) });
            }
            return nodes;
        });
        edges = [];
        for (let li = 0; li < layers.length - 1; li++) {
            for (const a of layers[li]) {
                for (const b of layers[li + 1]) {
                    edges.push({ a: a, b: b, w: rand(0.03, 0.12), li: li });
                }
            }
        }
        pulses = [];
    }
    function spawnPulse(from, li) {
        const out = edges.filter(function (e) { return e.a === from; });
        if (!out.length) return;
        const picks = 1 + (Math.random() < 0.35 ? 1 : 0);
        for (let i = 0; i < picks; i++) {
            const e = out[Math.floor(Math.random() * out.length)];
            pulses.push({ e: e, t: 0, speed: rand(0.012, 0.022) });
        }
    }
    function drawNet(time) {
        ctx.clearRect(0, 0, W, H);
        for (const layer of layers) {
            for (const n of layer) {
                n.x = n.bx + Math.sin(time * 0.0006 + n.ph) * 3;
                n.y = n.by + Math.cos(time * 0.0005 + n.ph) * 4;
                const dx = pointer.x - n.x, dy = pointer.y - n.y;
                if (dx * dx + dy * dy < 6400) n.glow = Math.min(1, n.glow + 0.08);
                n.glow *= 0.965;
            }
        }
        ctx.lineWidth = 1;
        for (const e of edges) {
            ctx.strokeStyle = white(e.w * (0.6 + 0.4 * Math.max(e.a.glow, e.b.glow) * 3));
            ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke();
        }
        if (!still && Math.random() < 0.06) {
            const first = layers[0][Math.floor(Math.random() * layers[0].length)];
            first.glow = 1;
            spawnPulse(first, 0);
        }
        for (let i = pulses.length - 1; i >= 0; i--) {
            const p = pulses[i];
            p.t += p.speed;
            const x = p.e.a.x + (p.e.b.x - p.e.a.x) * p.t;
            const y = p.e.a.y + (p.e.b.y - p.e.a.y) * p.t;
            const tail = Math.max(0, p.t - 0.14);
            const tx = p.e.a.x + (p.e.b.x - p.e.a.x) * tail;
            const ty = p.e.a.y + (p.e.b.y - p.e.a.y) * tail;
            const g = ctx.createLinearGradient(tx, ty, x, y);
            g.addColorStop(0, col(0));
            g.addColorStop(1, col(0.9));
            ctx.strokeStyle = g;
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
            if (p.t >= 1) {
                pulses.splice(i, 1);
                p.e.b.glow = 1;
                if (pulses.length < 60) spawnPulse(p.e.b, p.e.li + 1);
            }
        }
        for (const layer of layers) {
            for (const n of layer) {
                if (n.glow > 0.02) {
                    const r = 18 * n.glow + 4;
                    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, r);
                    g.addColorStop(0, col(0.55 * n.glow));
                    g.addColorStop(1, col(0));
                    ctx.fillStyle = g;
                    ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = "#000";
                ctx.strokeStyle = n.glow > 0.2 ? col(0.95) : white(0.5);
                ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.arc(n.x, n.y, narrow ? 3.2 : 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
        }
    }

    // ---------- Живі нейрони ----------
    let cells = [], axons = [], spikes = [];
    function branch(path, x, y, angle, len, depth) {
        const steps = 6;
        let cx = x, cy = y, a = angle;
        path.moveTo(cx, cy);
        for (let s = 0; s < steps; s++) {
            a += rand(-0.35, 0.35);
            cx += Math.cos(a) * len / steps;
            cy += Math.sin(a) * len / steps;
            path.lineTo(cx, cy);
        }
        if (depth > 0) {
            const kids = 2;
            for (let k = 0; k < kids; k++) {
                branch(path, cx, cy, a + rand(-0.7, 0.7), len * rand(0.5, 0.72), depth - 1);
            }
        }
    }
    function makeNeurons() {
        const A = area();
        const count = narrow ? 8 : 13;
        cells = [];
        let tries = 0;
        while (cells.length < count && tries < 600) {
            tries++;
            const x = rand(A.x0, A.x1), y = rand(A.y0, A.y1);
            const minGap = narrow ? 70 : 110;
            if (cells.some(function (c) { return Math.hypot(c.x - x, c.y - y) < minGap; })) continue;
            const r = rand(5, 8);
            const dendrites = new Path2D();
            const arms = Math.floor(rand(4, 7));
            const reach = narrow ? 34 : 52;
            for (let k = 0; k < arms; k++) {
                branch(dendrites, x, y, (k / arms) * Math.PI * 2 + rand(-0.3, 0.3), rand(reach * 0.6, reach), 2);
            }
            cells.push({ x: x, y: y, r: r, d: dendrites, glow: 0, cool: rand(0, 200) });
        }
        axons = [];
        cells.forEach(function (c, i) {
            const near = cells
                .map(function (o, j) { return { o: o, j: j, d: Math.hypot(o.x - c.x, o.y - c.y) }; })
                .filter(function (n) { return n.j !== i; })
                .sort(function (p, q) { return p.d - q.d; })
                .slice(0, 2);
            near.forEach(function (n) {
                const mx = (c.x + n.o.x) / 2 + rand(-60, 60);
                const my = (c.y + n.o.y) / 2 + rand(-60, 60);
                axons.push({ from: c, to: n.o, mx: mx, my: my });
            });
        });
        spikes = [];
    }
    function quad(a, t) {
        const u = 1 - t;
        return {
            x: u * u * a.from.x + 2 * u * t * a.mx + t * t * a.to.x,
            y: u * u * a.from.y + 2 * u * t * a.my + t * t * a.to.y,
        };
    }
    function fire(cell) {
        if (cell.cool > 0) return;
        cell.glow = 1;
        cell.cool = 90;
        axons.forEach(function (a) {
            if (a.from === cell && Math.random() < 0.8) spikes.push({ a: a, t: 0, speed: rand(0.008, 0.014) });
        });
    }
    function drawNeurons(time) {
        ctx.clearRect(0, 0, W, H);
        ctx.lineCap = "round";
        for (const a of axons) {
            ctx.strokeStyle = white(0.07);
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.from.x, a.from.y); ctx.quadraticCurveTo(a.mx, a.my, a.to.x, a.to.y); ctx.stroke();
        }
        for (const c of cells) {
            const dx = pointer.x - c.x, dy = pointer.y - c.y;
            if (dx * dx + dy * dy < 3600) fire(c);
            if (c.cool > 0) c.cool--;
            c.glow *= 0.96;
            ctx.strokeStyle = c.glow > 0.05 ? col(0.25 + 0.5 * c.glow) : white(0.16);
            ctx.lineWidth = 0.9;
            ctx.stroke(c.d);
        }
        if (!still && Math.random() < 0.025) fire(cells[Math.floor(Math.random() * cells.length)]);
        for (let i = spikes.length - 1; i >= 0; i--) {
            const s = spikes[i];
            s.t += s.speed;
            const p = quad(s.a, Math.min(s.t, 1));
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
            g.addColorStop(0, col(0.9));
            g.addColorStop(1, col(0));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill();
            if (s.t >= 1) {
                spikes.splice(i, 1);
                if (Math.random() < 0.55) fire(s.a.to);
            }
        }
        for (const c of cells) {
            const breathe = 1 + Math.sin(time * 0.002 + c.x) * 0.06;
            if (c.glow > 0.03) {
                const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 40 * c.glow + 8);
                g.addColorStop(0, col(0.5 * c.glow));
                g.addColorStop(1, col(0));
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(c.x, c.y, 40 * c.glow + 8, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = c.glow > 0.1 ? col(0.85) : "rgba(60,40,38,0.95)";
            ctx.strokeStyle = col(0.6);
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(c.x, c.y, c.r * breathe, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
    }

    const modes = {
        dust: { make: makeDust, draw: drawDust },
        net: { make: makeNet, draw: drawNet },
        neurons: { make: makeNeurons, draw: drawNeurons },
    };
    const active = modes[mode] || modes.dust;

    function resize() {
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth;
        H = window.innerHeight;
        narrow = W < 760;
        canvas.width = Math.round(W * DPR);
        canvas.height = Math.round(H * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        active.make();
    }

    let lastW = 0;
    window.addEventListener("resize", function () {
        // На телефоні висота змінюється, коли ховається адресний рядок: перебудовуємо лише при зміні ширини
        if (window.innerWidth !== lastW) { lastW = window.innerWidth; resize(); }
    });
    lastW = window.innerWidth;
    resize();

    if (still) {
        for (let i = 0; i < 60; i++) active.draw(i * 16);
        return;
    }

    let running = true;
    document.addEventListener("visibilitychange", function () {
        running = !document.hidden;
        if (running) requestAnimationFrame(loop);
    });
    function loop(time) {
        if (!running) return;
        active.draw(time);
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})();
