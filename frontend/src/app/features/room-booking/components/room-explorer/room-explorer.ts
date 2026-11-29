import { Component, inject, signal, type OnDestroy, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Room } from '../../models/room';
import { RoomApi } from '../../services/room-api';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-room-explorer',
  imports: [FormsModule, RouterLink],
  templateUrl: './room-explorer.html',
  styleUrl: './room-explorer.css',
})
export class RoomExplorer implements OnInit, OnDestroy {
  private readonly roomApi = inject(RoomApi);
  private request?: Subscription;

  protected readonly rooms = signal<Room[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected floor: number | null = null;
  protected minCapacity: number | null = null;

  ngOnInit(): void {
    this.loadRooms();
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
  }

  protected loadRooms(): void {
    this.request?.unsubscribe();
    this.error.set('');

    if (
      this.minCapacity !== null &&
      (!Number.isInteger(this.minCapacity) || this.minCapacity < 1)
    ) {
      this.loading.set(false);
      this.error.set('Kapasiti minimum mesti nombor bulat sekurang-kurangnya 1.');
      return;
    }

    this.loading.set(true);
    this.request = this.roomApi
      .getRooms(this.floor ?? undefined, this.minCapacity ?? undefined)
      .subscribe({
        next: (rooms) => {
          this.rooms.set(rooms);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          console.error('Gagal mendapatkan bilik:', error);
          this.rooms.set([]);
          this.loading.set(false);
          this.error.set('Tidak dapat memuatkan bilik. Pastikan backend sedang berjalan.');
        },
      });
  }
}
