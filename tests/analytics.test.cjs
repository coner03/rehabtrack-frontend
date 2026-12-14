const test=require('node:test'), assert=require('node:assert/strict');
const D=require('../analytics-datos.js');
const id='10000000-0000-4000-8000-000000000001', id2='10000000-0000-4000-8000-000000000002';
const fixture=()=>({IdRutinaEjercicios:id,IdEjercicio:id2,Lateralidad:'derecha',Estado:'completado',SeriesObjetivo:2,SeriesCompletadas:2,RepeticionesPorSerieObjetivo:2,RepeticionesCompletadas:4,DuracionActivaMs:2000,VersionMotor:'5.4',VersionConfiguracion:'1',ConfiguracionAplicada:{anguloObjetivoNominal:75,anguloObjetivoEfectivo:80,toleranciaAngular:5},MetricasBiomecanicas:{Articulacion:'codo',MetodoMedicion:'3d_filtrado',IntervaloMuestreoMs:200,MuestrasValidas:8,MuestrasInvalidas:2,AnguloMinimo:72,AnguloMaximo:160,AnguloPromedio:115,CurvaTemporal:[{segundo:0,angulo:160},{segundo:.2,angulo:120},{segundo:.4,angulo:null},{segundo:.6,angulo:72},{segundo:.8,angulo:80},{segundo:1.6,angulo:160}]}});
test('KPI respeta totales de prescripción y estadísticas originales, no las de la curva reducida',()=>{const r=D.resumen(fixture());assert.equal(r.repsObjetivo,4);assert.equal(r.reps,4);assert.equal(r.series,2);assert.equal(r.promedio,115);assert.equal(r.calidad.porcentaje,80);assert.equal(r.objetivo,80);});
test('relación PostgREST puede ser objeto o arreglo de un elemento',()=>{const e=fixture(),m=e.MetricasBiomecanicas;e.MetricasBiomecanicas=[m];assert.equal(D.resumen(e).min,72);e.MetricasBiomecanicas=[m,m];assert.equal(D.resumen(e).min,null);});
test('la curva conserva huecos, tiempo activo y muestras aisladas',()=>{const c=D.curva(fixture());assert.deepEqual(c.segmentos.map(s=>s.map(p=>p.segundo)),[[0,.2],[.6,.8],[1.6]]);assert.equal(c.tiempoMax,2);assert.equal(c.puntos.length,5);});
test('sin muestras válidas, no presenta cero grados, ni curva, ni porcentaje falso',()=>{const e=fixture();Object.assign(e.MetricasBiomecanicas,{MuestrasValidas:0,MuestrasInvalidas:0,AnguloMinimo:null,AnguloMaximo:null,AnguloPromedio:null,CurvaTemporal:[]});assert.equal(D.resumen(e).calidad.porcentaje,null);assert.equal(D.resumen(e).min,null);assert.equal(D.curva(e).puntos.length,0);e.MetricasBiomecanicas.MuestrasInvalidas=5;assert.equal(D.resumen(e).calidad.porcentaje,0);});
test('objetivo efectivo ausente no se inventa',()=>{const e=fixture();delete e.ConfiguracionAplicada.anguloObjetivoEfectivo;assert.equal(D.objetivo(e),null);assert.equal(D.resumen(e).nominal,75);});
test('comparación de la misma prescripción completa y configuración idéntica',()=>{const a=fixture(),b=fixture();b.MetricasBiomecanicas.AnguloMinimo=75;b.ConfiguracionAplicada={toleranciaAngular:5,anguloObjetivoEfectivo:80,anguloObjetivoNominal:75};assert.equal(D.comparar(a,b).min,-3);assert.equal(D.comparar(a,b).comparable,true);});
test('no compara cambios de lado, prescripción, motor, método, meta o ejercicios parciales',()=>{for(const cambiar of [b=>b.Lateralidad='izquierda',b=>b.IdRutinaEjercicios=id2,b=>b.VersionMotor='6',b=>b.ConfiguracionAplicada.anguloObjetivoEfectivo=82,b=>b.MetricasBiomecanicas.MetodoMedicion='2d',b=>b.Estado='incompleto',b=>b.SeriesObjetivo=3,b=>b.MetricasBiomecanicas.MuestrasValidas=0]){const b=fixture();cambiar(b);assert.equal(D.comparar(fixture(),b).comparable,false);}});
test('historial conserva sesiones canceladas y antiguas y las ordena',()=>{const h=D.historial({Sesiones:[{IdSesion:id,FechaRegistro:'2026-12-12T00:00:00Z',Estado:null},{IdSesion:id2,FechaRegistro:'2026-12-13T00:00:00Z',Estado:'cancelada'},{IdSesion:'invalido'}]});assert.deepEqual(h.map(s=>s.Estado),['cancelada',null]);});

