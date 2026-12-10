import { Component, computed, inject, input, model, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { copyOverride, QUOTE_COPY, type CopyBlock } from '../../../../../../supabase/functions/_shared/quote-copy';
import { LanguageService } from '../../../../core/services/language.service';
import { Button } from '../../../../shared/components/button/button';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { Field } from '../../../../shared/components/field/field';
import { Icon } from '../../../../shared/components/icon/icon';
import { TpSelectSearchComponent } from '../../../../shared/components/tp-select-search/tp-select-search.component';
import { DEFAULT_ROOM_LIMITS, type Room } from '../../models/room';
import { availableRoomTypes, reconcileRoom, selectRoomType, validRoomConfiguration, type RoomType } from '../../models/room-configuration';
import {
  allocatedRooms, canAccommodate, customizeRooms, hasAllocatedParty, recommendRooms,
  type RoomPreference, type TravelParty,
} from '../../models/traveler-distribution';

@Component({
  selector: 'tp-traveler-picker',
  imports: [FormsModule, Button, Dialog, Field, Icon, TpSelectSearchComponent],
  templateUrl: './traveler-picker.html',
  styleUrl: './traveler-picker.scss',
})
export class TravelerPicker implements OnInit {
  private readonly language = inject(LanguageService);
  readonly party = model.required<TravelParty>();
  readonly limits = input(DEFAULT_ROOM_LIMITS);
  readonly hotelName = input('');
  readonly destinationName = input('');
  readonly roomTypes = input<RoomType[]>([]);
  readonly requireRoomType = input(true);
  readonly copy = input<CopyBlock>({});
  readonly inlineAges = input(false);
  readonly expanded = signal(false);
  readonly ageDialog = signal<{
    room: number;
    action: string;
    children: { index: number; age: number | null }[];
  } | null>(null);
  readonly canSaveAges = computed(() =>
    this.ageDialog()?.children.every(({ age }) => age !== null && Number.isInteger(age) && age >= 0 && age <= 17) ?? false);
  readonly ageOptions = computed(() => Array.from({ length: 18 }, (_, age) => ({
    value: age,
    label: this.ageText(age),
  })));
  readonly rooms = computed(() => allocatedRooms(this.party(), this.limits()));
  readonly recommendedRooms = computed(() => recommendRooms(this.party(), this.limits()));
  readonly editableDistribution = computed(() => this.party().custom ?? customizeRooms(this.rooms()));
  readonly recommendedAssignments = computed(() => customizeRooms(this.recommendedRooms()).roomsByChild);
  readonly unassignedAdults = computed(() => this.party().adults
    - this.rooms().reduce((total, room) => total + room.adults, 0));
  readonly unassignedChildren = computed(() => this.party().childAges.length
    - this.rooms().reduce((total, room) => total + room.children, 0));
  readonly allocationValid = computed(() => hasAllocatedParty(this.party(), this.rooms())
    && this.rooms().every(room => room.adults > 0));
  readonly roomTypesValid = computed(() => this.rooms().every(room =>
    validRoomConfiguration(room, this.roomTypes(), this.requireRoomType())));

  ngOnInit(): void {
    this.expanded.set(this.party().custom !== null);
  }

  text(label: string, params: Record<string, number | string> = {}): string {
    return copyOverride(this.copy(), label) ?? this.language.formatText(label, params);
  }

  number(value: number): string {
    return new Intl.NumberFormat(this.language.language()).format(value);
  }

  countText(count: number, singular: string, plural: string, singularLabel: string, pluralLabel: string): string {
    const override = this.copy()['habitaciones']?.[count === 1 ? singular : plural];
    return override ? `${this.number(count)} ${override}`
      : this.text(count === 1 ? singularLabel : pluralLabel, { count });
  }

  adultCount(count: number): string {
    return this.countText(count, 'adulto', 'adultosConteo', '{count} adulto', '{count} adultos');
  }

  childCount(count: number): string {
    return this.countText(count, 'menor', 'menoresConteo', '{count} menor', '{count} menores');
  }

  ageText(age: number): string {
    return this.countText(age, 'anio', 'anios', '{count} año', '{count} años');
  }

  capacityNotice(count: number): string {
    const override = this.copy()['habitaciones']?.['sinTipos'];
    return override ? `${override} (${this.number(count)})`
      : this.text('No hay tipos de habitación con capacidad para {count} personas.', { count });
  }

  readonly labels = QUOTE_COPY.habitaciones;

  numbered(key: 'titulo' | 'edad', label: string, number: number): string {
    const override = this.copy()['habitaciones']?.[key];
    return override ? `${override} ${this.number(number)}` : this.text(label, { number });
  }

  canChangeParty(group: 'adults' | 'children', change: number): boolean {
    const { adults, childAges } = this.party();
    return canAccommodate(adults + (group === 'adults' ? change : 0),
      childAges.length + (group === 'children' ? change : 0), this.limits());
  }

  changeParty(group: 'adults' | 'children', change: -1 | 1): void {
    if (!this.canChangeParty(group, change)) return;
    const party = this.party();
    const childAges = change === 1 ? [...party.childAges, null] : party.childAges.slice(0, -1);
    const custom = change === 1 ? party.custom : null;
    this.updateDistribution({
      ...party,
      adults: group === 'adults' ? party.adults + change : party.adults,
      childAges: group === 'children' ? childAges : party.childAges,
      custom: custom && group === 'children'
        ? { ...custom, roomsByChild: [...custom.roomsByChild, null] }
        : custom,
    });
  }

  childrenInRoom(room: number, assignments: (number | null)[]): number[] {
    return assignments.flatMap((assignedRoom, index) => assignedRoom === room ? [index] : []);
  }

  ageAction(ages: Room['childAges']): string {
    return ages.every(age => age !== null) ? 'Editar edades' : 'Asignar edades de menores';
  }

  openAgeDialog(room: number, children: number[]): void {
    const { childAges } = this.party();
    const entries = children.map(index => ({ index, age: childAges[index] }));
    this.ageDialog.set({
      room,
      action: this.ageAction(entries.map(child => child.age)),
      children: entries,
    });
  }

  setDraftAge(index: number, age: string | number | null): void {
    this.ageDialog.update(dialog => dialog && ({
      ...dialog,
      children: dialog.children.map(child => child.index === index
        ? { ...child, age: age === null ? null : Number(age) }
        : child),
    }));
  }

  setChildAge(index: number, age: number | null): void {
    this.party.update(party => ({
      ...party,
      childAges: party.childAges.map((currentAge, child) => child === index ? age : currentAge),
    }));
  }

  saveAges(): void {
    const dialog = this.ageDialog();
    if (!dialog || !this.canSaveAges()) return;
    const childAges = [...this.party().childAges];
    for (const { index, age } of dialog.children) childAges[index] = age;
    this.party.update(party => ({ ...party, childAges }));
    this.ageDialog.set(null);
  }

  toggleCustom(): void {
    if (this.expanded()) {
      this.useRecommendation();
      return;
    }

    this.expanded.set(true);
    const party = this.party();
    if (party.custom || party.roomPreferences?.some(Boolean)) return;

    this.updateDistribution({
      ...party,
      custom: {
        adultsByRoom: [Math.min(2, party.adults, this.limits().maxPeoplePerRoom)],
        roomsByChild: party.childAges.map(() => null),
      },
    });
  }

  useRecommendation(): void {
    this.updateDistribution({ ...this.party(), custom: null });
    this.expanded.set(false);
  }

  canChangeRoomAdults(index: number, change: -1 | 1): boolean {
    const room = this.rooms()[index];
    if (!room) return false;
    if (change === -1) return room.adults > 1;
    return this.unassignedAdults() > 0 && room.adults + room.children < this.limits().maxPeoplePerRoom;
  }

  changeRoomAdults(index: number, change: -1 | 1): void {
    if (!this.canChangeRoomAdults(index, change)) return;
    const custom = this.editableDistribution();
    const adultsByRoom = custom.adultsByRoom.map((adults, roomIndex) =>
      roomIndex === index ? adults + change : adults);
    this.updateDistribution({ ...this.party(), custom: { ...custom, adultsByRoom } });
  }

  canChangeRoomChildren(index: number, change: -1 | 1): boolean {
    const room = this.rooms()[index];
    if (!room) return false;
    if (change === -1) return room.children > 0;
    return this.unassignedChildren() > 0 && room.adults + room.children < this.limits().maxPeoplePerRoom;
  }

  changeRoomChildren(index: number, change: -1 | 1): void {
    if (!this.canChangeRoomChildren(index, change)) return;
    const party = this.party();
    const custom = this.editableDistribution();
    const roomsByChild = [...custom.roomsByChild];
    const child = change === -1
      ? roomsByChild.lastIndexOf(index)
      : party.childAges.findIndex((_, childIndex) => roomsByChild[childIndex] == null);
    if (child === -1) return;
    roomsByChild[child] = change === -1 ? null : index;
    this.updateDistribution({ ...party, custom: { ...custom, roomsByChild } });
  }

  addRoom(): void {
    const { adults } = this.party();
    const custom = this.editableDistribution();
    if (custom.adultsByRoom.length >= Math.min(adults, this.limits().maxRooms)) return;
    const adultsByRoom = [...custom.adultsByRoom];
    if (this.unassignedAdults() === 0) adultsByRoom[this.mostAdults(adultsByRoom)]--;
    adultsByRoom.push(1);
    this.updateDistribution({ ...this.party(), custom: { ...custom, adultsByRoom } });
  }

  removeRoom(index: number): void {
    const custom = this.editableDistribution();
    if (custom.adultsByRoom.length <= 1) return;
    const adultsByRoom = custom.adultsByRoom.filter((_, room) => room !== index);
    const roomsByChild = custom.roomsByChild.map(room => {
      if (room === null || room === index) return null;
      return room > index ? room - 1 : room;
    });
    const party = this.party();
    this.updateDistribution({
      ...party,
      custom: { adultsByRoom, roomsByChild },
      roomPreferences: party.roomPreferences?.filter((_, room) => room !== index),
    });
  }

  typeOptions(room: Room) {
    return availableRoomTypes(room, this.roomTypes()).map(type => ({ value: type.id, label: type.nombre_habitacion }));
  }

  bedOptions(room: Room) {
    return (this.roomTypes().find(type => type.id === room.roomTypeId)?.camas ?? [])
      .map(bed => ({ value: bed.id, label: bed.nombre }));
  }

  selectType(index: number, value: string | number | null): void {
    const room = this.rooms()[index];
    const id = value === null ? null : Number(value);
    if (!room || id === room.roomTypeId) return;
    this.saveRoomPreference(index, selectRoomType(room, id, this.roomTypes()));
  }

  selectBed(index: number, value: string | number | null): void {
    const room = this.rooms()[index];
    if (!room) return;
    const bed = this.bedOptions(room).find(option => option.value === Number(value));
    this.saveRoomPreference(index, { ...room, bedTypeId: bed?.value ?? null, bedTypeName: bed?.label ?? '' });
  }

  private saveRoomPreference(index: number, selected: Room): void {
    const roomPreferences = this.rooms().map((room, roomIndex) => this.preference(roomIndex === index ? selected : room));
    this.party.update(party => ({ ...party, roomPreferences }));
  }

  private updateDistribution(party: TravelParty): void {
    if (party.roomPreferences) {
      const roomPreferences = allocatedRooms(party, this.limits()).map(room =>
        this.preference(reconcileRoom(room, this.roomTypes())));
      this.party.set({ ...party, roomPreferences });
      return;
    }
    this.party.set(party);
  }

  private preference({ roomTypeId, roomTypeName, bedTypeId, bedTypeName }: Room): RoomPreference | null {
    return roomTypeId == null ? null : { roomTypeId, roomTypeName, bedTypeId, bedTypeName };
  }

  private mostAdults(adultsByRoom: number[]): number {
    return adultsByRoom.reduce((most, adults, index) => adults > adultsByRoom[most] ? index : most, 0);
  }
}
