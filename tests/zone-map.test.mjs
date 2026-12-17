import {test} from 'node:test';
import assert from 'node:assert/strict';
import {areaMeters, containsPoint, validContour} from '../src/app/shared/components/zone-map/geometry.ts';
import {hotelPoint} from '../src/app/shared/utils/location.ts';
import {hotelDetailPayload,hotelEditorDraft} from '../src/app/features/hotels/models/hotel-editor-model.ts';

test('incluye el borde, admite superposición y respeta entrantes de la costa',()=>{
  const coast=[[0,0],[0,4],[4,4],[2,2],[4,0]];
  assert.ok(containsPoint(coast,[1,2]));
  assert.ok(containsPoint(coast,[3,3]));
  assert.ok(containsPoint(coast.reverse(),[2,2]));
  assert.ok(!containsPoint(coast,[3,2]));
  assert.ok(!containsPoint(coast,null));
  assert.equal([coast,[[0,1],[2,1],[1,3]]].filter(z=>containsPoint(z,[1,2])).length,2);
});

test('la cámara de un mapa no asigna hoteles a zonas',()=>{
  const url='https://www.google.com/maps/place/Hotel/@20,-100,12z';
  assert.equal(hotelPoint(url),null);
  assert.equal(hotelPoint('https://maps.app.goo.gl/abc'),null);
  assert.deepEqual(hotelPoint(url+'/data=!3d23.24!4d-106.45'),{lat:23.24,lng:-106.45});
  assert.deepEqual(hotelPoint('https://maps.google.com/?q=23.24%2C-106.45'),{lat:23.24,lng:-106.45});
});

test('no convierte vínculos automáticos en manuales y distingue excluir de restaurar',()=>{
  const draft=hotelEditorDraft({zonas:[{zona_id:1},{zona_id:2,automatica:true}],exclusiones:[{zona_id:3}]});
  assert.deepEqual(hotelDetailPayload(draft).cambios_zonas,[]);
  const saved=hotelDetailPayload({...draft,zoneIds:[1,4],excluded:[2],latitud:0,longitud:-106});
  assert.equal(saved.latitud,0);
  assert.deepEqual(saved.cambios_zonas,[{id:4,asociar:true},{id:2,asociar:false},{id:3,asociar:false,restaurar:true}]);
});

test('calcula el área esférica en metros cuadrados en ambos sentidos', () => {
  const square = [[0,0],[0,.01],[.01,.01],[.01,0]];
  assert.ok(Math.abs(areaMeters(square) - 1236435) < 2);
  assert.ok(Math.abs(areaMeters(square.reverse()) - 1236435) < 2);
  assert.equal(areaMeters(square.slice(0,2)), 0);
});

test('permite una costa cóncava en ambas direcciones', () => {
  const coast = [[16,-99],[16,-98],[17,-98],[16.5,-98.5],[17,-99]];
  assert.ok(validContour(coast));
  assert.ok(validContour(coast.reverse()));
});

test('rechaza trazos incompletos, cruces, contactos y vértices repetidos', () => {
  for (const points of [
    [[0,0],[1,1]],
    [[0,0],[1,1],[2,2]],
    [[0,0],[3,2],[0,2],[2,0]],
    [[0,0],[0,3],[1,2],[0,1],[1,0]],
    [[0,0],[0,1],[1,1],[0,0]]
  ]) assert.equal(validContour(points), false);
});
