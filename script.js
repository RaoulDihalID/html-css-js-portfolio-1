function closeMobileMenu() {
    const menu = document.querySelector("#hamburger-nav .menu-links");
    const icon = document.querySelector("#hamburger-nav .hamburger-icon");
    if (!menu || !icon) return;
    menu.classList.remove("open");
    icon.classList.remove("open");
    icon.setAttribute("aria-expanded", "false");
    icon.setAttribute("aria-label", "Open navigation");
}

function togglemenu() {
    const menu = document.querySelector("#hamburger-nav .menu-links");
    const icon = document.querySelector("#hamburger-nav .hamburger-icon");
    if (!menu || !icon) return;
    const open = menu.classList.toggle("open");
    icon.classList.toggle("open", open);
    icon.setAttribute("aria-expanded", String(open));const dialupSound = new Audio("./assets/audio/dialup.m4a?v=20261017-1");
    icon.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
}

const mobileNavigation = document.querySelector("#hamburger-nav");
if (mobileNavigation) {
    mobileNavigation.addEventListener("click", function (event) {
        const toggle = event.target.closest(".mobile-submenu-toggle");
        if (toggle) {
            const submenu = document.getElementById(toggle.getAttribute("aria-controls"));
            const open = toggle.getAttribute("aria-expanded") !== "true";
            toggle.setAttribute("aria-expanded", String(open));
            submenu.hidden = !open;
        } else if (event.target.closest(".menu-links a")) {
            closeMobileMenu();
        }
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && mobileNavigation.querySelector(".menu-links.open")) {
            closeMobileMenu();
            mobileNavigation.querySelector(".hamburger-icon").focus();
        }
    });
    document.addEventListener("click", function (event) {
        if (!mobileNavigation.contains(event.target)) closeMobileMenu();
    });
}

let mouseStopTimer;
let nameChangeTimer;

const logoCursor = document.createElement("img");
logoCursor.src = "./assets/logo-rounded.png";
logoCursor.alt = "";
logoCursor.className = "logo-cursor";
logoCursor.setAttribute("aria-hidden", "true");
document.body.appendChild(logoCursor);

function resetMouseState() {
    clearTimeout(mouseStopTimer);
    clearTimeout(nameChangeTimer);

    document.body.classList.remove("mouse-moving", "name-visible");
}

document.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "mouse") return;

    // An open window lies on top of the logo, so the normal mouse is used there.
    if (event.target.closest?.("dialog[open]")) {
        resetMouseState();
        return;
    }

    clearTimeout(mouseStopTimer);
    clearTimeout(nameChangeTimer);

    logoCursor.style.left = event.clientX + "px";
    logoCursor.style.top = event.clientY + "px";

    document.body.classList.add("mouse-moving", "name-visible");

    mouseStopTimer = setTimeout(function () {
        // First: restore the normal cursor.
        document.body.classList.remove("mouse-moving");

        nameChangeTimer = setTimeout(function () {
            // Then: change the name back to the logo.
            document.body.classList.remove("name-visible");
        }, 750);
    }, 300);
});

document.documentElement.addEventListener(
    "pointerleave",
    resetMouseState
);

window.addEventListener("blur", resetMouseState);
// This client-side gate is a presentation screen, not private authentication.
const reviewerGate = document.getElementById("reviewer-gate");
if (reviewerGate) {
    const dialupSound = new Audio("./assets/audio/dialup.m4a?v=20261017-1");
    dialupSound.preload = "none";
    dialupSound.volume = 0.4;

    let reviewerAccepted = false;
    try { reviewerAccepted = sessionStorage.getItem("portfolio-reviewer") === "accepted"; } catch {}
    if (reviewerAccepted) {
        document.body.classList.remove("reviewer-locked");
    } else {
        resetMouseState();
        reviewerGate.showModal();
    }
    reviewerGate.addEventListener("cancel", (event) => event.preventDefault());
    document.getElementById("reviewer-form").addEventListener("submit", (event) => {
        event.preventDefault();
        const input = document.getElementById("reviewer-code");
        if (input.value !== "Raoulisfun") {
            document.getElementById("reviewer-error").textContent = "That code isn’t correct. Please try again.";
            input.setAttribute("aria-invalid", "true");
            input.focus();
            return;
        }
        dialupSound.play().catch(() => {
            // Access to the website still works if audio cannot play.
        });
        try { sessionStorage.setItem("portfolio-reviewer", "accepted"); } catch {}
        input.value = "";
        reviewerGate.close();
        document.body.classList.remove("reviewer-locked");
    });
}

// Homepage: the prints on the table can be dragged; a click without dragging opens the page.
{
    const table = document.querySelector(".table");
    let top = 1;
    table?.querySelectorAll(".print").forEach((print) => {
        let start = null, x = 0, y = 0, moved = false;
        print.draggable = false;
        print.addEventListener("pointerdown", (event) => {
            moved = false;
            if (event.button || getComputedStyle(print).position !== "absolute") return;
            start = { x: event.clientX - x, y: event.clientY - y };
        });
        print.addEventListener("pointermove", (event) => {
            if (!start) return;
            const nextX = event.clientX - start.x, nextY = event.clientY - start.y;
            if (!moved && Math.hypot(nextX - x, nextY - y) < 6) return;
            if (!moved) {
                moved = true;
                print.style.zIndex = ++top;
                print.classList.add("held");
                print.setPointerCapture(event.pointerId);
            }
            x = Math.min(Math.max(nextX, -print.offsetLeft), table.clientWidth - print.offsetLeft - print.offsetWidth);
            y = Math.min(Math.max(nextY, -print.offsetTop), table.clientHeight - print.offsetTop - print.offsetHeight);
            print.style.setProperty("--dx", `${x}px`);
            print.style.setProperty("--dy", `${y}px`);
        });
        const drop = () => { start = null; print.classList.remove("held"); };
        print.addEventListener("pointerup", drop);
        print.addEventListener("pointercancel", drop);
        print.addEventListener("click", (event) => { if (moved) event.preventDefault(); });
    });
    addEventListener("resize", () => table?.querySelectorAll(".print").forEach((print) => {
        print.style.removeProperty("--dx");
        print.style.removeProperty("--dy");
    }));
}

