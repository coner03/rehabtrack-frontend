/* Funciones puras de RehabTrack Analytics. Sin consultas ni almacenamiento. */
(function (root, factory) {
    'use strict';
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.RehabTrackAnalyticsDatos = Object.freeze(api);
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';
    const numero = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
    const entero = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
    const angulo = v => numero(v) !== null && v >= 0 && v <= 180 ? v : null;
    const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    const lista = v => Array.isArray(v) ? v : [];
    const fecha = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? Date.parse(v) : -Infinity;
    function historial(rutina) {
        return lista(rutina.Sesiones).filter(s => s && uuid(s.IdSesion))
            .sort((a,b) => (fecha(b.FechaRegistro) - fecha(a.FechaRegistro)) || a.IdSesion.localeCompare(b.IdSesion));
    }
    function metrica(e) {
        const m = e?.MetricasBiomecanicas;
        const r = Array.isArray(m) ? (m.length === 1 ? m[0] : null) : m;
        return r && typeof r === 'object' && !Array.isArray(r) ? r : null;
    }
    function objetivo(e) {
        // Solo el objetivo efectivo registrado en la sesión; no se reconstruye a partir de un perfil actual.
        return angulo(e?.ConfiguracionAplicada?.anguloObjetivoEfectivo);
    }
    function calidad(m) {
        const v = entero(m?.MuestrasValidas), i = entero(m?.MuestrasInvalidas);
        return {validas:v, invalidas:i, porcentaje:v !== null && i !== null && v+i > 0 ? 100*v/(v+i) : null};
    }
    function resumen(e) {
        const m = metrica(e), series = entero(e?.SeriesObjetivo), reps = entero(e?.RepeticionesPorSerieObjetivo);
        const total = series !== null && reps !== null ? entero(series*reps) : null;
        const q = calidad(m);
        return {seriesObjetivo:series, series:entero(e?.SeriesCompletadas), repsObjetivo:total, reps:entero(e?.RepeticionesCompletadas),
            duracion:entero(e?.DuracionActivaMs), min:q.validas === 0 ? null : angulo(m?.AnguloMinimo), max:q.validas === 0 ? null : angulo(m?.AnguloMaximo),
            promedio:q.validas === 0 ? null : angulo(m?.AnguloPromedio), calidad:q, objetivo:objetivo(e), nominal:angulo(e?.ConfiguracionAplicada?.anguloObjetivoNominal)};
    }
    function curva(e) {
        const m = metrica(e), duracion = entero(e?.DuracionActivaMs);
        const puntos = [], segmentos = []; let actual = [], previo = -1;
        const intervalo = numero(m?.IntervaloMuestreoMs);
        const maxGap = intervalo > 0 ? intervalo/1000*2 : Infinity;
        if (calidad(m).validas === 0) return {segmentos:[], puntos:[], tiempoMax:Math.max(1,(duracion ?? 0)/1000)};
        function cerrar() { if(actual.length) segmentos.push(actual); actual=[]; }
        for (const p of lista(m?.CurvaTemporal)) {
            const t = numero(p?.segundo);
            if (t === null || t < 0 || t <= previo || (duracion !== null && t > duracion/1000 + 0.001)) { cerrar(); continue; }
            if (previo >= 0 && t-previo > maxGap+1e-8) cerrar();
            previo=t;
            const a=angulo(p.angulo);
            if(a===null){ cerrar(); continue; }
            const punto={segundo:t,angulo:a}; actual.push(punto); puntos.push(punto);
        }
        cerrar();
        return {segmentos,puntos,tiempoMax:Math.max(1,(duracion??0)/1000,previo)};
    }
    function canon(v) {
        if (v === null || typeof v !== 'object') return JSON.stringify(v);
        if (Array.isArray(v)) return '['+v.map(canon).join(',')+']';
        return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
    }
    function comparar(a,b) {
        if (!a || !b || !uuid(a.IdRutinaEjercicios) || a.IdRutinaEjercicios !== b.IdRutinaEjercicios || a.IdEjercicio !== b.IdEjercicio || a.Lateralidad !== b.Lateralidad) return {comparable:false,motivo:'No existe un resultado para la misma prescripción y lateralidad.'};
        const ma=metrica(a), mb=metrica(b);
        if (!a.VersionMotor || !a.VersionConfiguracion || a.VersionMotor!==b.VersionMotor || a.VersionConfiguracion!==b.VersionConfiguracion ||
            !a.ConfiguracionAplicada || !b.ConfiguracionAplicada || canon(a.ConfiguracionAplicada)!==canon(b.ConfiguracionAplicada) ||
            a.SeriesObjetivo!==b.SeriesObjetivo || a.RepeticionesPorSerieObjetivo!==b.RepeticionesPorSerieObjetivo ||
            !ma?.MetodoMedicion || ma.MetodoMedicion!==mb?.MetodoMedicion || ma.Articulacion!==mb.Articulacion || ma.IntervaloMuestreoMs!==mb.IntervaloMuestreoMs) return {comparable:false,motivo:'Cambió la pauta, versión, método o configuración de medición. No se calculan diferencias.'};
        const x=resumen(a), y=resumen(b);
        if(a.Estado!=='completado'||b.Estado!=='completado'||x.calidad.validas===null||y.calidad.validas===null||x.calidad.validas===0||y.calidad.validas===0) return {comparable:false,motivo:'Se requieren dos ejercicios completados con muestras válidas para calcular diferencias angulares.'};
        const delta=(v,w)=>v===null||w===null?null:v-w;
        return {comparable:true,min:delta(x.min,y.min),max:delta(x.max,y.max),promedio:delta(x.promedio,y.promedio),duracion:delta(x.duracion,y.duracion),calidad:delta(x.calidad.porcentaje,y.calidad.porcentaje)};
    }
    return {numero,entero,angulo,uuid,lista,historial,metrica,objetivo,calidad,resumen,curva,comparar};
});
