import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common'; 
import { Router, RouterModule } from '@angular/router'; 
import { Tenant, Dormitory } from '../../../services/api/tenant/tenant';
import { Header } from '../header/header';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-tenant-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, Header],
  templateUrl: './tenant-dashboard.html',
  styleUrl: './tenant-dashboard.scss',
})
export class TenantDashboard implements OnInit {
  dormitories: Dormitory[] = []; // Full list
  activeDormitories: Dormitory[] = []; // approved, pending
  pastDormitories: Dormitory[] = []; // moved_out, rejected
  isLoading = true;

  private router = inject(Router);
  private tenantService = inject(Tenant);
  private cdr = inject(ChangeDetectorRef);

  constructor() { }

  ngOnInit(): void {
    this.fetchDormitories();
  }

  fetchDormitories() {
    if (this.tenantService.cachedDormitories !== null) {
      this.applyDormitories(this.tenantService.cachedDormitories);
      this.isLoading = false;
    } else {
      this.isLoading = true;
      this.cdr.detectChanges();
    }

    this.tenantService.getMyDormitories().subscribe({
      next: (res) => {
        this.applyDormitories(res.data ?? []);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to fetch dormitories', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private applyDormitories(data: Dormitory[]) {
    if (data.length > 0) {
      this.dormitories = data;
      this.activeDormitories = this.dormitories.filter(d =>
        d.join_status === 'approved' || d.join_status === 'pending'
      );
      this.pastDormitories = this.dormitories.filter(d =>
        d.join_status === 'moved_out' || d.join_status === 'rejected'
      );
    } else {
      this.dormitories = [];
      this.activeDormitories = [];
      this.pastDormitories = [];
    }
  }

  onDormClick(dorm: any) {
    if (dorm.join_status === 'pending') {
      Swal.fire({
        icon: 'warning',
        title: 'รอยืนยัน',
        text: 'กรุณารอการยืนยันจากเจ้าของหอพักก่อนเข้าดูข้อมูล',
        confirmButtonColor: '#f13d2f',
        confirmButtonText: 'ตกลง'
      });
      return;
    }
    this.router.navigate(['/dorm-info'], { queryParams: { room_id: dorm.room_id } });
  }

  goToBilling(event: Event, dorm: any) {
    event.stopPropagation();
    if (dorm.join_status === 'pending') {
      this.onDormClick(dorm);
      return;
    }
    this.router.navigate(['/tenant/billing'], { queryParams: { room_id: dorm.room_id } });
  }

  goToMaintenance(event: Event, dorm: any) {
    event.stopPropagation();
    if (dorm.join_status === 'pending') {
      this.onDormClick(dorm);
      return;
    }
    this.router.navigate(['/maintenance-report'], { queryParams: { room_id: dorm.room_id } });
  }

  goToAddDormitory() {
    this.router.navigate(['/tenant/join']);
  }

  cancelPendingRequest(event: Event, dorm: Dormitory) {
    event.stopPropagation();
    if (!dorm.tenant_id) return;

    Swal.fire({
      icon: 'warning',
      title: 'ยกเลิกคำขอเข้าพัก?',
      text: `คุณต้องการยกเลิกคำขอเข้าพักที่ ${dorm.name} (ห้อง ${dorm.room_number}) ใช่หรือไม่?`,
      showCancelButton: true,
      confirmButtonColor: '#e53935',
      cancelButtonColor: '#666',
      confirmButtonText: 'ยืนยันยกเลิก',
      cancelButtonText: 'ไม่ยกเลิก',
      reverseButtons: true
    }).then((result) => {
      if (result.isConfirmed) {
        this.tenantService.cancelMyJoinRequest(dorm.tenant_id!).subscribe({
          next: () => {
            Swal.fire({
              icon: 'success',
              title: 'ยกเลิกคำขอสำเร็จ',
              timer: 1500,
              showConfirmButton: false
            });
            this.tenantService.getMyDormitories().subscribe(res => {
              this.applyDormitories(res?.data ?? []);
              this.cdr.detectChanges();
            });
          },
          error: (err) => {
            const msg = err?.error?.message?.th || 'ไม่สามารถยกเลิกคำขอได้';
            Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg });
          }
        });
      }
    });
  }
}
