import {
  Controller,
  Get,
  Query,
  Body,
  Post,
  Param,
  ParseIntPipe,
  Patch,
  UseGuards,
  Req,
} from '@nestjs/common';
import { BookingFilterDto } from './dto/booking-filter.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';
import { BookingsService } from './bookings.service.js';
import { BrowserOriginGuard, PasswordChangedGuard, SessionGuard, type AuthenticatedRequest } from '../auth/auth.guards.js';

@Controller('bookings')
@UseGuards(SessionGuard, PasswordChangedGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get() findAll(@Query() filters: BookingFilterDto, @Req() request: AuthenticatedRequest) {
    return this.bookingsService.findAll(filters, request.user);
  }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.bookingsService.findOne(id, request.user);
  }

  @Post()
  @UseGuards(BrowserOriginGuard)
  create(@Body() booking: CreateBookingDto, @Req() request: AuthenticatedRequest) {
    return this.bookingsService.create(booking, request.user);
  }

  @Patch(':id/cancel')
  @UseGuards(BrowserOriginGuard)
  cancel(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.bookingsService.cancel(id, request.user);
  }
  @Patch(':id')
  @UseGuards(BrowserOriginGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() booking: UpdateBookingDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.bookingsService.update(id, booking, request.user);
  }
}
