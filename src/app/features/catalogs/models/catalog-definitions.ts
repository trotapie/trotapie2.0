import type {FieldDefinition,ResourceDefinition} from '../../../shared/models/resource-definition';
const name:FieldDefinition={key:'nombre',label:'Nombre',required:true};const desc:FieldDefinition={key:'descripcion',label:'Descripción',type:'textarea'};const active:FieldDefinition={key:'activo',label:'Activo',type:'checkbox'};
const svgIcon:FieldDefinition={key:'icono_svg',label:'Icono SVG',svgPreview:true};
const countryCodeFields:FieldDefinition[]=[
  {key:'pais',label:'País',required:true},
  {key:'prefijo',label:'Prefijo telefónico',type:'tel',required:true,hint:'Código telefónico del país. Por ejemplo: 52 para México.'},
  active,
];
const monthTermFields:FieldDefinition[]=[
  {key:'meses',label:'Número de meses',type:'number',required:true,min:1,hint:'Captura un número entero. Por ejemplo: 3, 6 o 12.'},
  active,
];
const reservationOriginFields:FieldDefinition[]=[
  {key:'clave',label:'Clave',required:true},
  {key:'nombre_cotizador',label:'Nombre del cotizador',required:true},
  {key:'estatus',label:'Activo',type:'checkbox'},
];
export const catalogFields:Record<string,FieldDefinition[]>={idiomas:[name,{key:'codigo',label:'Código',required:true},{key:'orden',label:'Orden',type:'number'}],continentes:[name],actividades:[{key:'descripcion',label:'Descripción',required:true},{key:'clave',label:'Clave'},{key:'icono',label:'Icono'},active],conceptos:[desc,{key:'icono',label:'Icono'}],tipos_habitacion:[{key:'nombre_habitacion',label:'Nombre',required:true},{key:'capacidad_maxima',label:'Capacidad máxima',type:'number',min:1},desc],atracciones:[{key:'nombre',label:'Nombre',required:true},{key:'descripcion',label:'Descripción',type:'textarea'},{key:'clave',label:'Clave',required:true},{key:'icono',label:'Icono'},active],tipos_turisticos:[name,{key:'orden',label:'Orden',type:'number'},active],roles_empresa:[{key:'rol',label:'Cargo',required:true},{key:'descripcion_rol',label:'Descripción',type:'textarea'},{key:'estatus',label:'Activo',type:'checkbox'}],tratamientos:[name,{key:'abreviacion',label:'Abreviación',required:true},active],politicas:[{key:'codigo',label:'Código',required:true},{key:'titulo',label:'Título',required:true},desc,active],descuentos:[{key:'tipo_descuento',label:'Nombre del descuento',required:true},{key:'icono',label:'Icono'}],estatus_cotizacion:[name,{key:'clave',label:'Clave',required:true},active],estatus_empleado:[name,{key:'clave',label:'Clave',required:true},active]};
export const catalogLabels:Record<string,string>={amenidades:'Amenidades',atracciones:'Atracciones',codigos_pais:'Códigos de país',conceptos:'Conceptos',descuentos:'Descuentos',estatus_cotizacion:'Estatus de cotización',estatus_empleado:'Estatus de empleado',idiomas:'Idiomas',meses_disponibles:'Meses sin intereses',origen_reservacion:'Origen de reservación',politicas:'Políticas',roles_empresa:'Puestos o roles de la empresa',regimen_hotel:'Régimen de hotel',tarifas:'Tarifas',tipo_imagen:'Tipo de imagen',tipos_habitacion:'Tipos de habitación',tipos_turisticos:'Tipos turísticos',tratamientos:'Títulos y tratamientos',continentes:'Continentes'};
export const catalogAliases:Record<string,string>={amenidades:'actividades',roles:'roles_empresa',regimenes:'regimen_hotel',titulos_tratamientos:'tratamientos'};
export const catalogOverviewKeys=['amenidades','atracciones','codigos_pais','conceptos','descuentos','estatus_cotizacion','estatus_empleado','idiomas','meses_disponibles','origen_reservacion','politicas','roles_empresa','regimen_hotel','tarifas','tipo_imagen','tipos_habitacion','tipos_turisticos','tratamientos'];
catalogFields['origen_reservacion']=reservationOriginFields;
catalogFields['tipos_turisticos']=[...catalogFields['tipos_turisticos'],svgIcon];
catalogFields['regimen_hotel']=[
  {key:'descripcion',label:'Nombre del régimen',required:true},
  svgIcon,
  {key:'descripcion_general',label:'Descripción general',type:'rich-text',richTextToolbar:'full',hint:'Escribe en español. El texto se traduce al guardar y se muestra en todos los hoteles que tengan este régimen.'},
];
catalogFields['tipo_imagen']=[{key:'descripcion',label:'Nombre',required:true}];
export function catalogKey(key:string){return catalogAliases[key]||key;}
catalogFields['tipos_habitacion']=[
  {key:'nombre_habitacion',label:'Nombre en español',required:true,textPreview:true,hint:'El nombre y la descripción se traducen automáticamente al guardar.'},
  {key:'capacidad_maxima',label:'Capacidad máxima',type:'number',min:1,required:true},
  {key:'cama_ids',label:'Tipos de cama disponibles',type:'multiselect',ref:'bed-types',hint:'Opcional. Opciones que se mostrarán al seleccionar este tipo de habitación en una cotización.'},
  {...desc,label:'Descripción en español'},
];
catalogFields['tipos_cama']=[{...name,label:'Nombre en español',textPreview:true,hint:'El nombre y la descripción se traducen automáticamente al guardar.'},{...desc,label:'Descripción en español'},active];
catalogLabels['tipos_cama']='Tipos de cama';
catalogOverviewKeys.push('tipos_cama');
catalogLabels['grupos_amenidades']='Grupos de amenidades';
catalogFields['grupos_amenidades']=[
  name,
  {key:'actividad_ids',label:'Amenidades del grupo',type:'multiselect',ref:'amenity-group-members',required:true,
    selectionPreview:{title:'Amenidades seleccionadas',nameKey:'nombre'},hint:'Solo las amenidades activas se aplican al crear un hotel.'},
  {...active,hint:'Los grupos inactivos no se ofrecen al crear hoteles.'},
];
catalogOverviewKeys.push('grupos_amenidades');
const catalogColumns:Record<string,ResourceDefinition['columns']>={
  regimen_hotel:[{key:'descripcion_resumen',label:'Descripción general',truncate:true}],
  grupos_amenidades:[{key:'amenity_count',label:'Amenidades'}],
  tipos_habitacion:[{key:'camas_configuradas',label:'Camas configuradas',detailsKey:'camas_detalle'}],
};
export function catalogDefinition(key:string,attractions=false):ResourceDefinition{const resolved=catalogKey(key);return{kind:attractions?'atracciones':'catalogos',title:attractions?'Atracciones y experiencias':catalogLabels[key]||'Catálogos',description:attractions?'Administra las experiencias que se muestran en los destinos.':resolved==='grupos_amenidades'?'Configura plantillas para crear hoteles. Cambiar un grupo no modifica los hoteles que ya guardaste.':'Administra la información que tu agencia utiliza para construir viajes.',singular:resolved==='meses_disponibles'?'plazo':resolved==='grupos_amenidades'?'grupo':'registro',icon:'grid',permission:'destinos.edit',fields:resolved==='meses_disponibles'?monthTermFields:resolved==='codigos_pais'?countryCodeFields:catalogFields[resolved]||[name],columns:catalogColumns[resolved]||[]};}
