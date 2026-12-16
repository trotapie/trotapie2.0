import type { QuoteRoomLimits, Room } from './room';

export interface CustomDistribution {
  adultsByRoom: number[];
  roomsByChild: (number | null)[];
}

export type RoomPreference = Pick<Room, 'roomTypeId' | 'roomTypeName' | 'bedTypeId' | 'bedTypeName'>;

export interface TravelParty {
  adults: number;
  childAges: Room['childAges'];
  custom: CustomDistribution | null;
  roomPreferences?: (RoomPreference | null)[];
  recommendedPreferences?: (RoomPreference | null)[];
}

export function canAccommodate(adults: number, children: number, limits: QuoteRoomLimits): boolean {
  return adults >= 1 && children >= 0
    && adults + children <= Math.min(adults, limits.maxRooms) * limits.maxPeoplePerRoom;
}

export function recommendRooms(party: TravelParty, limits: QuoteRoomLimits): Room[] {
  const { adults, childAges } = party;
  if (!canAccommodate(adults, childAges.length, limits)) return [];

  const guests = adults + childAges.length;
  const suggestedCapacity = Math.min(4, limits.maxPeoplePerRoom);
  const roomCount = Math.min(adults, limits.maxRooms, Math.ceil(guests / suggestedCapacity));
  let childIndex = 0;
  return Array.from({ length: roomCount }, (_, index) => {
    const roomAdults = Math.floor(adults / roomCount) + Number(index < adults % roomCount);
    const roomGuests = Math.floor(guests / roomCount) + Number(index < guests % roomCount);
    const children = roomGuests - roomAdults;
    const ages = childAges.slice(childIndex, childIndex + children);
    childIndex += children;
    return { adults: roomAdults, children, childAges: ages };
  });
}

export function customizeRooms(rooms: Room[]): CustomDistribution {
  return {
    adultsByRoom: rooms.map(room => room.adults),
    roomsByChild: rooms.flatMap((room, index) => room.childAges.map(() => index)),
  };
}

export function allocatedRooms(party: TravelParty, limits: QuoteRoomLimits): Room[] {
  return distributeParty(party, limits).map((room, index) => ({ ...room, ...party.roomPreferences?.[index] }));
}

function distributeParty(party: TravelParty, limits: QuoteRoomLimits): Room[] {
  const { custom, childAges } = party;
  if (!custom) return recommendRooms(party, limits);

  const rooms: Room[] = custom.adultsByRoom.map(adults => ({ adults, children: 0, childAges: [] }));
  childAges.forEach((age, child) => {
    const index = custom.roomsByChild[child];
    const room = index == null ? undefined : rooms[index];
    if (room) {
      room.children++;
      room.childAges.push(age);
    }
  });
  return rooms;
}

export function hasAllocatedParty(party: TravelParty, rooms: Room[]): boolean {
  return rooms.reduce((adults, room) => adults + room.adults, 0) === party.adults
    && rooms.reduce((children, room) => children + room.children, 0) === party.childAges.length;
}
