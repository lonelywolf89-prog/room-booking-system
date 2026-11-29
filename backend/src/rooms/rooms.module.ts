import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RoomsController } from './rooms.controller.js';

@Module({
  imports: [PrismaModule],
  providers: [RoomsService],
  controllers: [RoomsController]
})
export class RoomsModule {}
