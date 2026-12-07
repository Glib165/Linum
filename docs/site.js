// Живе тло внутрішніх сторінок Linum і поява блоків під час прокручування.
//
// Тло вибирає атрибут data-field на <body>:
//   aurora   Можливості: м'яке сяйво повільно переливається на нічному синьому
//   net      Linum Intelligence: тривимірна нейромережа обертається, сигнали біжать шарами
//   neurons  Linum BioCore: живі нейрони з дендритами, що звужуються, і світними імпульсами
//   none     просто колір сторінки (його задає CSS) і плівкове зерно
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

    // ---------- Плівкове зерно (на всіх сторінках) ----------
    (function addGrain() {
        const size = 160;
        const c = document.createElement("canvas");
        c.width = size; c.height = size;
        const g = c.getContext("2d");
        const img = g.createImageData(size, size);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.random() * 255;
            img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
            img.data[i + 3] = Math.random() * 18;
        }
        g.putImageData(img, 0, 0);
        const layer = document.createElement("div");
        layer.className = "grain";
        layer.style.backgroundImage = "url(" + c.toDataURL() + ")";
        const field = document.getElementById("field");
        if (field) field.after(layer); else document.body.prepend(layer);
    })();

    const canvas = document.getElementById("field");
    const mode = document.body.dataset.field || "none";
    if (!canvas || !canvas.getContext || mode === "none") return;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, DPR = 1, narrow = false;
    const pointer = { x: 0.5, y: 0.5, px: -9999, py: -9999, sx: 0.5, sy: 0.5 };
    window.addEventListener("pointermove", function (e) {
        pointer.px = e.clientX; pointer.py = e.clientY;
        pointer.x = e.clientX / W; pointer.y = e.clientY / H;
    }, { passive: true });
    document.addEventListener("pointerleave", function () { pointer.px = -9999; pointer.py = -9999; });

    function rand(a, b) { return a + Math.random() * (b - a); }

    // Кругла світна пляма, намальована один раз: ядро білясте, край кольоровий і прозорий
    function sprite(r, g, b, core) {
        const s = 128;
        const c = document.createElement("canvas");
        c.width = s; c.height = s;
        const x = c.getContext("2d");
        const grad = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        grad.addColorStop(0, "rgba(255,255,255," + core + ")");
        grad.addColorStop(0.08, "rgba(" + r + "," + g + "," + b + ",0.9)");
        grad.addColorStop(0.25, "rgba(" + r + "," + g + "," + b + ",0.35)");
        grad.addColorStop(0.55, "rgba(" + r + "," + g + "," + b + ",0.08)");
        grad.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",0)");
        x.fillStyle = grad;
        x.fillRect(0, 0, s, s);
        return c;
    }
    function blit(img, x, y, size, alpha) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    }

    // =====================================================================
    // Сяйво (Можливості)
    // =====================================================================
    // Малюємо в маленькому полотні, а браузер розтягує його: виходить ідеально м'яко і дешево.
    const aurora = {
        blobs: [],
        make: function () {
            canvas.width = Math.max(64, Math.round(W / 7));
            canvas.height = Math.max(64, Math.round(H / 7));
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            this.blobs = [
                { c: [40, 110, 200], r: 0.75, fx: 0.00011, fy: 0.00009, ox: 0.78, oy: 0.25, ax: 0.18, ay: 0.16, a: 0.75 },
                { c: [90, 169, 218], r: 0.55, fx: 0.00014, fy: 0.00012, ox: 0.6, oy: 0.65, ax: 0.25, ay: 0.2, a: 0.55 },
                { c: [30, 200, 210], r: 0.42, fx: 0.00018, fy: 0.00008, ox: 0.92, oy: 0.75, ax: 0.12, ay: 0.2, a: 0.32 },
                { c: [229, 140, 126], r: 0.38, fx: 0.00009, fy: 0.00015, ox: 0.3, oy: 0.95, ax: 0.22, ay: 0.08, a: 0.28 },
                { c: [70, 60, 170], r: 0.6, fx: 0.00007, fy: 0.0001, ox: 0.15, oy: 0.1, ax: 0.15, ay: 0.12, a: 0.4 },
            ];
        },
        draw: function (t) {
            const w = canvas.width, h = canvas.height, m = Math.max(w, h);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#040A12";
            ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = "lighter";
            pointer.sx += (pointer.x - pointer.sx) * 0.02;
            pointer.sy += (pointer.y - pointer.sy) * 0.02;
            for (const b of this.blobs) {
                const x = (b.ox + Math.sin(t * b.fx + b.ox * 9) * b.ax + (pointer.sx - 0.5) * 0.06) * w;
                const y = (b.oy + Math.cos(t * b.fy + b.oy * 7) * b.ay + (pointer.sy - 0.5) * 0.06) * h;
                const r = b.r * m * (1 + Math.sin(t * 0.0002 + b.ox * 5) * 0.12);
                const g = ctx.createRadialGradient(x, y, 0, x, y, r);
                g.addColorStop(0, "rgba(" + b.c.join(",") + "," + (0.5 * b.a) + ")");
                g.addColorStop(0.5, "rgba(" + b.c.join(",") + "," + (0.16 * b.a) + ")");
                g.addColorStop(1, "rgba(" + b.c.join(",") + ",0)");
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, w, h);
            }
            ctx.globalCompositeOperation = "source-over";
        },
    };

    // =====================================================================
    // Тривимірна нейромережа (Linum Intelligence)
    // =====================================================================
    const net = {
        nodes: [], layers: [], edges: [], pulses: [], stars: [],
        glow: null, glowSoft: null, star: null,
        make: function () {
            this.glow = this.glow || sprite(90, 169, 218, 1);
            this.glowSoft = this.glowSoft || sprite(120, 200, 255, 0.5);
            this.star = this.star || sprite(180, 210, 255, 0.8);
            const sizes = narrow ? [5, 9, 12, 9, 5] : [6, 11, 16, 18, 16, 11, 6];
            const L = sizes.length;
            this.layers = [];
            this.nodes = [];
            sizes.forEach(function (count, li) {
                const layer = [];
                const radius = 1.05 * Math.sqrt(count / 18) + 0.25;
                for (let k = 0; k < count; k++) {
                    // Соняшникове розміщення: рівномірно, але живо
                    const r = radius * Math.sqrt((k + 0.5) / count);
                    const a = k * 2.39996 + li;
                    const node = {
                        x: (li - (L - 1) / 2) * 0.62,
                        y: r * Math.sin(a) * 1.15,
                        z: r * Math.cos(a),
                        li: li, glow: 0, ph: rand(0, 6.28),
                    };
                    layer.push(node);
                    net.nodes.push(node);
                }
                net.layers.push(layer);
            });
            this.edges = [];
            for (let li = 0; li < L - 1; li++) {
                for (const a of this.layers[li]) {
                    const next = this.layers[li + 1].slice().sort(function (p, q) {
                        return Math.hypot(p.y - a.y, p.z - a.z) - Math.hypot(q.y - a.y, q.z - a.z);
                    });
                    const k = 3 + Math.floor(Math.random() * 2);
                    for (let i = 0; i < k; i++) {
                        const b = next[Math.min(next.length - 1, i + Math.floor(Math.random() * 2))];
                        this.edges.push({ a: a, b: b });
                    }
                }
            }
            this.stars = [];
            for (let i = 0; i < (narrow ? 160 : 320); i++) {
                const r = rand(2.2, 6);
                const th = rand(0, 6.28), ph = Math.acos(rand(-1, 1));
                this.stars.push({ x: r * Math.sin(ph) * Math.cos(th), y: r * Math.sin(ph) * Math.sin(th) * 0.7, z: r * Math.cos(ph), s: rand(0.5, 1.4) });
            }
            this.pulses = [];
        },
        project: function (p, cosA, sinA, cosB, sinB, cx, cy, unit) {
            const x1 = p.x * cosA - p.z * sinA;
            const z1 = p.x * sinA + p.z * cosA;
            const y2 = p.y * cosB - z1 * sinB;
            const z2 = p.y * sinB + z1 * cosB;
            const d = 5.2 / (5.2 + z2);
            return { x: cx + x1 * d * unit, y: cy + y2 * d * unit, d: d, z: z2 };
        },
        send: function (from) {
            const out = this.edges.filter(function (e) { return e.a === from; });
            if (!out.length) return;
            const picks = Math.random() < 0.4 ? 2 : 1;
            for (let i = 0; i < picks; i++) {
                this.pulses.push({ e: out[Math.floor(Math.random() * out.length)], t: 0, v: rand(0.011, 0.02) });
            }
        },
        draw: function (t) {
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.clearRect(0, 0, W, H);
            pointer.sx += (pointer.x - pointer.sx) * 0.03;
            pointer.sy += (pointer.y - pointer.sy) * 0.03;
            const A = t * 0.00009 + (pointer.sx - 0.5) * 0.6 + 0.5;
            const B = -0.22 + (pointer.sy - 0.5) * 0.3;
            const cosA = Math.cos(A), sinA = Math.sin(A), cosB = Math.cos(B), sinB = Math.sin(B);
            const cx = narrow ? W * 0.5 : W * 0.68;
            const cy = narrow ? H * 0.3 : H * 0.52;
            const unit = narrow ? Math.min(W, H) * 0.36 : Math.min(W * 0.5, H) * 0.36;

            // Зорі на тлі: обертаються повільніше, дають глибину
            ctx.globalCompositeOperation = "lighter";
            const cosS = Math.cos(A * 0.4), sinS = Math.sin(A * 0.4);
            for (const s of this.stars) {
                const p = this.project(s, cosS, sinS, cosB, sinB, cx, cy, unit);
                if (p.d <= 0) continue;
                blit(this.star, p.x, p.y, 6 * s.s * p.d, 0.35 * Math.min(1, p.d));
            }

            for (const n of this.nodes) {
                n.p = this.project({ x: n.x, y: n.y + Math.sin(t * 0.0007 + n.ph) * 0.025, z: n.z }, cosA, sinA, cosB, sinB, cx, cy, unit);
                const dx = pointer.px - n.p.x, dy = pointer.py - n.p.y;
                if (dx * dx + dy * dy < 2500) { if (n.glow < 0.5) this.send(n); n.glow = 1; }
                n.glow *= 0.955;
            }

            // Зв'язки: ближчі яскравіші
            ctx.lineWidth = 1;
            for (const e of this.edges) {
                const a = e.a.p, b = e.b.p;
                const depth = Math.max(0, Math.min(1, ((a.d + b.d) / 2 - 0.78) / 0.45));
                const lit = Math.max(e.a.glow, e.b.glow);
                ctx.globalAlpha = 0.05 + depth * 0.13 + lit * 0.25;
                ctx.strokeStyle = lit > 0.2 ? "rgb(120,195,240)" : "rgb(150,185,215)";
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }

            // Сигнали
            if (!still && Math.random() < 0.09) {
                const first = this.layers[0][Math.floor(Math.random() * this.layers[0].length)];
                first.glow = 1;
                this.send(first);
            }
            for (let i = this.pulses.length - 1; i >= 0; i--) {
                const p = this.pulses[i];
                p.t += p.v;
                const a = p.e.a.p, b = p.e.b.p;
                const tt = Math.min(p.t, 1);
                const x = a.x + (b.x - a.x) * tt, y = a.y + (b.y - a.y) * tt;
                const tail = Math.max(0, tt - 0.35);
                const tx = a.x + (b.x - a.x) * tail, ty = a.y + (b.y - a.y) * tail;
                const grad = ctx.createLinearGradient(tx, ty, x, y);
                grad.addColorStop(0, "rgba(90,169,218,0)");
                grad.addColorStop(1, "rgba(170,225,255,0.95)");
                ctx.globalAlpha = 1;
                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.8 * a.d;
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
                blit(this.glow, x, y, 26 * a.d, 0.9);
                if (p.t >= 1) {
                    this.pulses.splice(i, 1);
                    p.e.b.glow = 1;
                    if (this.pulses.length < 90) this.send(p.e.b);
                }
            }

            // Вузли: далекі менші й тьмяніші, як не в фокусі
            const order = this.nodes.slice().sort(function (p, q) { return q.p.z - p.p.z; });
            for (const n of order) {
                const d = n.p.d;
                const focus = Math.max(0.25, Math.min(1, (d - 0.7) / 0.5));
                blit(this.glowSoft, n.p.x, n.p.y, (22 + n.glow * 70) * d, (0.25 + n.glow * 0.6) * focus);
                blit(this.glow, n.p.x, n.p.y, (9 + n.glow * 10) * d, 0.55 + 0.45 * focus);
            }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
        },
    };

    // =====================================================================
    // Живі нейрони (Linum BioCore)
    // =====================================================================
    // Нейрони малюються один раз на окремих полотнах (далекий шар розмитий), а кожен кадр
    // зверху малюються лише спалахи, імпульси і підсвічені гілки того нейрона, що спрацював.
    const bio = {
        cells: [], axons: [], spikes: [], motes: [],
        far: null, near: null, spark: null, soft: null, gold: null,
        branch: function (out, x, y, angle, len, width, depth) {
            const steps = 7;
            let cx = x, cy = y, a = angle;
            const pts = [[cx, cy]];
            for (let s = 0; s < steps; s++) {
                a += rand(-0.28, 0.28);
                cx += Math.cos(a) * len / steps;
                cy += Math.sin(a) * len / steps;
                pts.push([cx, cy]);
            }
            out.push({ pts: pts, w0: width, w1: width * 0.45 });
            if (depth > 0) {
                const kids = Math.random() < 0.3 ? 3 : 2;
                for (let k = 0; k < kids; k++) {
                    this.branch(out, cx, cy, a + rand(-0.75, 0.75), len * rand(0.55, 0.78), width * 0.55, depth - 1);
                }
            }
        },
        neuron: function (x, y, scale) {
            const arms = [];
            const n = Math.floor(rand(5, 8));
            for (let k = 0; k < n; k++) {
                this.branch(arms, x, y, (k / n) * Math.PI * 2 + rand(-0.35, 0.35), rand(38, 70) * scale, 3.2 * scale, 3);
            }
            const path = new Path2D();
            for (const b of arms) {
                path.moveTo(b.pts[0][0], b.pts[0][1]);
                for (let i = 1; i < b.pts.length; i++) path.lineTo(b.pts[i][0], b.pts[i][1]);
            }
            return { x: x, y: y, r: rand(6, 9) * scale, scale: scale, arms: arms, path: path, glow: 0, cool: rand(0, 120), tint: Math.random() < 0.25 ? "gold" : "coral" };
        },
        paintNeuron: function (g, c, alpha) {
            g.lineCap = "round";
            g.lineJoin = "round";
            // Гілки звужуються до кінців
            for (const b of c.arms) {
                for (let i = 1; i < b.pts.length; i++) {
                    const k = i / (b.pts.length - 1);
                    g.lineWidth = Math.max(0.35, b.w0 + (b.w1 - b.w0) * k);
                    g.strokeStyle = c.tint === "gold"
                        ? "rgba(242,184,128," + (alpha * (0.75 - k * 0.35)) + ")"
                        : "rgba(229,140,126," + (alpha * (0.75 - k * 0.35)) + ")";
                    g.beginPath();
                    g.moveTo(b.pts[i - 1][0], b.pts[i - 1][1]);
                    g.lineTo(b.pts[i][0], b.pts[i][1]);
                    g.stroke();
                }
            }
            // Тіло клітини з ядром
            const halo = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 3.2);
            halo.addColorStop(0, "rgba(255,170,150," + (0.35 * alpha) + ")");
            halo.addColorStop(1, "rgba(255,170,150,0)");
            g.fillStyle = halo;
            g.beginPath(); g.arc(c.x, c.y, c.r * 3.2, 0, Math.PI * 2); g.fill();
            const body = g.createRadialGradient(c.x - c.r * 0.3, c.y - c.r * 0.3, 0, c.x, c.y, c.r);
            body.addColorStop(0, "rgba(255,226,214," + alpha + ")");
            body.addColorStop(0.55, "rgba(222,120,104," + alpha + ")");
            body.addColorStop(1, "rgba(120,48,40," + alpha + ")");
            g.fillStyle = body;
            g.beginPath(); g.arc(c.x, c.y, c.r, 0, Math.PI * 2); g.fill();
            g.fillStyle = "rgba(90,30,26," + (0.55 * alpha) + ")";
            g.beginPath(); g.arc(c.x + c.r * 0.15, c.y + c.r * 0.1, c.r * 0.38, 0, Math.PI * 2); g.fill();
        },
        layer: function () {
            const c = document.createElement("canvas");
            c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
            const g = c.getContext("2d");
            g.setTransform(DPR, 0, 0, DPR, 0, 0);
            return { c: c, g: g };
        },
        make: function () {
            this.spark = this.spark || sprite(255, 190, 170, 1);
            this.soft = this.soft || sprite(229, 120, 100, 0.4);
            this.gold = this.gold || sprite(242, 184, 128, 0.6);
            const self = this;
            const x0 = narrow ? -0.05 * W : W * 0.36, x1 = W * 1.05;
            const y0 = -0.05 * H, y1 = narrow ? H * 0.4 : H * 1.05;

            // Далекий шар: дрібні розмиті нейрони, як поза фокусом мікроскопа
            // Малюємо чітко на тимчасовому полотні, а розмиваємо один раз цілим шаром
            const sharp = this.layer();
            for (let i = 0; i < (narrow ? 8 : 14); i++) {
                self.paintNeuron(sharp.g, this.neuron(rand(-0.05 * W, W * 1.05), rand(y0, H * 1.05), rand(0.45, 0.7)), 0.35);
            }
            this.far = this.layer();
            this.far.g.setTransform(1, 0, 0, 1, 0, 0);
            this.far.g.filter = "blur(" + Math.round((narrow ? 2 : 3) * DPR) + "px)";
            this.far.g.drawImage(sharp.c, 0, 0);
            this.far.g.filter = "none";

            // Ближній шар: великі чіткі нейрони, вони ж і спрацьовують
            this.cells = [];
            let tries = 0;
            const count = narrow ? 6 : 11;
            while (this.cells.length < count && tries < 800) {
                tries++;
                const x = rand(x0, x1), y = rand(y0, y1);
                const gap = narrow ? 80 : 150;
                if (this.cells.some(function (c) { return Math.hypot(c.x - x, c.y - y) < gap; })) continue;
                this.cells.push(this.neuron(x, y, rand(0.9, 1.35) * (narrow ? 0.8 : 1)));
            }
            this.near = this.layer();

            // Аксони: довгі хвилясті волокна до сусідніх нейронів
            this.axons = [];
            this.cells.forEach(function (c, i) {
                const near = self.cells
                    .map(function (o, j) { return { o: o, j: j, d: Math.hypot(o.x - c.x, o.y - c.y) }; })
                    .filter(function (n) { return n.j !== i; })
                    .sort(function (p, q) { return p.d - q.d; })
                    .slice(0, 2);
                near.forEach(function (n) {
                    const pts = [];
                    const nx = -(n.o.y - c.y) / n.d, ny = (n.o.x - c.x) / n.d;
                    const bend = rand(-0.25, 0.25) * n.d;
                    const waves = rand(1.5, 3), amp = rand(4, 9), ph = rand(0, 6.28);
                    for (let s = 0; s <= 60; s++) {
                        const t = s / 60;
                        const arc = Math.sin(t * Math.PI) * bend + Math.sin(t * Math.PI * 2 * waves + ph) * amp * Math.sin(t * Math.PI);
                        pts.push([c.x + (n.o.x - c.x) * t + nx * arc, c.y + (n.o.y - c.y) * t + ny * arc]);
                    }
                    self.axons.push({ from: c, to: n.o, pts: pts });
                });
            });
            const ng = this.near.g;
            ng.lineCap = "round";
            for (const a of this.axons) {
                ng.lineWidth = 1.1;
                ng.strokeStyle = "rgba(229,140,126,0.22)";
                ng.beginPath();
                a.pts.forEach(function (p, k) { if (k) ng.lineTo(p[0], p[1]); else ng.moveTo(p[0], p[1]); });
                ng.stroke();
            }
            this.cells.forEach(function (c) { self.paintNeuron(ng, c, 0.9); });

            // Пилинки в рідині навколо клітин
            this.motes = [];
            for (let i = 0; i < (narrow ? 40 : 90); i++) {
                this.motes.push({ x: rand(0, W), y: rand(0, H), z: rand(0.3, 1), vx: rand(-0.08, 0.08), vy: rand(-0.12, -0.02) });
            }
            this.spikes = [];
        },
        fire: function (c) {
            if (c.cool > 0) return;
            c.glow = 1;
            c.cool = 110;
            const self = this;
            this.axons.forEach(function (a) {
                if (a.from === c && Math.random() < 0.85) self.spikes.push({ a: a, t: 0, v: rand(0.006, 0.011) });
            });
            // Імпульси біжать і по власних дендритах від тіла до кінчиків
            c.arms.forEach(function (b) {
                if (Math.random() < 0.35) self.spikes.push({ a: { pts: b.pts, to: null }, t: 0, v: rand(0.02, 0.035), small: true });
            });
        },
        along: function (pts, t) {
            const f = t * (pts.length - 1);
            const i = Math.min(pts.length - 2, Math.floor(f));
            const k = f - i;
            return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
        },
        draw: function (t) {
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.clearRect(0, 0, W, H);
            pointer.sx += (pointer.x - pointer.sx) * 0.03;
            pointer.sy += (pointer.y - pointer.sy) * 0.03;
            const ox = (pointer.sx - 0.5), oy = (pointer.sy - 0.5);

            // Паралакс: далекий шар рухається менше за ближній
            ctx.drawImage(this.far.c, -ox * 10, -oy * 10, W, H);

            ctx.globalCompositeOperation = "lighter";
            for (const m of this.motes) {
                m.x += m.vx; m.y += m.vy;
                if (m.y < -10) { m.y = H + 10; m.x = rand(0, W); }
                if (m.x < -10) m.x = W + 10; if (m.x > W + 10) m.x = -10;
                blit(this.soft, m.x - ox * 16 * m.z, m.y - oy * 16 * m.z, 10 * m.z + 2, 0.18 * m.z);
            }
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            const nx = -ox * 22, ny = -oy * 22;
            ctx.drawImage(this.near.c, nx, ny, W, H);

            ctx.save();
            ctx.translate(nx, ny);
            ctx.globalCompositeOperation = "lighter";
            for (const c of this.cells) {
                const dx = pointer.px - nx - c.x, dy = pointer.py - ny - c.y;
                if (dx * dx + dy * dy < 4900) this.fire(c);
                if (c.cool > 0) c.cool--;
                c.glow *= 0.965;
                if (c.glow > 0.03) {
                    // Підсвічуємо гілки нейрона, що спрацював
                    ctx.globalAlpha = c.glow * 0.8;
                    ctx.strokeStyle = c.tint === "gold" ? "rgb(255,205,150)" : "rgb(255,160,140)";
                    ctx.lineWidth = 1.2;
                    ctx.stroke(c.path);
                    blit(this.soft, c.x, c.y, 160 * c.glow * c.scale + 30, 0.9 * c.glow);
                    blit(this.spark, c.x, c.y, 40 * c.scale, c.glow);
                }
                const breathe = 0.5 + 0.5 * Math.sin(t * 0.0015 + c.x * 0.05);
                blit(this.soft, c.x, c.y, 60 * c.scale, 0.12 + 0.1 * breathe);
            }
            if (!still && Math.random() < 0.03) this.fire(this.cells[Math.floor(Math.random() * this.cells.length)]);
            for (let i = this.spikes.length - 1; i >= 0; i--) {
                const s = this.spikes[i];
                s.t += s.v;
                const p = this.along(s.a.pts, Math.min(s.t, 1));
                if (s.small) {
                    blit(this.spark, p[0], p[1], 14, 0.8 * (1 - s.t));
                } else {
                    for (let k = 1; k <= 5; k++) {
                        const q = this.along(s.a.pts, Math.max(0, Math.min(s.t, 1) - k * 0.012));
                        blit(this.soft, q[0], q[1], 16 - k * 2, 0.35 - k * 0.05);
                    }
                    blit(this.soft, p[0], p[1], 46, 0.6);
                    blit(this.spark, p[0], p[1], 20, 1);
                }
                if (s.t >= 1) {
                    this.spikes.splice(i, 1);
                    if (s.a.to && Math.random() < 0.6) this.fire(s.a.to);
                }
            }
            ctx.restore();
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
        },
    };

    const modes = { aurora: aurora, net: net, neurons: bio };
    const active = modes[mode];
    if (!active) return;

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

    // Під час прокручування тло трохи гасне, щоб текст нижче читався легко
    function fade() {
        const k = Math.min(window.scrollY / (H || 1), 1);
        canvas.style.opacity = String(1 - k * (mode === "aurora" ? 0.35 : 0.5));
    }
    window.addEventListener("scroll", fade, { passive: true });

    let lastW = 0;
    window.addEventListener("resize", function () {
        // На телефоні висота змінюється, коли ховається адресний рядок: перебудовуємо лише при зміні ширини
        if (window.innerWidth !== lastW) { lastW = window.innerWidth; resize(); }
    });
    lastW = window.innerWidth;
    resize();
    fade();

    if (still) {
        for (let i = 0; i < 90; i++) active.draw(i * 16);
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
