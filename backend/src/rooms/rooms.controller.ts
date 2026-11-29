import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { RoomFilterDto } from './dto/room-filter.dto.js';
import { RoomsService } from './rooms.service.js';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get() findAll(@Query() filters: RoomFilterDto) {
    return this.roomsService.findAll(filters);
  }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number) {
    return this.roomsService.findOne(id);
  }
}
