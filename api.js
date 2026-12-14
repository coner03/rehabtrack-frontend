(() => {
    "use strict";

    const apiBaseUrl = window.REHABTRACK_API_URL;
    // No reutilizar sesiones almacenadas para Render al trabajar con la API local.
    const sufijoSesion = apiBaseUrl.startsWith("http://127.0.0.1:3000/") ? ":local" : "";
    const accessTokenKey = `rehabtrackAccessToken${sufijoSesion}`;
    const userIdKey = `rehabtrackUserId${sufijoSesion}`;
    const professionalProfileKey = `rehabtrackProfessionalProfile${sufijoSesion}`;

    if (typeof apiBaseUrl !== "string" || !apiBaseUrl.trim()) {
        throw new Error("Falta configurar la URL de la API de RehabTrack.");
    }

    function obtenerAlmacenamiento(persistente = false) {
        return persistente ? localStorage : sessionStorage;
    }

    function obtenerToken() {
        return sessionStorage.getItem(accessTokenKey) ||
            localStorage.getItem(accessTokenKey);
    }

    function obtenerIdUsuario() {
        return sessionStorage.getItem(userIdKey) ||
            localStorage.getItem(userIdKey);
    }

    function guardarPerfilProfesional(perfil, persistente = Boolean(localStorage.getItem(accessTokenKey))) {
        if (!perfil || typeof perfil !== "object") {
            return;
        }
        const almacenamiento = obtenerAlmacenamiento(persistente);
        almacenamiento.setItem(professionalProfileKey, JSON.stringify(perfil));
    }

    function obtenerPerfilProfesional() {
        const texto = sessionStorage.getItem(professionalProfileKey) ||
            localStorage.getItem(professionalProfileKey);
        if (!texto) {
            return null;
        }
        try {
            return JSON.parse(texto);
        } catch {
            return null;
        }
    }

    function guardarSesion(sesion, persistente, idUsuario) {
        if (!sesion || typeof sesion.access_token !== "string" || !sesion.access_token) {
            throw new Error("La API no devolvió un token de sesión válido.");
        }

        cerrarSesion();
        const almacenamiento = obtenerAlmacenamiento(persistente);
        almacenamiento.setItem(accessTokenKey, sesion.access_token);

        const id = typeof idUsuario === "string" ? idUsuario : sesion.user?.id;
        if (typeof id === "string") {
            almacenamiento.setItem(userIdKey, id);
        }
    }

    function cerrarSesion() {
        for (const almacenamiento of [sessionStorage, localStorage]) {
            almacenamiento.removeItem(accessTokenKey);
            almacenamiento.removeItem(userIdKey);
            almacenamiento.removeItem(professionalProfileKey);
        }
    }

    async function solicitar(ruta, opciones = {}) {
        const { method = "GET", body, authenticated = true } = opciones;
        const headers = { Accept: "application/json" };
        const token = obtenerToken();

        if (body !== undefined) {
            headers["Content-Type"] = "application/json";
        }
        if (authenticated && token) {
            headers.Authorization = `Bearer ${token}`;
        }

        // El servidor gratuito de Render puede tardar en despertar: se espera hasta 60 s.
        const controlador = new AbortController();
        const temporizador = setTimeout(() => controlador.abort(), 60000);
        let respuesta;
        try {
            respuesta = await fetch(
                `${apiBaseUrl.replace(/\/+$/, "")}/${ruta.replace(/^\/+/, "")}`,
                {
                    method,
                    headers,
                    signal: controlador.signal,
                    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                },
            );
        } catch (error) {
            throw new Error(
                error?.name === "AbortError"
                    ? "El servidor tardó demasiado en responder. Inténtalo de nuevo."
                    : "No se pudo conectar con el servidor.",
            );
        } finally {
            clearTimeout(temporizador);
        }

        const texto = await respuesta.text();
        let datos;

        if (texto) {
            try {
                datos = JSON.parse(texto);
            } catch {
                throw new Error("La API devolvió una respuesta JSON no válida.");
            }
        }

        if (!respuesta.ok) {
            if (respuesta.status === 401 && authenticated) {
                cerrarSesion();
            }
            const mensaje = datos?.error || datos?.mensaje;
            throw new Error(
                typeof mensaje === "string"
                    ? mensaje
                    : `La API respondió con el estado ${respuesta.status}.`,
            );
        }

        return datos;
    }

    window.RehabTrackApi = Object.freeze({
        cerrarSesion,
        obtenerToken,
        obtenerIdUsuario,
        obtenerPerfilProfesional,
        guardarPerfilProfesional,
        solicitar,
        guardarSesion,
    });
})();
