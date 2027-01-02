// Homepage, Software: scroll towards the laptop, then move the mouse on the mat to use it.
{
    const desk = document.querySelector(".desk");
    if (desk) {
        const stage = desk.querySelector(".desk-stage"), world = desk.querySelector(".desk-stage > .desk-world");
        const pad = desk.querySelector(".desk-pad"), padWorld = pad.querySelector(".desk-world");
        const top = desk.querySelector(".desk-top"), low = desk.querySelector(".desk-low"), win = desk.querySelector(".desk-window");
        const close = win.querySelector(".desk-close"), apps = [...low.querySelectorAll(".desk-app")];
        const cursors = [top.querySelector(".desk-cursor"), low.querySelector(".desk-cursor")];
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const W = 1600, H = 900, SPLIT = .667; // the part of the joint desktop that is the big screen
        const clamp = (value, a, b) => Math.min(b, Math.max(a, value));
        const mix = (a, b, t) => a + (b - a) * t;

        // Lay a flat w x h element on four points of the picture (left top, right top, right bottom, left bottom).
        const lay = (element, points) => {
            const w = element.offsetWidth, h = element.offsetHeight;
            const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = points.map(([x, y]) => [x * W, y * H]);
            const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
            const d = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / d, k = (dx1 * dy3 - dx3 * dy1) / d;
            element.style.transform = `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1]})`;
        };
        lay(top, [[0.46661, 0.22898], [0.56811, 0.2367], [0.56621, 0.33692], [0.4659, 0.32846]]);
        lay(low, [[0.46691, 0.33384], [0.56443, 0.34211], [0.56193, 0.3735], [0.46303, 0.36485]]);

        // The same four points for the mat: front left, front right, back right, back left.
        const MAT = [[0.593555, 0.508958], [0.656222, 0.51513], [0.657959, 0.469163], [0.597687, 0.463456]];
        const onMat = (a, b) => [0, 1].map((i) => mix(mix(MAT[0][i], MAT[1][i], a), mix(MAT[3][i], MAT[2][i], a), b));
        const middle = onMat(.5, .5);

        let upright = false, live = false, frame = 0, near = calm ? 1 : 0;
        const at = { u: .5, v: .9 }, goal = { u: .5, v: .9 };
        let over = null;

        const place = () => {
            const vw = stage.clientWidth, vh = stage.clientHeight;
            upright = vw / vh < .9;
            desk.classList.toggle("desk-upright", upright);
            const box = desk.getBoundingClientRect(), room = box.height - vh;
            const way = calm || room < 10 ? 1 : clamp(-box.top / (room * .72), 0, 1);
            near = way * way * (3 - 2 * way);
            const s0 = Math.max(vw / W, vh / H);
            let s1, x1, y1;
            if (upright) { s1 = Math.max(s0, vw / (0.1202 * W)); x1 = 0.516 * W; y1 = 0.3143 * H; }
            else { s1 = Math.max(s0, Math.min(vw / (0.2442 * W), vh / (0.3143 * H))); x1 = 0.5588 * W; y1 = 0.3766 * H; }
            const s = s0 * (s1 / s0) ** near, f = s1 - s0 < .001 ? near : (1 / s0 - 1 / s) / (1 / s0 - 1 / s1);
            const x0 = upright ? 0.516 * W : W / 2, cy = upright ? .34 : .5;
            const tx = clamp(vw / 2 - mix(x0, x1, f) * s, vw - W * s, 0);
            const ty = clamp(mix(.5, cy, f) * vh - mix(H / 2, y1, f) * s, vh - H * s, 0);
            world.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
            stage.style.setProperty("--title", calm ? 1 : clamp(1 - near * 3.2, 0, 1));
            stage.style.setProperty("--pad", clamp((near - .8) / .2, 0, 1));
            if (upright) {
                const ps = Math.max(vw / (0.0826 * W), pad.clientHeight / (0.0911 * H));
                padWorld.style.transform = `translate(${vw / 2 - 0.6269 * W * ps}px, ${pad.clientHeight / 2 - 0.4891 * H * ps}px) scale(${ps})`;
            }
            const now = near > .9;
            if (now !== live) { live = now; desk.classList.toggle("desk-live", live); if (!live) hover(null); }
        };

        const spot = () => at.v < SPLIT
            ? { screen: 0, x: at.u * 960, y: at.v / SPLIT * 540 }
            : { screen: 1, x: at.u * 1000, y: (at.v - SPLIT) / (1 - SPLIT) * 280 };
        const inside = (element, x, y) => x >= element.offsetLeft && x <= element.offsetLeft + element.offsetWidth && y >= element.offsetTop && y <= element.offsetTop + element.offsetHeight;
        const target = () => {
            const p = spot();
            if (p.screen) return apps.find((app) => inside(app, p.x, p.y)) || null;
            return !win.hidden && p.x > win.offsetLeft + win.offsetWidth - 46 && p.x < win.offsetLeft + win.offsetWidth && p.y > win.offsetTop && p.y < win.offsetTop + 44 ? close : null;
        };
        const hover = (next) => {
            if (next === over) return;
            over?.classList.remove("over");
            over = next;
            over?.classList.add("over");
        };
        const draw = () => {
            frame = 0;
            let rest = 0;
            for (const key of ["u", "v"]) { const gap = goal[key] - at[key]; at[key] += gap * .4; rest = Math.max(rest, Math.abs(gap)); }
            const p = spot();
            cursors.forEach((cursor, n) => cursor.classList.toggle("here", n === p.screen));
            cursors[p.screen].style.transform = `translate(${p.x}px, ${p.y}px)`;
            const [x, y] = onMat(.5 + (at.u - .5) * .62, .5 + (.5 - at.v) * .5);
            desk.style.setProperty("--mx", `${(x - middle[0]) * W}px`);
            desk.style.setProperty("--my", `${(y - middle[1]) * H}px`);
            desk.style.setProperty("--ms", 1 + (y - middle[1]) * 2.2);
            if (live) hover(target());
            if (rest > .0006) wake();
        };
        const wake = () => { frame ||= requestAnimationFrame(draw); };

        const open = (app) => {
            apps.forEach((other) => other.setAttribute("aria-pressed", String(other === app)));
            win.hidden = false;
            win.querySelector(".desk-name").textContent = app.dataset.name;
            win.querySelector("h3").textContent = app.dataset.name;
            win.querySelector("p").textContent = app.dataset.level;
            win.querySelector(".desk-body > img").src = app.querySelector("img").src;
            win.querySelectorAll(".desk-dots i").forEach((dot, n) => dot.classList.toggle("on", n < +app.dataset.dots));
            win.classList.remove("opening");
            void win.offsetWidth;
            win.classList.add("opening");
            desk.classList.add("desk-used");
        };
        const shut = () => { win.hidden = true; apps.forEach((app) => app.setAttribute("aria-pressed", "false")); };
        const mice = desk.querySelectorAll(".desk-mouse");
        const press = () => {
            mice.forEach((mouse) => mouse.classList.add("pressed"));
            setTimeout(() => mice.forEach((mouse) => mouse.classList.remove("pressed")), 140);
            const hit = target();
            if (hit === close) shut(); else if (hit) open(hit);
        };

        // With a mouse: the whole window is the mat.
        stage.addEventListener("pointermove", (event) => {
            if (event.pointerType !== "mouse" || !live) return;
            const box = stage.getBoundingClientRect();
            goal.u = clamp(((event.clientX - box.left) / box.width - .14) / .72, .004, .985);
            goal.v = clamp(((event.clientY - box.top) / box.height - .14) / .72, .006, .985);
            wake();
        });
        let pointer = "mouse";
        stage.addEventListener("pointerdown", (event) => { pointer = event.pointerType; }, true);
        stage.addEventListener("click", (event) => {
            if (event.target.closest(".desk-next")) return;
            const app = event.target.closest(".desk-app");
            if (app && (event.detail === 0 || pointer !== "mouse" || !live)) {
                const n = apps.indexOf(app);
                goal.u = (app.offsetLeft + app.offsetWidth / 2) / 1000;
                goal.v = SPLIT + (app.offsetTop + 60) / 280 * (1 - SPLIT);
                wake();
                if (n >= 0) open(app);
            } else if (pointer !== "mouse" && event.target.closest(".desk-close")) shut();
            else if (live && pointer === "mouse") { Object.assign(at, goal); press(); wake(); }
        });

        // With a finger: drag the mouse over the mat, tap it to click.
        desk.querySelectorAll(".desk-grab").forEach((grab) => {
            let last = null, way = 0;
            grab.addEventListener("pointerdown", (event) => {
                if (event.pointerType === "mouse") return;
                last = [event.clientX, event.clientY];
                way = 0;
                grab.setPointerCapture(event.pointerId);
            });
            grab.addEventListener("pointermove", (event) => {
                if (!last) return;
                const dx = event.clientX - last[0], dy = event.clientY - last[1];
                last = [event.clientX, event.clientY];
                way += Math.hypot(dx, dy);
                const size = grab.getBoundingClientRect().width;
                goal.u = clamp(goal.u + dx / size * .56, .004, .985);
                goal.v = clamp(goal.v + dy / size * .74, .006, .985);
                wake();
            });
            grab.addEventListener("pointerup", () => { if (last && way < 9) press(); last = null; });
            grab.addEventListener("pointercancel", () => { last = null; });
        });

        // A program chosen with the keyboard has to be in view.
        low.addEventListener("focusin", (event) => {
            if (live || calm || !event.target.matches(":focus-visible")) return;
            scrollTo({ top: desk.getBoundingClientRect().top + scrollY + (desk.offsetHeight - stage.clientHeight) * .85, behavior: "instant" });
        });
        stage.addEventListener("scroll", () => { stage.scrollLeft = stage.scrollTop = 0; });

        let busy = 0;
        const later = () => { busy ||= requestAnimationFrame(() => { busy = 0; place(); }); };
        addEventListener("scroll", later, { passive: true });
        addEventListener("resize", later);
        place();
        wake();
    }
}
