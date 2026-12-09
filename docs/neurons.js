// Фон секції Linum BioCore: об'ємна куля з нервових волокон, як на знімках зв'язків мозку.
// Волокна йдуть дугами крізь середину кулі, куля повільно обертається, а по волокнах
// біжать світні імпульси. Ближчі волокна яскравіші й блакитніші, дальні темно-сині.
// Миша трохи нахиляє кулю. Без бібліотек, лише полотно (canvas).
(function () {
    "use strict";

    var canvas = document.getElementById("neurons");
    if (!canvas) return;
    var section = canvas.parentElement;
    var ctx = canvas.getContext("2d");
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var width = 0, height = 0, ratio = 1, radius = 0;
    var fibers = [], pulses = [];
    var glow = makeGlow();
    var turn = 0, tiltBase = 0.32;
    var aimX = 0, aimY = 0, leanX = 0, leanY = 0;
    var running = false, last = 0;
    var POINTS = 40;   // скільки точок на одному волокні

    function rand(a, b) { return a + Math.random() * (b - a); }

    // Мʼякий круг світла: малюється один раз і потім лише масштабується
    function makeGlow() {
        var size = 64, sprite = document.createElement("canvas");
        sprite.width = sprite.height = size;
        var g = sprite.getContext("2d");
        var grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        grad.addColorStop(0, "rgba(200, 235, 255, 1)");
        grad.addColorStop(0.3, "rgba(90, 160, 255, 0.45)");
        grad.addColorStop(1, "rgba(40, 90, 255, 0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return sprite;
    }

    // Пропорції кулі: трохи сплюснута, як мозок
    var SHAPE = [1.15, 0.82, 0.95];

    // Випадкова точка на одиничній сфері
    function onSphere() {
        var u = rand(-1, 1), angle = rand(0, Math.PI * 2), r = Math.sqrt(1 - u * u);
        return [r * Math.cos(angle), u, r * Math.sin(angle)];
    }

    // Друга точка на сфері на відстані angle від першої (уздовж великого кола)
    function along(a, angle) {
        var t = onSphere();
        var dot = t[0] * a[0] + t[1] * a[1] + t[2] * a[2];
        t = [t[0] - a[0] * dot, t[1] - a[1] * dot, t[2] - a[2] * dot];   // напрям по дотичній
        var len = Math.hypot(t[0], t[1], t[2]) || 1;
        var c = Math.cos(angle), s = Math.sin(angle);
        return [a[0] * c + t[0] / len * s, a[1] * c + t[1] / len * s, a[2] * c + t[2] / len * s];
    }

    function shaped(p, k, noise) {
        return [
            (p[0] * k + rand(-noise, noise)) * SHAPE[0],
            (p[1] * k + rand(-noise, noise)) * SHAPE[1],
            (p[2] * k + rand(-noise, noise)) * SHAPE[2]
        ];
    }

    // Волокно: крива Безьє між двома точками поверхні.
    // Більшість волокон - дуги вздовж поверхні (з них складається світна оболонка),
    // решта - глибокі дуги крізь середину кулі.
    function makeFiber() {
        var deep = Math.random() < 0.22;
        var a0 = onSphere();
        var b0 = deep ? onSphere() : along(a0, rand(0.5, 1.7));
        var k = deep ? rand(0.1, 0.4) : rand(0.62, 0.88);
        var a = shaped(a0, 1, 0), b = shaped(b0, 1, 0);
        var c1 = shaped(a0, k, 0.06), c2 = shaped(b0, k, 0.06);
        var pts = [];
        for (var i = 0; i <= POINTS; i++) {
            var t = i / POINTS, u = 1 - t;
            var k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
            pts.push([
                k0 * a[0] + k1 * c1[0] + k2 * c2[0] + k3 * b[0],
                k0 * a[1] + k1 * c1[1] + k2 * c2[1] + k3 * b[1],
                k0 * a[2] + k1 * c1[2] + k2 * c2[2] + k3 * b[2]
            ]);
        }
        return { pts: pts, tint: Math.random(), thick: rand(0.6, 1.5), screen: [] };
    }

    function makePulse() {
        return { fiber: Math.floor(Math.random() * fibers.length), t: Math.random(),
                 dir: Math.random() < 0.5 ? 1 : -1, speed: rand(0.18, 0.42) };
    }

    function build() {
        var small = width < 700;
        fibers = [];
        for (var i = 0; i < (small ? 110 : 220); i++) fibers.push(makeFiber());
        pulses = [];
        for (var k = 0; k < (small ? 18 : 36); k++) pulses.push(makePulse());
    }

    // Поворот кулі і перспектива: з тривимірної точки отримуємо точку на екрані і глибину
    function project(p, cosY, sinY, cosX, sinX) {
        var x = p[0] * cosY - p[2] * sinY;
        var z = p[0] * sinY + p[2] * cosY;
        var y = p[1] * cosX - z * sinX;
        var depth = p[1] * sinX + z * cosX;
        var scale = 3.2 / (3.2 + depth);
        return [width / 2 + x * radius * scale, height / 2 + y * radius * scale, depth];
    }

    function resize() {
        ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        width = section.clientWidth;
        height = section.clientHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        // На телефоні куля менша, щоб не обрізалась з боків (вона ширша, ніж висока)
        radius = Math.min(width, height) * (width < 700 ? 0.36 : 0.4);
        build();
        draw();
    }

    function draw() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";

        // Тепле світіння в центрі кулі
        ctx.globalAlpha = 0.22;
        ctx.drawImage(glow, width / 2 - radius * 1.1, height / 2 - radius * 1.1, radius * 2.2, radius * 2.2);

        var ay = turn + leanX, ax = tiltBase + leanY;
        var cosY = Math.cos(ay), sinY = Math.sin(ay), cosX = Math.cos(ax), sinX = Math.sin(ax);

        fibers.forEach(function (f) {
            var sum = 0;
            for (var i = 0; i <= POINTS; i++) {
                var s = project(f.pts[i], cosY, sinY, cosX, sinX);
                f.screen[i] = s;
                sum += s[2];
            }
            // near: 1 для ближчих волокон, 0 для дальніх
            var near = Math.max(0, Math.min(1, (1.2 - sum / (POINTS + 1)) / 2.4));
            // Дальні волокна темно-сині, ближні блакитні, найближчі майже білі
            var r = Math.round(35 + 150 * near * near + 40 * f.tint * near);
            var g = Math.round(80 + 160 * near);
            var b = 255;
            ctx.globalAlpha = 0.1 + 0.6 * Math.pow(near, 1.6);
            ctx.strokeStyle = "rgb(" + r + "," + g + "," + b + ")";
            ctx.lineWidth = f.thick * (0.45 + 1.1 * near);
            ctx.beginPath();
            ctx.moveTo(f.screen[0][0], f.screen[0][1]);
            for (var j = 1; j <= POINTS; j++) ctx.lineTo(f.screen[j][0], f.screen[j][1]);
            ctx.stroke();
        });

        // Імпульси: яскрава точка зі світінням, на ближчих волокнах більша
        pulses.forEach(function (p) {
            var f = fibers[p.fiber], pos = p.t * POINTS, i = Math.min(POINTS - 1, Math.floor(pos));
            var a = f.screen[i], b = f.screen[i + 1], k = pos - i;
            var x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, depth = a[2] + (b[2] - a[2]) * k;
            var near = Math.max(0, Math.min(1, (1.2 - depth) / 2.4));
            var size = 5 + 12 * near;
            ctx.globalAlpha = 0.35 + 0.65 * near;
            ctx.drawImage(glow, x - size, y - size, size * 2, size * 2);
        });

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
    }

    function step(dt) {
        turn += dt * 0.12;
        leanX += (aimX - leanX) * Math.min(1, dt * 2.5);
        leanY += (aimY - leanY) * Math.min(1, dt * 2.5);
        pulses.forEach(function (p, index) {
            p.t += p.dir * p.speed * dt;
            if (p.t > 1 || p.t < 0) pulses[index] = makePulse();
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

    section.addEventListener("mousemove", function (event) {
        var box = canvas.getBoundingClientRect();
        aimX = ((event.clientX - box.left) / box.width - 0.5) * 0.6;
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
