(() => {
    "use strict";

    const elementos = {
        nombreProfesional: document.querySelector("#nombre-profesional"),
        especialidadProfesional: document.querySelector("#especialidad-profesional"),
        inicialesProfesional: document.querySelector("#iniciales-profesional"),
        saludoProfesional: document.querySelector("#saludo-profesional"),
        totalPacientes: document.querySelector("#total-pacientes"),
        totalRutinasCurso: document.querySelector("#total-rutinas-curso"),
        totalRutinasCompletadas: document.querySelector("#total-rutinas-completadas"),
        estadoConexion: document.querySelector("#estado-conexion"),
        listaRutinas: document.querySelector("#lista-rutinas"),
        botonCerrarSesion: document.querySelector("#boton-cerrar-sesion"),
    };

    function leerCampo(datos, ...nombres) {
        if (!datos || typeof datos !== "object") {
            return undefined;
        }

        for (const nombre of nombres) {
            if (Object.hasOwn(datos, nombre)) {
                return datos[nombre];
            }
        }

        return undefined;
    }

    function obtenerIniciales(nombre) {
        return nombre.trim().split(/\s+/).filter(Boolean)
            .slice(0, 2)
            .map((palabra) => palabra[0].toLocaleUpperCase("es"))
            .join("") || "—";
    }

    function mostrarConteo(elemento, valor) {
        elemento.textContent =
            Number.isSafeInteger(valor) && valor >= 0 ? String(valor) : "—";
    }

    function normalizarTexto(valor) {
        return typeof valor === "string"
            ? valor.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            : "";
    }

    function clasificarEstado(valor) {
        const estado = normalizarTexto(valor);
        if (["completada", "completado", "finalizada", "finalizado"].includes(estado)) {
            return "completada";
        }
        if (["en curso", "activa", "activo", "pendiente", "en progreso", "iniciada", "iniciado"].includes(estado)) {
            return "curso";
        }
        return "desconocido";
    }

    function obtenerPorcentaje(rutina) {
        const progreso = leerCampo(rutina, "Progreso", "progreso");
        const total = leerCampo(progreso, "total", "Total");
        const completadas = leerCampo(progreso, "completadas", "Completadas");
        const valor = leerCampo(
            progreso,
            "porcentaje",
            "Porcentaje",
            "porcentajeProgreso",
            "PorcentajeProgreso",
        );
        if (!Number.isSafeInteger(total) || total < 1 ||
            !Number.isSafeInteger(completadas) || completadas < 0) {
            return null;
        }
        return typeof valor === "number" && Number.isFinite(valor) &&
            valor >= 0 && valor <= 100
            ? Number(valor.toFixed(1))
            : null;
    }

    function crearElemento(etiqueta, clase, texto) {
        const elemento = document.createElement(etiqueta);
        if (clase) {
            elemento.className = clase;
        }
        if (texto !== undefined) {
            elemento.textContent = texto;
        }
        return elemento;
    }

    function crearFilaRutina(rutina) {
        if (!rutina || typeof rutina !== "object") {
            throw new Error("La API devolvió una rutina con un formato no válido.");
        }

        const paciente = leerCampo(rutina, "paciente", "Pacientes");
        const nombrePaciente = leerCampo(
            paciente,
            "nombreCompleto",
            "NombreCompleto",
        );
        const nombreRutina = leerCampo(rutina, "nombre", "Nombre");

        if (typeof nombrePaciente !== "string" || typeof nombreRutina !== "string") {
            throw new Error(
                "Cada rutina debe incluir el nombre del paciente y el nombre de la rutina.",
            );
        }

        const fila = crearElemento("article", "fila-rutina");
        const datosPaciente = crearElemento("div", "datos-paciente");
        const inicialesPaciente = crearElemento(
            "span",
            "iniciales-paciente",
            obtenerIniciales(nombrePaciente),
        );
        inicialesPaciente.setAttribute("aria-hidden", "true");

        const textoPaciente = crearElemento("div", "texto-paciente");
        textoPaciente.append(
            crearElemento("strong", "", nombrePaciente),
            crearElemento("small", "", nombreRutina),
        );
        datosPaciente.append(inicialesPaciente, textoPaciente);

        const datosProgreso = crearElemento("div", "datos-progreso");
        const barraProgreso = crearElemento("div", "barra-progreso");
        const rellenoProgreso = crearElemento("span");
        const porcentajeTexto = crearElemento("span", "porcentaje-progreso");
        const porcentaje = obtenerPorcentaje(rutina);

        barraProgreso.setAttribute("role", "progressbar");
        barraProgreso.setAttribute("aria-valuemin", "0");
        barraProgreso.setAttribute("aria-valuemax", "100");
        barraProgreso.setAttribute(
            "aria-label",
            `Avance de ${nombreRutina} para ${nombrePaciente}`,
        );
        if (porcentaje === null) {
            porcentajeTexto.textContent = "Sin dato";
            porcentajeTexto.classList.add("progreso-sin-dato");
            barraProgreso.setAttribute("aria-valuetext", "Avance no disponible");
        } else {
            rellenoProgreso.style.width = `${porcentaje}%`;
            porcentajeTexto.textContent = `${porcentaje}%`;
            barraProgreso.setAttribute("aria-valuenow", String(porcentaje));
        }
        barraProgreso.append(rellenoProgreso);
        datosProgreso.append(barraProgreso, porcentajeTexto);

        const estado = leerCampo(rutina, "estado", "Estado");
        fila.append(datosPaciente, datosProgreso);
        if (typeof estado === "string" && estado.trim()) {
            fila.append(crearElemento("small", "estado-rutina", estado));
        }

        return fila;
    }

    function actualizarPanel(datos) {
        const rutinas = Array.isArray(datos)
            ? datos
            : leerCampo(datos, "rutinas", "Rutinas");
        if (!Array.isArray(rutinas)) {
            throw new Error("La respuesta de la API debe incluir una lista de rutinas.");
        }

        const idProfesional = window.RehabTrackApi.obtenerIdUsuario();
        if (!idProfesional) {
            throw new Error("No se encontró el profesional de la sesión.");
        }

        const rutinasProfesional = rutinas.filter((rutina) =>
            rutina &&
            typeof rutina === "object" &&
            leerCampo(rutina, "IdProfesional", "idProfesional") === idProfesional);
        const rutinasEnCurso = rutinasProfesional.filter((rutina) =>
            clasificarEstado(leerCampo(rutina, "Estado", "estado")) === "curso");
        const rutinasCompletadas = rutinasProfesional.filter((rutina) =>
            clasificarEstado(leerCampo(rutina, "Estado", "estado")) === "completada");
        const filas = rutinasEnCurso.slice(0, 3).map(crearFilaRutina);

        mostrarConteo(elementos.totalRutinasCurso, rutinasEnCurso.length);
        mostrarConteo(elementos.totalRutinasCompletadas, rutinasCompletadas.length);
        elementos.listaRutinas.replaceChildren(
            ...(filas.length
                ? filas
                : [crearElemento("p", "estado-vacio", "No hay rutinas en curso para mostrar.")]),
        );
        elementos.estadoConexion.textContent =
            "Rutinas del profesional cargadas desde la API.";
    }

    function actualizarConteoPacientes(datos) {
        if (!Array.isArray(datos)) {
            throw new Error(
                "La API debe devolver una lista de rutinas activas del profesional.",
            );
        }

        const pacientes = new Set();
        for (const rutina of datos) {
            const idPaciente = leerCampo(rutina, "IdPaciente", "idPaciente");
            if ((typeof idPaciente !== "string" || !idPaciente.trim()) &&
                !Number.isSafeInteger(idPaciente)) {
                throw new Error(
                    "Una rutina activa no incluye un identificador de paciente válido.",
                );
            }
            pacientes.add(String(idPaciente));
        }
        mostrarConteo(elementos.totalPacientes, pacientes.size);
    }

    function inicializarPanel() {
        if (!window.RehabTrackApi.obtenerToken()) {
            window.location.replace("login.html");
            return;
        }

        elementos.botonCerrarSesion.addEventListener("click", (evento) => {
            evento.preventDefault();
            window.RehabTrackApi.cerrarSesion();
            window.location.replace("login.html");
        });

        const idProfesional = window.RehabTrackApi.obtenerIdUsuario();
        if (!idProfesional) {
            elementos.estadoConexion.textContent =
                "No se encontró el profesional de la sesión.";
            return;
        }

        const endpoint = window.REHABTRACK_ASSIGNED_ROUTINES_ENDPOINT;
        const endpointRutinasActivas =
            window.REHABTRACK_ACTIVE_ROUTINES_BY_PROFESSIONAL_ENDPOINT;
        if (!endpoint || !endpointRutinasActivas) {
            elementos.estadoConexion.textContent =
                "Falta configurar una ruta necesaria para cargar el resumen.";
            return;
        }

        Promise.allSettled([
            window.RehabTrackApi.solicitar(
                `${endpoint}/profesional/${encodeURIComponent(idProfesional)}`,
            ).then(actualizarPanel),
            window.RehabTrackApi.solicitar(
                `${endpointRutinasActivas}/${encodeURIComponent(idProfesional)}/activas`,
            )
                .then(actualizarConteoPacientes),
        ])
            .then((resultados) => {
                const solicitudFallida = resultados.find(
                    (resultado) => resultado.status === "rejected",
                );
                if (solicitudFallida) {
                    if (!window.RehabTrackApi.obtenerToken()) {
                        window.location.replace("login.html");
                        return;
                    }
                    const error = solicitudFallida.reason;
                    elementos.estadoConexion.textContent =
                        error instanceof Error
                            ? `No se pudieron cargar todos los datos: ${error.message}`
                            : "No se pudieron cargar todos los datos del panel.";
                    return;
                }
                elementos.estadoConexion.textContent =
                    "Rutinas y pacientes registrados cargados desde la API.";
            })
    }

    window.actualizarPanelPrincipal = actualizarPanel;
    inicializarPanel();
})();
