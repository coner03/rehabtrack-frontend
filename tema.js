(() => {
    "use strict";

    const claveTema = "rehabtrackTheme";
    const raiz = document.documentElement;
    const temaGuardado = (() => {
        try {
            return localStorage.getItem(claveTema);
        } catch (error) {
            console.warn("No se pudo leer la preferencia del tema.", error);
            return null;
        }
    })();

    function aplicarTema(tema) {
        const oscuro = tema === "oscuro";
        raiz.dataset.tema = oscuro ? "oscuro" : "claro";
        raiz.style.colorScheme = oscuro ? "dark" : "light";

        const colorNavegador = document.querySelector('meta[name="theme-color"]');
        if (colorNavegador) {
            colorNavegador.content = oscuro ? "#111c26" : "#f3f8fa";
        }

        const boton = document.querySelector("#alternar-tema");
        if (boton) {
            boton.setAttribute("aria-pressed", String(oscuro));
            boton.setAttribute(
                "aria-label",
                oscuro ? "Activar modo claro" : "Activar modo oscuro",
            );
            const etiqueta = boton.querySelector(".etiqueta-tema");
            const icono = boton.querySelector(".icono-tema");
            if (etiqueta) {
                etiqueta.textContent = oscuro ? "Modo oscuro" : "Modo claro";
            }
            if (icono) {
                icono.textContent = oscuro ? "☾" : "☼";
            }
        }
    }

    aplicarTema(temaGuardado === "oscuro" ? "oscuro" : "claro");

    document.addEventListener("DOMContentLoaded", () => {
        aplicarTema(raiz.dataset.tema);
        const boton = document.querySelector("#alternar-tema");
        if (!boton) {
            return;
        }

        boton.addEventListener("click", () => {
            const tema = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
            aplicarTema(tema);
            try {
                localStorage.setItem(claveTema, tema);
            } catch (error) {
                console.warn("No se pudo guardar la preferencia del tema.", error);
            }
        });
    });
})();
