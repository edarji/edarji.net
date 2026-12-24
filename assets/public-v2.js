/* Portada V2P0: navegación responsive y selector manual del arte existente. */
(() => {
  "use strict";
  if (!document.body.matches(".landing-page.public-v2")) return;
  // Si falla el script compartido, el CSS mantiene la navegación móvil visible.
  if (typeof setMenu === "function") {
    document.body.classList.add("public-v2-nav-ready");
    // Al pasar a escritorio, el panel móvil deja de bloquear el desplazamiento.
    const desktop = window.matchMedia("(min-width: 821px)");
    desktop.addEventListener("change", (event) => {
      if (event.matches) setMenu(false);
    });
  }

  const image = document.querySelector("[data-home-art]");
  const title = document.querySelector("[data-art-title]");
  const select = document.querySelector("[data-art-select]");
  const status = document.getElementById("home-art-status");
  if (!image || !title || !select || !status) return;

  const root = new URL(".", image.src);
  const sizes = "(max-width: 1100px) calc(100vw - 40px), (max-width: 1440px) 48vw, 680px";
  const scenes = {
    electric: {
      title: "Electric Jazz",
      file: "mural-electrico.webp",
      width: 1774,
      height: 887,
      alt: image.alt,
    },
    orquesta: {
      title: "Central y orquesta",
      file: "central-orquesta-1600.webp",
      small: "central-orquesta-800.webp",
      width: 1600,
      height: 533,
      alt: "Una Big Band toca detrás de los ventanales de una central eléctrica imaginaria, sobre un muro de ladrillo y yeso.",
    },
    maquinas: {
      title: "Sala de máquinas",
      file: "sala-maquinas-jazz-1600.webp",
      small: "sala-maquinas-jazz-800.webp",
      width: 1600,
      height: 533,
      alt: "Mural industrial con turbinas, instrumentos de jazz y un grafiti sobre la pared, iluminado en azul y ámbar.",
    },
  };

  let current = "electric";
  let request = 0;
  const setStatus = (message) => {
    status.textContent = message;
    status.hidden = !message;
  };

  select.addEventListener("change", () => {
    const key = select.value;
    if (!Object.hasOwn(scenes, key)) return;
    const token = ++request;
    if (key === current) {
      setStatus("");
      return;
    }

    const scene = scenes[key];
    const src = new URL(scene.file, root).href;
    const srcset = scene.small
      ? new URL(scene.small, root).href + " 800w, " + src + " 1600w"
      : "";
    const candidate = new Image();
    candidate.decoding = "async";
    setStatus("Cargando " + scene.title + "…");

    const failed = () => {
      if (token !== request) return;
      select.value = current;
      setStatus("No se pudo cargar esa escena. Se conserva " + scenes[current].title + ".");
    };

    candidate.onerror = failed;
    candidate.onload = async () => {
      try {
        if (typeof candidate.decode === "function") await candidate.decode();
      } catch {
        failed();
        return;
      }
      // Una carga anterior no puede sustituir la selección más reciente.
      if (token !== request) return;
      if (srcset) {
        image.sizes = sizes;
        image.srcset = srcset;
      } else {
        image.removeAttribute("srcset");
        image.removeAttribute("sizes");
      }
      image.src = src;
      image.width = scene.width;
      image.height = scene.height;
      image.alt = scene.alt;
      title.textContent = scene.title;
      current = key;
      setStatus("");
    };

    if (srcset) {
      candidate.sizes = sizes;
      candidate.srcset = srcset;
    }
    candidate.src = src;
  });

  // Mostrar y habilitar al terminar la mejora; sin JS (o si este script falla) no queda
  // un control inerte: se conserva el mural y todos los enlaces.
  const controls = document.querySelector("[data-art-controls]");
  if (controls) controls.hidden = false;
  select.disabled = false;
})();
