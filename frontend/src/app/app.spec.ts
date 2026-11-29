import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { of } from 'rxjs';
import { RoomApi } from './features/room-booking/services/room-api';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        { provide: RoomApi, useValue: { getRooms: () => of([]) } },
      ],
    }).compileComponents();
  });

  it('displays the application heading', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toContain('Sistem Tempahan Bilik');
  });
});
