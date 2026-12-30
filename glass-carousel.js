// Photo carousel seen through thick glass: photos bend and split into colour near the sides.
(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const VERTEX = `#version 300 es
        in vec2 a;
        uniform vec4 box;
        out vec2 uv;
        void main() { uv = a; vec2 p = box.xy + a * box.zw; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

    // Step 1: flat photos with rounded corners.
    const PHOTO = `#version 300 es
        precision highp float;
        in vec2 uv; out vec4 color;
        uniform sampler2D map; uniform vec2 size; uniform float radius;
        void main() {
            vec2 d = abs(uv - .5) * size - size * .5 + radius;
            float edge = length(max(d, 0.)) - radius;
            color = vec4(texture(map, vec2(uv.x, 1. - uv.y)).rgb, 1. - smoothstep(-.7, .7, edge));
        }`;

    // Step 2: the glass. The middle stays clear, both sides act as a lens.
    const GLASS = `#version 300 es
        precision highp float;
        in vec2 uv; out vec4 color;
        uniform sampler2D map; uniform float clear, push;
        vec2 lens(vec2 p, float bend) {
            p.y /= 1. + (.8 + push) * bend;
            p.x -= sign(p.x) * (.17 + push * .12) * bend;
            return p * .5 + .5;
        }
        void main() {
            vec2 p = uv * 2. - 1.;
            float e = clamp((abs(p.x) - clear) / (1. - clear), 0., 1.);
            float bend = e * e * (1.6 - .6 * e);
            float split = .03 + push * .1;
            color = vec4(
                texture(map, lens(p, bend * (1. - split))).r,
                texture(map, lens(p, bend)).g,
                texture(map, lens(p, bend * (1. + split))).b, 1.);
            color.rgb += .05 * smoothstep(0., .07, e) * (1. - smoothstep(.07, .3, e));
        }`;

    document.querySelectorAll("[data-glass]").forEach((root) => {
        try { start(root); } catch (error) { stop(root); }
    });

    function stop(root) {
        root.classList.remove("is-live");
        root.querySelectorAll("canvas, .glass-title, .glass-bar, .glass-zoom").forEach((part) => part.remove());
    }

    function start(root) {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl2", { antialias: false });
        if (!gl) return;

        const items = [...root.querySelectorAll("li > img, li > video")].map((media) => ({
            media,
            title: media.dataset.title,
            ratio: media.getAttribute("width") / media.getAttribute("height"),
            tall: Number(media.getAttribute("height")),
            film: media.tagName === "VIDEO",
            texture: null,
            ready: false,
        }));

        canvas.tabIndex = 0;
        canvas.setAttribute("role", "group");
        canvas.setAttribute("aria-label", "Photo carousel. Use the left and right arrow keys.");
        const title = Object.assign(document.createElement("p"), { className: "glass-title" });
        const bar = Object.assign(document.createElement("div"), { className: "glass-bar" });
        bar.innerHTML = '<button type="button" aria-label="Previous photo">←</button><output></output><button type="button" aria-label="Next photo">→</button>';
        const [back, count, forward] = bar.children;
        const zoom = Object.assign(document.createElement("dialog"), { className: "glass-zoom" });
        zoom.innerHTML = '<img alt=""><button type="button" aria-label="Close" autofocus>×</button>';
        root.append(canvas, title, bar, zoom);
        root.classList.add("is-live");

        const photo = program(PHOTO);
        const glass = program(GLASS);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
        const sheet = gl.createTexture();
        const buffer = gl.createFramebuffer();
        const paper = getComputedStyle(root).backgroundColor.match(/[\d.]+/g).slice(0, 3).map((part) => part / 255);

        let width, height, scale, gap, total;
        let position = 0, speed = 0, goal = null, push = 0;
        let drifting = !calm, hovering = false, visible = false, frame = 0, last = 0, active = -1;
        let drag = null, aim = 0;

        function program(source) {
            const made = gl.createProgram();
            [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, source]].forEach(([kind, code]) => {
                const shader = gl.createShader(kind);
                gl.shaderSource(shader, code);
                gl.compileShader(shader);
                gl.attachShader(made, shader);
            });
            gl.bindAttribLocation(made, 0, "a");
            gl.linkProgram(made);
            if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
            return new Proxy({ made }, {
                get: (target, name) => name === "made" ? made : (target[name] ??= gl.getUniformLocation(made, name)),
            });
        }

        function fill(item) {
            const first = !item.texture;
            item.texture ??= gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, item.texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, item.media);
            if (first) {
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, item.film ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
            }
            if (!item.film) gl.generateMipmap(gl.TEXTURE_2D);
            item.ready = true;
        }

        function load() {
            items.forEach(async (item) => {
                try {
                    if (item.film) {
                        item.media.preload = "auto";
                        if (item.media.readyState < 2) await new Promise((done) => item.media.addEventListener("loadeddata", done, { once: true }));
                    } else {
                        item.media.loading = "eager";
                        await item.media.decode();
                    }
                    fill(item);
                    wake();
                } catch (error) {
                    if (error.name === "SecurityError") stop(root);
                }
            });
        }

        function measure() {
            scale = Math.min(devicePixelRatio || 1, 2);
            const middle = width ? nearest() : null;
            width = root.clientWidth;
            height = root.clientHeight;
            canvas.width = Math.round(width * scale);
            canvas.height = Math.round(height * scale);
            const base = height * (width < 700 ? .5 : .53);
            gap = width < 700 ? 18 : 34;
            let x = 0;
            items.forEach((item) => {
                // Mixed sizes; small originals stay small so they remain sharp.
                const factor = (item.ratio < .95 ? 1.12 : item.ratio > 1.7 ? .92 : 1) * Math.min(1, Math.max(.7, item.tall / base));
                item.h = base * factor;
                item.w = item.h * item.ratio;
                const most = width * (width < 700 ? .82 : .5);
                if (item.w > most) { item.w = most; item.h = most / item.ratio; }
                item.x = x + item.w / 2;
                x += item.w + gap;
            });
            total = x;
            position = middle ? middle.x : items[0].x;
            goal = null;
            gl.bindTexture(gl.TEXTURE_2D, sheet);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(([key, value]) => gl.texParameteri(gl.TEXTURE_2D, key, value));
            gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0);
            wake();
        }

        // Shortest way round the loop from the current position to a photo.
        const away = (item) => ((item.x - position + total / 2) % total + total) % total - total / 2;
        const nearest = () => items.reduce((best, item) => Math.abs(away(item)) < Math.abs(away(best)) ? item : best);

        function draw() {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
            gl.clearColor(...paper, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.enable(gl.BLEND);
            gl.useProgram(photo.made);
            gl.uniform1f(photo.radius, 14 * scale);
            items.forEach((item) => {
                let x = width / 2 + away(item);
                while (x - total + item.w / 2 > 0) x -= total;
                for (; x - item.w / 2 < width; x += total) {
                    if (x + item.w / 2 < 0 || !item.ready) continue;
                    if (item.film && !item.media.paused) fill(item);
                    gl.bindTexture(gl.TEXTURE_2D, item.texture);
                    gl.uniform2f(photo.size, item.w * scale, item.h * scale);
                    gl.uniform4f(photo.box, (x - item.w / 2) / width, .5 - item.h / height / 2, item.w / width, item.h / height);
                    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                }
            });
            gl.disable(gl.BLEND);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.useProgram(glass.made);
            gl.bindTexture(gl.TEXTURE_2D, sheet);
            gl.uniform4f(glass.box, 0, 0, 1, 1);
            gl.uniform1f(glass.clear, width < 700 ? .68 : .6);
            gl.uniform1f(glass.push, push);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        function label() {
            const index = items.indexOf(nearest());
            if (index === active) return;
            active = index;
            count.textContent = `${String(index + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
            title.style.opacity = 0;
            setTimeout(() => { title.textContent = items[active].title; title.style.opacity = 1; }, 180);
        }

        function tick(now) {
            frame = 0;
            const time = Math.min((now - last) / 1000, .05);
            last = now;
            const before = position;
            if (!drag) {
                if (goal !== null) {
                    position += (goal - position) * (1 - Math.exp(-time * 6));
                    if (Math.abs(goal - position) < .4) { position = goal; goal = null; }
                } else {
                    position += speed * time;
                    speed *= Math.exp(-time * 2.6);
                    if (drifting && !hovering) position += 38 * time;
                }
            }
            const rush = calm || !time ? 0 : Math.min(Math.abs(position - before) / time / 2600, .7);
            push += (rush - push) * Math.min(1, time * 8);
            draw();
            label();
            const film = items.some((item) => item.film && !item.media.paused);
            if (drag || goal !== null || Math.abs(speed) > 2 || push > .002 || film || (drifting && !hovering)) wake();
        }

        function wake() {
            if (frame || !visible) return;
            if (performance.now() - last > 100) last = performance.now();
            frame = requestAnimationFrame(tick);
        }

        function step(by) {
            drifting = false;
            speed = 0;
            const from = goal === null ? items.indexOf(nearest()) : aim;
            aim = (from + by + items.length) % items.length;
            const next = items[aim];
            let far = away(next);
            if (by > 0 && far < -1) far += total;
            if (by < 0 && far > 1) far -= total;
            goal = position + far;
            wake();
        }

        back.addEventListener("click", () => step(-1));
        forward.addEventListener("click", () => step(1));
        canvas.addEventListener("keydown", (event) => {
            if (event.key === "ArrowRight") step(1);
            else if (event.key === "ArrowLeft") step(-1);
            else if (event.key === "Enter") enlarge(nearest());
        });
        canvas.addEventListener("pointerdown", (event) => {
            if (event.button) return;
            drag = { x: event.clientX, from: position, moved: 0, last: event.clientX, time: event.timeStamp };
            goal = null;
            speed = 0;
            canvas.setPointerCapture(event.pointerId);
            wake();
        });
        canvas.addEventListener("pointermove", (event) => {
            if (!drag) return;
            const passed = Math.max(event.timeStamp - drag.time, 1) / 1000;
            speed = speed * .6 + (drag.last - event.clientX) / passed * .4;
            drag.moved = Math.max(drag.moved, Math.abs(event.clientX - drag.x));
            drag.last = event.clientX;
            drag.time = event.timeStamp;
            position = drag.from + (drag.x - event.clientX) * 1.3;
        });
        const release = (event) => {
            if (!drag) return;
            const tapped = event.type === "pointerup" && drag.moved < 6;
            if (event.timeStamp - drag.time > 90 || calm) speed = 0;
            if (!tapped) drifting = false;
            drag = null;
            if (tapped) {
                const box = canvas.getBoundingClientRect();
                const x = event.clientX - box.left - box.width / 2;
                const hit = items.find((item) => Math.abs(away(item) - x) < item.w / 2);
                if (hit && Math.abs(event.clientY - box.top - box.height / 2) < hit.h / 2) enlarge(hit);
            }
            wake();
        };
        canvas.addEventListener("pointerup", release);
        canvas.addEventListener("pointercancel", release);
        canvas.addEventListener("wheel", (event) => {
            if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
            event.preventDefault();
            drifting = false;
            goal = null;
            speed += event.deltaX * 7;
            wake();
        }, { passive: false });
        root.addEventListener("pointerenter", (event) => { hovering = event.pointerType === "mouse"; });
        root.addEventListener("pointerleave", () => { hovering = false; wake(); });

        function enlarge(item) {
            const picture = zoom.querySelector("img");
            picture.src = item.film ? item.media.poster : item.media.currentSrc || item.media.src;
            picture.alt = item.media.alt || item.media.getAttribute("aria-label");
            zoom.showModal();
        }
        zoom.addEventListener("click", () => zoom.close());

        canvas.addEventListener("webglcontextlost", () => stop(root));
        measure();
        new ResizeObserver(() => { if (root.clientWidth !== width || root.clientHeight !== height) measure(); }).observe(root);
        let loaded = false;
        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible && !loaded) { loaded = true; load(); }
            items.filter((item) => item.film).forEach((item) => visible && !calm ? item.media.play().catch(() => {}) : item.media.pause());
            wake();
        }, { rootMargin: "200px" }).observe(root);
    }
})();
