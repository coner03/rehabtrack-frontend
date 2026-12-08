(() => {
    "use strict";

    const contenedorPanelLateral = document.querySelector("#panel-lateral-contenedor");
    const formularios = document.querySelectorAll("[data-formulario]");
    const formularioRegistro = document.querySelector("#formulario-registro");
    const mensajeIngreso = document.querySelector("#mensaje-ingreso");
    const mensajeRegistro = document.querySelector("#mensaje-registro");
    const estadoModoIngreso = document.querySelector("#estado-modo-ingreso");

    async function cargarPanelLateral() {
        if (!contenedorPanelLateral) {
            return;
        }

        try {
            const respuesta = await fetch("panel_bienvenida.html");
            if (!respuesta.ok) {
                throw new Error(`No se pudo cargar el panel (${respuesta.status}).`);
            }

            contenedorPanelLateral.innerHTML = await respuesta.text();
        } catch (error) {
            const aviso = document.createElement("p");
            aviso.className = "aviso-panel";
            aviso.setAttribute("role", "alert");
            aviso.textContent =
                error instanceof Error
                    ? `${error.message} Abre el proyecto con Live Server o un servidor web local.`
                    : "No se pudo cargar el panel de bienvenida.";
            contenedorPanelLateral.replaceChildren(aviso);
        }
    }

    function prepararDatosJson(formulario) {
        const datos = Object.fromEntries(new FormData(formulario).entries());

        if (formulario.dataset.formulario === "ingreso") {
            delete datos.recordarSesion;
        }

        if (formulario.dataset.formulario === "registro") {
            delete datos.confirmarContrasena;
        }

        return datos;
    }

    function mostrarMensaje(formulario, mensaje, esError = false) {
        const destino = formulario.dataset.formulario === "registro"
            ? mensajeRegistro
            : mensajeIngreso;

        if (!destino) {
            return;
        }

        destino.textContent = mensaje;
        destino.classList.toggle("mensaje-error", esError);
    }

    function validarContrasenas() {
        if (!formularioRegistro) {
            return true;
        }

        const campoContrasena = formularioRegistro.elements.namedItem("password");
        const campoConfirmarContrasena =
            formularioRegistro.elements.namedItem("confirmarContrasena");
        const contrasenasNoCoinciden =
            campoConfirmarContrasena.value.length > 0 &&
            campoContrasena.value !== campoConfirmarContrasena.value;

        campoConfirmarContrasena.setCustomValidity(
            contrasenasNoCoinciden ? "Las contraseñas no coinciden." : "",
        );

        return campoConfirmarContrasena.checkValidity();
    }

    async function enviarFormulario(formulario, evento) {
        evento.preventDefault();
        mostrarMensaje(formulario, "");

        if (formulario.dataset.formulario === "registro" && !validarContrasenas()) {
            formulario.elements
                .namedItem("confirmarContrasena")
                .reportValidity();
            return;
        }

        try {
            const esIngreso = formulario.dataset.formulario === "ingreso";
            const endpoint = esIngreso
                ? "auth/login-profesional"
                : "auth/registro-profesional";
            const datosRespuesta = await window.RehabTrackApi.solicitar(endpoint, {
                method: "POST",
                body: prepararDatosJson(formulario),
                authenticated: false,
            });
            const mensaje =
                typeof datosRespuesta?.mensaje === "string"
                    ? datosRespuesta.mensaje
                    : "La API respondió en formato JSON.";

            if (esIngreso) {
                window.RehabTrackApi.guardarSesion(
                    datosRespuesta.sesion,
                    formulario.elements.namedItem("recordarSesion").checked,
                    datosRespuesta.idProfesional,
                );
                if (datosRespuesta.profesional) {
                    window.RehabTrackApi.guardarPerfilProfesional(
                        datosRespuesta.profesional,
                        formulario.elements.namedItem("recordarSesion").checked,
                    );
                }
                window.location.href = "panel_principal.html";
                return;
            }

            mostrarMensaje(formulario, mensaje);
        } catch (error) {
            mostrarMensaje(
                formulario,
                error instanceof Error
                    ? error.message
                    : "No se pudo completar la solicitud.",
                true,
            );
        }
    }

    async function inicializarPagina() {
        await cargarPanelLateral();

        if (estadoModoIngreso) {
            estadoModoIngreso.textContent =
                "Conexión con la API de RehabTrack";
        }

        const formularioIngreso = document.querySelector("#formulario-ingreso");
        if (formularioIngreso) {
            document
                .querySelector("[data-accion='recuperar-contrasena']")
                ?.addEventListener("click", () => {
                    mostrarMensaje(
                        formularioIngreso,
                        "La recuperación de contraseña aún no está disponible en la API.",
                    );
                });
        }

        document.querySelectorAll("[data-campo-contrasena]").forEach((boton) => {
            boton.addEventListener("click", () => {
                const campoContrasena = document.getElementById(
                    boton.dataset.campoContrasena,
                );
                const mostrarContrasena = campoContrasena.type === "password";

                campoContrasena.type = mostrarContrasena ? "text" : "password";
                boton.setAttribute("aria-pressed", String(mostrarContrasena));
                boton.setAttribute(
                    "aria-label",
                    mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña",
                );
            });
        });

        if (formularioRegistro) {
            formularioRegistro.elements
                .namedItem("password")
                .addEventListener("input", validarContrasenas);
            formularioRegistro.elements
                .namedItem("confirmarContrasena")
                .addEventListener("input", validarContrasenas);
        }

        formularios.forEach((formulario) => {
            formulario.addEventListener("submit", (evento) => {
                enviarFormulario(formulario, evento);
            });
        });
    }

    inicializarPagina();
})();
