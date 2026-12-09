(() => {
    "use strict";

    const barraLateral = document.querySelector(".barra-lateral-panel");
    const botonMenu = document.querySelector(".boton-menu-movil");
    const navegacion = document.querySelector("#navegacion-principal");

    if (!barraLateral || !botonMenu || !navegacion) {
        return;
    }

    function cerrarMenu() {
        barraLateral.classList.remove("menu-movil-abierto");
        botonMenu.setAttribute("aria-expanded", "false");
        botonMenu.setAttribute("aria-label", "Abrir menú de navegación");
    }

    botonMenu.addEventListener("click", () => {
        const abierto = barraLateral.classList.toggle("menu-movil-abierto");
        botonMenu.setAttribute("aria-expanded", String(abierto));
        botonMenu.setAttribute(
            "aria-label",
            abierto ? "Cerrar menú de navegación" : "Abrir menú de navegación",
        );
    });

    navegacion.addEventListener("click", (evento) => {
        if (evento.target.closest("a")) {
            cerrarMenu();
        }
    });

    document.addEventListener("click", (evento) => {
        if (!barraLateral.contains(evento.target)) {
            cerrarMenu();
        }
    });

    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape" &&
            barraLateral.classList.contains("menu-movil-abierto")) {
            cerrarMenu();
            botonMenu.focus();
        }
    });

    window.matchMedia("(min-width: 681px)").addEventListener("change", (evento) => {
        if (evento.matches) {
            cerrarMenu();
        }
    });
})();
