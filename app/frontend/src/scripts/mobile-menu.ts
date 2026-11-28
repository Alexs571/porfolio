/**
 * Menú móvil: mejora progresiva. Sin JS la navegación queda visible como fila de enlaces.
 * Cierra con Escape (devuelve el foco al botón), al elegir un enlace, al hacer clic fuera
 * y al pasar al layout de escritorio.
 */

const header = document.querySelector<HTMLElement>("[data-site-header]");
const toggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");

if (header && toggle) {
  const desktop = window.matchMedia("(min-width: 960px)");

  const setOpen = (open: boolean): void => {
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      header.setAttribute("data-menu-open", "");
    } else {
      header.removeAttribute("data-menu-open");
    }
  };

  const isOpen = (): boolean => toggle.getAttribute("aria-expanded") === "true";

  toggle.addEventListener("click", () => setOpen(!isOpen()));

  header.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest(".site-nav__link")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (isOpen() && target instanceof Node && !header.contains(target)) setOpen(false);
  });

  desktop.addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
}