// Portrait: works like a scratch card. The mouse or a finger rubs the drawing away with a soft
// round brush, and the photo underneath stays visible. Without a mouse one stroke is scratched as a hint.
{
    const portrait = document.querySelector(".portrait-reveal");
    const photo = portrait?.querySelector(".portrait-under");
    if (photo) {
        const W = 880, H = 1099, STEP = 4, w = W / STEP, h = Math.ceil(H / STEP), R = .165 * w;
        const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H, className: "portrait-scratch" });
        const mask = Object.assign(document.createElement("canvas"), { width: w, height: h });
        const view = canvas.getContext("2d"), rub = mask.getContext("2d");
        const pixels = rub.createImageData(w, h);
        // How much of the photo shows, from the middle of the brush to its edge.
        const soft = [[0, 1], [.58, 1], [.7, .8], [.86, .3], [1, 0]];
        const shows = (d) => {
            for (let i = 1; i < soft.length; i++) {
                const [d0, a0] = soft[i - 1], [d1, a1] = soft[i];
                if (d <= d1) return a0 + (a1 - a0) * (d - d0) / (d1 - d0);
            }
            return 0;
        };
        let last = null, frame = 0;
        const paint = () => {
            frame = 0;
            if (!photo.complete || !photo.naturalWidth) return;
            rub.putImageData(pixels, 0, 0);
            view.globalCompositeOperation = "copy";
            view.imageSmoothingQuality = "high";
            view.drawImage(mask, 0, 0, W, h * STEP);
            view.globalCompositeOperation = "source-in";
            view.drawImage(photo, 0, 0, W, H);
        };
        // One straight rub. Every spot keeps the most it ever got, so the edge stays equally soft.
        const scratch = (from, to) => {
            const dx = to.x - from.x, dy = to.y - from.y, long = dx * dx + dy * dy;
            const x0 = Math.max(0, Math.floor(Math.min(from.x, to.x) - R)), x1 = Math.min(w - 1, Math.ceil(Math.max(from.x, to.x) + R));
            const y0 = Math.max(0, Math.floor(Math.min(from.y, to.y) - R)), y1 = Math.min(h - 1, Math.ceil(Math.max(from.y, to.y) + R));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const t = long ? Math.min(1, Math.max(0, ((x - from.x) * dx + (y - from.y) * dy) / long)) : 0;
                const alpha = 255 * shows(Math.hypot(x - from.x - t * dx, y - from.y - t * dy) / R), i = (y * w + x) * 4 + 3;
                if (alpha > pixels.data[i]) pixels.data[i] = alpha;
            }
            frame ||= requestAnimationFrame(paint);
        };
        const rubTo = (event) => {
            const box = portrait.getBoundingClientRect();
            for (const point of event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event]) {
                const next = { x: (point.clientX - box.left) / box.width * w, y: (point.clientY - box.top) / box.height * h };
                scratch(last || next, next);
                last = next;
            }
        };
        const lift = () => { last = null; };
        photo.after(canvas);

        photo.addEventListener("load", paint);
        portrait.addEventListener("pointerdown", (event) => { lift(); rubTo(event); });
        portrait.addEventListener("pointermove", rubTo);
        ["pointerleave", "pointercancel"].forEach((name) => portrait.addEventListener(name, lift));

        if (matchMedia("(hover: none)").matches) {
            const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
            const spot = (t) => ({ x: w * (.34 + .34 * t), y: h * (.36 + .03 * Math.sin(t * 6)) });
            const hint = new IntersectionObserver(([entry]) => {
                if (!entry.isIntersecting || document.body.classList.contains("reviewer-locked")) return;
                hint.disconnect();
                clearInterval(again);
                if (calm) return scratch(spot(0), spot(1));
                const start = performance.now();
                let t = 0;
                const move = (now) => {
                    const next = Math.min(1, Math.max(0, now - start) / 1100);
                    scratch(spot(t), spot(next));
                    t = next;
                    if (t < 1) requestAnimationFrame(move);
                };
                requestAnimationFrame(move);
            }, { threshold: .6 });
            // The entry screen may still be open: look again until it is closed.
            const again = setInterval(() => { hint.unobserve(portrait); hint.observe(portrait); }, 600);
            hint.observe(portrait);
        }
    }
}

// Homepage: the window light on the cork board and the reflection on the whiteboard move along with the scroll.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll(".table, .board").forEach((board) => {
        let sun = null, frame = 0;
        const shine = () => {
            const box = board.getBoundingClientRect();
            const way = (innerHeight - box.top) / (innerHeight + box.height);
            const goal = Math.min(1, Math.max(0, way)) * 2 - 1;
            sun = sun === null ? goal : sun + (goal - sun) * .12;
            board.style.setProperty("--sun", sun.toFixed(4));
            frame = Math.abs(goal - sun) > .0008 ? requestAnimationFrame(shine) : 0;
        };
        const wake = () => { frame ||= requestAnimationFrame(shine); };
        addEventListener("scroll", wake, { passive: true });
        addEventListener("resize", wake);
        wake();
    });
}
