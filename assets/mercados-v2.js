/* /mercados/ · pestañas (Issue #45). El HTML trae las cuatro secciones visibles y enlaces a cada una;
   este script oculta las no elegidas solo cuando todo está listo. Activación manual: las flechas mueven
   el foco y Enter o Espacio abren la pestaña. */
(() => {
  "use strict";
  if (!document.body.matches(".markets-v2")) return;

  // Al pasar a escritorio con el menú móvil abierto, se cierra y la página vuelve a desplazarse.
  if (typeof setMenu === "function") {
    window.matchMedia("(min-width: 821px)").addEventListener("change", (event) => {
      if (event.matches) setMenu(false);
    });
  }

  const list = document.querySelector("[data-tabs]");
  if (!list) return;
  const tabs = [...list.querySelectorAll("a")];
  const panels = tabs.map((tab) => document.getElementById(tab.hash.slice(1)));
  if (!tabs.length || panels.includes(null)) return;

  const show = (index) => tabs.forEach((tab, i) => {
    const active = i === index;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    panels[i].hidden = !active;
  });

  // Sin ancla se abre Vista general; un ancla ajena a las pestañas (p. ej. #contenido) no cambia el panel.
  const syncWithUrl = () => {
    const index = panels.findIndex((panel) => "#" + panel.id === location.hash);
    if (index >= 0) show(index);
    else if (!location.hash) show(0);
  };

  // El <nav> deja de ser navegación: desde aquí es un grupo de pestañas.
  list.parentElement.setAttribute("role", "presentation");
  list.parentElement.removeAttribute("aria-label");
  list.setAttribute("role", "tablist");
  tabs.forEach((tab, i) => {
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panels[i].id);
    panels[i].setAttribute("role", "tabpanel");
    panels[i].setAttribute("aria-labelledby", tab.id);
    panels[i].tabIndex = 0;

    tab.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== tab.hash) history.pushState(null, "", tab.hash);
      show(i);
    });
    tab.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const last = tabs.length - 1;
      const target = {
        ArrowRight: i === last ? 0 : i + 1,
        ArrowLeft: i === 0 ? last : i - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        tabs[target].focus();
      } else if (event.key === " ") {
        event.preventDefault();
        tab.click();
      }
    });
  });

  show(0);
  syncWithUrl();
  // Al abrir con un ancla, el navegador pudo desplazarse cuando las cuatro secciones aún eran visibles.
  const initial = panels.find((panel) => "#" + panel.id === location.hash);
  if (initial) initial.scrollIntoView({ behavior: "instant" });
  window.addEventListener("popstate", syncWithUrl);
  window.addEventListener("hashchange", syncWithUrl);
})();
