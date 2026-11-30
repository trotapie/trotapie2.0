import test from 'node:test';
import assert from 'node:assert/strict';
import {replaceAmenityGroup} from '../src/app/data/models/amenity-group.ts';
import {hotelAmenityGroupAssignment,hotelDetailPayload,hotelEditorDraft,newHotelEditorDraft} from '../src/app/features/hotels/models/hotel-editor-model.ts';

test('switching and clearing groups replaces only their contributions', () => {
  const available = new Set([2, 3, 5, 9, 10]);
  const initial = replaceAmenityGroup([9, 2], null, {id: 42, actividad_ids: [2, 3, 3, 4, 10]}, available);
  assert.deepEqual(initial, {
    activityIds: [9, 2, 3, 10],
    assignment: {grupo_id: 42, actividad_ids: [3, 10]},
  });

  const replacement = replaceAmenityGroup(initial.activityIds, initial.assignment, {id: 43, actividad_ids: [2, 3, 5]}, available);
  assert.deepEqual(replacement, {
    activityIds: [9, 2, 3, 5],
    assignment: {grupo_id: 43, actividad_ids: [3, 5]},
  });
  assert.deepEqual(replaceAmenityGroup(replacement.activityIds, replacement.assignment, null, available), {
    activityIds: [9, 2],
    assignment: null,
  });
});

test('saving and reopening a hotel preserves the origin of selected amenities', () => {
  const available = new Set([2, 3, 5, 9]);
  const template = {id: 42, actividad_ids: [2, 3, 5]};
  const initial = replaceAmenityGroup([], null, template, available);
  const removed = initial.activityIds.filter(id => id !== 3);
  const assignment = hotelAmenityGroupAssignment(initial.assignment, removed);
  const draft = newHotelEditorDraft('15');
  const saved = hotelDetailPayload({
    ...draft,
    nombre_hotel: 'Hotel de playa',
    activityIds: [...removed, 3, 9],
    asignacion_grupo_amenidades: assignment,
  });

  template.actividad_ids = [9];
  const reopened = hotelEditorDraft(saved);
  assert.equal(saved.catalogo_destino_id, 15);
  assert.deepEqual(reopened.activityIds, [2, 5, 3, 9]);
  assert.deepEqual(reopened.asignacion_grupo_amenidades, {grupo_id: 42, actividad_ids: [2, 5]});
  assert.deepEqual(replaceAmenityGroup(reopened.activityIds, reopened.asignacion_grupo_amenidades, null, available), {
    activityIds: [3, 9],
    assignment: null,
  });
});

test('existing hotels without a recorded group keep their saved amenities', () => {
  const draft = hotelEditorDraft({actividad_ids: [2, 9]});
  assert.equal(draft.asignacion_grupo_amenidades, null);
  const next = replaceAmenityGroup(draft.activityIds, draft.asignacion_grupo_amenidades, {id: 42, actividad_ids: [2, 5]}, new Set([2, 5, 9]));
  assert.deepEqual(next.activityIds, [2, 9, 5]);
  assert.deepEqual(next.assignment.actividad_ids, [5]);
});
