import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { DEFAULT_ROOM_LIMITS, nights, roomDescription, validRooms } from '../src/app/features/quotations/models/room.ts';
import { validRoomConfiguration, reconcileRoom } from '../src/app/features/quotations/models/room-configuration.ts';
import {
  allocatedRooms, canAccommodate, customizeRooms, hasAllocatedParty, recommendRooms,
} from '../src/app/features/quotations/models/traveler-distribution.ts';

const createParty = (adults, childAges = []) => ({ adults, childAges, custom: null });

test('switching from adults-only to family hotels enables both child counters again', () => {
  const source = readFileSync(new URL('../src/app/features/quotations/components/traveler-picker/traveler-picker.ts', import.meta.url), 'utf8');
  const code = ts.transpile(source.slice(source.indexOf('export class')).replace('export class', 'class'), {target: ts.ScriptTarget.ES2022});
  const picker = new Function('canAccommodate', `${code}; return Object.create(TravelerPicker.prototype);`)(canAccommodate);
  let restricted = true;
  Object.assign(picker, {
    adultsOnly: () => restricted, party: () => createParty(2, [5, 8]),
    rooms: () => [{adults: 2, children: 1}], limits: () => DEFAULT_ROOM_LIMITS, unassignedChildren: () => 1,
  });
  for (restricted of [true, false, true]) {
    assert.equal(picker.canChangeParty('children', 1), !restricted);
    assert.equal(picker.canChangeRoomChildren(0, 1), !restricted);
    assert.equal(picker.canChangeParty('children', -1), true);
    assert.equal(picker.canChangeRoomChildren(0, -1), true);
  }
});

test('the recommended distribution balances ten adults across three rooms', () => {
  const rooms = recommendRooms(createParty(10), DEFAULT_ROOM_LIMITS);
  assert.deepEqual(rooms.map(room => room.adults), [4, 3, 3]);
});

test('automatic distribution respects configured limits, including a single adult with children', () => {
  for (const limits of [DEFAULT_ROOM_LIMITS, { maxRooms: 2, maxPeoplePerRoom: 6 }, { maxRooms: 3, maxPeoplePerRoom: 1 }]) {
    for (let adults = 1; adults <= 16; adults++) {
      for (let children = 0; children <= 16; children++) {
        const party = createParty(adults, Array.from({ length: children }, (_, index) => index));
        const rooms = recommendRooms(party, limits);
        if (canAccommodate(adults, children, limits)) {
          assert.ok(validRooms(rooms, limits));
          assert.ok(hasAllocatedParty(party, rooms));
          assert.deepEqual(rooms.flatMap(room => room.childAges), party.childAges);
        } else {
          assert.deepEqual(rooms, []);
        }
      }
    }
  }
  assert.equal(canAccommodate(1, 8, DEFAULT_ROOM_LIMITS), false);
  assert.equal(canAccommodate(2, 8, DEFAULT_ROOM_LIMITS), true);
});

test('DEV room limits allow up to 56 travellers with an adult in each room', () => {
  const limits = { maxRooms: 7, maxPeoplePerRoom: 8 };
  const party = createParty(7, Array(49).fill(12));
  const rooms = recommendRooms(party, limits);
  assert.equal(rooms.length, 7);
  assert.ok(validRooms(rooms, limits));
  assert.ok(hasAllocatedParty(party, rooms));
  assert.equal(canAccommodate(7, 50, limits), false);
  assert.equal(canAccommodate(6, 49, limits), false);
});

test('a custom allocation keeps the selected ages in their rooms and detects unassigned travellers', () => {
  const party = createParty(4, [0, 17]);
  party.custom = customizeRooms(recommendRooms(party, DEFAULT_ROOM_LIMITS));
  party.custom.adultsByRoom = [3, 1];
  party.custom.roomsByChild = [1, 0];
  const rooms = allocatedRooms(party, DEFAULT_ROOM_LIMITS);
  assert.deepEqual(rooms, [
    { adults: 3, children: 1, childAges: [17] },
    { adults: 1, children: 1, childAges: [0] },
  ]);
  assert.ok(validRooms(rooms, DEFAULT_ROOM_LIMITS));
  assert.ok(hasAllocatedParty(party, rooms));
  party.custom.roomsByChild[0] = null;
  assert.equal(hasAllocatedParty(party, allocatedRooms(party, DEFAULT_ROOM_LIMITS)), false);
  party.custom.roomsByChild[0] = 1;
  party.childAges[0] = null;
  assert.equal(validRooms(allocatedRooms(party, DEFAULT_ROOM_LIMITS), DEFAULT_ROOM_LIMITS), false);
});

