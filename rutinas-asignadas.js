(() => {
    "use strict";

    const elementos = {
        botonCerrarSesion: document.querySelector("#boton-cerrar-sesion"),
        estado: document.querySelector("#estado-rutinas"),
        conteoCurso: document.querySelector("#conteo-en-curso"),
        conteoCompletadas: document.querySelector("#conteo-completadas"),
        cantidadPestanaCurso: document.querySelector("#cantidad-pestana-curso"),
        cantidadPestanaCompletadas: document.querySelector("#cantidad-pestana-completadas"),
        pestanas: [...document.querySelectorAll("[data-estado-rutina]")],
        panelLista: document.querySelector("#panel-lista-rutinas"),
        buscar: document.querySelector("#buscar-rutinas"),
        filas: document.querySelector("#filas-rutinas"),
        movil: document.querySelector("#lista-rutinas-movil"),
        rango: document.querySelector("#rango-resultados"),
        paginacion: document.querySelector("#paginacion-rutinas"),
    };

    const tamanoPagina = 5;
    let rutinas = [];
    let estadoActivo = "curso";
    let paginaActual = 1;
    let datosCargados = false;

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

    function obtenerNombrePaciente(rutina) {
        const paciente = leerCampo(rutina, "paciente", "Pacientes");
        return leerCampo(paciente, "nombreCompleto", "NombreCompleto");
    }

    function obtenerCodigoPaciente(rutina) {
        const paciente = leerCampo(rutina, "paciente", "Pacientes");
        return leerCampo(paciente, "codigo", "Codigo");
    }

    function obtenerNombreRutina(rutina) {
        return leerCampo(rutina, "nombre", "Nombre");
    }

    function obtenerUrlDetalle(rutina) {
        const id = leerCampo(rutina, "IdRutina", "idRutina");
        if ((typeof id !== "string" && typeof id !== "number") || !String(id).trim()) {
            return null;
        }
        return `detalle_rutina.html?id=${encodeURIComponent(String(id))}`;
    }

    function hacerInteractivo(elemento, rutina, etiqueta) {
        const url = obtenerUrlDetalle(rutina);
        if (!url) {
            return;
        }

        elemento.classList.add("elemento-rutina-interactivo");
        elemento.setAttribute("role", "link");
        elemento.setAttribute("tabindex", "0");
        elemento.setAttribute("aria-label", etiqueta);
        elemento.addEventListener("click", () => {
            window.location.assign(url);
        });
        elemento.addEventListener("keydown", (evento) => {
            if (evento.key === "Enter") {
                evento.preventDefault();
                window.location.assign(url);
            }
        });
    }

    function obtenerIniciales(nombre) {
        return nombre.trim().split(/\s+/).filter(Boolean)
            .slice(0, 2)
            .map((parte) => parte[0].toLocaleUpperCase("es"))
            .join("") || "—";
    }

    function formatearFecha(valor) {
        if (typeof valor !== "string" || !valor.trim()) {
            return null;
        }
        const fecha = new Date(`${valor.slice(0, 10)}T00:00:00`);
        if (Number.isNaN(fecha.getTime())) {
            return null;
        }
        return new Intl.DateTimeFormat("es-MX", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        }).format(fecha);
    }

    function obtenerPeriodo(rutina) {
        const fechaInicio = leerCampo(rutina, "fechaInicio", "FechaInicio");
        const fechaFinDirecta = leerCampo(rutina, "fechaFin", "FechaFin");
        const inicio = formatearFecha(fechaInicio);
        const finDirecta = formatearFecha(fechaFinDirecta);
        const frecuencia = leerCampo(rutina, "frecuencia", "Frecuencia");

        let fin = finDirecta;
        if (!fin && inicio && typeof fechaInicio === "string") {
            const duracion = leerCampo(rutina, "duracionDias", "DuracionDias");
            if (Number.isSafeInteger(duracion) && duracion > 0) {
                const [year, month, day] = fechaInicio.slice(0, 10).split("-").map(Number);
                const fechaFin = new Date(year, month - 1, day + duracion - 1);
                fin = new Intl.DateTimeFormat("es-MX", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                }).format(fechaFin);
            }
        }

        return {
            principal: inicio && fin
                ? `${inicio} – ${fin}`
                : inicio || fin || "Sin fecha disponible",
            frecuencia: (() => {
                const numero = Number(frecuencia);
                if (Number.isInteger(numero) && numero > 0) {
                    return `${numero} ${numero === 1 ? "vez" : "veces"} al día`;
                }
                return typeof frecuencia === "string" ? frecuencia.trim() : "";
            })(),
        };
    }

    function obtenerPorcentaje(rutina) {
        const valor = leerCampo(
            rutina,
            "porcentajeProgreso",
            "PorcentajeProgreso",
            "progresoPorcentaje",
            "ProgresoPorcentaje",
        );
        const progreso = leerCampo(rutina, "progreso", "Progreso");
        const valorProgreso = leerCampo(
            progreso,
            "porcentaje",
            "Porcentaje",
            "porcentajeProgreso",
            "PorcentajeProgreso",
        );
        const porcentajeApi = valor !== undefined ? valor : valorProgreso;
        return typeof valor === "number" &&
            Number.isFinite(valor) &&
            valor >= 0 &&
            valor <= 100
            ? Number(valor.toFixed(1))
            : typeof porcentajeApi === "number" &&
                Number.isFinite(porcentajeApi) &&
                porcentajeApi >= 0 &&
                porcentajeApi <= 100
                ? Number(porcentajeApi.toFixed(1))
                : null;
    }

    function crearContenidoProgreso(rutina) {
        const contenedor = crearElemento("div", "progreso-rutina-lista");
        const porcentaje = obtenerPorcentaje(rutina);
        if (porcentaje === null) {
            contenedor.append(
                crearElemento("span", "progreso-no-disponible", "Sin dato"),
            );
            return contenedor;
        }

        const barra = crearElemento("div", "barra-progreso-lista");
        const relleno = crearElemento("span");
        relleno.style.width = `${porcentaje}%`;
        barra.setAttribute("role", "progressbar");
        barra.setAttribute("aria-valuemin", "0");
        barra.setAttribute("aria-valuemax", "100");
        barra.setAttribute("aria-valuenow", String(porcentaje));
        barra.setAttribute("aria-label", `Progreso de ${obtenerNombreRutina(rutina)}`);
        barra.append(relleno);
        contenedor.append(
            barra,
            crearElemento("strong", "porcentaje-rutina-lista", `${porcentaje}%`),
        );
        return contenedor;
    }

    function crearFilaTabla(rutina) {
        const fila = document.createElement("tr");
        const nombrePaciente = obtenerNombrePaciente(rutina);
        const codigoPaciente = obtenerCodigoPaciente(rutina);
        const nombreRutina = obtenerNombreRutina(rutina);
        const diagnostico = leerCampo(rutina, "diagnostico", "Diagnostico");
        const periodo = obtenerPeriodo(rutina);

        const celdaPaciente = document.createElement("td");
        const paciente = crearElemento("div", "paciente-tabla-rutinas");
        paciente.append(
            crearElemento("span", "iniciales-paciente", obtenerIniciales(nombrePaciente)),
        );
        const datosPaciente = crearElemento("div", "datos-paciente-tabla");
        datosPaciente.append(crearElemento("strong", "", nombrePaciente));
        if (typeof codigoPaciente === "string" && codigoPaciente.trim()) {
            datosPaciente.append(crearElemento("small", "", codigoPaciente.trim()));
        }
        paciente.append(datosPaciente);
        celdaPaciente.append(paciente);

        const celdaRutina = document.createElement("td");
        const datosRutina = crearElemento("div", "datos-rutina-tabla");
        datosRutina.append(crearElemento("strong", "", nombreRutina));
        if (typeof diagnostico === "string" && diagnostico.trim()) {
            datosRutina.append(crearElemento("small", "", diagnostico.trim()));
        }
        celdaRutina.append(datosRutina);

        const celdaPeriodo = document.createElement("td");
        const datosPeriodo = crearElemento("div", "datos-periodo-tabla");
        datosPeriodo.append(crearElemento("span", "", periodo.principal));
        if (periodo.frecuencia) {
            datosPeriodo.append(crearElemento("small", "", periodo.frecuencia));
        }
        celdaPeriodo.append(datosPeriodo);

        const celdaProgreso = document.createElement("td");
        celdaProgreso.append(crearContenidoProgreso(rutina));
        fila.append(celdaPaciente, celdaRutina, celdaPeriodo, celdaProgreso);
        hacerInteractivo(
            fila,
            rutina,
            `Ver detalle de ${nombreRutina} para ${nombrePaciente}`,
        );
        return fila;
    }

    function crearTarjetaMovil(rutina) {
        const tarjeta = crearElemento("article", "tarjeta-rutina-movil");
        const cabecera = crearElemento("header", "cabecera-rutina-movil");
        const paciente = crearElemento("div", "paciente-tabla-rutinas");
        paciente.append(
            crearElemento("span", "iniciales-paciente", obtenerIniciales(obtenerNombrePaciente(rutina))),
        );
        const datosPaciente = crearElemento("div", "datos-paciente-tabla");
        datosPaciente.append(
            crearElemento("strong", "", obtenerNombrePaciente(rutina)),
        );
        const codigo = obtenerCodigoPaciente(rutina);
        if (typeof codigo === "string" && codigo.trim()) {
            datosPaciente.append(crearElemento("small", "", codigo.trim()));
        }
        paciente.append(datosPaciente);
        cabecera.append(paciente);

        const nombreRutina = crearElemento(
            "strong",
            "titulo-rutina-movil",
            obtenerNombreRutina(rutina),
        );
        const diagnostico = leerCampo(rutina, "diagnostico", "Diagnostico");
        const detalle = typeof diagnostico === "string" && diagnostico.trim()
            ? crearElemento("p", "diagnostico-rutina-movil", diagnostico.trim())
            : null;

        const periodo = obtenerPeriodo(rutina);
        const datosPeriodo = crearElemento("p", "periodo-rutina-movil", periodo.principal);
        if (periodo.frecuencia) {
            datosPeriodo.append(
                crearElemento("small", "", ` · ${periodo.frecuencia}`),
            );
        }

        tarjeta.append(cabecera, nombreRutina);
        if (detalle) {
            tarjeta.append(detalle);
        }
        tarjeta.append(
            crearElemento("span", "etiqueta-progreso-movil", "Progreso general"),
            crearContenidoProgreso(rutina),
            datosPeriodo,
        );
        hacerInteractivo(
            tarjeta,
            rutina,
            `Ver detalle de ${obtenerNombreRutina(rutina)} para ${obtenerNombrePaciente(rutina)}`,
        );
        return tarjeta;
    }

    function obtenerRutinasFiltradas() {
        const consulta = normalizarTexto(elementos.buscar.value);
        return rutinas.filter((rutina) => {
            if (clasificarEstado(leerCampo(rutina, "estado", "Estado")) !== estadoActivo) {
                return false;
            }
            if (!consulta) {
                return true;
            }
            return normalizarTexto([
                obtenerNombrePaciente(rutina),
                obtenerCodigoPaciente(rutina),
                obtenerNombreRutina(rutina),
            ].filter((valor) => typeof valor === "string").join(" ")).includes(consulta);
        });
    }

    function crearBotonPagina(texto, pagina, etiqueta, deshabilitado = false, actual = false) {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton-pagina-rutinas";
        boton.textContent = texto;
        boton.setAttribute("aria-label", etiqueta);
        boton.disabled = deshabilitado;
        if (actual) {
            boton.setAttribute("aria-current", "page");
        }
        boton.addEventListener("click", () => {
            paginaActual = pagina;
            renderizar();
        });
        return boton;
    }

    function actualizarPaginacion(total, inicio, fin) {
        elementos.paginacion.replaceChildren();
        const totalPaginas = Math.ceil(total / tamanoPagina);
        if (totalPaginas <= 1) {
            elementos.paginacion.hidden = true;
        } else {
            elementos.paginacion.hidden = false;
            elementos.paginacion.append(
                crearBotonPagina("‹", Math.max(1, paginaActual - 1), "Página anterior", paginaActual === 1),
            );
            const paginasVisibles = new Set([
                1,
                totalPaginas,
                paginaActual - 1,
                paginaActual,
                paginaActual + 1,
            ]);
            let paginaPrevia = 0;
            for (const pagina of [...paginasVisibles].filter((valor) =>
                valor >= 1 && valor <= totalPaginas).sort((a, b) => a - b)) {
                if (paginaPrevia && pagina - paginaPrevia > 1) {
                    elementos.paginacion.append(
                        crearElemento("span", "separador-paginacion", "…"),
                    );
                }
                elementos.paginacion.append(
                    crearBotonPagina(
                        String(pagina),
                        pagina,
                        `Página ${pagina}`,
                        false,
                        pagina === paginaActual,
                    ),
                );
                paginaPrevia = pagina;
            }
            elementos.paginacion.append(
                crearBotonPagina("›", Math.min(totalPaginas, paginaActual + 1), "Página siguiente", paginaActual === totalPaginas),
            );
        }

        elementos.rango.textContent = !datosCargados
            ? "Lista no disponible."
            : total
                ? `Mostrando ${inicio + 1}–${fin} de ${total} rutinas ${estadoActivo === "curso" ? "en curso" : "completadas"}`
                : "No hay rutinas que coincidan con el filtro.";
    }

    function actualizarConteos() {
        if (!datosCargados) {
            for (const elemento of [
                elementos.conteoCurso,
                elementos.conteoCompletadas,
                elementos.cantidadPestanaCurso,
                elementos.cantidadPestanaCompletadas,
            ]) {
                elemento.textContent = "—";
            }
            return;
        }

        const enCurso = rutinas.filter((rutina) =>
            clasificarEstado(leerCampo(rutina, "estado", "Estado")) === "curso").length;
        const completadas = rutinas.filter((rutina) =>
            clasificarEstado(leerCampo(rutina, "estado", "Estado")) === "completada").length;
        elementos.conteoCurso.textContent = String(enCurso);
        elementos.conteoCompletadas.textContent = String(completadas);
        elementos.cantidadPestanaCurso.textContent = String(enCurso);
        elementos.cantidadPestanaCompletadas.textContent = String(completadas);

        const desconocidas = rutinas.length - enCurso - completadas;
        if (desconocidas > 0) {
            elementos.estado.textContent =
                `${rutinas.length} rutinas recibidas; ${desconocidas} no se muestran porque su estado no corresponde a una categoría reconocida.`;
        } else {
            elementos.estado.textContent = "Rutinas recibidas.";
        }
    }

    function renderizar() {
        const filtradas = obtenerRutinasFiltradas();
        const totalPaginas = Math.max(1, Math.ceil(filtradas.length / tamanoPagina));
        paginaActual = Math.min(paginaActual, totalPaginas);
        const inicio = (paginaActual - 1) * tamanoPagina;
        const pagina = filtradas.slice(inicio, inicio + tamanoPagina);

        elementos.filas.replaceChildren();
        elementos.movil.replaceChildren();
        if (pagina.length) {
            elementos.filas.append(...pagina.map(crearFilaTabla));
            elementos.movil.append(...pagina.map(crearTarjetaMovil));
        } else {
            const mensajeVacio = !datosCargados
                ? "La lista estará disponible cuando se conecte una ruta segura."
                : elementos.buscar.value.trim()
                    ? "No se encontraron rutinas con esa búsqueda."
                    : "No hay rutinas en esta categoría.";
            elementos.filas.append(
                crearElemento(
                    "tr",
                    "",
                    undefined,
                ),
            );
            const filaVacia = elementos.filas.lastElementChild;
            filaVacia.append(
                crearElemento(
                    "td",
                    "celda-estado-tabla",
                        mensajeVacio,
                    ),
            );
            filaVacia.firstElementChild.colSpan = 4;
            elementos.movil.append(
                crearElemento(
                    "p",
                    "estado-vacio",
                    mensajeVacio,
                ),
            );
        }

        actualizarPaginacion(filtradas.length, inicio, Math.min(inicio + tamanoPagina, filtradas.length));
    }

    function actualizarRutinas(datos) {
        const lista = Array.isArray(datos)
            ? datos
            : leerCampo(datos, "rutinas", "Rutinas");
        if (!Array.isArray(lista)) {
            throw new Error("La respuesta de la API debe incluir una lista de rutinas.");
        }

        const idProfesional = window.RehabTrackApi.obtenerIdUsuario();
        rutinas = lista.filter((rutina) => {
            if (!rutina || typeof rutina !== "object") {
                return false;
            }
            if (typeof obtenerNombrePaciente(rutina) !== "string") {
                return false;
            }
            if (typeof obtenerNombreRutina(rutina) !== "string") {
                return false;
            }
            if (!idProfesional) {
                return false;
            }
            const idAsignador = leerCampo(rutina, "IdProfesional", "idProfesional");
            return idAsignador === idProfesional;
        });
        datosCargados = true;
        actualizarConteos();
        paginaActual = 1;
        renderizar();
    }

    function inicializar() {
        if (!window.RehabTrackApi.obtenerToken()) {
            window.location.replace("login.html");
            return;
        }

        elementos.botonCerrarSesion.addEventListener("click", (evento) => {
            evento.preventDefault();
            window.RehabTrackApi.cerrarSesion();
            window.location.replace("login.html");
        });

        elementos.pestanas.forEach((pestana) => {
            pestana.addEventListener("click", () => {
                estadoActivo = pestana.dataset.estadoRutina;
                paginaActual = 1;
                elementos.pestanas.forEach((item) => {
                    const activa = item === pestana;
                    item.classList.toggle("activa", activa);
                    item.setAttribute("aria-selected", String(activa));
                });
                elementos.panelLista.setAttribute("aria-labelledby", pestana.id);
                renderizar();
            });
        });

        elementos.buscar.addEventListener("input", () => {
            paginaActual = 1;
            renderizar();
        });

        window.actualizarRutinasAsignadas = actualizarRutinas;
        const endpoint = window.REHABTRACK_ASSIGNED_ROUTINES_ENDPOINT;
        if (!endpoint) {
            elementos.estado.textContent =
                "La ruta segura de rutinas aún no está configurada. No se carga una lista global.";
            actualizarConteos();
            renderizar();
            return;
        }

        const idProfesionalSesion = window.RehabTrackApi.obtenerIdUsuario();
        const rutaRutinas = idProfesionalSesion
            ? `${endpoint}/profesional/${encodeURIComponent(idProfesionalSesion)}`
            : endpoint;
        window.RehabTrackApi.solicitar(rutaRutinas)
            .then(actualizarRutinas)
            .catch((error) => {
                if (!window.RehabTrackApi.obtenerToken()) {
                    window.location.replace("login.html");
                    return;
                }
                elementos.estado.textContent =
                    error instanceof Error
                        ? `No se pudieron cargar las rutinas: ${error.message}`
                        : "No se pudieron cargar las rutinas.";
            });
    }

    inicializar();
})();
