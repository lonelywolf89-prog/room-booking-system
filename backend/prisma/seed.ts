import { PrismaClient, BookingStatus } from '@prisma/client';

const prisma = new PrismaClient();
const FLOORS = [8, 9, 10, 11] as const;

const FACILITIES = [
  { code: 'PROJECTOR', name: 'Projector' },
  { code: 'SMART_TV', name: 'Smart TV' },
  { code: 'WHITEBOARD', name: 'Whiteboard' },
  { code: 'FLIPCHART', name: 'Flipchart' },
  { code: 'VC_MIC', name: 'Video Conferencing Mic' },
] as const;

function getRoomSpec(
  floor: number,
  roomName: 'Bilik Mesyuarat Utama' | 'Bilik Perbincangan',
) {
  if (roomName === 'Bilik Mesyuarat Utama') {
    const capacityByFloor: Record<number, number> = {
      8: 20,
      9: 24,
      10: 18,
      11: 30,
    };
    const facilityCodesByFloor: Record<number, string[]> = {
      8: ['PROJECTOR', 'WHITEBOARD', 'FLIPCHART', 'VC_MIC'],
      9: ['PROJECTOR', 'SMART_TV', 'WHITEBOARD', 'VC_MIC'],
      10: ['SMART_TV', 'WHITEBOARD', 'FLIPCHART'],
      11: ['PROJECTOR', 'SMART_TV', 'WHITEBOARD', 'FLIPCHART', 'VC_MIC'],
    };
    return {
      capacity: capacityByFloor[floor],
      facilityCodes: facilityCodesByFloor[floor],
    };
  }

  const capacityByFloor: Record<number, number> = { 8: 6, 9: 8, 10: 6, 11: 8 };
  const facilityCodesByFloor: Record<number, string[]> = {
    8: ['WHITEBOARD', 'FLIPCHART'],
    9: ['SMART_TV', 'WHITEBOARD'],
    10: ['WHITEBOARD', 'FLIPCHART', 'SMART_TV'],
    11: ['SMART_TV', 'WHITEBOARD', 'VC_MIC'],
  };
  return {
    capacity: capacityByFloor[floor],
    facilityCodes: facilityCodesByFloor[floor],
  };
}

function buildOfficeDateTime(dateStr: string, hour: number, minute = 0): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour - 8, minute, 0, 0));
}

async function main() {
  // 1. Seed Facilities
  const facilityMap = new Map<string, number>();
  for (const item of FACILITIES) {
    const record = await prisma.facility.upsert({
      where: { code: item.code },
      update: {},
      create: { code: item.code, name: item.name },
    });
    facilityMap.set(item.code, record.id);
  }

  // 2. Seed 8 Rooms across Floors 8-11
  const roomMap = new Map<string, number>();
  for (const floor of FLOORS) {
    for (const name of [
      'Bilik Mesyuarat Utama',
      'Bilik Perbincangan',
    ] as const) {
      const spec = getRoomSpec(floor, name);
      const room = await prisma.room.upsert({
        where: { floor_name: { floor, name } },
        update: {},
        create: { floor, name, capacity: spec.capacity, isActive: true },
      });

      for (const code of spec.facilityCodes) {
        const facilityId = facilityMap.get(code);
        if (facilityId === undefined) {
          throw new Error(`Facility not found in seed: ${code}`);
        }

        await prisma.roomFacility.upsert({
          where: { roomId_facilityId: { roomId: room.id, facilityId } },
          update: {},
          create: { roomId: room.id, facilityId, quantity: 1 },
        });
      }

      roomMap.set(`${floor}:${name}`, room.id);
    }
  }

  // 3. Seed Sample Bookings for Tomorrow
  const malaysiaTomorrow = new Date(
    Date.now() + 8 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000,
  );
  const dateStr = malaysiaTomorrow.toISOString().slice(0, 10);

  const bookingCount = await prisma.booking.count();
  if (bookingCount > 0) {
    console.log('Sample bookings skipped: existing bookings were preserved.');
    return;
  }
  await prisma.booking.createMany({
    data: [
      {
        roomId: roomMap.get('8:Bilik Mesyuarat Utama')!,
        bookedByName: 'Aiman Hakim',
        bookedByEmail: 'aiman.hakim@company.local',
        department: 'Operations',
        title: 'Weekly Operations Sync',
        attendeeCount: 14,
        startTime: buildOfficeDateTime(dateStr, 9, 0),
        endTime: buildOfficeDateTime(dateStr, 10, 30),
        status: BookingStatus.CONFIRMED,
        notes: 'Need projector and whiteboard ready.',
      },
      {
        roomId: roomMap.get('8:Bilik Mesyuarat Utama')!,
        bookedByName: 'Nurul Huda',
        bookedByEmail: 'nurul.huda@company.local',
        department: 'Finance',
        title: 'Q4 Budget Review',
        attendeeCount: 16,
        startTime: buildOfficeDateTime(dateStr, 14, 0),
        endTime: buildOfficeDateTime(dateStr, 16, 0),
        status: BookingStatus.CONFIRMED,
        notes: 'Bring flipchart stand.',
      },
      {
        roomId: roomMap.get('8:Bilik Perbincangan')!,
        bookedByName: 'Farid Izwan',
        bookedByEmail: 'farid.izwan@company.local',
        department: 'IT',
        title: 'API Architecture Discussion',
        attendeeCount: 5,
        startTime: buildOfficeDateTime(dateStr, 10, 0),
        endTime: buildOfficeDateTime(dateStr, 11, 30),
        status: BookingStatus.CONFIRMED,
      },
      {
        roomId: roomMap.get('9:Bilik Mesyuarat Utama')!,
        bookedByName: 'Siti Maisarah',
        bookedByEmail: 'siti.maisarah@company.local',
        department: 'HR',
        title: 'Onboarding Briefing',
        attendeeCount: 18,
        startTime: buildOfficeDateTime(dateStr, 8, 30),
        endTime: buildOfficeDateTime(dateStr, 10, 0),
        status: BookingStatus.CONFIRMED,
      },
      {
        roomId: roomMap.get('10:Bilik Perbincangan')!,
        bookedByName: 'Daniel Chong',
        bookedByEmail: 'daniel.chong@company.local',
        department: 'Product',
        title: 'Sprint Backlog Grooming',
        attendeeCount: 4,
        startTime: buildOfficeDateTime(dateStr, 11, 0),
        endTime: buildOfficeDateTime(dateStr, 12, 0),
        status: BookingStatus.CANCELLED,
        notes: 'Cancelled — moved to afternoon slot.',
      },
      {
        roomId: roomMap.get('11:Bilik Mesyuarat Utama')!,
        bookedByName: 'Rozita Karim',
        bookedByEmail: 'rozita.karim@company.local',
        department: 'Management',
        title: 'Departmental Alignment Briefing',
        attendeeCount: 25,
        startTime: buildOfficeDateTime(dateStr, 15, 0),
        endTime: buildOfficeDateTime(dateStr, 17, 0),
        status: BookingStatus.CONFIRMED,
      },
    ],
  });

  console.log(
    'Seed completed: 8 rooms (Floors 8-11) & sample bookings created.',
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
