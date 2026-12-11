import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { AuthService } from '../../../services/api/login/auth-service';

@Component({
  selector: 'app-complete-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './complete-profile.html',
  styleUrl: './complete-profile.scss',
})
export class CompleteProfile implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  token: string | null = null;
  phone = '';
  isSubmitted = false;
  isLoading = signal(false);

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.token = params['token'] || null;
      if (!this.token) {
        Swal.fire({
          icon: 'error',
          title: 'ไม่พบข้อมูลอ้างอิง',
          text: 'ข้อมูลการยืนยันไม่ถูกต้อง กรุณาล็อกอินใหม่อีกครั้ง',
          confirmButtonText: 'ตกลง',
        }).then(() => {
          this.router.navigate(['/auth/login']);
        });
      }
    });
  }

  isPhoneInvalid(): boolean {
    if (!this.isSubmitted) return false;
    const trimmed = this.phone.trim();
    return !trimmed || !/^[0-9]{9,10}$/.test(trimmed);
  }

  onSubmit(): void {
    this.isSubmitted = true;
    if (!this.token) return;

    const trimmedPhone = this.phone.trim();
    if (!/^[0-9]{9,10}$/.test(trimmedPhone)) {
      return;
    }

    this.isLoading.set(true);
    this.authService
      .completeGoogleRegister(this.token, trimmedPhone)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => {
          Swal.fire({
            icon: 'success',
            title: 'สมัครสมาชิกสำเร็จ',
            showConfirmButton: false,
            timer: 1500,
          });
          localStorage.setItem('isLoggedIn', 'true');
          this.router.navigate(['/tenant/dashboard']);
        },
        error: (err) => {
          console.error('Complete registration failed:', err);
          const msg =
            err.error?.message?.th ||
            (typeof err.error?.message === 'string' ? err.error.message : null) ||
            'ไม่สามารถบันทึกข้อมูลได้';

          Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: msg,
            confirmButtonText: 'ตกลง',
          }).then(() => {
            if (err.status === 400) {
              this.router.navigate(['/auth/login']);
            }
          });
        },
      });
  }

  onCancel(): void {
    this.router.navigate(['/auth/login']);
  }
}
