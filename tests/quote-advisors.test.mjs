import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {nights,roomDescription,validRooms} from '../src/app/features/quotations/models/room.ts';
import {validRoomConfiguration,reconcileRoom} from '../src/app/features/quotations/models/room-configuration.ts';

const source=readFileSync(new URL('../src/app/features/quotations/services/quote-workflow.service.ts',import.meta.url),'utf8');
const method=source.slice(source.indexOf('async create('),source.lastIndexOf('}'));
const phonePattern=source.match(/^export (const QUOTE_WHATSAPP_PATTERN = .+;)$/m)[1];
const javascript=ts.transpile(`${phonePattern}\nclass Workflow {${method}}`,{target:ts.ScriptTarget.ES2022});
const Workflow=new Function('nights','roomDescription','validRooms','validRoomConfiguration','reconcileRoom',`${javascript}; return Workflow;`)(nights,roomDescription,validRooms,validRoomConfiguration,reconcileRoom);
const roomTypes=[{id:1,nombre_habitacion:'Doble',capacidad_maxima:2,camas:[{id:1,nombre:'King'}]}];

function setup({advisors=[{id:2,nombre:'Asesor'}],error=null,employeeId=2}={}){
  const writes=[];
  const clients=[];
  const workflow=Object.assign(new Workflow(),{settings:{load:async()=>({maxRooms:8,maxPeoplePerRoom:8})},data:{
    auth:{hasPermission:()=>true,identity:()=>({employeeId:2})},
    employees:{asesoresCotizacion:async()=>({data:advisors,error})},
    hotels:{obtenerRegimenesCotizacionHotel:async()=>[]},
    catalogs:{obtenerTiposHabitacionCamas:async()=>roomTypes},
    quotes:{
      async registrarSolicitudPublica(payload){writes.push(payload);return 42;},
    },
    legacy:{
      async upsertCliente(payload){clients.push(payload);writes.push('client');return {id:1};},
      async crearSolicitudCotizacion(payload){writes.push(payload);return {id:1,public_id:'quote'};},
      async guardarCotizacionMultiple(payload){writes.push(payload);return {id:1,public_id:'quote'};},
    },
    invalidate(){},
  }});
  const draft={name:'Ana',email:'',phone:'6181234567',start:'2026-12-20',end:'2026-12-23',
    destinationId:1,destinationName:'Cancún',rooms:[{adults:2,children:0,childAges:[],roomTypeId:1,bedTypeId:1}],notes:'',
    hotels:[{id:3,name:'Hotel',regimeId:null,price:null}],multiple:false,employeeId,language:'es'};
  return {workflow,draft,writes,clients};
}

for(const publicRequest of [false,true]){
  for(const multiple of [false,true]){
    if(publicRequest && multiple)continue;
    test(`accepts enabled advisors (${publicRequest?'public':'internal'}, ${multiple?'multiple':'individual'})`,async()=>{
      const {workflow,draft,writes}=setup();
      await workflow.create({...draft,multiple},publicRequest);
       assert.equal(writes[publicRequest?0:1].empleado_id,2);
    });
    test(`rejects disabled or inactive advisors before any writes (${publicRequest}, ${multiple})`,async()=>{
      const {workflow,draft,writes}=setup({advisors:[]});
      await assert.rejects(workflow.create({...draft,multiple},publicRequest),/ya no está disponible/);
      assert.equal(writes.length,0);
    });
  }
}

test('rejects an administrative submission that omits the assigned advisor',async()=>{
  const {workflow,draft,writes}=setup({employeeId:null});
  await assert.rejects(workflow.create(draft),/Selecciona un asesor/);
  assert.equal(writes.length,0);
});

test('an administrative individual cannot use a different advisor from the account',async()=>{
  const {workflow,draft,writes}=setup({advisors:[{id:2},{id:3}],employeeId:3});
  await assert.rejects(workflow.create(draft),/asesor activo habilitado/);
  assert.equal(writes.length,0);
});

test('saves a public request through a single RPC without accessing customer tables or querying unselected advisors',async()=>{
  const {workflow,draft,writes,clients}=setup({employeeId:null});
  workflow.data.employees.asesoresCotizacion=async()=>assert.fail('No selected advisor to look up');
   assert.deepEqual(await workflow.create(draft,true),{id:42});
   assert.equal(writes.length,1);
   assert.equal(clients.length,0);
   assert.equal(writes[0].empleado_id,null);
   assert.equal(writes[0].telefono,'6181234567');
   assert.equal(Object.hasOwn(writes[0],'tratamiento_id'),false);
});

test('public requests cannot create comparisons',async()=>{
  const {workflow,draft,writes}=setup();
  await assert.rejects(workflow.create({...draft,multiple:true},true),/un solo hotel/);
  assert.equal(writes.length,0);
});

for(const publicRequest of [true,false])test(`saves the recommended distribution without a room or bed preference (${publicRequest})`,async()=>{
  const {workflow,draft,writes}=setup();
  workflow.data.catalogs.obtenerTiposHabitacionCamas=async()=>assert.fail('No room preference to look up');
  const room={adults:2,children:0,childAges:[]};
  const recommended={...draft,recommendedDistribution:true,rooms:[room]};
   await workflow.create(recommended,publicRequest);
   assert.deepEqual(writes.at(-1).habitaciones.distribucion,[{adultos:2,menores:0}]);
   assert.doesNotMatch(writes.at(-1).habitaciones.es,/Tipo:|Camas:/);
   await assert.rejects(workflow.create({...recommended,rooms:[{...room,bedTypeId:1}]},publicRequest),/tipo de habitación/);
   assert.equal(writes.length,publicRequest?1:2);
});

