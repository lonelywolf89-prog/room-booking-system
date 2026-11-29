import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { RoomApi } from '../../services/room-api';
import { RoomExplorer } from './room-explorer';
import { provideRouter } from '@angular/router';

describe('RoomExplorer', () => {
  it('displays rooms returned by the API', async () => {
    const getRooms = vi
      .fn()
      .mockReturnValue(
        of([
          { id: 1, floor: 8, name: 'Bilik Contoh', capacity: 20, isActive: true, facilities: [] },
        ]),
      );
    await TestBed.configureTestingModule({
      imports: [RoomExplorer],
      providers: [provideRouter([]), { provide: RoomApi, useValue: { getRooms } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(RoomExplorer);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Bilik Contoh');
  });

  it('shows an error when the API fails', async () => {
    const getRooms = vi.fn().mockReturnValue(throwError(() => new Error('API unavailable')));
    await TestBed.configureTestingModule({
      imports: [RoomExplorer],
      providers: [{ provide: RoomApi, useValue: { getRooms } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(RoomExplorer);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Tidak dapat memuatkan bilik');
  });
});
