(() => {
    "use strict";

    const elementos = {
        botonCerrarSesion: document.querySelector("#boton-cerrar-sesion"),
        formulario: document.querySelector("#formulario-asignar-rutina"),
        paciente: document.querySelector("#paciente-rutina"),
        nombreRutina: document.querySelector("#nombre-rutina"),
        diagnostico: document.querySelector("#diagnostico-rutina"),
        medicamentos: document.querySelector("#medicamentos-rutina"),
        frecuencia: document.querySelector("#frecuencia-rutina"),
        duracion: document.querySelector("#duracion-rutina"),
        fechaInicio: document.querySelector("#fecha-inicio-rutina"),
        catalogo: document.querySelector("#ejercicio-catalogo"),
        listaCatalogo: document.querySelector("#lista-ejercicios-catalogo"),
        aviso: document.querySelector("#aviso-asignacion"),
        botonAgregar: document.querySelector("#boton-agregar-ejercicio"),
        botonGuardar: document.querySelector("#boton-guardar-rutina"),
        listaEjercicios: document.querySelector("#lista-ejercicios-rutina"),
        estadoVacioEjercicios: document.querySelector("#estado-vacio-ejercicios"),
        detalleEjercicio: document.querySelector("#detalle-ejercicio-seleccionado"),
        estadoCatalogos: document.querySelector("#estado-catalogos"),
        mensaje: document.querySelector("#mensaje-asignacion"),
        contadorEjercicios: document.querySelector("#contador-ejercicios"),
        resumenPaciente: document.querySelector("#nombre-paciente-resumen"),
        resumenCodigoPaciente: document.querySelector("#codigo-paciente-resumen"),
        resumenInicialesPaciente: document.querySelector("#iniciales-paciente-resumen"),
        resumenNombreRutina: document.querySelector("#nombre-rutina-resumen"),
        resumenTotalEjercicios: document.querySelector("#total-ejercicios-resumen"),
        resumenFrecuencia: document.querySelector("#frecuencia-resumen"),
        resumenDuracion: document.querySelector("#duracion-resumen"),
        resumenFechas: document.querySelector("#fechas-resumen"),
        resumenFechasFormulario: document.querySelector("#resumen-fechas"),
    };

    const ejerciciosSeleccionados = [];
    const ejerciciosCatalogo = new Map();
    const ejerciciosPorNombre = new Map();
    let catalogosListos = false;
    let enviando = false;
    let indiceArrastrado = null;

    let temporizadorAviso = null;

    function mostrarMensaje(texto, esError = false) {
        elementos.mensaje.textContent = texto;
        elementos.mensaje.classList.toggle("mensaje-error", esError);
    }

    // Aviso flotante visible aunque el usuario esté al final del formulario.
    function mostrarAviso(texto, esError = false) {
        clearTimeout(temporizadorAviso);
        elementos.aviso.textContent = texto;
        elementos.aviso.classList.toggle("aviso-error", esError);
        elementos.aviso.classList.toggle("aviso-exito", !esError);
        elementos.aviso.hidden = false;
        temporizadorAviso = setTimeout(() => {
            elementos.aviso.hidden = true;
        }, esError ? 8000 : 5000);
    }

    function normalizarNombre(nombre) {
        return nombre.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
    }

    function leerLista(datos, nombre, nombreAlterno) {
        const lista = Array.isArray(datos)
            ? datos
            : datos?.[nombre] ?? datos?.[nombreAlterno];
        if (!Array.isArray(lista)) {
            throw new Error(`La API no devolvió una lista válida de ${nombre.toLowerCase()}.`);
        }
        return lista;
    }

    function crearOpciones(select, opciones, textoVacio) {
        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";
        opcionInicial.textContent = textoVacio;
        select.replaceChildren(opcionInicial);

        for (const { value, label } of opciones) {
            const opcion = document.createElement("option");
            opcion.value = value;
            opcion.textContent = label;
            select.append(opcion);
        }

        select.disabled = opciones.length === 0;
    }

    function obtenerIniciales(nombre) {
        return nombre.trim().split(/\s+/).filter(Boolean)
            .slice(0, 2)
            .map((parte) => parte[0].toLocaleUpperCase("es"))
            .join("") || "—";
    }

    function cargarPacientes(pacientes) {
        const opciones = pacientes.flatMap((paciente) => {
            const id = paciente?.IdPaciente ?? paciente?.idPaciente;
            const nombre = paciente?.NombreCompleto ?? paciente?.nombreCompleto;
            const codigo = paciente?.Codigo ?? paciente?.codigo;
            if (
                (typeof id !== "string" && typeof id !== "number") ||
                typeof nombre !== "string" ||
                !nombre.trim()
            ) {
                return [];
            }

            return [{
                value: String(id),
                label: codigo ? `${nombre} · ${codigo}` : nombre,
                nombre: nombre.trim(),
                codigo: typeof codigo === "string" ? codigo : "",
            }];
        });

        crearOpciones(
            elementos.paciente,
            opciones,
            opciones.length ? "Selecciona un paciente" : "No hay pacientes disponibles",
        );
        elementos.paciente.dataset.opciones = JSON.stringify(opciones);
    }

    function cargarEjercicios(ejercicios) {
        const opciones = ejercicios.flatMap((ejercicio) => {
            const id = ejercicio?.IdEjercicio ?? ejercicio?.idEjercicio;
            const nombre = ejercicio?.Nombre ?? ejercicio?.nombre;
            const categoria = ejercicio?.Categoria ?? ejercicio?.categoria;
            const descripcion = ejercicio?.Descripcion ?? ejercicio?.descripcion;
            if (
                (typeof id !== "string" && typeof id !== "number") ||
                typeof nombre !== "string" ||
                !nombre.trim()
            ) {
                return [];
            }

            const normalizado = {
                id: String(id),
                nombre: nombre.trim(),
                categoria: typeof categoria === "string" ? categoria.trim() : "",
                descripcion: typeof descripcion === "string" ? descripcion.trim() : "",
            };
            ejerciciosCatalogo.set(normalizado.id, normalizado);
            ejerciciosPorNombre.set(normalizarNombre(normalizado.nombre), normalizado);
            return [normalizado];
        });

        elementos.listaCatalogo.replaceChildren(...opciones.map((ejercicio) => {
            const opcion = document.createElement("option");
            opcion.value = ejercicio.nombre;
            if (ejercicio.categoria) {
                opcion.label = `${ejercicio.nombre} · ${ejercicio.categoria}`;
            }
            return opcion;
        }));
        elementos.catalogo.disabled = false;
    }

    function obtenerPacienteSeleccionado() {
        const paciente = JSON.parse(elementos.paciente.dataset.opciones || "[]")
            .find((opcion) => opcion.value === elementos.paciente.value);
        return paciente || null;
    }

    function formatearFecha(fecha) {
        return new Intl.DateTimeFormat("es-MX", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        }).format(fecha);
    }

    function obtenerRangoFechas() {
        if (!elementos.fechaInicio.value || !elementos.duracion.value) {
            return null;
        }
        const dias = Number(elementos.duracion.value);
        if (!Number.isSafeInteger(dias) || dias < 1) {
            return null;
        }

        const [year, month, day] = elementos.fechaInicio.value.split("-").map(Number);
        const inicio = new Date(year, month - 1, day);
        const fin = new Date(year, month - 1, day + dias - 1);
        return { inicio, fin, dias };
    }

    function actualizarResumen() {
        const paciente = obtenerPacienteSeleccionado();
        elementos.resumenPaciente.textContent =
            paciente?.nombre || "Selecciona un paciente";
        elementos.resumenCodigoPaciente.textContent =
            paciente?.codigo ? `Paciente · ${paciente.codigo}` : "";
        elementos.resumenInicialesPaciente.textContent =
            paciente ? obtenerIniciales(paciente.nombre) : "—";

        const nombre = elementos.nombreRutina.value.trim();
        elementos.resumenNombreRutina.textContent = nombre || "Nombre de la rutina";
        elementos.contadorEjercicios.textContent = String(ejerciciosSeleccionados.length);
        elementos.resumenTotalEjercicios.textContent =
            `${ejerciciosSeleccionados.length} ${ejerciciosSeleccionados.length === 1 ? "ejercicio añadido" : "ejercicios añadidos"}`;

        const frecuencia = Number(elementos.frecuencia.value);
        elementos.resumenFrecuencia.textContent =
            Number.isInteger(frecuencia) && frecuencia > 0
                ? `${frecuencia} ${frecuencia === 1 ? "vez" : "veces"} al día`
                : "Sin definir";

        const rango = obtenerRangoFechas();
        elementos.resumenDuracion.textContent = rango
            ? `${rango.dias} ${rango.dias === 1 ? "día" : "días"}`
            : "Sin definir";
        const textoFechas = rango
            ? `${formatearFecha(rango.inicio)} – ${formatearFecha(rango.fin)}`
            : "";
        elementos.resumenFechas.textContent = textoFechas;
        elementos.resumenFechasFormulario.textContent = rango
            ? `Del ${formatearFecha(rango.inicio)} al ${formatearFecha(rango.fin)}`
            : "";

        actualizarBotones();
    }

    function actualizarBotones() {
        elementos.botonAgregar.disabled =
            enviando ||
            !catalogosListos ||
            !elementos.catalogo.value.trim();
        elementos.botonGuardar.disabled =
            enviando ||
            !catalogosListos ||
            !elementos.paciente.value ||
            ejerciciosSeleccionados.length === 0 ||
            ejerciciosSeleccionados.some((ejercicio) =>
                !Number.isSafeInteger(ejercicio.Series) ||
                ejercicio.Series < 1 ||
                !Number.isSafeInteger(ejercicio.Repeticiones) ||
                ejercicio.Repeticiones < 1) ||
            !elementos.formulario.checkValidity();
    }

    function crearBotonOrden(texto, etiqueta, deshabilitado, accion) {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton-orden-ejercicio";
        boton.textContent = texto;
        boton.setAttribute("aria-label", etiqueta);
        boton.disabled = deshabilitado;
        boton.addEventListener("click", accion);
        return boton;
    }

    function moverEjercicio(indice, desplazamiento) {
        const nuevoIndice = indice + desplazamiento;
        if (nuevoIndice < 0 || nuevoIndice >= ejerciciosSeleccionados.length) {
            return;
        }
        const [ejercicio] = ejerciciosSeleccionados.splice(indice, 1);
        ejerciciosSeleccionados.splice(nuevoIndice, 0, ejercicio);
        renderizarEjercicios();
        actualizarResumen();
    }

    function renderizarEjercicios() {
        elementos.estadoVacioEjercicios.hidden = ejerciciosSeleccionados.length > 0;
        const filas = ejerciciosSeleccionados.map((ejercicio, indice) => {
            const fila = document.createElement("article");
            fila.className = "ejercicio-seleccionado";
            fila.draggable = true;
            fila.dataset.indice = String(indice);

            fila.addEventListener("dragstart", (evento) => {
                indiceArrastrado = indice;
                fila.classList.add("ejercicio-arrastrando");
                evento.dataTransfer.effectAllowed = "move";
            });
            fila.addEventListener("dragend", () => {
                indiceArrastrado = null;
                fila.classList.remove("ejercicio-arrastrando");
            });
            fila.addEventListener("dragover", (evento) => {
                evento.preventDefault();
                evento.dataTransfer.dropEffect = "move";
            });
            fila.addEventListener("drop", (evento) => {
                evento.preventDefault();
                if (indiceArrastrado === null || indiceArrastrado === indice) {
                    return;
                }
                const [movido] = ejerciciosSeleccionados.splice(indiceArrastrado, 1);
                ejerciciosSeleccionados.splice(indice, 0, movido);
                indiceArrastrado = null;
                renderizarEjercicios();
                actualizarResumen();
            });

            const controlOrden = document.createElement("div");
            controlOrden.className = "controles-orden-ejercicio";
            const asa = document.createElement("span");
            asa.className = "asa-arrastre-ejercicio";
            asa.textContent = "⠿";
            asa.setAttribute("aria-hidden", "true");
            controlOrden.append(
                asa,
                crearBotonOrden(
                    "↑",
                    `Mover ${ejercicio.Nombre} hacia arriba`,
                    indice === 0,
                    () => moverEjercicio(indice, -1),
                ),
                crearBotonOrden(
                    "↓",
                    `Mover ${ejercicio.Nombre} hacia abajo`,
                    indice === ejerciciosSeleccionados.length - 1,
                    () => moverEjercicio(indice, 1),
                ),
            );

            const icono = document.createElement("span");
            icono.className = "icono-ejercicio-seleccionado";
            icono.textContent = "↗";
            icono.setAttribute("aria-hidden", "true");

            const datos = document.createElement("div");
            datos.className = "datos-ejercicio-seleccionado";
            const nombre = document.createElement("strong");
            nombre.textContent = ejercicio.Nombre;
            const detalle = document.createElement("small");
            detalle.textContent = ejercicio.Nuevo
                ? "Ejercicio nuevo (se agregará al catálogo)"
                : ejercicio.Categoria || ejercicio.Descripcion || "";
            datos.append(nombre, detalle);

            const controles = document.createElement("div");
            controles.className = "parametros-ejercicio";
            for (const parametro of [
                { campo: "Repeticiones", etiqueta: "repeticiones", sufijo: "repeticiones" },
                { campo: "Series", etiqueta: "series", sufijo: "series" },
            ]) {
                const control = document.createElement("label");
                control.className = "control-parametro-ejercicio";
                control.setAttribute(
                    "aria-label",
                    `${parametro.etiqueta} de ${ejercicio.Nombre}`,
                );
                const input = document.createElement("input");
                input.type = "number";
                input.min = "1";
                input.step = "1";
                input.value =
                    Number.isSafeInteger(ejercicio[parametro.campo])
                        ? String(ejercicio[parametro.campo])
                        : "";
                input.required = true;
                input.addEventListener("input", () => {
                    ejercicio[parametro.campo] = Number(input.value);
                    actualizarBotones();
                });
                const sufijo = document.createElement("span");
                sufijo.textContent = parametro.sufijo;
                control.append(input, sufijo);
                controles.append(control);
            }

            const botonQuitar = document.createElement("button");
            botonQuitar.type = "button";
            botonQuitar.className = "boton-quitar-ejercicio";
            botonQuitar.textContent = "×";
            botonQuitar.setAttribute(
                "aria-label",
                `Quitar ${ejercicio.Nombre} de la rutina`,
            );
            botonQuitar.addEventListener("click", () => {
                ejerciciosSeleccionados.splice(indice, 1);
                renderizarEjercicios();
                actualizarResumen();
            });

            fila.append(controlOrden, icono, datos, controles, botonQuitar);
            return fila;
        });

        elementos.listaEjercicios.replaceChildren(
            elementos.estadoVacioEjercicios,
            ...filas,
        );
    }

    function agregarEjercicio() {
        const nombreEscrito = elementos.catalogo.value.trim().replace(/\s+/g, " ");
        if (!nombreEscrito) {
            mostrarMensaje("Escribe o elige el nombre de un ejercicio.", true);
            return;
        }
        const clave = normalizarNombre(nombreEscrito);
        if (ejerciciosSeleccionados.some((seleccionado) =>
            normalizarNombre(seleccionado.Nombre) === clave)) {
            mostrarMensaje("Ese ejercicio ya está agregado a la rutina.", true);
            return;
        }

        // Si existe en el catálogo se usa tal cual; si no, la API lo crea al asignar la rutina.
        const existente = ejerciciosPorNombre.get(clave);
        ejerciciosSeleccionados.push({
            IdEjercicio: existente ? existente.id : null,
            Nombre: existente ? existente.nombre : nombreEscrito,
            Categoria: existente ? existente.categoria : "",
            Descripcion: existente ? existente.descripcion : "",
            Nuevo: !existente,
            Series: null,
            Repeticiones: null,
        });
        elementos.catalogo.value = "";
        actualizarDetalleEjercicio();
        mostrarMensaje("");
        renderizarEjercicios();
        actualizarResumen();
    }

    function actualizarDetalleEjercicio() {
        const texto = elementos.catalogo.value.trim();
        const ejercicio = ejerciciosPorNombre.get(normalizarNombre(texto));
        elementos.detalleEjercicio.textContent = ejercicio
            ? ejercicio.descripcion
            : texto
                ? "Ejercicio nuevo: se agregará al catálogo al asignar la rutina."
                : "";
    }

    async function cargarDatosIniciales() {
        const [pacientes, catalogo] = await Promise.all([
            window.RehabTrackApi.solicitar("pacientes"),
            window.RehabTrackApi.solicitar("ejercicios"),
        ]);
        cargarPacientes(leerLista(pacientes, "pacientes", "Pacientes"));
        cargarEjercicios(leerLista(catalogo, "ejercicios", "Ejercicios"));
        catalogosListos = true;

        const pacientesDisponibles = elementos.paciente.options.length - 1;
        if (pacientesDisponibles === 0) {
            elementos.estadoCatalogos.textContent =
                "No hay pacientes disponibles para asignar una rutina.";
        } else if (ejerciciosCatalogo.size === 0) {
            elementos.estadoCatalogos.textContent =
                "El catálogo está vacío; puedes escribir ejercicios nuevos.";
        } else {
            elementos.estadoCatalogos.textContent =
                "Pacientes y catálogo de ejercicios cargados.";
        }
        actualizarResumen();
    }

    async function enviarFormulario(evento) {
        evento.preventDefault();
        mostrarMensaje("");

        const idProfesional = window.RehabTrackApi.obtenerIdUsuario();
        if (!idProfesional) {
            mostrarMensaje(
                "La sesión no incluye el identificador del profesional. Vuelve a iniciar sesión.",
                true,
            );
            return;
        }
        if (!elementos.formulario.reportValidity()) {
            return;
        }
        if (ejerciciosSeleccionados.some((ejercicio) =>
            !Number.isSafeInteger(ejercicio.Series) ||
            ejercicio.Series < 1 ||
            !Number.isSafeInteger(ejercicio.Repeticiones) ||
            ejercicio.Repeticiones < 1)) {
            mostrarMensaje("Cada ejercicio debe tener series y repeticiones enteras mayores que cero.", true);
            mostrarAviso("Cada ejercicio debe tener series y repeticiones enteras mayores que cero.", true);
            return;
        }

        const solicitud = {
            IdProfesional: idProfesional,
            IdPaciente: elementos.paciente.value,
            Nombre: elementos.nombreRutina.value.trim(),
            Diagnostico: elementos.diagnostico.value.trim(),
            Medicamentos: elementos.medicamentos.value.trim(),
            Frecuencia: Number(elementos.frecuencia.value),
            DuracionDias: Number(elementos.duracion.value),
            FechaInicio: elementos.fechaInicio.value,
            Ejercicios: ejerciciosSeleccionados.map((ejercicio, indice) => ({
                Nombre: ejercicio.Nombre,
                ...(ejercicio.Categoria ? { Categoria: ejercicio.Categoria } : {}),
                Series: ejercicio.Series,
                Repeticiones: ejercicio.Repeticiones,
                Orden: indice + 1,
            })),
        };

        enviando = true;
        elementos.botonGuardar.innerHTML = "<span aria-hidden=\"true\">✓</span> Asignando...";
        actualizarBotones();
        try {
            const respuesta = await window.RehabTrackApi.solicitar("rutinas", {
                method: "POST",
                body: solicitud,
            });
            const pacienteAsignado = obtenerPacienteSeleccionado();
            const textoExito = pacienteAsignado
                ? `Rutina asignada correctamente a ${pacienteAsignado.nombre}.`
                : "Rutina asignada correctamente.";
            mostrarMensaje(textoExito);
            mostrarAviso(textoExito);
            elementos.formulario.reset();
            ejerciciosSeleccionados.splice(0);
            renderizarEjercicios();
            actualizarDetalleEjercicio();
            actualizarResumen();
        } catch (error) {
            const textoError = error instanceof Error && error.message
                ? `No se pudo asignar la rutina: ${error.message}`
                : "No se pudo asignar la rutina.";
            mostrarMensaje(textoError, true);
            mostrarAviso(textoError, true);
        } finally {
            enviando = false;
            elementos.botonGuardar.innerHTML = "<span aria-hidden=\"true\">✓</span> Asignar rutina";
            actualizarResumen();
        }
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
        elementos.paciente.addEventListener("change", actualizarResumen);
        elementos.catalogo.addEventListener("input", () => {
            actualizarDetalleEjercicio();
            actualizarBotones();
        });
        elementos.catalogo.addEventListener("keydown", (evento) => {
            if (evento.key === "Enter") {
                evento.preventDefault();
                if (!elementos.botonAgregar.disabled) {
                    agregarEjercicio();
                }
            }
        });
        for (const campo of [
            elementos.diagnostico,
            elementos.medicamentos,
            elementos.nombreRutina,
            elementos.frecuencia,
            elementos.duracion,
            elementos.fechaInicio,
        ]) {
            campo.addEventListener("input", actualizarResumen);
            campo.addEventListener("change", actualizarResumen);
        }
        elementos.botonAgregar.addEventListener("click", agregarEjercicio);
        elementos.formulario.addEventListener("submit", enviarFormulario);
        actualizarResumen();

        cargarDatosIniciales()
            .catch((error) => {
                if (!window.RehabTrackApi.obtenerToken()) {
                    window.location.replace("login.html");
                    return;
                }
                elementos.estadoCatalogos.textContent =
                    error instanceof Error
                        ? `No se pudieron cargar los datos: ${error.message}`
                        : "No se pudieron cargar pacientes y ejercicios.";
            });
    }

    inicializar();
})();