// Prueba de integración del módulo visual con DOM mínimo y API simulada.
const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
class Elemento {
    constructor(tag=''){this.tag=tag;this.children=[];this.attributes={};this._value='';this.selectedIndex=-1;this.textContent='';}
    append(...n){this.children.push(...n);if(this.selectedIndex===-1&&this.children.length)this.selectedIndex=0;}
    replaceChildren(...n){this.children=[];this.selectedIndex=-1;this._value='';this.append(...n);}
    setAttribute(k,v){this.attributes[k]=v;}
    get options(){return this.children;}
    get value(){return this.tag==='select'?(this.children[this.selectedIndex]?.value??''):this._value;}
    set value(v){this._value=v;if(this.tag==='select')this.selectedIndex=this.children.findIndex(n=>n.value===v);}
}
const pausa=()=>new Promise(resolve=>setImmediate(resolve));
const id3='10000000-0000-4000-8000-000000000003',id4='10000000-0000-4000-8000-000000000004',id5='10000000-0000-4000-8000-000000000005';
function entorno(responder){
    const nodos=new Map(), calls=[];let token='ficticio',redireccion=null;
    const obtener=k=>{if(!nodos.has(k))nodos.set(k,new Elemento(['sesion','ejercicio','comparar'].includes(k)?'select':''));return nodos.get(k);};
    const window={RehabTrackAnalyticsDatos:D,RehabTrackApi:{obtenerToken:()=>token,solicitar:r=>{calls.push(r);return responder(r,()=>token=null);}},location:{replace:r=>redireccion=r,reload(){}}};
    const document={getElementById:k=>obtener(k.slice(5)),createElement:t=>new Elemento(t),createElementNS:(ns,t)=>new Elemento(t)};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','analytics.js'),'utf8'),{window,document,Intl,Date,console});
    const rutina={IdRutina:id3,Progreso:{porcentaje:50},Sesiones:[{IdSesion:id,FechaRegistro:'2026-12-12T20:00:00Z',Estado:'completada'},{IdSesion:id2,FechaRegistro:'2026-12-11T20:00:00Z',Estado:null}],RutinaEjercicios:[{IdRutinaEjercicios:id,CatalogoEjercicios:{Nombre:'Flexión de codo'}}]};
    return {obtener,window,rutina,calls,redireccion:()=>redireccion};
}
const detalle=(sesion,e=fixture())=>({IdSesion:sesion,IdRutina:id3,Estado:'completada',Ejercicios:[{...e,IdResultadoEjercicio:id4,ResultadosSeries:[{NumeroSerie:1,RepeticionesCompletadas:2,RepeticionesObjetivo:2,DuracionActivaMs:1000,Estado:'completada'}]}]});
test('dashboard carga una sesión, dibuja SVG, compara bajo demanda y limpia registros históricos',async()=>{
    const e=entorno(async ruta=>ruta.includes(id2)?{IdSesion:id2,IdRutina:id3,Estado:null,Ejercicios:[]}:detalle(id));const $=e.obtener;
    e.window.RehabTrackAnalytics.iniciar(e.rutina);await pausa();assert.equal(e.calls.length,1);assert.equal($('progreso').textContent,'50%');assert.equal($('reps').textContent,'4/4');assert.equal($('min').textContent,'72°');assert.equal($('grafica').children[0].tag,'svg');assert.equal($('series').children.length,1);
    $('comparar').value=id2;await $('comparar').onchange();assert.match($('comparacion').textContent,/misma prescripción/);assert.equal(e.calls.length,2);
    $('sesion').value=id2;await $('sesion').onchange();assert.equal($('resultados').hidden,true);assert.equal($('reps').textContent,'—');assert.match($('estado').textContent,/no contiene resultados/);
});
test('comparación visual usa diferencias reales de la misma prescripción',async()=>{
    const anterior=fixture();anterior.MetricasBiomecanicas.AnguloMinimo=75;
    const e=entorno(async ruta=>ruta.includes(id2)?detalle(id2,anterior):detalle(id));const $=e.obtener;
    e.window.RehabTrackAnalytics.iniciar(e.rutina);await pausa();$('comparar').value=id2;await $('comparar').onchange();const filas=$('tabla-comparacion').children[0].children[1].children;assert.equal(filas.length,7);assert.equal(filas[2].children[3].textContent,'-3°');
});
test('selección rápida descarta respuesta vieja y rechaza sesión ajena',async()=>{
    let resolver;const e=entorno(ruta=>ruta.includes(id2)?Promise.resolve({...detalle(id2),IdRutina:id5}):new Promise(r=>resolver=r));const $=e.obtener;
    e.window.RehabTrackAnalytics.iniciar(e.rutina);$('sesion').value=id2;await $('sesion').onchange();assert.match($('estado').textContent,/no corresponde/);resolver(detalle(id));await pausa();assert.equal($('resultados').hidden,true);assert.equal($('reps').textContent,'—');
});
test('401 limpia resultados y redirige a login; no intenta leer sin autorización de nuevo',async()=>{
    const e=entorno(async (ruta,sinToken)=>{sinToken();throw Error('Token inválido');});e.window.RehabTrackAnalytics.iniciar(e.rutina);await pausa();assert.equal(e.redireccion(),'login.html');assert.equal(e.obtener('resultados').hidden,true);assert.equal(e.calls.length,1);
});
