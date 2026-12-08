(() => {
    "use strict";

    const iniciales = document.querySelector("#iniciales-profesional");
    const nombre = document.querySelector("#nombre-profesional");
    const especialidad = document.querySelector("#especialidad-profesional");
    const saludo = document.querySelector("#saludo-profesional");

    if (!iniciales || !nombre || !especialidad) {
        return;
    }

    function obtenerIniciales(perfil) {
        const nombreCompleto = [
            perfil.Nombre || perfil.nombre,
            perfil.Apellidos || perfil.apellidos,
        ].filter((parte) => typeof parte === "string" && parte.trim())
            .join(" ")
            .trim();

        return nombreCompleto
            ? nombreCompleto.split(/\s+/).slice(0, 2)
                .map((parte) => parte[0].toLocaleUpperCase("es"))
                .join("")
            : "—";
    }

    function mostrarPerfil(perfil) {
        if (!perfil || typeof perfil !== "object") {
            return;
        }

        const nombreCompleto = [
            perfil.Nombre || perfil.nombre,
            perfil.Apellidos || perfil.apellidos,
        ].filter((parte) => typeof parte === "string" && parte.trim())
            .join(" ");
        const especialidadProfesional =
            perfil.Especialidad || perfil.especialidad;
        const primerNombre = perfil.Nombre || perfil.nombre;

        if (nombreCompleto) {
            nombre.textContent = nombreCompleto;
            iniciales.textContent = obtenerIniciales(perfil);
            if (saludo) {
                saludo.textContent = typeof primerNombre === "string"
                    ? `Hola, ${primerNombre.trim()}`
                    : nombreCompleto;
            }
        }
        if (typeof especialidadProfesional === "string" &&
            especialidadProfesional.trim()) {
            especialidad.textContent = especialidadProfesional.trim();
        }
    }

    async function inicializarPerfil() {
        if (!window.RehabTrackApi.obtenerToken()) {
            return;
        }

        const perfilGuardado = window.RehabTrackApi.obtenerPerfilProfesional();
        mostrarPerfil(perfilGuardado);

        const idProfesional = window.RehabTrackApi.obtenerIdUsuario();
        if (!idProfesional) {
            return;
        }

        try {
            const respuesta = await window.RehabTrackApi.solicitar(
                `auth/profesional/${encodeURIComponent(idProfesional)}`,
            );
            const perfil = respuesta?.profesional || respuesta;
            mostrarPerfil(perfil);
            window.RehabTrackApi.guardarPerfilProfesional(
                perfil,
                Boolean(localStorage.getItem("rehabtrackAccessToken")),
            );
        } catch {
            // Conserva el perfil ya guardado o el estado neutral si la API no lo ofrece.
        }
    }

    inicializarPerfil();
})();
