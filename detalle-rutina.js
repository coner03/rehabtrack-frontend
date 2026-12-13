(() => {
    "use strict";

    const elementos = {
        nombreRutina: document.querySelector("#nombre-rutina-detalle"),
        referenciaRutina: document.querySelector("#referencia-rutina-detalle"),
        estado: document.querySelector("#estado-detalle-rutina"),
        inicialesPaciente: document.querySelector("#iniciales-paciente-detalle"),
        nombrePaciente: document.querySelector("#nombre-paciente-detalle"),
        codigoPaciente: document.querySelector("#codigo-paciente-detalle"),
        frecuencia: document.querySelector("#frecuencia-rutina-detalle"),
        duracion: document.querySelector("#duracion-rutina-detalle"),
        estadoBadge: document.querySelector("#estado-badge-detalle"),
        diagnostico: document.querySelector("#diagnostico-rutina-detalle"),
        medicamentos: document.querySelector("#medicamentos-rutina-detalle"),
        anilloProgreso: document.querySelector("#anillo-progreso-detalle"),
        porcentajeProgreso: document.querySelector("#porcentaje-progreso-detalle"),
        sesionesProgreso: document.querySelector("#sesiones-progreso-detalle"),
        pendientesProgreso: document.querySelector("#pendientes-progreso-detalle"),
        ultimaSesion: document.querySelector("#ultima-sesion-detalle"),
        resumenEjercicios: document.querySelector("#resumen-ejercicios-detalle"),
        badgeFrecuencia: document.querySelector("#badge-frecuencia-detalle"),
        ejercicios: document.querySelector("#lista-ejercicios-detalle"),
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

    function formatearFecha(valor, incluirHora = false) {
        if (typeof valor !== "string" || !valor.trim()) {
            return null;
        }
        const fecha = new Date(
            valor.length === 10 ? `${valor}T00:00:00` : valor,
        );
        if (Number.isNaN(fecha.getTime())) {
            return null;
        }
        return new Intl.DateTimeFormat("es-MX", {
            day: "numeric",
            month: "short",
            year: "numeric",
            ...(incluirHora ? { hour: "2-digit", minute: "2-digit" } : {}),
        }).format(fecha);
    }

    function obtenerIniciales(nombre) {
        return nombre.trim().split(/\s+/).filter(Boolean)
            .slice(0, 2)
            .map((parte) => parte[0].toLocaleUpperCase("es"))
            .join("") || "—";
    }

    function obtenerDuracion(rutina) {
        const dias = leerCampo(rutina, "DuracionDias", "duracionDias");
        const fechaInicio = leerCampo(rutina, "FechaInicio", "fechaInicio");
        if (!Number.isSafeInteger(dias) || dias < 1) {
            return "Sin dato";
        }
        if (typeof fechaInicio !== "string" || !fechaInicio.trim()) {
            return `${dias} ${dias === 1 ? "día" : "días"}`;
        }

        const inicio = new Date(`${fechaInicio.slice(0, 10)}T00:00:00`);
        if (Number.isNaN(inicio.getTime())) {
            return `${dias} ${dias === 1 ? "día" : "días"}`;
        }
        const fin = new Date(inicio);
        fin.setDate(fin.getDate() + dias - 1);
        const formatoFecha = (fecha) => new Intl.DateTimeFormat("es-MX", {
            day: "numeric",
            month: "short",
            year: "numeric",
        }).format(fecha);
        return `${dias} ${dias === 1 ? "día" : "días"} · ${formatoFecha(inicio)} – ${formatoFecha(fin)}`;
    }

    function mostrarProgreso(rutina) {
        const sesiones = leerCampo(rutina, "Sesiones", "sesiones");
        // El servidor decide qué sesiones acreditan progreso (incluidos los históricos).
        const progresoApi = leerCampo(rutina, "Progreso", "progreso");
        const total = leerCampo(progresoApi, "total", "Total");
        const registradas = leerCampo(progresoApi, "completadas", "Completadas");
        const porcentaje = leerCampo(progresoApi, "porcentaje", "Porcentaje");
        if (!Number.isSafeInteger(total) || total < 1 ||
            !Number.isSafeInteger(registradas) || registradas < 0 ||
            typeof porcentaje !== "number" || !Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
            elementos.sesionesProgreso.textContent = "Sin datos disponibles";
            elementos.porcentajeProgreso.textContent = "—";
            elementos.pendientesProgreso.textContent = "";
            elementos.anilloProgreso.style.setProperty("--porcentaje", "0");
            elementos.anilloProgreso.setAttribute("aria-label", "Progreso no disponible");
        } else {
            elementos.anilloProgreso.style.setProperty("--porcentaje", String(porcentaje));
            elementos.anilloProgreso.setAttribute(
                "aria-label",
                `${porcentaje}% de progreso de la rutina`,
            );
            elementos.porcentajeProgreso.textContent = `${porcentaje}%`;
            elementos.sesionesProgreso.textContent = `${registradas} de ${total}`;
            const pendientes = Math.max(0, total - registradas);
            elementos.pendientesProgreso.textContent =
                `${pendientes} ${pendientes === 1 ? "sesión pendiente" : "sesiones pendientes"}`;
        }

        const ultimaFecha = (Array.isArray(sesiones) ? sesiones : [])
            .map((sesion) => leerCampo(sesion, "FechaRegistro", "fechaRegistro"))
            .filter((fecha) => typeof fecha === "string")
            .sort()
            .pop();
        const fechaFormateada = formatearFecha(ultimaFecha, true);
        elementos.ultimaSesion.textContent = fechaFormateada
            ? `◷ Última sesión · ${fechaFormateada}`
            : "◷ Última sesión: sin registro";
    }

    function mostrarEjercicios(rutina) {
        const ejercicios = leerCampo(rutina, "RutinaEjercicios", "rutinaEjercicios");
        if (!Array.isArray(ejercicios)) {
            throw new Error("La respuesta no incluye la lista de ejercicios de la rutina.");
        }

        const ordenados = [...ejercicios].sort((a, b) => {
            const ordenA = leerCampo(a, "Orden", "orden");
            const ordenB = leerCampo(b, "Orden", "orden");
            return (Number.isSafeInteger(ordenA) ? ordenA : 0) -
                (Number.isSafeInteger(ordenB) ? ordenB : 0);
        });
        elementos.resumenEjercicios.textContent =
            `Pauta asignada por sesión · ${ordenados.length} ${ordenados.length === 1 ? "ejercicio" : "ejercicios"}`;
        elementos.ejercicios.replaceChildren();

        if (!ordenados.length) {
            elementos.ejercicios.append(
                crearElemento("p", "estado-vacio-detalle", "Esta rutina no tiene ejercicios registrados."),
            );
            return;
        }

        for (const ejercicio of ordenados) {
            const catalogo = leerCampo(ejercicio, "CatalogoEjercicios", "catalogoEjercicios");
            const nombre = leerCampo(catalogo, "Nombre", "nombre");
            const categoria = leerCampo(catalogo, "Categoria", "categoria");
            if (typeof nombre !== "string" || !nombre.trim()) {
                throw new Error("Un ejercicio de la rutina no tiene un nombre válido.");
            }

            const fila = crearElemento("article", "fila-ejercicio-detalle");
            const datos = crearElemento("div", "datos-ejercicio-detalle");
            const marca = crearElemento("span", "marca-ejercicio-detalle", "↗");
            marca.setAttribute("aria-hidden", "true");
            const textos = document.createElement("div");
            textos.append(crearElemento("strong", "", nombre.trim()));
            if (typeof categoria === "string" && categoria.trim()) {
                textos.append(crearElemento("small", "", categoria.trim()));
            }
            const lado = leerCampo(ejercicio, "Lateralidad", "lateralidad");
            textos.append(crearElemento("small", "", lado === "derecha" ? "Derecha" : lado === "izquierda" ? "Izquierda" : "Lado sin definir"));
            datos.append(marca, textos);

            const series = leerCampo(ejercicio, "Series", "series");
            const repeticiones = leerCampo(ejercicio, "Repeticiones", "repeticiones");
            const pauta = Number.isSafeInteger(series) && Number.isSafeInteger(repeticiones)
                ? `${series} ${series === 1 ? "serie" : "series"} · ${repeticiones} ${repeticiones === 1 ? "repetición" : "repeticiones"} / serie`
                : "Pauta no disponible";
            fila.append(datos, crearElemento("span", "pauta-ejercicio-detalle", pauta));
            elementos.ejercicios.append(fila);
        }
    }

    function formatearFrecuencia(valor) {
        const numero = Number(valor);
        if (Number.isInteger(numero) && numero > 0) {
            return `${numero} ${numero === 1 ? "vez" : "veces"} al día`;
        }
        return typeof valor === "string" ? valor.trim() : "";
    }

    function mostrarRutina(rutina, idProfesional) {
        if (!rutina || typeof rutina !== "object") {
            throw new Error("La API devolvió un detalle de rutina no válido.");
        }
        if (leerCampo(rutina, "IdProfesional", "idProfesional") !== idProfesional) {
            throw new Error("Esta rutina no pertenece al profesional autenticado.");
        }

        const nombre = leerCampo(rutina, "Nombre", "nombre");
        const paciente = leerCampo(rutina, "Pacientes", "paciente");
        const nombrePaciente = leerCampo(paciente, "NombreCompleto", "nombreCompleto");
        if (typeof nombre !== "string" || !nombre.trim() ||
            typeof nombrePaciente !== "string" || !nombrePaciente.trim()) {
            throw new Error("La rutina no contiene los datos necesarios para mostrar el detalle.");
        }

        const codigoPaciente = leerCampo(paciente, "Codigo", "codigo");
        const frecuencia = leerCampo(rutina, "Frecuencia", "frecuencia");
        const estado = leerCampo(rutina, "Estado", "estado");
        const fechaAsignacion = formatearFecha(
            leerCampo(rutina, "CreadoEn", "creadoEn"),
        );

        elementos.nombreRutina.textContent = nombre.trim();
        elementos.referenciaRutina.textContent =
            fechaAsignacion || "Fecha no disponible";
        elementos.nombrePaciente.textContent = nombrePaciente.trim();
        elementos.inicialesPaciente.textContent = obtenerIniciales(nombrePaciente);
        elementos.codigoPaciente.textContent =
            typeof codigoPaciente === "string" && codigoPaciente.trim()
                ? codigoPaciente.trim()
                : "Código de paciente no disponible";
        const textoFrecuencia = formatearFrecuencia(frecuencia);
        elementos.frecuencia.textContent =
            textoFrecuencia
                ? textoFrecuencia
                : "Sin dato";
        elementos.duracion.textContent = obtenerDuracion(rutina);
        elementos.estadoBadge.textContent =
            typeof estado === "string" && estado.trim() ? estado.trim() : "Estado no disponible";

        const diagnostico = leerCampo(rutina, "Diagnostico", "diagnostico");
        const medicamentos = leerCampo(rutina, "Medicamentos", "medicamentos");
        elementos.diagnostico.textContent =
            typeof diagnostico === "string" && diagnostico.trim()
                ? diagnostico.trim()
                : "No hay diagnóstico registrado.";
        elementos.medicamentos.textContent =
            typeof medicamentos === "string" && medicamentos.trim()
                ? medicamentos.trim()
                : "No hay medicamentos registrados para esta rutina.";

        elementos.badgeFrecuencia.textContent =
            textoFrecuencia
                ? textoFrecuencia
                : "Frecuencia no disponible";
        mostrarProgreso(rutina);
        mostrarEjercicios(rutina);
        elementos.estado.textContent = "Detalle de rutina cargado.";
        elementos.estado.hidden = true;
    }

    async function inicializar() {
        if (!window.RehabTrackApi.obtenerToken()) {
            window.location.replace("login.html");
            return;
        }

        elementos.botonCerrarSesion.addEventListener("click", (evento) => {
            evento.preventDefault();
            window.RehabTrackApi.cerrarSesion();
            window.location.replace("login.html");
        });

        const id = new URLSearchParams(window.location.search).get("id");
        if (!id || !id.trim()) {
            elementos.estado.textContent = "Falta el identificador de la rutina.";
            elementos.ejercicios.replaceChildren(
                crearElemento("p", "estado-vacio-detalle", "No se puede cargar una rutina sin identificador."),
            );
            return;
        }

        const idProfesional = window.RehabTrackApi.obtenerIdUsuario();
        if (!idProfesional) {
            elementos.estado.textContent = "No se encontró el profesional de la sesión. Inicia sesión nuevamente.";
            return;
        }

        try {
            const rutina = await window.RehabTrackApi.solicitar(
                `rutinas/${encodeURIComponent(id)}`,
            );
            mostrarRutina(rutina, idProfesional);
            window.RehabTrackAnalytics?.iniciar(rutina);
        } catch (error) {
            if (!window.RehabTrackApi.obtenerToken()) {
                window.location.replace("login.html");
                return;
            }
            const mensaje = error instanceof Error
                ? error.message
                : "Ocurrió un error inesperado al cargar la rutina.";
            elementos.estado.textContent = `No se pudo cargar el detalle: ${mensaje}`;
            elementos.ejercicios.replaceChildren(
                crearElemento("p", "estado-vacio-detalle", "No fue posible cargar los ejercicios de la rutina."),
            );
        }
    }

    inicializar();
})();
