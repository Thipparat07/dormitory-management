import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import Swal from 'sweetalert2';
import { showToast } from '../../shared/utils/toast';
import { HeaderOwner } from '../Dashboards/header-owner/header-owner';
import { BillingService, BillItem, getRoomRateMonthDisplay, getUnpaidStatusLabel, getBillVisualStatus } from '../../services/api/billing/billing';
import { Constants } from '../../config/constants';

interface UnpaidRoomGroup {
  room_id: number;
  room_number: string;
  bills: BillItem[];
  totalUnpaid: number;
  pendingCount: number;
  expanded: boolean;
}

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

@Component({
  selector: 'app-owner-pay-bill',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderOwner],
  templateUrl: './owner-pay-bill.html',
  styleUrl: './owner-pay-bill.scss',
})
export class OwnerPayBill implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private billingService = inject(BillingService);
  private constants = inject(Constants);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  dormId: string | null = null;
  searchQuery: string = '';
  allUnpaidBills: BillItem[] = [];
  roomGroups: UnpaidRoomGroup[] = [];
  expandedBillIds = new Set<number>();
  receivedAmountMap: Record<number, number> = {};

  isLoading = true;
  isProcessing = false;

  ngOnInit(): void {
    this.route.parent?.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.dormId = params['dormId'] || null;
      if (this.dormId) {
        this.loadUnpaidBills();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadUnpaidBills(): void {
    if (!this.dormId) return;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.billingService.getBills(Number(this.dormId)).subscribe({
      next: (res) => {
        this.allUnpaidBills = (res.data || []).filter(
          (b): b is BillItem => b.id !== null && (b.status === 'unpaid' || b.status === 'pending')
        );
        this.buildRoomGroups();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load unpaid bills:', err);
        this.allUnpaidBills = [];
        this.roomGroups = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  buildRoomGroups(): void {
    const q = this.searchQuery.trim().toLowerCase();
    const filtered = this.allUnpaidBills.filter(b =>
      !q || String(b.room_number || '').toLowerCase().includes(q)
    );

    const expandedIds = new Set(this.roomGroups.filter(g => g.expanded).map(g => g.room_id));
    const map = new Map<number, UnpaidRoomGroup>();

    for (const bill of filtered) {
      if (!map.has(bill.room_id)) {
        map.set(bill.room_id, {
          room_id: bill.room_id,
          room_number: bill.room_number || String(bill.room_id),
          bills: [],
          totalUnpaid: 0,
          pendingCount: 0,
          expanded: expandedIds.has(bill.room_id),
        });
      }
      const group = map.get(bill.room_id)!;
      group.bills.push(bill);
      group.totalUnpaid += Number(bill.total || 0);
      if (bill.status === 'pending') {
        group.pendingCount += 1;
      }
      if (this.receivedAmountMap[bill.id] === undefined) {
        this.receivedAmountMap[bill.id] = 0;
      }
    }

    this.roomGroups = Array.from(map.values()).sort((a, b) =>
      a.room_number.localeCompare(b.room_number, undefined, { numeric: true })
    );
  }

  toggleExpand(group: UnpaidRoomGroup): void {
    group.expanded = !group.expanded;
  }

  toggleBillDetail(billId: number): void {
    if (this.expandedBillIds.has(billId)) {
      this.expandedBillIds.delete(billId);
    } else {
      this.expandedBillIds.add(billId);
    }
  }

  isBillExpanded(billId: number): boolean {
    return this.expandedBillIds.has(billId);
  }

  getMonthLabel(monthYear: string): string {
    const [year, monthStr] = (monthYear || '').split('-');
    const idx = Number(monthStr) - 1;
    return `${THAI_MONTHS[idx] || monthStr}/${year}`;
  }

  getChange(bill: BillItem): number {
    const received = Number(this.receivedAmountMap[bill.id] || 0);
    const total = Number(bill.total || 0);
    return received > total ? received - total : 0;
  }

  payBill(bill: BillItem): void {
    if (!this.dormId) return;
    const received = Number(this.receivedAmountMap[bill.id] || 0);
    const total = Number(bill.total || 0);

    if (received > 0 && received < total) {
      Swal.fire({
        icon: 'warning',
        title: 'ยอดรับเงินไม่ครบ',
        text: `ยอดค้างชำระคือ ${this.formatAmount(total)} บาท`,
        confirmButtonText: 'ตกลง'
      });
      return;
    }

    Swal.fire({
      icon: 'question',
      title: `ยืนยันรับชำระเงินห้อง ${bill.room_number}?`,
      text: `เดือน ${this.getMonthLabel(bill.month_year)} จำนวน ${this.formatAmount(total)} บาท`,
      showCancelButton: true,
      confirmButtonText: 'จ่ายค่าห้อง',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#28a745'
    }).then(result => {
      if (!result.isConfirmed) return;
      this.isProcessing = true;
      this.billingService.updateBillStatus(Number(this.dormId), bill.id, 'paid').subscribe({
        next: () => {
          this.isProcessing = false;
          Swal.fire({
            icon: 'success',
            title: 'บันทึกการชำระเงินสำเร็จ',
            timer: 1500,
            showConfirmButton: false
          });
          this.loadUnpaidBills();
        },
        error: (err) => {
          this.isProcessing = false;
          const msg = err?.error?.message?.th || 'ไม่สามารถบันทึกการชำระเงินได้';
          Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
          this.cdr.detectChanges();
        }
      });
    });
  }

  verifySlip(bill: BillItem, status: 'paid' | 'unpaid'): void {
    if (!this.dormId) return;
    const isApprove = status === 'paid';
    Swal.fire({
      icon: 'question',
      title: isApprove ? `ยืนยันการชำระเงินห้อง ${bill.room_number}?` : `ปฏิเสธสลิปห้อง ${bill.room_number}?`,
      text: isApprove
        ? `เดือน ${this.getMonthLabel(bill.month_year)} จำนวน ${this.formatAmount(bill.total)} บาท`
        : `เปลี่ยนสถานะบิลเดือน ${this.getMonthLabel(bill.month_year)} กลับเป็นค้างชำระ`,
      ...(!isApprove ? {
        input: 'text',
        inputPlaceholder: 'ระบุเหตุผลที่ปฏิเสธสลิป (ไม่บังคับ เช่น ยอดโอนไม่ครบ, สลิปไม่ชัด)',
      } : {}),
      showCancelButton: true,
      confirmButtonText: isApprove ? 'ยืนยันการชำระเงิน' : 'ปฏิเสธสลิป',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: isApprove ? '#28a745' : '#e53935'
    }).then(result => {
      if (!result.isConfirmed) return;
      const reason = !isApprove && typeof result.value === 'string' ? result.value.trim() : undefined;
      this.isProcessing = true;
      this.billingService.updateBillStatus(Number(this.dormId), bill.id, status, reason).subscribe({
        next: () => {
          this.isProcessing = false;
          showToast(isApprove ? 'ยืนยันการชำระเงินสำเร็จ' : 'ปฏิเสธสลิปเรียบร้อย');
          this.loadUnpaidBills();
        },
        error: (err) => {
          this.isProcessing = false;
          const msg = err?.error?.message?.th || 'ไม่สามารถอัปเดตสถานะบิลได้';
          Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
          this.cdr.detectChanges();
        }
      });
    });
  }

  getSlipImageUrl(img: string | null | undefined): string {
    if (!img) return '';
    if (img.startsWith('http://') || img.startsWith('https://') || img.startsWith('data:')) {
      return img;
    }
    const normalized = img.startsWith('/') ? img : `/${img}`;
    return `${this.constants.API_ENDPOINT}${normalized}`;
  }

  openSlipPreview(img: string | null | undefined): void {
    const url = this.getSlipImageUrl(img);
    if (!url) return;
    Swal.fire({
      imageUrl: url,
      imageAlt: 'หลักฐานการโอน',
      showConfirmButton: false,
      showCloseButton: true,
      width: 'auto',
    });
  }

  formatAmount(val: number | string | undefined | null): string {
    return Number(val || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  getRoomRateMonth(bill: BillItem): string {
    return getRoomRateMonthDisplay(bill.month_year, bill.billing_type);
  }

  getUtilityMonth(bill: BillItem): string {
    return getRoomRateMonthDisplay(bill.month_year, 'postpaid');
  }

  getBillStatusLabel(bill: BillItem): string {
    if (bill.status === 'pending') return 'รอตรวจสอบสลิป';
    if (bill.status === 'paid') return 'ชำระเงินแล้ว';
    return getUnpaidStatusLabel(bill);
  }

  getBillStatusClass(bill: BillItem): string {
    return getBillVisualStatus(bill);
  }
}
