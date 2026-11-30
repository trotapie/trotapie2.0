export interface AmenityGroup {
  id: number;
  nombre: string;
  activo: boolean;
  actividad_ids: number[];
  amenity_count: number;
}

export interface HotelAmenityGroupAssignment {
  grupo_id: number;
  actividad_ids: number[];
}

export function replaceAmenityGroup(
  currentIds: readonly number[],
  previous: HotelAmenityGroupAssignment | null,
  group: Pick<AmenityGroup, 'id' | 'actividad_ids'> | null,
  availableIds: ReadonlySet<number>,
) {
  const previousGroupIds = new Set(previous?.actividad_ids);
  const manualIds = currentIds.filter(id => !previousGroupIds.has(id));
  const manualSelection = new Set(manualIds);
  const groupIds = [...new Set(group?.actividad_ids)].filter(id => availableIds.has(id) && !manualSelection.has(id));

  return {
    activityIds: [...manualIds, ...groupIds],
    assignment: group ? {grupo_id: group.id, actividad_ids: groupIds} : null,
  };
}