test('both forms require a room category and the public request stores it with the custom distribution and ages', async () => {
  const source = readFileSync(new URL('../src/app/features/quotations/services/quote-workflow.service.ts', import.meta.url), 'utf8');
  const classText = source.slice(source.indexOf('export class')).replace('export class', 'class');
  const phonePattern = source.match(/^export (const QUOTE_WHATSAPP_PATTERN = .+;)$/m)[1];
  const code = ts.transpile(`${phonePattern}\n${classText}`, { target: ts.ScriptTarget.ES2022 });
  const createWorkflow = new Function('inject', 'TravelDataService', 'QuoteSettingsService',
    'nights', 'roomDescription', 'validRooms', 'validRoomConfiguration', 'reconcileRoom',
    `${code}; return new QuoteWorkflowService();`);
  const writes = [];
  const data = {
    hasAdultsOnlyHotel: async ids => ids.includes(160),
    auth: { hasPermission: () => true },
    catalogs: { obtenerTiposHabitacionCamas: async () => [
      { id: 1, nombre_habitacion: 'Familiar', capacidad_maxima: 3, camas: [] },
    ] },
    employees: { asesoresCotizacion: async () => ({ data: [{ id: 2 }], error: null }) },
    hotels: { obtenerRegimenesCotizacionHotel: async () => [] },
    quotes: {
      registrarSolicitudPublica: async payload => {
        writes.push(payload);
        return 1;
      },
    },
    legacy: {
      upsertCliente: async () => ({ id: 1 }),
      crearSolicitudCotizacion: async payload => {
        writes.push(payload);
        return { id: 1, public_id: 'test' };
      },
    },
    invalidate() {},
  };
  const settings = { load: async () => DEFAULT_ROOM_LIMITS };
  const workflow = createWorkflow(key => key, data, settings, nights, roomDescription, validRooms, validRoomConfiguration, reconcileRoom);
  const party = { ...createParty(3, [0, 12]), custom: { adultsByRoom: [1, 2], roomsByChild: [1, 0] } };
  const draft = {
    name: 'Ana', phone: '5550000000', email: '', notes: '', employeeId: 2,
    start: '2026-12-20', end: '2026-12-22', language: 'es',
    hotels: [{ id: 159, name: 'Hotel de prueba', regimeId: null }],
    rooms: allocatedRooms(party, DEFAULT_ROOM_LIMITS),
  };
  for (const publicRequest of [false, true]) {
    await assert.rejects(() => workflow.create(draft, publicRequest), /tipo de habitación/);
  }
  assert.equal(writes.length, 0);
  const rooms = draft.rooms.map(room => ({ ...room, roomTypeId: 1 }));
  const restricted = { ...draft.hotels[0], id: 160 };
  for (const publicRequest of [false, true]) {
    await assert.rejects(() => workflow.create({ ...draft, rooms, hotels: [restricted] }, publicRequest), /exclusivo para adultos/);
  }
  await assert.rejects(() => workflow.create({ ...draft, rooms, multiple: true, hotels: [...draft.hotels, restricted] }), /exclusivo para adultos/);
  assert.equal(writes.length, 0);
  await workflow.create({ ...draft, rooms }, true);
  assert.deepEqual(writes[0].habitaciones.distribucion, [{ adultos: 1, menores: 1 }, { adultos: 2, menores: 1 }]);
  assert.match(writes[0].habitaciones.es, /Habitacion 1: 1 adulto.*edades: 12 · Tipo: Familiar\nHabitacion 2: 2 adultos.*edades: 0 · Tipo: Familiar/);
  assert.equal(writes.length, 1);
});
