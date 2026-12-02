import { Body, Controller, Get, Header, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AdminGuard, BrowserOriginGuard, SessionGuard, type AuthenticatedRequest } from '../auth/auth.guards.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UserStatusDto } from './dto/user-status.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(SessionGuard, AdminGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  findAll() {
    return this.users.findAll();
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @UseGuards(BrowserOriginGuard)
  create(@Body() input: CreateUserDto) {
    return this.users.create(input);
  }

  @Patch(':id/status')
  @Header('Cache-Control', 'no-store')
  @UseGuards(BrowserOriginGuard)
  setActive(@Param('id', ParseIntPipe) id: number, @Body() input: UserStatusDto, @Req() request: AuthenticatedRequest) {
    return this.users.setActive(id, input.isActive, request.user.id);
  }
}
