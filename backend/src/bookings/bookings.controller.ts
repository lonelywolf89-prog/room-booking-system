import {
  Controller,
  Get,
  Query,
  Body,
  Post,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { BookingFilterDto } from './dto/booking-filter.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';
import { BookingsService } from './bookings.service.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get() findAll(@Query() filters: BookingFilterDto) {
    return this.bookingsService.findAll(filters);
  }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.findOne(id);
  }

  @Post() create(@Body() booking: CreateBookingDto) {
    return this.bookingsService.create(booking);
  }

  @Patch(':id/cancel') cancel(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.cancel(id);
  }
  @Patch(':id') update(
    @Param('id', ParseIntPipe) id: number,
    @Body() booking: UpdateBookingDto,
  ) {
    return this.bookingsService.update(id, booking);
  }
}
