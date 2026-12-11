import { ChangeDetectorRef, Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription, switchMap } from 'rxjs';
import Swal from 'sweetalert2';
import { showToast } from '../../../shared/utils/toast';
import { Tenant } from '../../../services/api/tenant/tenant';
import { BillingService } from '../../../services/api/billing/billing';
import { getBankLogoPath } from '../../../services/api/bank/bank';
import { DisplayBill } from '../billing/billing';

export interface BankAccountInfo {
  bank_name: string;
  account_number: string;
  account_name: string;
}

@Component({
  selector: 'app-overdue-payment',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './overdue-payment.html',
  styleUrl: './overdue-payment.scss',
})
export class OverduePayment implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tenantService = inject(Tenant);
  private billingService = inject(BillingService);
  private cdr = inject(ChangeDetectorRef);

  bill: DisplayBill | null = null;
  roomId: string | null = null;
  dormId: number | null = null;
  bankAccounts: BankAccountInfo[] = [];
  isLoading = true;
  isSubmitting = false;
  imagePreview: string | null = null;
  previewLightboxUrl: string | null = null;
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
    this.querySub = this.route.queryParams.pipe(
      switchMap(params => {
        this.roomId = params['room_id'] || null;
        this.dormId = params['dorm_id'] ? Number(params['dorm_id']) : (this.bill?.dormitoryId || null);
        this.isLoading = true;
        return this.tenantService.getMyDormitory(this.roomId ? Number(this.roomId) : undefined);
      })
    ).subscribe({
      next: (res) => {
        this.bankAccounts = res.data?.bank_accounts || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to fetch dormitory bank accounts:', err);
        this.bankAccounts = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnDestroy() {
    this.querySub?.unsubscribe();
  }

  close() {
    this.router.navigate(['/tenant/billing'], {
      queryParams: { room_id: this.roomId }
    });
  }

  copyAccountNumber(accountNumber: string) {
    if (!accountNumber || !navigator.clipboard) return;
    navigator.clipboard.writeText(accountNumber).then(() => {
      showToast(`คัดลอกเลขบัญชี ${accountNumber} แล้ว`);
    });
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

    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview = typeof reader.result === 'string' ? reader.result : null;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
  }

  removeSlipPreview() {
    this.imagePreview = null;
  }

  openSlipLightbox() {
    if (this.imagePreview) {
      this.previewLightboxUrl = this.imagePreview;
    }
  }

  closeSlipLightbox() {
    this.previewLightboxUrl = null;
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

  getBankLogo(bankName?: string | null): string {
    return getBankLogoPath(bankName);
  }
}
