function togglemenu() {
 const menu= document.querySelector(".menu-links");
 const icon= document.querySelector(".hamburger-icon");
 menu.classList.toggle("open");
 icon.classList.toggle("open");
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
        if (input.value !== "Raoulisfun2026!") {
            document.getElementById("reviewer-error").textContent = "That code isn’t correct. Please try again.";
            input.setAttribute("aria-invalid", "true");
            input.focus();
            return;
        }
        try { sessionStorage.setItem("portfolio-reviewer", "accepted"); } catch {}
        input.value = "";
        reviewerGate.close();
        document.body.classList.remove("reviewer-locked");
    });
}