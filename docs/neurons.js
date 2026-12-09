// Фон секції Linum BioCore: мережа нейронів, по якій біжать імпульси.
// Нейрон спалахує, коли до нього доходить імпульс, і передає його далі по зв'язках.
// Курсор миші теж збуджує нейрони поруч. Без бібліотек, лише полотно (canvas).
(function () {
    "use strict";

    var canvas = document.getElementById("neurons");
    if (!canvas) return;
    var section = canvas.parentElement;
    var ctx = canvas.getContext("2d");
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var ACCENT = "90, 169, 218";
    var width = 0, height = 0, ratio = 1;
    var nodes = [], edges = [], pulses = [];
    var staticLayer = document.createElement("canvas");
    var glowSprite = makeGlow();
    var mouse = { x: -999, y: -999 };
    var running = false, last = 0, nextSpark = 0;

    // Мʼякий круг світла: малюється один раз і потім лише масштабується
    function makeGlow() {
        var size = 64, sprite = document.createElement("canvas");
        sprite.width = sprite.height = size;
        var g = sprite.getContext("2d");
        var grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        grad.addColorStop(0, "rgba(" + ACCENT + ", 1)");
        grad.addColorStop(0.35, "rgba(" + ACCENT + ", 0.35)");
        grad.addColorStop(1, "rgba(" + ACCENT + ", 0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return sprite;
    }

    function rand(a, b) { return a + Math.random() * (b - a); }

    // Нейрони розкидані так, щоб не лягати один на одного
    function placeNodes() {
        nodes = [];
        var count = Math.max(14, Math.min(42, Math.round(width * height / 36000)));
        var minGap = Math.sqrt(width * height / count) * 0.62;
        var tries = 0;
        while (nodes.length < count && tries < count * 60) {
            tries++;
            var x = rand(width * 0.03, width * 0.97), y = rand(height * 0.06, height * 0.94);
            var free = true;
            for (var i = 0; i < nodes.length; i++) {
                if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < minGap) { free = false; break; }
            }
            if (free) nodes.push({ x: x, y: y, r: rand(3, 5.5), glow: 0, rest: 0, links: [] });
        }
    }

    // Кожен нейрон тягнеться до трьох найближчих сусідів вигнутим відростком
    function linkNodes() {
        edges = [];
        var seen = {};
        nodes.forEach(function (a, i) {
            var order = nodes.map(function (b, j) {
                return { j: j, d: Math.hypot(a.x - b.x, a.y - b.y) };
            }).filter(function (o) { return o.j !== i; }).sort(function (p, q) { return p.d - q.d; });
            for (var k = 0; k < 3 && k < order.length; k++) {
                var j = order[k].j, key = i < j ? i + "-" + j : j + "-" + i;
                if (seen[key]) continue;
                seen[key] = true;
                var b = nodes[j], len = order[k].d, bend = rand(-0.22, 0.22) * len;
                var edge = {
                    a: i, b: j,
                    cx: (a.x + b.x) / 2 - (b.y - a.y) / len * bend,
                    cy: (a.y + b.y) / 2 + (b.x - a.x) / len * bend,
                    len: len * 1.06
                };
                edges.push(edge);
                a.links.push(edges.length - 1);
                b.links.push(edges.length - 1);
            }
        });
    }

    function point(edge, t) {
        var a = nodes[edge.a], b = nodes[edge.b], u = 1 - t;
        return {
            x: u * u * a.x + 2 * u * t * edge.cx + t * t * b.x,
            y: u * u * a.y + 2 * u * t * edge.cy + t * t * b.y
        };
    }

    // Дендрити: гілки, що розходяться від тіла нейрона і двічі розгалужуються
    function branch(g, x, y, angle, length, depth, widthLine) {
        var x2 = x + Math.cos(angle) * length, y2 = y + Math.sin(angle) * length;
        g.lineWidth = widthLine;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo((x + x2) / 2 + rand(-6, 6), (y + y2) / 2 + rand(-6, 6), x2, y2);
        g.stroke();
        if (depth > 0) {
            branch(g, x2, y2, angle + rand(0.3, 0.8), length * 0.62, depth - 1, widthLine * 0.7);
            branch(g, x2, y2, angle - rand(0.3, 0.8), length * 0.62, depth - 1, widthLine * 0.7);
        }
    }

    // Нерухома частина (зв'язки, дендрити, тіла) малюється один раз на окреме полотно
    function paintStatic() {
        staticLayer.width = canvas.width;
        staticLayer.height = canvas.height;
        var g = staticLayer.getContext("2d");
        g.scale(ratio, ratio);
        g.lineCap = "round";

        g.strokeStyle = "rgba(" + ACCENT + ", 0.22)";
        g.lineWidth = 1.1;
        edges.forEach(function (e) {
            var a = nodes[e.a], b = nodes[e.b];
            g.beginPath();
            g.moveTo(a.x, a.y);
            g.quadraticCurveTo(e.cx, e.cy, b.x, b.y);
            g.stroke();
        });

        nodes.forEach(function (n) {
            g.strokeStyle = "rgba(" + ACCENT + ", 0.30)";
            var spokes = Math.round(rand(5, 8));
            for (var s = 0; s < spokes; s++) {
                branch(g, n.x, n.y, rand(0, Math.PI * 2), rand(22, 46), 2, 1.1);
            }
            g.fillStyle = "rgba(190, 225, 250, 0.9)";
            g.beginPath();
            g.arc(n.x, n.y, n.r, 0, Math.PI * 2);
            g.fill();
        });
    }

    function resize() {
        ratio = Math.min(window.devicePixelRatio || 1, 2);
        width = section.clientWidth;
        height = section.clientHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        pulses = [];
        placeNodes();
        linkNodes();
        paintStatic();
        draw();
    }

    // Нейрон спалахує і з певною ймовірністю відправляє імпульс кожним зв'язком
    function fire(index, from) {
        var n = nodes[index];
        if (n.rest > 0) return;
        n.glow = 1;
        n.rest = 0.9;
        n.links.forEach(function (ei) {
            var e = edges[ei];
            var forward = e.a === index;
            if ((forward ? e.b : e.a) === from) return;
            if (Math.random() < 0.6) {
                pulses.push({ edge: ei, t: forward ? 0 : 1, dir: forward ? 1 : -1, speed: rand(110, 170) });
            }
        });
    }

    function step(dt) {
        nodes.forEach(function (n) {
            n.glow = Math.max(0, n.glow - dt * 1.4);
            n.rest = Math.max(0, n.rest - dt);
            if (n.rest === 0 && Math.hypot(n.x - mouse.x, n.y - mouse.y) < 90) fire(nodes.indexOf(n), -1);
        });

        nextSpark -= dt;
        if (nextSpark <= 0 && nodes.length) {
            fire(Math.floor(Math.random() * nodes.length), -1);
            nextSpark = rand(0.35, 1.0);
        }

        for (var i = pulses.length - 1; i >= 0; i--) {
            var p = pulses[i], e = edges[p.edge];
            p.t += p.dir * p.speed * dt / e.len;
            if (p.t >= 1 || p.t <= 0) {
                var target = p.dir > 0 ? e.b : e.a, source = p.dir > 0 ? e.a : e.b;
                pulses.splice(i, 1);
                fire(target, source);
            }
        }
    }

    function glowAt(x, y, radius, alpha) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(glowSprite, x - radius, y - radius, radius * 2, radius * 2);
    }

    function draw() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(staticLayer, 0, 0);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        nodes.forEach(function (n) {
            glowAt(n.x, n.y, 14 + n.glow * 34, 0.25 + n.glow * 0.75);
        });
        pulses.forEach(function (p) {
            var pos = point(edges[p.edge], p.t);
            glowAt(pos.x, pos.y, 11, 1);
        });
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
    }

    function frame(now) {
        if (!running) return;
        var dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        step(dt);
        draw();
        requestAnimationFrame(frame);
    }

    function start() {
        if (running || still) return;
        running = true;
        last = performance.now();
        requestAnimationFrame(frame);
    }

    section.addEventListener("mousemove", function (event) {
        var box = canvas.getBoundingClientRect();
        mouse.x = event.clientX - box.left;
        mouse.y = event.clientY - box.top;
    });
    section.addEventListener("mouseleave", function () { mouse.x = mouse.y = -999; });

    // Анімація йде лише коли секцію видно: так сторінка не вантажить процесор даремно
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    section.classList.add("in");
                    start();
                } else {
                    running = false;
                }
            });
        }, { threshold: 0.05 }).observe(section);
    } else {
        section.classList.add("in");
        start();
    }

    var resizeTimer = null;
    window.addEventListener("resize", function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 150);
    });

    resize();
    if (still) section.classList.add("in");
})();
