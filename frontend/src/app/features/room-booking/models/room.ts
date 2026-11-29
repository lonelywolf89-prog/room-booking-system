export interface Facility {
  id: number;
  code: string;
  name: string;
}

export interface RoomFacility {
  roomId: number;
  facilityId: number;
  quantity: number;
  facility: Facility;
}

export interface Room {
  id: number;
  floor: number;
  name: string;
  capacity: number;
  isActive: boolean;
  facilities: RoomFacility[];
}
