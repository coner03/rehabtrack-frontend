(() => {
    "use strict";

    const elementos = {
        botonCerrarSesion: document.querySelector("#boton-cerrar-sesion"),
        formulario: document.querySelector("#formulario-asignar-rutina"),
        paciente: document.querySelector("#paciente-rutina"),
        buscarPaciente: document.querySelector("#buscar-paciente-rutina"),
        sugerenciasPaciente: document.querySelector("#sugerencias-paciente"),
        sugerenciasEjercicio: document.querySelector("#sugerencias-ejercicio"),
        nombreRutina: document.querySelector("#nombre-rutina"),
        diagnostico: document.querySelector("#diagnostico-rutina"),
        medicamentos: document.querySelector("#medicamentos-rutina"),
        frecuencia: document.querySelector("#frecuencia-rutina"),
        duracion: document.querySelector("#duracion-rutina"),
        fechaInicio: document.querySelector("#fecha-inicio-rutina"),
        catalogo: document.querySelector("#ejercicio-catalogo"),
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

    const movimientosCompatibles = new Set(["codo", "rodilla", "cadera", "tobillo", "hombro", "tronco"]);
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const enteroMotor = (valor) => Number.isSafeInteger(valor) && valor >= 1 && valor <= 100;
    const ejerciciosSeleccionados = [];
    let pacientesLista = [];
    const ejerciciosCatalogo = new Map();
    const ejerciciosPorNombre = new Map();
    let ejercicioElegido = null;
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

    function sinAcentos(texto) {
        return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
    }

    // Lista de sugerencias desplegable (filtra mientras se escribe, con teclado y ratón).
    function crearAutocompletar({ input, lista, obtener, renderizar, alElegir, textoSinResultados }) {
        let activo = -1;
        let visibles = [];

        function cerrar() {
            lista.hidden = true;
            input.setAttribute("aria-expanded", "false");
            activo = -1;
        }

        function resaltar() {
            [...lista.children].forEach((item, i) => {
                item.classList.toggle("sugerencia-activa", i === activo);
                if (i === activo) item.scrollIntoView?.({ block: "nearest" });
            });
        }

        function elegir(indice) {
            const opcion = visibles[indice];
            if (!opcion) return;
            cerrar();
            alElegir(opcion);
        }

        function abrir() {
            if (input.disabled) return;
            visibles = obtener(input.value).slice(0, 8);
            lista.replaceChildren();
            if (visibles.length === 0) {
                const texto = textoSinResultados?.(input.value);
                if (!texto) { cerrar(); return; }
                const vacio = document.createElement("li");
                vacio.className = "sugerencia-vacia";
                vacio.textContent = texto;
                lista.append(vacio);
            }
            visibles.forEach((opcion, i) => {
                const item = document.createElement("li");
                item.className = "sugerencia";
                item.setAttribute("role", "option");
                renderizar(item, opcion);
                item.addEventListener("mousedown", (evento) => {
                    evento.preventDefault();
                    elegir(i);
                });
                lista.append(item);
            });
            activo = -1;
            lista.hidden = false;
            input.setAttribute("aria-expanded", "true");
        }

        input.addEventListener("input", abrir);
        input.addEventListener("focus", abrir);
        input.addEventListener("blur", () => setTimeout(cerrar, 120));
        input.addEventListener("keydown", (evento) => {
            if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
                if (lista.hidden) abrir();
                if (visibles.length === 0) return;
                evento.preventDefault();
                activo = (activo + (evento.key === "ArrowDown" ? 1 : -1) + visibles.length) % visibles.length;
                resaltar();
            } else if (evento.key === "Enter" && !lista.hidden && activo >= 0) {
                evento.preventDefault();
                evento.stopImmediatePropagation();
                elegir(activo);
            } else if (evento.key === "Escape") {
                cerrar();
            }
        });
        return { cerrar };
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

        pacientesLista = opciones;
        elementos.buscarPaciente.disabled = opciones.length === 0;
        elementos.buscarPaciente.placeholder = opciones.length
            ? "Busca por nombre o código"
            : "No hay pacientes disponibles";
    }

    function cargarEjercicios(ejercicios) {
        ejerciciosCatalogo.clear();
        ejerciciosPorNombre.clear();
        ejercicios.flatMap((ejercicio) => {
            const id = ejercicio?.IdEjercicio ?? ejercicio?.idEjercicio;
            const nombre = ejercicio?.Nombre ?? ejercicio?.nombre;
            const categoria = ejercicio?.Categoria ?? ejercicio?.categoria;
            const descripcion = ejercicio?.Descripcion ?? ejercicio?.descripcion;
            if (
                !movimientosCompatibles.has(ejercicio?.ClaveMovimiento) ||
                typeof id !== "string" || !uuid.test(id) ||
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
            const clave = normalizarNombre(normalizado.nombre);
            // Si existen nombres iguales, exigir seleccionar una sugerencia concreta.
            ejerciciosPorNombre.set(clave, ejerciciosPorNombre.has(clave) ? null : normalizado);
            return [normalizado];
        });

        elementos.catalogo.disabled = ejerciciosCatalogo.size === 0;
    }

    function obtenerEjercicioCatalogo() {
        const clave = normalizarNombre(elementos.catalogo.value);
        if (ejercicioElegido && normalizarNombre(ejercicioElegido.nombre) === clave) return ejercicioElegido;
        return ejerciciosPorNombre.get(clave) || null;
    }

    function pautaValida(ejercicio) {
        return ejerciciosCatalogo.has(ejercicio.IdEjercicio) &&
            ["derecha", "izquierda"].includes(ejercicio.Lateralidad) &&
            enteroMotor(ejercicio.Series) && enteroMotor(ejercicio.Repeticiones);
    }

    function obtenerPacienteSeleccionado() {
        return pacientesLista.find((opcion) => opcion.value === elementos.paciente.value) || null;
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
            ejerciciosSeleccionados.length >= 100 ||
            !obtenerEjercicioCatalogo();
        elementos.botonGuardar.disabled =
            enviando ||
            !catalogosListos ||
            !elementos.paciente.value ||
            ejerciciosSeleccionados.length === 0 ||
            ejerciciosSeleccionados.length > 100 ||
            ejerciciosSeleccionados.some((ejercicio) => !pautaValida(ejercicio)) ||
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
            detalle.textContent = ejercicio.Categoria || ejercicio.Descripcion || "";
            datos.append(nombre, detalle);

            const controles = document.createElement("div");
            controles.className = "parametros-ejercicio";
            const lado = document.createElement("select");
            lado.className = "lateralidad-ejercicio";
            lado.setAttribute("aria-label", `Lateralidad de ${ejercicio.Nombre} (${indice + 1})`);
            lado.required = true;
            for (const [valor, texto] of [["", "Selecciona el lado"], ["derecha", "Derecha"], ["izquierda", "Izquierda"]]) {
                const opcion = document.createElement("option");
                opcion.value = valor;
                opcion.textContent = texto;
                lado.append(opcion);
            }
            lado.value = ejercicio.Lateralidad;
            lado.addEventListener("change", () => {
                ejercicio.Lateralidad = lado.value;
                actualizarBotones();
            });
            controles.append(lado);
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
                input.max = "100";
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
        const existente = obtenerEjercicioCatalogo();
        if (!catalogosListos || enviando || !existente || ejerciciosSeleccionados.length >= 100) {
            mostrarMensaje("Selecciona un ejercicio compatible del catálogo (máximo 100).", true);
            return;
        }
        // Cada fila es una prescripción independiente; permite el mismo movimiento en ambos lados.
        ejerciciosSeleccionados.push({
            IdEjercicio: existente.id,
            Nombre: existente.nombre,
            Categoria: existente.categoria,
            Descripcion: existente.descripcion,
            Lateralidad: "",
            Series: null,
            Repeticiones: null,
        });
        ejercicioElegido = null;
        elementos.catalogo.value = "";
        actualizarDetalleEjercicio();
        mostrarMensaje("");
        renderizarEjercicios();
        actualizarResumen();
    }

    function actualizarDetalleEjercicio() {
        const texto = elementos.catalogo.value.trim();
        const ejercicio = obtenerEjercicioCatalogo();
        elementos.detalleEjercicio.textContent = ejercicio
            ? ejercicio.descripcion
            : texto
                ? "Selecciona un ejercicio compatible de las sugerencias."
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

        const pacientesDisponibles = pacientesLista.length;
        if (pacientesDisponibles === 0) {
            elementos.estadoCatalogos.textContent =
                "No hay pacientes disponibles para asignar una rutina.";
        } else if (ejerciciosCatalogo.size === 0) {
            elementos.estadoCatalogos.textContent =
                "No hay ejercicios compatibles disponibles.";
        } else {
            elementos.estadoCatalogos.textContent =
                "Pacientes y catálogo de ejercicios cargados.";
        }
        actualizarResumen();
    }

    async function enviarFormulario(evento) {
        evento.preventDefault();
        mostrarMensaje("");
        if (enviando || !catalogosListos) return;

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
        if (!obtenerPacienteSeleccionado() || !ejerciciosSeleccionados.length ||
            ejerciciosSeleccionados.length > 100 || ejerciciosSeleccionados.some((e) => !pautaValida(e))) {
            const aviso = "Selecciona paciente, ejercicio, lateralidad, series y repeticiones válidas (1 a 100).";
            mostrarMensaje(aviso, true);
            mostrarAviso(aviso, true);
            return;
        }

        const solicitud = {
            IdPaciente: elementos.paciente.value,
            Nombre: elementos.nombreRutina.value.trim(),
            Diagnostico: elementos.diagnostico.value.trim(),
            Medicamentos: elementos.medicamentos.value.trim(),
            Frecuencia: Number(elementos.frecuencia.value),
            DuracionDias: Number(elementos.duracion.value),
            FechaInicio: elementos.fechaInicio.value,
            Ejercicios: ejerciciosSeleccionados.map((ejercicio, indice) => ({
                IdEjercicio: ejercicio.IdEjercicio,
                Lateralidad: ejercicio.Lateralidad,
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
            elementos.paciente.value = "";
            elementos.buscarPaciente.value = "";
            elementos.buscarPaciente.setCustomValidity("");
            ejerciciosSeleccionados.splice(0);
            ejercicioElegido = null;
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
        // Buscador de pacientes: por nombre o por código.
        crearAutocompletar({
            input: elementos.buscarPaciente,
            lista: elementos.sugerenciasPaciente,
            obtener: (texto) => {
                const busqueda = sinAcentos(texto.trim());
                return pacientesLista.filter((p) =>
                    !busqueda ||
                    sinAcentos(p.nombre).includes(busqueda) ||
                    sinAcentos(p.codigo).includes(busqueda));
            },
            renderizar: (item, p) => {
                const nombre = document.createElement("strong");
                nombre.textContent = p.nombre;
                const codigo = document.createElement("small");
                codigo.textContent = p.codigo;
                item.append(nombre, codigo);
            },
            alElegir: (p) => {
                elementos.paciente.value = p.value;
                elementos.buscarPaciente.value = p.codigo ? `${p.nombre} · ${p.codigo}` : p.nombre;
                elementos.buscarPaciente.setCustomValidity("");
                actualizarResumen();
            },
            textoSinResultados: () => "Ningún paciente coincide con la búsqueda.",
        });
        elementos.buscarPaciente.addEventListener("input", () => {
            // Al volver a escribir se descarta la selección anterior hasta elegir otra de la lista.
            elementos.paciente.value = "";
            elementos.buscarPaciente.setCustomValidity(
                elementos.buscarPaciente.value.trim()
                    ? "Elige un paciente de la lista de sugerencias."
                    : "",
            );
            actualizarResumen();
        });
        // Solo sugerencias de ejercicios compatibles con el motor.
        crearAutocompletar({
            input: elementos.catalogo,
            lista: elementos.sugerenciasEjercicio,
            obtener: (texto) => {
                const busqueda = sinAcentos(texto.trim());
                return [...ejerciciosCatalogo.values()].filter((e) =>
                    !busqueda ||
                    sinAcentos(e.nombre).includes(busqueda) ||
                    sinAcentos(e.categoria).includes(busqueda));
            },
            renderizar: (item, e) => {
                const nombre = document.createElement("strong");
                nombre.textContent = e.nombre;
                item.append(nombre);
                if (e.categoria) {
                    const categoria = document.createElement("small");
                    categoria.textContent = e.categoria;
                    item.append(categoria);
                }
            },
            alElegir: (e) => {
                ejercicioElegido = e;
                elementos.catalogo.value = e.nombre;
                actualizarDetalleEjercicio();
                actualizarBotones();
                elementos.botonAgregar.focus();
            },
            textoSinResultados: (texto) => texto.trim()
                ? "Sin coincidencias en el catálogo compatible."
                : "",
        });
        elementos.catalogo.addEventListener("input", () => {
            ejercicioElegido = null;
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
