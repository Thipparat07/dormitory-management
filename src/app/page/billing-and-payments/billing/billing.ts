import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { Header } from '../../Dashboards/header/header';
import { Tenant } from '../../../services/api/tenant/tenant';
import { BillingService, BillItem, getRoomRateMonthDisplay, getUnpaidStatusLabel, getBillVisualStatus } from '../../../services/api/billing/billing';

export interface DisplayBill {
  id: number;
  dormitoryId: number;
  title: string;
  status: 'unpaid' | 'pending' | 'paid';
  visualStatus: string;
  statusText: string;
  items: { name: string; amount: string }[];
  total: string;
  billGenerationDay: number;
  raw: BillItem;
}

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

export function formatBillForDisplay(bill: BillItem, dormitoryId: number): DisplayBill {
  const [year, monthStr] = (bill.month_year || '').split('-');
  const monthIdx = Number(monthStr) - 1;
  const monthName = THAI_MONTHS[monthIdx] || monthStr;
  const title = `บิลค่าเช่า เดือน ${monthName}/${year}`;

  const statusMap: Record<string, string> = {
    pending: 'รอตรวจสอบการชำระเงิน',
    unpaid: getUnpaidStatusLabel(bill),
    paid: 'ชำระเงินแล้ว',
  };

  const fmt = (v: number | string | undefined) =>
    Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

  const roomLabel = bill.room_number ? ` ${bill.room_number}` : '';
  const roomRateMonth = getRoomRateMonthDisplay(bill.month_year, bill.billing_type);
  const billMonthDisplay = `${Number(monthStr)}/${year}`;

  const waterMeterText =
    bill.water_previous !== null && bill.water_previous !== undefined &&
    bill.water_current !== null && bill.water_current !== undefined
      ? ` (${fmt(bill.water_previous)} - ${fmt(bill.water_current)} = ${fmt(bill.water_unit)} ยูนิต)`
      : ` (${fmt(bill.water_unit)} ยูนิต)`;

  const elecMeterText =
    bill.electricity_previous !== null && bill.electricity_previous !== undefined &&
    bill.electricity_current !== null && bill.electricity_current !== undefined
      ? ` (${fmt(bill.electricity_previous)} - ${fmt(bill.electricity_current)} = ${fmt(bill.electricity_unit)} ยูนิต)`
      : ` (${fmt(bill.electricity_unit)} ยูนิต)`;

  const items: { name: string; amount: string }[] = [
    { name: `ค่าเช่าห้อง (Room rate)${roomLabel} เดือน ${roomRateMonth}`, amount: fmt(bill.room_rate) },
    { name: `ค่าน้ำ (Water rate) เดือน ${billMonthDisplay}${waterMeterText}`, amount: fmt(bill.water_cost) },
    { name: `ค่าไฟฟ้า (Electrical rate) เดือน ${billMonthDisplay}${elecMeterText}`, amount: fmt(bill.electricity_cost) },
  ];

  if (Number(bill.furniture_fee) > 0) {
    items.push({ name: 'ค่าเฟอร์นิเจอร์ (Furniture fee)', amount: fmt(bill.furniture_fee) });
  }

  if (bill.services && bill.services.length > 0) {
    for (const srv of bill.services) {
      items.push({ name: srv.service_name, amount: fmt(srv.amount) });
    }
  }

  return {
    id: bill.id,
    dormitoryId,
    title,
    status: bill.status,
    visualStatus: getBillVisualStatus(bill) === 'unpaid' ? 'overdue' : getBillVisualStatus(bill),
    statusText: statusMap[bill.status] || bill.status,
    items,
    total: fmt(bill.total),
    billGenerationDay: Number(bill.bill_due_date || bill.bill_generation_day) || 5,
    raw: bill,
  };
}

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [CommonModule, Header, RouterModule],
  templateUrl: './billing.html',
  styleUrl: './billing.scss',
})
export class Billing implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tenantService = inject(Tenant);
  private billingService = inject(BillingService);
  private cdr = inject(ChangeDetectorRef);

  roomId: number | string | null = null;
  dormitoryId: number | null = null;
  bills: DisplayBill[] = [];
  isLoading = true;
  errorMessage = '';

  ngOnInit() {
    this.route.queryParams.pipe(
      switchMap(params => {
        this.roomId = params['room_id'] || null;
        this.isLoading = true;
        this.errorMessage = '';
        return this.tenantService.getMyDormitories();
      }),
      switchMap(res => {
        const dorms = (res.data || []).filter(d => d.join_status === 'approved');
        const matched = this.roomId
          ? dorms.find(d => String(d.room_id) === String(this.roomId))
          : dorms[0];

        if (!matched) {
          this.dormitoryId = null;
          return of(null);
        }

        this.dormitoryId = matched.id;
        if (!this.roomId && matched.room_id) {
          this.roomId = matched.room_id;
        }
        return this.billingService.getMyBills(matched.id, Number(matched.room_id) || undefined);
      })
    ).subscribe({
      next: (res) => {
        if (res && res.data && this.dormitoryId) {
          this.bills = res.data.map(b => formatBillForDisplay(b, this.dormitoryId!));
        } else {
          this.bills = [];
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to fetch bills:', err);
        this.errorMessage = 'ไม่สามารถโหลดข้อมูลบิลค่าเช่าได้';
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  selectBill(bill: DisplayBill) {
    this.router.navigate(['/tenant/invoice', bill.id], {
      state: { bill },
      queryParams: { room_id: this.roomId, dorm_id: this.dormitoryId }
    });
  }
}
