// The picture on top follows the mouse a little.
{
    const hero = document.querySelector(".hero");
    if (hero && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        hero.addEventListener("pointermove", (event) => {
            if (event.pointerType !== "mouse") return;
            const box = hero.getBoundingClientRect();
            hero.style.setProperty("--mx", `${(.5 - (event.clientX - box.left) / box.width) * 28}px`);
            hero.style.setProperty("--my", `${(.5 - (event.clientY - box.top) / box.height) * 18}px`);
        });
        hero.addEventListener("pointerleave", () => {
            hero.style.removeProperty("--mx");
            hero.style.removeProperty("--my");
        });
    }
}
