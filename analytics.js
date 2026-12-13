(() => {
    'use strict';
    const D = window.RehabTrackAnalyticsDatos;
    const $ = id => document.getElementById('rt-a-'+id);
    const fmt = new Intl.NumberFormat('es-MX',{maximumFractionDigits:1});
    const num = v => v === null || !Number.isFinite(v) ? '—' : fmt.format(v);
    const grados = v => v === null ? '—' : num(v)+'°';
    const segundos = v => v === null ? '—' : num(v/1000)+' s';
    const cuenta = (a,b) => a===null || b===null ? '—' : `${a}/${b}`;
    const estados = {completada:'Completada',incompleta:'Incompleta',cancelada:'Cancelada',completado:'Completado',incompleto:'Incompleto',cancelado:'Cancelado'};
    const estado = v => v == null ? 'Histórica (sin estado)' : estados[v] || 'Estado no reconocido';
    const fecha = v => typeof v==='string' && Number.isFinite(Date.parse(v)) ? new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mazatlan'}).format(new Date(v)) : 'Sin fecha';
    const crear=(tag,texto,clase)=>{const n=document.createElement(tag);if(texto!==undefined)n.textContent=texto;if(clase)n.className=clase;return n;};
    const poner=(id,texto)=>{$(id).textContent=texto;};
    const opcion=(id,texto)=>{const n=crear('option',texto);n.value=id;return n;};
    const svgNS='http://www.w3.org/2000/svg';
    function svg(tag,attrs={},texto){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(texto!==undefined)n.textContent=texto;return n;}
    function grafica(e){
        const box=$('grafica');box.replaceChildren();const c=D.curva(e), obj=D.objetivo(e);
        poner('leyenda-objetivo',obj===null?'Objetivo efectivo no registrado.':'Objetivo efectivo registrado: '+grados(obj));
        if(!c.puntos.length){box.append(crear('p','No hay puntos angulares válidos para esta ejecución.','rt-a-vacio'));return;}
        const w=860,h=300,l=65,r=25,t=20,b=52, x=s=>l+s/c.tiempoMax*(w-l-r), y=a=>t+(180-a)/180*(h-t-b);
        const s=svg('svg',{viewBox:`0 0 ${w} ${h}`,role:'img','aria-label':`Curva angular del ejercicio. ${c.puntos.length} puntos válidos. Tiempo activo en segundos. Los huecos representan muestras no disponibles.`});
        for(const a of [0,30,60,90,120,150,180]){s.append(svg('line',{x1:l,x2:w-r,y1:y(a),y2:y(a),class:'rt-a-grid'}),svg('text',{x:l-10,y:y(a)+4,'text-anchor':'end'},a+'°'));}
        for(let i=0;i<=5;i++){const v=c.tiempoMax*i/5;s.append(svg('line',{x1:x(v),x2:x(v),y1:t,y2:h-b,class:'rt-a-grid'}),svg('text',{x:x(v),y:h-b+19,'text-anchor':'middle'},num(v)));}
        s.append(svg('text',{x:w/2,y:h-7,'text-anchor':'middle'},'Tiempo activo (s)'));
        if(obj!==null)s.append(svg('line',{x1:l,x2:w-r,y1:y(obj),y2:y(obj),class:'rt-a-target'}));
        const paths=[], dots=[];
        for(const seg of c.segmentos){if(seg.length===1){dots.push(`M${x(seg[0].segundo).toFixed(2)},${y(seg[0].angulo).toFixed(2)}h0.01`);continue;}
            paths.push(seg.map((p,i)=>`${i?'L':'M'}${x(p.segundo).toFixed(2)},${y(p.angulo).toFixed(2)}`).join(' '));}
        if(paths.length)s.append(svg('path',{d:paths.join(' '),class:'rt-a-line'}));
        if(dots.length)s.append(svg('path',{d:dots.join(' '),class:'rt-a-dot'}));
        box.append(s);
    }
    let rutina, sesiones=[], actual=null, revision=0, compRevision=0;
    function etiquetaEj(e){const p=D.lista(rutina?.RutinaEjercicios).find(p=>p.IdRutinaEjercicios===e.IdRutinaEjercicios);return `${p?.CatalogoEjercicios?.Nombre || 'Ejercicio registrado'} · ${e.Lateralidad==='derecha'?'Derecha':e.Lateralidad==='izquierda'?'Izquierda':'Lado no registrado'}`;}
    function mensaje(texto){poner('estado',texto);}
    function limpiar(){poner('reps','—');poner('series-kpi','—');actual=null; compRevision++; $('ejercicio').replaceChildren();$('ejercicio').disabled=true;$('comparar').replaceChildren();$('comparar').disabled=true;$('resultados').hidden=true;poner('comparacion','');$('tabla-comparacion').replaceChildren(); $('grafica').replaceChildren();$('series').replaceChildren();}
    async function consultar(id){if(!D.uuid(id))throw Error('Identificador de sesión inválido.');const r=await window.RehabTrackApi.solicitar(`sesiones/${encodeURIComponent(id)}/resultados`);if(!r||r.IdSesion!==id||r.IdRutina!==rutina.IdRutina||!Array.isArray(r.Ejercicios))throw Error('La respuesta no corresponde a la sesión seleccionada.');return r;}
    function comprobarSesion(){if(!window.RehabTrackApi.obtenerToken()){limpiar();window.location.replace('login.html');return false;}return true;}
    async function cargar(){
        const turn=++revision;limpiar();const id=$('sesion').value;
        if(!id){mensaje('Todavía no hay sesiones registradas.');return;}
        mensaje('Consultando resultados de la sesión…');
        try{const r=await consultar(id);if(turn!==revision||!comprobarSesion())return;actual=r;
            if(!r.Ejercicios.length){mensaje(`${estado(r.Estado)} · ${fecha(r.FechaFin||r.FechaRegistro)}. Esta sesión no contiene resultados biomecánicos sincronizados.`);return;}
            mensaje(`${estado(r.Estado)} · ${fecha(r.FechaFin||r.FechaRegistro)} · ${r.Ejercicios.length} ejercicio(s) registrado(s).`);
            for(const e of r.Ejercicios) if(D.uuid(e.IdResultadoEjercicio))$('ejercicio').append(opcion(e.IdResultadoEjercicio,etiquetaEj(e)));
            if(!$('ejercicio').options.length){mensaje('No hay identificadores de resultado válidos.');return;}
            $('ejercicio').disabled=false; $('ejercicio').selectedIndex=0; mostrar();
        }catch(err){if(turn!==revision||!comprobarSesion())return;mensaje(`No se pudieron consultar los resultados. ${err.message || 'Intenta de nuevo.'}`);}
    }
    function seleccionado(){return actual?.Ejercicios.find(e=>e.IdResultadoEjercicio===$('ejercicio').value);}
    function mostrar(){
        const e=seleccionado();if(!e)return;compRevision++;const r=D.resumen(e),m=D.metrica(e);$('resultados').hidden=false;
        poner('ejercicio-titulo',etiquetaEj(e));poner('ejercicio-estado',`${estado(e.Estado)} · ${segundos(r.duracion)} de tiempo activo`);
        poner('reps',cuenta(r.reps,r.repsObjetivo));poner('series-kpi',cuenta(r.series,r.seriesObjetivo));
        poner('min',grados(r.min));poner('max',grados(r.max));poner('promedio',grados(r.promedio));
        poner('nominal',r.nominal===null?'Meta nominal no registrada':'Meta nominal: '+grados(r.nominal));
        poner('metodo',m?.MetodoMedicion?`Método: ${m.MetodoMedicion} · Motor: ${e.VersionMotor||'—'} · Configuración: ${e.VersionConfiguracion||'—'}`:'Método de medición no disponible.');
        poner('calidad',r.calidad.porcentaje===null?'—':num(r.calidad.porcentaje)+'%');
        poner('muestras',`${num(r.calidad.validas)} válidas · ${num(r.calidad.invalidas)} inválidas`);
        $('barra-calidad').value=r.calidad.porcentaje??0;$('barra-calidad').hidden=r.calidad.porcentaje===null;
        grafica(e);$('series').replaceChildren();
        for(const serie of D.lista(e.ResultadosSeries).slice().sort((a,b)=>a.NumeroSerie-b.NumeroSerie)){
            const tr=crear('tr'); for(const v of [num(D.entero(serie.NumeroSerie)),cuenta(D.entero(serie.RepeticionesCompletadas),D.entero(serie.RepeticionesObjetivo)),segundos(D.entero(serie.DuracionActivaMs)),estado(serie.Estado)])tr.append(crear('td',v));$('series').append(tr);
        }
        $('series-tabla').hidden=!$('series').children.length;$('sin-series').hidden=!!$('series').children.length;
        $('comparar').replaceChildren(opcion('','Seleccionar sesión anterior'));$('tabla-comparacion').replaceChildren();poner('comparacion','');
        const pos=sesiones.findIndex(s=>s.IdSesion===actual.IdSesion), anteriores=pos<0?[]:sesiones.slice(pos+1);
        for(const s of anteriores)$('comparar').append(opcion(s.IdSesion,`${fecha(s.FechaRegistro)} · ${estado(s.Estado)}`));
        $('comparar').disabled=!anteriores.length;poner('comparacion',anteriores.length?'Selecciona una sesión anterior para comparar el mismo ejercicio.':'Todavía no hay una sesión anterior de esta rutina.');
    }
    async function comparar(){
        const turn=++compRevision, e=seleccionado(), id=$('comparar').value;$('tabla-comparacion').replaceChildren();
        if(!id||!e){poner('comparacion','Selecciona una sesión anterior.');return;}
        poner('comparacion','Consultando sesión anterior…');
        try{const previo=await consultar(id);if(turn!==compRevision||!comprobarSesion())return;
            const p=previo.Ejercicios.find(p=>p.IdRutinaEjercicios===e.IdRutinaEjercicios && p.IdEjercicio===e.IdEjercicio && p.Lateralidad===e.Lateralidad);
            const c=D.comparar(e,p);if(!p){poner('comparacion',c.motivo);return;}
            poner('comparacion',c.comparable?'Comparación descriptiva · diferencia actual menos anterior. No representa mejoría clínica por sí sola.':c.motivo);
            const a=D.resumen(e),b=D.resumen(p), tabla=crear('table'),thead=crear('thead'),tr=crear('tr'),tbody=crear('tbody');
            for(const v of ['Indicador','Anterior','Actual','Diferencia'])tr.append(crear('th',v));thead.append(tr);
            const delta=(v,u)=>v===null||v===undefined?'—':`${v>0?'+':''}${num(v)}${u}`;
            for(const [k,v,w,d] of [['Repeticiones',cuenta(b.reps,b.repsObjetivo),cuenta(a.reps,a.repsObjetivo),'—'],['Series',cuenta(b.series,b.seriesObjetivo),cuenta(a.series,a.seriesObjetivo),'—'],['Ángulo mínimo',grados(b.min),grados(a.min),delta(c.min,'°')],['Ángulo máximo',grados(b.max),grados(a.max),delta(c.max,'°')],['Ángulo promedio',grados(b.promedio),grados(a.promedio),delta(c.promedio,'°')],['Tiempo activo',segundos(b.duracion),segundos(a.duracion),delta(c.duracion==null?null:c.duracion/1000,' s')],['Muestras válidas',b.calidad.porcentaje===null?'—':num(b.calidad.porcentaje)+'%',a.calidad.porcentaje===null?'—':num(a.calidad.porcentaje)+'%',delta(c.calidad,' pp')]]){const fila=crear('tr');for(const valor of [k,v,w,d])fila.append(crear('td',valor));tbody.append(fila);}
            tabla.append(thead,tbody);$('tabla-comparacion').append(tabla);
        }catch(err){if(turn===compRevision&&comprobarSesion())poner('comparacion',`No se pudo comparar: ${err.message||'Error de consulta'}`);}
    }
    function iniciar(r){
        rutina=r;sesiones=D.historial(r);revision++;limpiar();$('panel').hidden=false;
        const p=D.numero(r.Progreso?.porcentaje);poner('progreso',p!==null&&p>=0&&p<=100?num(p)+'%':'—');
        poner('historial',`${sesiones.length} sesión(es) disponibles · fecha de registro (hora de Mazatlán)`);
        $('sesion').replaceChildren();for(const s of sesiones)$('sesion').append(opcion(s.IdSesion,`${fecha(s.FechaRegistro)} · ${estado(s.Estado)}`));
        $('sesion').disabled=!sesiones.length;$('recargar').disabled=false;
        if(sesiones.length)$('sesion').selectedIndex=0;
        $('sesion').onchange=cargar;$('ejercicio').onchange=mostrar;$('comparar').onchange=comparar;$('recargar').onclick=()=>window.location.reload();
        cargar();
    }
    window.RehabTrackAnalytics=Object.freeze({iniciar});
})();
