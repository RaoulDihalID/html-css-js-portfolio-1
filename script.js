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

// Portrait: the photo under the drawing shows in a soft circle that follows the mouse.
// Without a mouse the circle wanders slowly over the face, and follows a finger.
{
    const portrait = document.querySelector(".portrait-reveal");
    const under = portrait?.querySelector(".portrait-under");
    if (under) {
        const touchOnly = matchMedia("(hover: none)").matches;
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const now = { x: .5, y: .34, r: 0 };
        const goal = { x: .5, y: .34, r: 0 };
        let held = false, visible = true, frame = 0;
        const draw = (time) => {
            frame = 0;
            if (touchOnly && !held) {
                goal.r = .155;
                goal.x = calm ? .5 : .5 + .2 * Math.sin(time / 1700);
                goal.y = calm ? .34 : .37 + .13 * Math.sin(time / 1100);
            }
            let rest = 0;
            for (const key in now) {
                const gap = goal[key] - now[key];
                now[key] += gap * (calm ? 1 : .16);
                rest = Math.max(rest, Math.abs(gap));
            }
            under.style.setProperty("--x", `${now.x * 100}%`);
            under.style.setProperty("--y", `${now.y * 100}%`);
            under.style.setProperty("--r", `${now.r * portrait.clientWidth}px`);
            if (visible && (rest > .0005 || (touchOnly && !held && !calm))) wake();
        };
        const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
        const follow = (event) => {
            const box = portrait.getBoundingClientRect();
            goal.x = (event.clientX - box.left) / box.width;
            goal.y = (event.clientY - box.top) / box.height;
            if (now.r < .01) { now.x = goal.x; now.y = goal.y; }
            goal.r = .165;
            held = true;
            wake();
        };
        const leave = () => { held = false; goal.r = 0; wake(); };
        portrait.addEventListener("pointerdown", follow);
        portrait.addEventListener("pointermove", follow);
        portrait.addEventListener("pointerleave", leave);
        portrait.addEventListener("pointercancel", leave);
        new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(portrait);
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
