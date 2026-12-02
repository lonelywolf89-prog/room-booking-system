import { Controller, Get, Header, Param, ParseIntPipe, Query } from '@nestjs/common';
import { AvailabilityFilterDto } from './dto/availability-filter.dto.js';
import { RoomFilterDto } from './dto/room-filter.dto.js';
import { RoomsService } from './rooms.service.js';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get() findAll(@Query() filters: RoomFilterDto) {
    return this.roomsService.findAll(filters);
  }
  @Get('availability/today')
  @Header('Cache-Control', 'no-store')
  availability(@Query() filters: AvailabilityFilterDto) {
    return this.roomsService.todayAvailability(filters.floor);
  }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number) {
    return this.roomsService.findOne(id);
  }
}
