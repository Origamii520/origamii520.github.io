import { startCharacter } from "./start";
startCharacter();

// Before hydration keep the gallery live and preserve actions from fast
// scrolls. Use stable selectors when a project change replaces its poster.
const queued: (HTMLButtonElement | string)[] = [];
const html = document.documentElement;
function handle(event: MouseEvent) {
  const button =
    event.target instanceof Element ? event.target.closest("button") : null;
  if (!button || button.closest(".companion") || !button.closest("#root"))
    return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const gallery = button.closest(".showcase");
  if (gallery) {
    const selected = [...gallery.querySelectorAll("button")].indexOf(button);
    gallery
      .querySelectorAll("button")
      .forEach((el, i) =>
        el.setAttribute("aria-pressed", String(i === selected)),
      );
    gallery
      .querySelectorAll(".still")
      .forEach((el, i) =>
        el.setAttribute("aria-hidden", String(i !== selected)),
      );
    gallery
      .querySelectorAll("figcaption span")
      .forEach((el, i) => el.toggleAttribute("hidden", i !== selected));
    return;
  }
  if (button.matches(".theme")) {
    const next = html.dataset.theme === "dark" ? "light" : "dark";
    html.style.colorScheme = html.dataset.theme = next;
  }
  if (button.matches(".mobile")) html.toggleAttribute("data-open");
  button.dataset.pending = "";
  queued.push(button.matches(".poster") ? ".poster" : button);
}
document.addEventListener("click", handle, true);
document.addEventListener(
  "portfolio:mounted",
  () => {
    document.removeEventListener("click", handle, true);
    delete html.dataset.open;
    const repeat = () => {
      const next = queued.shift();
      const button =
        typeof next === "string"
          ? document.querySelector<HTMLButtonElement>(next)
          : next;
      if (button?.isConnected) {
        delete button.dataset.pending;
        button.click();
      }
      if (queued.length) requestAnimationFrame(repeat);
    };
    if (queued.length) requestAnimationFrame(repeat);
  },
  { once: true },
);
