import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import Swal from 'sweetalert2';
import { showToast } from '../../shared/utils/toast';
import { HeaderOwner } from '../Dashboards/header-owner/header-owner';
import { BillingService, OwnerBillItem, getRoomRateMonthDisplay, getUnpaidStatusLabel, getBillVisualStatus } from '../../services/api/billing/billing';
import { Constants } from '../../config/constants';

interface FloorBills {
  floor: number;
  bills: OwnerBillItem[];
}

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

@Component({
  selector: 'app-owner-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderOwner],
  templateUrl: './owner-billing.html',
  styleUrl: './owner-billing.scss',
})
export class OwnerBilling implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private billingService = inject(BillingService);
  private constants = inject(Constants);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  dormId: string | null = null;
  selectedMonth: string = '';
  selectedMonthPart: string = '';
  selectedYearPart: string = '';
  readonly allMonthOptions = THAI_MONTHS.map((label, i) => ({
    value: String(i + 1).padStart(2, '0'),
    label,
  }));
  readonly yearOptions: string[] = Array.from(
    { length: 5 },
    (_, i) => String(new Date().getFullYear() - i)
  );

  get monthOptions() {
    const now = new Date();
    const currentYear = String(now.getFullYear());
    if (this.selectedYearPart === currentYear) {
      const maxMonthIdx = now.getMonth() + 1;
      return this.allMonthOptions.filter(m => Number(m.value) <= maxMonthIdx);
    }
    return this.allMonthOptions;
  }
  statusFilter: string = 'all';
  searchQuery: string = '';

  bills: OwnerBillItem[] = [];
  floorGroups: FloorBills[] = [];
  selectedBill: OwnerBillItem | null = null;
  extraServices: { service_name: string; amount: number | null }[] = [];

  isLoading = true;
  isProcessing = false;

  constructor() {
    const now = new Date();
    this.selectedMonthPart = String(now.getMonth() + 1).padStart(2, '0');
    this.selectedYearPart = String(now.getFullYear());
    this.selectedMonth = `${this.selectedYearPart}-${this.selectedMonthPart}`;
  }

  ngOnInit(): void {
    this.route.parent?.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.dormId = params['dormId'] || null;
      if (this.dormId) {
        this.loadBills();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get selectedMonthLabel(): string {
    if (!this.selectedMonth) return '';
    const [year, monthStr] = this.selectedMonth.split('-');
    const idx = Number(monthStr) - 1;
    return `${THAI_MONTHS[idx] || monthStr}/${year}`;
  }

  loadBills(): void {
    if (!this.dormId) return;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.billingService.getBills(Number(this.dormId), this.selectedMonth).subscribe({
      next: (res) => {
        this.bills = res.data || [];
        this.applyFilters();
        if (this.selectedBill) {
          const updated = this.bills.find(b => b.room_id === this.selectedBill!.room_id);
          this.selectedBill = updated || null;
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load owner bills:', err);
        this.bills = [];
        this.floorGroups = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  applyFilters(): void {
    const q = this.searchQuery.trim().toLowerCase();
    const filtered = this.bills.filter(bill => {
      const matchStatus = this.statusFilter === 'all' || bill.status === this.statusFilter;
      const matchRoom = !q || String(bill.room_number || '').toLowerCase().includes(q)
        || String(bill.tenant_name || '').toLowerCase().includes(q);
      return matchStatus && matchRoom;
    });

    const map = new Map<number, OwnerBillItem[]>();
    for (const bill of filtered) {
      const floor = Number(bill.floor_number || 1);
      if (!map.has(floor)) map.set(floor, []);
      map.get(floor)!.push(bill);
    }

    this.floorGroups = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([floor, list]) => ({ floor, bills: list }));
  }

  onMonthChange(): void {
    const allowedMonths = this.monthOptions;
    if (!allowedMonths.some(m => m.value === this.selectedMonthPart)) {
      this.selectedMonthPart = allowedMonths[allowedMonths.length - 1]?.value || '01';
    }
    this.selectedMonth = `${this.selectedYearPart}-${this.selectedMonthPart}`;
    this.selectedBill = null;
    this.loadBills();
  }

  generateAllBills(): void {
    if (!this.dormId || !this.selectedMonth || this.draftCount === 0) return;

    const readyCount = this.draftCount;
    const noMeter = this.noMeterCount;
    const confirmText = noMeter > 0
      ? `ระบบจะสร้างและส่งบิล ${readyCount} ห้องที่จดมิเตอร์แล้ว (ข้าม ${noMeter} ห้องที่ยังไม่จดมิเตอร์)`
      : `ระบบจะสร้างและส่งบิลจากมิเตอร์น้ำ-ไฟที่จดไว้จำนวน ${readyCount} ห้อง`;

    Swal.fire({
      icon: 'question',
      title: `ส่งบิลเดือน ${this.selectedMonthLabel}?`,
      text: confirmText,
      showCancelButton: true,
      confirmButtonText: 'ยืนยันส่งบิล',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#0047ab',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.isProcessing = true;
      this.billingService.generateAllBills(Number(this.dormId), this.selectedMonth).subscribe({
        next: (res) => {
          this.isProcessing = false;
          const generated = res.data?.generated_count ?? 0;
          const skipped = res.data?.skipped_count ?? 0;
          Swal.fire({
            icon: 'success',
            title: 'ส่งบิลสำเร็จ',
            text: skipped > 0
              ? `ส่งบิลแล้ว ${generated} ห้อง (ข้าม ${skipped} ห้องที่ส่งบิลแล้ว)`
              : `ส่งบิลเรียบร้อยแล้ว ${generated} ห้อง`,
            confirmButtonText: 'ตกลง'
          });
          this.loadBills();
        },
        error: (err) => {
          this.isProcessing = false;
          const msg = err?.error?.message?.th || 'ไม่สามารถสร้างบิลได้';
          Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
          this.cdr.detectChanges();
        }
      });
    });
  }

  openBillDetail(bill: OwnerBillItem): void {
    this.selectedBill = bill;
    this.extraServices = (bill.services || []).map(s => ({
      service_name: s.service_name,
      amount: Number(s.amount || 0),
    }));
  }

  closeBillDetail(): void {
    this.selectedBill = null;
    this.extraServices = [];
  }

  addExtraService(): void {
    this.extraServices.push({ service_name: '', amount: null });
  }

  removeExtraService(index: number): void {
    this.extraServices.splice(index, 1);
  }

  regenerateSingleBill(): void {
    if (!this.dormId || !this.selectedBill) return;

    const servicesPayload: { service_name: string; amount: number }[] = [];
    for (const item of this.extraServices) {
      const name = item.service_name.trim();
      const amt = Number(item.amount ?? 0);
      if (!name && amt === 0) continue;
      if (!name || isNaN(amt) || amt < 0) {
        Swal.fire({
          icon: 'warning',
          title: 'ข้อมูลค่าบริการไม่ครบ',
          text: 'กรุณาระบุชื่อรายการและจำนวนเงินให้ถูกต้อง',
          confirmButtonText: 'ตกลง'
        });
        return;
      }
      if (amt > 0) {
        servicesPayload.push({ service_name: name, amount: amt });
      }
    }

    this.isProcessing = true;
    this.billingService.generateBill(Number(this.dormId), {
      room_id: this.selectedBill.room_id,
      month_year: this.selectedBill.month_year,
      services: servicesPayload,
    }).subscribe({
      next: () => {
        this.isProcessing = false;
        showToast('อัปเดตบิลสำเร็จ');
        this.loadBills();
      },
      error: (err) => {
        this.isProcessing = false;
        const msg = err?.error?.message?.th || 'ไม่สามารถอัปเดตบิลได้';
        Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
        this.cdr.detectChanges();
      }
    });
  }

  get draftCount(): number {
    return this.bills.filter(b => b.status === 'draft').length;
  }

  get noMeterCount(): number {
    return this.bills.filter(b => b.status === 'no_meter').length;
  }

  get meteredSendableCount(): number {
    return this.bills.filter(b => b.status === 'draft' || b.status === 'unpaid').length;
  }

  get hasAnyMeteredRoom(): boolean {
    return this.bills.some(b => b.status !== 'no_meter');
  }

  get displayedServices(): { service_name: string; amount: number }[] {
    if (!this.selectedBill) return [];
    if (this.selectedBill.status === 'draft' || this.selectedBill.status === 'unpaid') {
      return this.extraServices
        .filter(s => s.service_name.trim() && Number(s.amount ?? 0) > 0)
        .map(s => ({ service_name: s.service_name.trim(), amount: Number(s.amount ?? 0) }));
    }
    return (this.selectedBill.services || []).map(s => ({
      service_name: s.service_name,
      amount: Number(s.amount || 0),
    }));
  }

  get displayedTotal(): number {
    if (!this.selectedBill) return 0;
    if (this.selectedBill.status === 'draft' || this.selectedBill.status === 'unpaid') {
      const base =
        Number(this.selectedBill.room_rate || 0) +
        Number(this.selectedBill.water_cost || 0) +
        Number(this.selectedBill.electricity_cost || 0) +
        Number(this.selectedBill.furniture_fee || 0);
      const extra = this.displayedServices.reduce((sum, s) => sum + s.amount, 0);
      return base + extra;
    }
    return Number(this.selectedBill.total || 0);
  }

  goToMeterReading(): void {
    if (!this.dormId) return;
    this.selectedBill = null;
    this.router.navigate(['/owner/dormitory', this.dormId, 'meter-reading']);
  }

  changeBillStatus(status: 'paid' | 'unpaid'): void {
    if (!this.dormId || !this.selectedBill || !this.selectedBill.id) return;
    const billId = this.selectedBill.id;

    const isApprove = status === 'paid';
    const isRejectingSlip = !isApprove && this.selectedBill.status === 'pending';

    Swal.fire({
      icon: 'question',
      title: isApprove ? 'ยืนยันการชำระเงิน?' : (isRejectingSlip ? 'ปฏิเสธหลักฐานการชำระเงิน?' : 'ยกเลิกการชำระเงิน?'),
      text: isApprove
        ? `ยืนยันว่าห้อง ${this.selectedBill.room_number} ชำระเงินเรียบร้อยแล้ว`
        : `เปลี่ยนสถานะบิลห้อง ${this.selectedBill.room_number} กลับเป็นค้างชำระ`,
      ...(isRejectingSlip ? {
        input: 'text',
        inputPlaceholder: 'ระบุเหตุผลที่ปฏิเสธสลิป (ไม่บังคับ เช่น ยอดโอนไม่ครบ, สลิปไม่ชัด)',
      } : {}),
      showCancelButton: true,
      confirmButtonText: 'ยืนยัน',
      cancelButtonText: 'ปิด',
      confirmButtonColor: isApprove ? '#28a745' : '#e53935',
    }).then(result => {
      if (!result.isConfirmed || !this.selectedBill) return;
      const reason = isRejectingSlip && typeof result.value === 'string' ? result.value.trim() : undefined;
      this.isProcessing = true;
      this.billingService.updateBillStatus(Number(this.dormId), billId, status, reason).subscribe({
        next: () => {
          this.isProcessing = false;
          showToast('อัปเดตสถานะสำเร็จ');
          this.loadBills();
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

  getStatusLabel(status: string, bill?: OwnerBillItem | null): string {
    if (status === 'paid') return 'ชำระเงินแล้ว';
    if (status === 'pending') return 'รอตรวจสอบสลิป';
    if (status === 'unpaid') return bill ? getUnpaidStatusLabel(bill) : 'รอชำระเงิน';
    if (status === 'draft') return 'ฉบับร่าง (รอส่งบิล)';
    return 'ยังไม่จดมิเตอร์';
  }

  getStatusClass(bill: OwnerBillItem | null | undefined): string {
    if (!bill) return '';
    return getBillVisualStatus(bill);
  }

  formatAmount(val: number | string | undefined | null): string {
    return Number(val || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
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

  getRoomRateMonth(bill: OwnerBillItem): string {
    return getRoomRateMonthDisplay(bill.month_year, bill.billing_type);
  }

  getUtilityMonth(bill: OwnerBillItem): string {
    return getRoomRateMonthDisplay(bill.month_year, 'postpaid');
  }
}
