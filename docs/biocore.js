// Linum BioCore: тривимірні орбіти навколо розпеченого ядра.
// Кільця нахилені й повернуті одне відносно одного, тож разом складаються в "квітку".
// Задня половина кожного кільця ховається за ядром, передня йде поверх нього.
// По кільцях літають частинки зі світними хвостами, навколо піднімаються іскри,
// а все разом має мʼяке світіння (bloom). Без бібліотек, лише полотно (canvas).
(function () {
    "use strict";

    var canvas = document.getElementById("biocore-orb");
    if (!canvas) return;
    var section = canvas.closest(".biocore");
    var ctx = canvas.getContext("2d");
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Сцена малюється на окреме полотно, а потім кладеться на видиме двічі: чітко і розмито (світіння)
    var scene = document.createElement("canvas");
    var sctx = scene.getContext("2d");

    var RINGS = 14;     // скільки кілець
    var SEG = 96;       // з скількох відрізків складається одне кільце
    var LEVELS = 10;    // скільки рівнів яскравості (відрізки однієї яскравості малюються разом, так швидше)
    var TILT = 1.2;     // нахил кілець, радіани (близько 69 градусів)

    var size = 0, ratio = 1, R = 0, bloom = true;
    var rings = [], electrons = [], embers = [];
    var time = 0, aimX = 0, aimY = 0, leanX = 0, leanY = 0;
    var running = false, last = 0;
    var glow = makeGlow();

    function rand(a, b) { return a + Math.random() * (b - a); }

    // Мʼяка світна пляма: малюється один раз і потім лише масштабується
    function makeGlow() {
        var s = 64, sprite = document.createElement("canvas");
        sprite.width = sprite.height = s;
        var g = sprite.getContext("2d");
        var grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        grad.addColorStop(0, "rgba(255, 240, 215, 1)");
        grad.addColorStop(0.25, "rgba(255, 165, 75, 0.55)");
        grad.addColorStop(1, "rgba(255, 90, 20, 0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, s, s);
        return sprite;
    }

    function build() {
        rings = [];
        for (var i = 0; i < RINGS; i++) {
            rings.push({ phase: i * Math.PI / RINGS, r: 1 + rand(-0.035, 0.035), tilt: TILT + rand(-0.06, 0.06) });
        }
        electrons = [];
        rings.forEach(function (ring, index) {
            var count = index % 3 === 0 ? 2 : 1;
            for (var k = 0; k < count; k++) {
                electrons.push({ ring: index, a: rand(0, Math.PI * 2),
                                 speed: rand(0.35, 0.7) * (Math.random() < 0.5 ? -1 : 1) });
            }
        });
        embers = [];
        for (var e = 0; e < (size < 500 ? 26 : 48); e++) {
            embers.push({ x: rand(-1.45, 1.45), y: rand(-1.45, 1.45), vy: rand(0.02, 0.07),
                          s: rand(0.6, 1.7), f: rand(0, 6.28) });
        }
    }

    // Точка кільця під кутом a: нахил кільця, поворот, загальне похитування, перспектива.
    // Повертає [x на екрані, y на екрані, глибина]; більша глибина - далі від глядача.
    function ringPoint(ring, a, view) {
        var x = Math.cos(a) * ring.r, y = Math.sin(a) * ring.r;
        var y1 = y * Math.cos(ring.tilt), z1 = y * Math.sin(ring.tilt);
        var th = ring.phase + view.spin, c = Math.cos(th), s = Math.sin(th);
        var x2 = x * c - y1 * s, y2 = x * s + y1 * c;
        var x3 = x2 * view.cy + z1 * view.sy, z3 = -x2 * view.sy + z1 * view.cy;
        var y4 = y2 * view.cx - z3 * view.sx, z4 = y2 * view.sx + z3 * view.cx;
        var p = 3.4 / (3.4 + z4);
        return [size / 2 + x3 * R * p, size / 2 + y4 * R * p, z4];
    }

    // 1 для найближчих точок, 0 для найдальших
    function nearness(z) {
        return Math.max(0, Math.min(1, 1 - (z + 1.1) / 2.2));
    }

    function drawRings(g, projected, back) {
        var buckets = [];
        for (var l = 0; l < LEVELS; l++) buckets.push([]);
        projected.forEach(function (pts) {
            for (var k = 0; k < SEG; k++) {
                var a = pts[k], b = pts[k + 1], z = (a[2] + b[2]) / 2;
                if ((z > 0) !== back) continue;
                var level = Math.min(LEVELS - 1, Math.floor(nearness(z) * LEVELS));
                buckets[level].push(a, b);
            }
        });
        buckets.forEach(function (segments, level) {
            if (!segments.length) return;
            var near = (level + 0.5) / LEVELS;
            g.globalAlpha = 0.1 + 0.6 * Math.pow(near, 1.3);
            g.strokeStyle = "rgb(255," + Math.round(95 + 100 * near) + "," + Math.round(30 + 90 * near * near) + ")";
            g.lineWidth = 0.6 + 1.4 * near;
            g.beginPath();
            for (var i = 0; i < segments.length; i += 2) {
                g.moveTo(segments[i][0], segments[i][1]);
                g.lineTo(segments[i + 1][0], segments[i + 1][1]);
            }
            g.stroke();
        });
        g.globalAlpha = 1;
    }

    function drawElectrons(g, view, back) {
        electrons.forEach(function (e) {
            var ring = rings[e.ring];
            var head = ringPoint(ring, e.a, view);
            if ((head[2] > 0) !== back) return;
            var near = nearness(head[2]);
            var dir = e.speed > 0 ? 1 : -1;
            for (var j = 0; j < 11; j++) {
                var p = j === 0 ? head : ringPoint(ring, e.a - dir * j * 0.035, view);
                var fade = Math.pow(1 - j / 11, 2);
                var s = (3.4 - j * 0.22) * (0.7 + 0.7 * near);
                g.globalAlpha = fade * (0.3 + 0.7 * near);
                g.drawImage(glow, p[0] - s * 2, p[1] - s * 2, s * 4, s * 4);
            }
        });
        g.globalAlpha = 1;
    }

    // Ядро: темна оболонка (ховає задні частини кілець), корона, розпечена куля і вихори плазми
    function drawCore(g) {
        var c = size / 2;
        var breath = 1 + Math.sin(time * 1.6) * 0.03 + Math.sin(time * 4.3) * 0.01;
        var shell = R * 0.34, core = R * 0.17 * breath;

        g.globalCompositeOperation = "source-over";
        var shade = g.createRadialGradient(c, c, shell * 0.55, c, c, shell);
        shade.addColorStop(0, "rgba(9, 5, 3, 1)");
        shade.addColorStop(0.85, "rgba(14, 7, 3, 0.96)");
        shade.addColorStop(1, "rgba(14, 7, 3, 0)");
        g.fillStyle = shade;
        g.beginPath();
        g.arc(c, c, shell, 0, Math.PI * 2);
        g.fill();

        g.globalCompositeOperation = "lighter";
        g.strokeStyle = "rgba(255, 130, 50, 0.16)";
        g.lineWidth = 1;
        g.beginPath();
        g.arc(c, c, shell * 0.86, 0, Math.PI * 2);
        g.stroke();

        g.globalAlpha = 0.5;
        g.drawImage(glow, c - core * 3.4, c - core * 3.4, core * 6.8, core * 6.8);
        g.globalAlpha = 1;

        // Розпечена куля: світло трохи зверху зліва, краї темніші (так виглядає обʼєм)
        var sphere = g.createRadialGradient(c - core * 0.25, c - core * 0.3, core * 0.05, c, c, core);
        sphere.addColorStop(0, "rgba(255, 250, 236, 1)");
        sphere.addColorStop(0.35, "rgba(255, 198, 122, 1)");
        sphere.addColorStop(0.72, "rgba(236, 112, 36, 0.95)");
        sphere.addColorStop(1, "rgba(120, 40, 10, 0)");
        g.fillStyle = sphere;
        g.beginPath();
        g.arc(c, c, core, 0, Math.PI * 2);
        g.fill();

        g.lineCap = "round";
        for (var i = 0; i < 4; i++) {
            var start = time * (0.6 + 0.25 * i) + i * 1.7;
            g.strokeStyle = "rgba(255, 225, 175, 0.13)";
            g.lineWidth = core * 0.08;
            g.beginPath();
            g.arc(c, c, core * (0.42 + 0.13 * i), start, start + 1.1);
            g.stroke();
        }

        g.globalAlpha = 0.9;
        g.drawImage(glow, c - core * 0.6, c - core * 0.6, core * 1.2, core * 1.2);
        g.globalAlpha = 1;
    }

    function drawEmbers(g) {
        embers.forEach(function (e) {
            var flicker = Math.sin(e.f + time * 3);
            var s = e.s * 2.2;
            g.globalAlpha = 0.15 + 0.4 * flicker * flicker;
            g.drawImage(glow, size / 2 + e.x * R - s, size / 2 + e.y * R - s, s * 2, s * 2);
        });
        g.globalAlpha = 1;
    }

    function draw() {
        var g = bloom ? sctx : ctx;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        g.lineCap = "round";

        var gy = Math.sin(time * 0.23) * 0.22 + leanX, gx = Math.sin(time * 0.17) * 0.1 + leanY;
        var view = { spin: time * 0.05, cy: Math.cos(gy), sy: Math.sin(gy), cx: Math.cos(gx), sx: Math.sin(gx) };
        var projected = rings.map(function (ring) {
            var pts = [];
            for (var k = 0; k <= SEG; k++) pts.push(ringPoint(ring, k / SEG * Math.PI * 2, view));
            return pts;
        });

        g.globalCompositeOperation = "lighter";
        drawEmbers(g);
        drawRings(g, projected, true);
        drawElectrons(g, view, true);
        drawCore(g);
        g.globalCompositeOperation = "lighter";
        drawRings(g, projected, false);
        drawElectrons(g, view, false);
        g.globalCompositeOperation = "source-over";

        if (bloom) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = "source-over";
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(scene, 0, 0);
            ctx.globalCompositeOperation = "lighter";
            ctx.filter = "blur(" + Math.round(9 * ratio) + "px)";
            ctx.globalAlpha = 0.6;
            ctx.drawImage(scene, 0, 0);
            ctx.filter = "none";
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
        }
    }

    function step(dt) {
        time += dt;
        leanX += (aimX - leanX) * Math.min(1, dt * 2.5);
        leanY += (aimY - leanY) * Math.min(1, dt * 2.5);
        electrons.forEach(function (e) { e.a += e.speed * dt; });
        embers.forEach(function (e) {
            e.y -= e.vy * dt;
            if (e.y < -1.5) { e.y = 1.5; e.x = rand(-1.45, 1.45); }
        });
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

    function resize() {
        ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        size = canvas.clientWidth;
        canvas.width = scene.width = Math.round(size * ratio);
        canvas.height = scene.height = Math.round(size * ratio);
        R = size * 0.34;
        // Розмите світіння дороге для слабких пристроїв, тому лише на великому полотні
        bloom = size >= 420 && "filter" in ctx;
        build();
        time = 2;   // щоб перший кадр (і статичний варіант) не був у нульовому положенні
        draw();
    }

    section.addEventListener("mousemove", function (event) {
        var box = canvas.getBoundingClientRect();
        aimX = ((event.clientX - box.left) / box.width - 0.5) * 0.5;
        aimY = ((event.clientY - box.top) / box.height - 0.5) * 0.3;
    });
    section.addEventListener("mouseleave", function () { aimX = aimY = 0; });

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
