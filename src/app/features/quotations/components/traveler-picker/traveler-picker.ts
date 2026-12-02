import { Component, computed, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { copyOverride, type CopyBlock } from '../../../../../../supabase/functions/_shared/quote-copy';
import { LanguageService } from '../../../../core/services/language.service';
import { Icon } from '../../../../shared/components/icon/icon';
import { DEFAULT_ROOM_LIMITS } from '../../models/room';
import {
  allocatedRooms, canAccommodate, customizeRooms, hasAllocatedParty, recommendRooms,
  type TravelParty,
} from '../../models/traveler-distribution';

@Component({
  selector: 'tp-traveler-picker',
  imports: [FormsModule, Icon],
  templateUrl: './traveler-picker.html',
  styleUrl: './traveler-picker.scss',
})
export class TravelerPicker {
  private readonly language = inject(LanguageService);
  readonly party = model.required<TravelParty>();
  readonly limits = input(DEFAULT_ROOM_LIMITS);
  readonly hotelName = input('');
  readonly destinationName = input('');
  readonly copy = input<CopyBlock>({});
  readonly expanded = signal(false);
  readonly ageOptions = Array.from({ length: 18 }, (_, age) => age);
  readonly rooms = computed(() => allocatedRooms(this.party(), this.limits()));
  readonly editableDistribution = computed(() => this.party().custom ?? customizeRooms(this.rooms()));
  readonly unassignedAdults = computed(() => this.party().adults
    - this.rooms().reduce((total, room) => total + room.adults, 0));
  readonly allocationValid = computed(() => hasAllocatedParty(this.party(), this.rooms())
    && this.rooms().every(room => room.adults > 0));

  text(label: string, params: Record<string, number | string> = {}): string {
    return copyOverride(this.copy(), label) ?? this.language.formatText(label, params);
  }

  number(value: number): string {
    return new Intl.NumberFormat(this.language.language()).format(value);
  }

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
    const { adults, childAges, custom } = this.party();
    if (group === 'children') {
      const ages = change === 1 ? [...childAges, null] : childAges.slice(0, -1);
      const roomsByChild = custom
        ? Array.from({ length: ages.length }, (_, child) => custom.roomsByChild[child] ?? null)
        : [];
      this.party.set({ adults, childAges: ages, custom: custom && { ...custom, roomsByChild } });
      return;
    }

    let nextCustom = custom;
    if (custom && change === -1 && this.unassignedAdults() === 0) {
      const adultsByRoom = [...custom.adultsByRoom];
      adultsByRoom[this.mostAdults(adultsByRoom)]--;
      nextCustom = { ...custom, adultsByRoom };
    }
    this.party.set({ adults: adults + change, childAges, custom: nextCustom });
  }

  setAge(child: number, age: number | null): void {
    this.party.update(party => ({
      ...party,
      childAges: party.childAges.map((current, index) => index === child ? age : current),
    }));
  }

  toggleCustom(): void {
    this.expanded.update(value => !value);
  }

  useRecommendation(): void {
    this.party.update(party => ({ ...party, custom: null }));
    this.expanded.set(false);
  }

  changeRoomAdults(index: number, change: -1 | 1): void {
    const room = this.rooms()[index];
    if (!room || (change === -1 && room.adults === 0)
      || (change === 1 && (this.unassignedAdults() <= 0
        || room.adults + room.children >= this.limits().maxPeoplePerRoom))) return;
    const custom = this.editableDistribution();
    const adultsByRoom = custom.adultsByRoom.map((adults, roomIndex) =>
      roomIndex === index ? adults + change : adults);
    this.party.update(party => ({ ...party, custom: { ...custom, adultsByRoom } }));
  }

  setChildRoom(child: number, room: number | null): void {
    const custom = this.editableDistribution();
    if (room === custom.roomsByChild[child]) return;
    if (room !== null) {
      const target = this.rooms()[room];
      if (!target || target.adults + target.children >= this.limits().maxPeoplePerRoom) return;
    }
    const roomsByChild = custom.roomsByChild.map((current, index) => index === child ? room : current);
    this.party.update(party => ({ ...party, custom: { ...custom, roomsByChild } }));
  }

  addRoom(): void {
    const { adults } = this.party();
    const custom = this.editableDistribution();
    if (custom.adultsByRoom.length >= Math.min(adults, this.limits().maxRooms)) return;
    const adultsByRoom = [...custom.adultsByRoom];
    if (this.unassignedAdults() === 0) adultsByRoom[this.mostAdults(adultsByRoom)]--;
    adultsByRoom.push(1);
    this.party.update(party => ({ ...party, custom: { ...custom, adultsByRoom } }));
  }

  removeRoom(index: number): void {
    const custom = this.editableDistribution();
    if (custom.adultsByRoom.length <= 1) return;
    const adultsByRoom = custom.adultsByRoom.filter((_, room) => room !== index);
    const roomsByChild = custom.roomsByChild.map(room => {
      if (room === null || room === index) return null;
      return room > index ? room - 1 : room;
    });
    this.party.update(party => ({ ...party, custom: { adultsByRoom, roomsByChild } }));
  }

  private mostAdults(adultsByRoom: number[]): number {
    return adultsByRoom.reduce((most, adults, index) => adults > adultsByRoom[most] ? index : most, 0);
  }
}
