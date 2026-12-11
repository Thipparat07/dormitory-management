import { Injectable, inject } from '@angular/core';
import { Constants } from '../../../config/constants';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, tap } from 'rxjs';


@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private constants = inject(Constants);
  private http = inject(HttpClient);
  private currentUserSubject = new BehaviorSubject<any>(null);

  get currentUser() {
    return this.currentUserSubject.value;
  }

  login(email: string, password: string) {
    return this.http.post(
      this.constants.API_ENDPOINT + '/api/auth/login',
      { email, password }
    );
  }

  register(email: string, phone: string, password: string, first_name: string, last_name: string) {
    return this.http.post(
      this.constants.API_ENDPOINT + '/api/auth/register',
      { email, phone, password, first_name, last_name }
    );
  }

  logout() {
    this.currentUserSubject.next(null);
    return this.http.post(
      this.constants.API_ENDPOINT + '/api/auth/logout',
      {}
    );
  }

  loginWithGoogle() {
    window.location.href = this.constants.API_ENDPOINT + '/api/auth/google';
  }

  checkAuthStatus() {
    return this.http.get(
      this.constants.API_ENDPOINT + '/api/auth/me'
    ).pipe(
      tap((res: any) => {
        if (res?.data?.user) {
          this.currentUserSubject.next(res.data.user);
        }
      })
    );
  }

  completeGoogleRegister(token: string, phone: string) {
    return this.http.post(
      this.constants.API_ENDPOINT + '/api/auth/google/complete-register',
      { token, phone }
    );
  }
}