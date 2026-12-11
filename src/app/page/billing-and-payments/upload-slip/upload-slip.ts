import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { BillingService } from '../../../services/api/billing/billing';
import { Tenant } from '../../../services/api/tenant/tenant';
import { DisplayBill } from '../billing/billing';

@Component({
  selector: 'app-upload-slip',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './upload-slip.html',
  styleUrl: './upload-slip.scss',
})
export class UploadSlip implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private billingService = inject(BillingService);
  private tenantService = inject(Tenant);
  private cdr = inject(ChangeDetectorRef);

  bill: DisplayBill | null = null;
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  roomId: string | null = null;
  dormId: number | null = null;
  isSubmitting = false;
  private querySub: Subscription | null = null;

  constructor() {
    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras.state?.['bill']) {
      this.bill = navigation.extras.state['bill'];
    } else {
      this.bill = history.state?.bill || null;
    }
  }

  ngOnInit() {
    this.querySub = this.route.queryParams.subscribe(params => {
      this.roomId = params['room_id'] || null;
      this.dormId = params['dorm_id'] ? Number(params['dorm_id']) : (this.bill?.dormitoryId || null);

      if (!this.dormId) {
        this.tenantService.getMyDormitories().subscribe(res => {
          const dorms = (res.data || []).filter(d => d.join_status === 'approved');
          const matched = this.roomId
            ? dorms.find(d => String(d.room_id) === String(this.roomId))
            : dorms[0];
          if (matched) {
            this.dormId = matched.id;
          }
        });
      }
    });
  }

  ngOnDestroy() {
    this.querySub?.unsubscribe();
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxBytes = 5 * 1024 * 1024;
    if (!allowedTypes.includes(file.type)) {
      Swal.fire({
        icon: 'warning',
        title: 'ไฟล์ไม่ถูกต้อง',
        text: 'กรุณาเลือกไฟล์รูปภาพ PNG, JPG หรือ WEBP เท่านั้น',
        confirmButtonText: 'ตกลง'
      });
      return;
    }
    if (file.size > maxBytes) {
      Swal.fire({
        icon: 'warning',
        title: 'ไฟล์มีขนาดใหญ่เกินไป',
        text: 'กรุณาเลือกไฟล์รูปภาพขนาดไม่เกิน 5 MB',
        confirmButtonText: 'ตกลง'
      });
      return;
    }

    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview = typeof reader.result === 'string' ? reader.result : null;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
  }

  triggerFileInput() {
    const fileInput = document.getElementById('fileInput') as HTMLElement | null;
    fileInput?.click();
  }

  confirmUpload() {
    if (!this.imagePreview) {
      Swal.fire({
        icon: 'warning',
        title: 'กรุณาแนบสลิป',
        text: 'กรุณาเลือกรูปภาพหลักฐานการโอนเงินก่อนกดยืนยัน',
        confirmButtonText: 'ตกลง'
      });
      return;
    }

    if (!this.bill?.id || !this.dormId) {
      Swal.fire({
        icon: 'error',
        title: 'ไม่พบข้อมูลบิล',
        text: 'กรุณาเลือกบิลจากหน้ารายการบิลใหม่อีกครั้ง',
        confirmButtonText: 'ตกลง'
      }).then(() => this.close());
      return;
    }

    this.isSubmitting = true;
    this.billingService.uploadPaymentProof(this.dormId, this.bill.id, this.imagePreview).subscribe({
      next: () => {
        this.isSubmitting = false;
        Swal.fire({
          icon: 'success',
          title: 'ส่งหลักฐานสำเร็จ',
          text: 'ระบบได้รับสลิปการโอนเงินแล้ว กรุณารอเจ้าของหอตรวจสอบ',
          confirmButtonText: 'ตกลง'
        }).then(() => this.close());
      },
      error: (err) => {
        this.isSubmitting = false;
        console.error('Upload payment proof failed:', err);
        const msg = err?.error?.message?.th || 'ไม่สามารถอัปโหลดหลักฐานการโอนเงินได้';
        Swal.fire({
          icon: 'error',
          title: 'เกิดข้อผิดพลาด',
          text: msg,
          confirmButtonText: 'ตกลง'
        });
        this.cdr.detectChanges();
      }
    });
  }

  close() {
    this.router.navigate(['/tenant/billing'], {
      queryParams: { room_id: this.roomId }
    });
  }

  goBack() {
    this.router.navigate(['/tenant/overdue'], {
      state: { bill: this.bill },
      queryParams: { room_id: this.roomId, dorm_id: this.dormId }
    });
  }
}
