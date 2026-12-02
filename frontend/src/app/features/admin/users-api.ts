import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SignedInUser } from '../auth/auth-api';

export interface ManagedUser extends SignedInUser {
  isActive: boolean;
  createdAt: string;
}

export interface CreateUser {
  username: string;
  name: string;
  email: string;
  temporaryPassword: string;
}

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3000/users';

  getUsers() {
    return this.http.get<ManagedUser[]>(this.url, { withCredentials: true });
  }

  createUser(input: CreateUser) {
    return this.http.post<ManagedUser>(this.url, input, { withCredentials: true });
  }

  setActive(id: number, isActive: boolean) {
    return this.http.patch<ManagedUser>(`${this.url}/${id}/status`, { isActive }, { withCredentials: true });
  }
}
