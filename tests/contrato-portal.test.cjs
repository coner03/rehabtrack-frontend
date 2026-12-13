// Pruebas de lógica con DOM y API simulados; no usan red ni dependen de paquetes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const paciente = '11111111-1111-4111-8111-111111111111';
const profesional = '22222222-2222-4222-8222-222222222222';
const ejercicio = '33333333-3333-4333-8333-333333333333';
const catalogo = { IdEjercicio: ejercicio, Nombre: 'Flexión de codo', Categoria: 'Movilidad', ClaveMovimiento: 'codo' };
const pausa = () => new Promise(resolve => setImmediate(resolve));
class Elemento {
    constructor(tag = '') { this.tag = tag; this.children = []; this.listeners = {}; this.value = ''; this.textContent = ''; this.dataset = {}; this.attributes = {}; this.classList = { toggle() {}, add() {}, remove() {} }; this.style = { setProperty() {} }; }
    addEventListener(tipo, fn) { (this.listeners[tipo] ??= []).push(fn); }
    async emitir(tipo) { for (const fn of this.listeners[tipo] ?? []) await fn({ preventDefault() {}, stopImmediatePropagation() {} }); }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    setAttribute(key, value) { this.attributes[key] = value; }
    setCustomValidity() {} reportValidity() { return true; } checkValidity() { return true; } focus() {} reset() {}
}
function entorno(responder, hostname = '127.0.0.1') {
    const nodos = new Map();
    const obtener = id => { if (!nodos.has(id)) nodos.set(id, new Elemento()); return nodos.get(id); };
    const almacenamiento = () => { const m = new Map(); return { getItem:k=>m.get(k)??null, setItem:(k,v)=>m.set(k,v), removeItem:k=>m.delete(k) }; };
    const sessionStorage = almacenamiento(), localStorage = almacenamiento();
    const window = { location: {hostname, protocol:'http:', search:'?id=rutina', replace() {}}, RehabTrackApi: { obtenerToken: ()=>'token-ficticio', obtenerIdUsuario:()=>profesional, solicitar:responder, cerrarSesion(){} } };
    const contexto = vm.createContext({window, document:{querySelector:obtener, createElement:tag=>new Elemento(tag)}, sessionStorage, localStorage, URLSearchParams, setTimeout:()=>0, clearTimeout(){}, console});
    function ejecutar(archivo) { vm.runInContext(fs.readFileSync(path.join(__dirname,'..',archivo),'utf8'),contexto); }
    return {obtener,window,ejecutar,sessionStorage,localStorage};
}
test('API local aislada de la sesión de Render',()=>{
    const e=entorno(); e.ejecutar('api-config.js'); e.sessionStorage.setItem('rehabtrackAccessToken','antiguo'); e.ejecutar('api.js');
    assert.equal(e.window.REHABTRACK_API_URL,'http://127.0.0.1:3000/api'); assert.equal(e.window.RehabTrackApi.obtenerToken(),null);
    e.window.RehabTrackApi.guardarSesion({access_token:'nuevo'},false,profesional); assert.equal(e.window.RehabTrackApi.obtenerToken(),'nuevo'); assert.equal(e.sessionStorage.getItem('rehabtrackAccessToken'),'antiguo');
    const prod=entorno(null,'portal.example.invalid'); prod.ejecutar('api-config.js'); assert.equal(prod.window.REHABTRACK_API_URL,'https://backendrehabtrack.onrender.com/api');
});
test('formulario excluye nombres libres, exige lado, permite bilateral y envía contrato v1.3.1',async()=>{
    const posts=[];
    const e=entorno(async (ruta, opts)=>{
        if(ruta==='pacientes')return [{IdPaciente:paciente,NombreCompleto:'Paciente ficticio',Codigo:'RT-TEST'}];
        if(ruta==='ejercicios')return [catalogo,{IdEjercicio:'55555555-5555-4555-8555-555555555555',Nombre:'Inventado',ClaveMovimiento:null}];
        if(ruta==='rutinas'){posts.push(JSON.parse(JSON.stringify(opts.body)));return {mensaje:'OK'};}
        throw Error(ruta);
    });
    e.ejecutar('asignar-rutina.js'); await pausa();
    const $=e.obtener;
    const buscar=$('#buscar-paciente-rutina'); buscar.value='Paciente'; await buscar.emitir('input'); await $('#sugerencias-paciente').children[0].emitir('mousedown');
    for(const [id,valor] of [['#nombre-rutina','Prueba'],['#diagnostico-rutina','Prueba técnica'],['#frecuencia-rutina','1'],['#duracion-rutina','3'],['#fecha-inicio-rutina','2026-12-12']]) {$(id).value=valor;await $(id).emitir('input');}
    const entrada=$('#ejercicio-catalogo'), agregar=$('#boton-agregar-ejercicio'), guardar=$('#boton-guardar-rutina');
    entrada.value='Inventado';await entrada.emitir('input');assert.equal(agregar.disabled,true);await agregar.emitir('click');assert.equal($('#contador-ejercicios').textContent,'0');
    for(const lado of ['derecha','izquierda']) {
        entrada.value='Flexión';await entrada.emitir('input');await $('#sugerencias-ejercicio').children[0].emitir('mousedown');await agregar.emitir('click');
        const controles=$('#lista-ejercicios-rutina').children.at(-1).children[3].children;
        for(const c of controles.slice(1)){c.children[0].value='2';await c.children[0].emitir('input');}
        assert.equal(guardar.disabled,true);
        controles[0].value=lado;await controles[0].emitir('change');
        assert.equal(guardar.disabled,false);
    }
    const fila=$('#lista-ejercicios-rutina').children.at(-1), input=fila.children[3].children[1].children[0];
    input.value='101';await input.emitir('input');assert.equal(guardar.disabled,true);input.value='2';await input.emitir('input');
    await fila.children[0].children[1].emitir('click');
    await $('#formulario-asignar-rutina').emitir('submit');
    assert.equal(posts.length,1);assert.equal(posts[0].IdPaciente,paciente);assert.equal('IdProfesional' in posts[0],false);
    assert.deepEqual(posts[0].Ejercicios,['izquierda','derecha'].map((Lateralidad,i)=>({IdEjercicio:ejercicio,Lateralidad,Series:2,Repeticiones:2,Orden:i+1})));
    if(process.env.REHABTRACK_TEST_PAYLOAD)fs.writeFileSync(process.env.REHABTRACK_TEST_PAYLOAD,JSON.stringify(posts[0]));
});
test('detalle no acredita sesiones incompletas y muestra lateralidad',async()=>{
    const e=entorno(async()=>({IdProfesional:profesional,Nombre:'Prueba',Pacientes:{NombreCompleto:'Paciente ficticio'},Frecuencia:1,DuracionDias:3,Progreso:{total:3,completadas:1,porcentaje:33},Sesiones:[{Estado:'completada'},{Estado:'cancelada'},{Estado:'incompleta'}],RutinaEjercicios:[{CatalogoEjercicios:catalogo,Lateralidad:'izquierda',Series:2,Repeticiones:2}]}));
    e.ejecutar('detalle-rutina.js');await pausa();
    assert.equal(e.obtener('#porcentaje-progreso-detalle').textContent,'33%');assert.equal(e.obtener('#sesiones-progreso-detalle').textContent,'1 de 3');
    const textos=e.obtener('#lista-ejercicios-detalle').children[0].children[0].children[1].children;
    assert.equal(textos.at(-1).textContent,'Izquierda');
});