test('rejects incorrectly formatted public WhatsApp numbers before writing any data',async()=>{
  for(const phone of ['618123456','61812345678','618123456x','+526181234567','618 123 4567']){
    const {workflow,draft,writes}=setup();
    await assert.rejects(workflow.create({...draft,phone},true),/WhatsApp de 10 dígitos/);
    assert.equal(writes.length,0);
  }
});

test('fails closed if advisor availability cannot be checked',async()=>{
  const {workflow,draft,writes}=setup({error:new Error('Sin conexión')});
  await assert.rejects(workflow.create(draft,true),/Sin conexión/);
  assert.equal(writes.length,0);
});

const editorSource=readFileSync(new URL('../src/app/features/quotations/quote-editor/quote-editor.ts',import.meta.url),'utf8');
const initMethod=editorSource.slice(editorSource.indexOf('async ngOnInit()'),editorSource.indexOf('async loadDestinations()'));
const initJavascript=ts.transpile(`class Editor {${initMethod}}`,{target:ts.ScriptTarget.ES2022});
const Editor=new Function(`${initJavascript}; return Editor;`)();
const signal=initial=>{let value=initial;return Object.assign(()=>value,{set:next=>value=next});};

for(const publicRequest of [false,true]){
  test(`loads the same restricted advisor list (${publicRequest?'public':'internal'})`,async()=>{
    const editor=Object.assign(new Editor(),{
      publicRequest,hotelId:0,employeeId:99,employees:signal([]),treatments:signal([]),roomTypes:signal([]),error:signal(''),loading:signal(true),
       settings:{load:async()=>({maxRooms:7,maxPeoplePerRoom:8,whatsAppHours:''})},roomLimits:signal({}),limitsReady:signal(false),contactHours:signal(''),party:{update(){}},
      async loadDestinations(){},changes:{capture(){}},draft:()=>({}),
       data:{auth:{identity:()=>({employeeId:2})},legacy:{obtenerTratamientosActivos:async()=>[]},
        catalogs:{obtenerTiposHabitacionCamas:async()=>roomTypes},language:{language:()=> 'es'},
        employees:{asesoresCotizacion:async()=>({data:[{id:2,nombre:'Asesor'}],error:null})}},
    });
    await editor.ngOnInit();
    assert.deepEqual(editor.employees(),[{id:2,nombre:'Asesor'}]);
     assert.equal(editor.employeeId,publicRequest?null:2);
    assert.equal(editor.error(),'');
    assert.equal(editor.loading(),false);
    assert.deepEqual(editor.roomLimits(),{maxRooms:7,maxPeoplePerRoom:8});
    assert.deepEqual(editor.roomTypes(),roomTypes);
  });
}

test('rejects insufficient room capacity or an unrelated bed before saving',async()=>{
  for(const room of [{adults:3,children:0,childAges:[],roomTypeId:1,bedTypeId:1},{adults:2,children:0,childAges:[],roomTypeId:1,bedTypeId:9}]){
    const {workflow,draft,writes}=setup();
    await assert.rejects(workflow.create({...draft,rooms:[room]}),/capacidad suficiente/);
    assert.equal(writes.length,0);
  }
});

for(const publicRequest of [false,true]){
  test(`saved quotation uses catalog names rather than untrusted draft labels (${publicRequest?'public':'internal'})`,async()=>{
    const {workflow,draft,writes}=setup();
    draft.rooms[0].roomTypeName='Nombre obsoleto';
    await workflow.create(draft,publicRequest);
     assert.match(writes[publicRequest?0:1].habitaciones.es,/Tipo: Doble · Camas: King/);
     assert.doesNotMatch(writes[publicRequest?0:1].habitaciones.es,/obsoleto/);
  });
}
test('saves a quotation without selecting beds',async()=>{
  const {workflow,draft,writes}=setup();
  draft.rooms[0].bedTypeId=null;
  await workflow.create(draft);
  assert.match(writes[1].habitaciones.es,/Tipo: Doble/);
  assert.doesNotMatch(writes[1].habitaciones.es,/Camas:/);
});

test('validates configured occupancy before writing any data',async()=>{
  const {workflow,draft,writes}=setup();
  workflow.settings.load=async()=>({maxRooms:1,maxPeoplePerRoom:1});
  await assert.rejects(workflow.create(draft),/1 personas por habitación/);
  assert.equal(writes.length,0);
});

test('validates configured room count before writing any data',async()=>{
  const {workflow,draft,writes}=setup();
  workflow.settings.load=async()=>({maxRooms:1,maxPeoplePerRoom:8});
  draft.rooms.push({...draft.rooms[0]});
  await assert.rejects(workflow.create(draft),/hasta 1 habitaciones/);
  assert.equal(writes.length,0);
});

test('includes structured occupancy for database validation',async()=>{
  const {workflow,draft,writes}=setup();
  await workflow.create(draft);
  assert.deepEqual(writes[1].habitaciones.distribucion,[{adultos:2,menores:0}]);
});
