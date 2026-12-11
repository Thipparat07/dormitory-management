import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { Header } from '../Dashboards/header/header';
import { Tenant } from '../../services/api/tenant/tenant';
import { BillingService } from '../../services/api/billing/billing';

export interface CompareRow {
  monthYear: string;
  label: string;
  total: number;
  waterUnit: number;
  waterCost: number;
  elecUnit: number;
  elecCost: number;
}

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

@Component({
  selector: 'app-tenant-compare',
  standalone: true,
  imports: [CommonModule, Header],
  templateUrl: './tenant-compare.html',
  styleUrl: './tenant-compare.scss',
})
export class TenantCompare implements OnInit {
  private route = inject(ActivatedRoute);
  private tenantService = inject(Tenant);
  private billingService = inject(BillingService);
  private cdr = inject(ChangeDetectorRef);

  roomId: number | string | null = null;
  rows: CompareRow[] = [];
  isLoading = true;

  ngOnInit(): void {
    this.route.queryParams.pipe(
      switchMap(params => {
        this.roomId = params['room_id'] || null;
        this.isLoading = true;
        return this.tenantService.getMyDormitories();
      }),
      switchMap(res => {
        const dorms = (res.data || []).filter(d => d.join_status === 'approved');
        const matched = this.roomId
          ? dorms.find(d => String(d.room_id) === String(this.roomId))
          : dorms[0];
        if (!matched) return of(null);
        if (!this.roomId && matched.room_id) {
          this.roomId = matched.room_id;
        }
        return this.billingService.getBillStats(matched.id, Number(matched.room_id) || undefined);
      })
    ).subscribe({
      next: (res) => {
        const d = res?.data;
        if (d && Array.isArray(d.labels)) {
          this.rows = d.labels.map((lbl: string, i: number) => ({
            monthYear: lbl,
            label: this.formatMonthLabel(lbl),
            total: Number(d.totalExpenses?.[i] || 0),
            waterUnit: Number(d.waterUsage?.units?.[i] || 0),
            waterCost: Number(d.waterUsage?.cost?.[i] || 0),
            elecUnit: Number(d.electricityUsage?.units?.[i] || 0),
            elecCost: Number(d.electricityUsage?.cost?.[i] || 0),
          }));
        } else {
          this.rows = [];
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load expense stats:', err);
        this.rows = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  formatMonthLabel(monthYear: string): string {
    const [year, m] = (monthYear || '').split('-');
    const idx = Number(m) - 1;
    return `${THAI_MONTHS[idx] || m}/${year}`;
  }

  getBarPercent(val: number, field: keyof Pick<CompareRow, 'total' | 'waterUnit' | 'waterCost' | 'elecUnit' | 'elecCost'>): number {
    const max = Math.max(...this.rows.map(r => r[field]), 0);
    if (max <= 0) return 0;
    return Math.round((val / max) * 100);
  }

  get maxTotal(): number {
    return this.rows.length > 0 ? Math.max(...this.rows.map(r => r.total)) : 0;
  }

  get minTotal(): number {
    return this.rows.length > 0 ? Math.min(...this.rows.map(r => r.total)) : 0;
  }

  get averageTotal(): number {
    if (this.rows.length === 0) return 0;
    return this.rows.reduce((acc, r) => acc + r.total, 0) / this.rows.length;
  }

  formatNum(v: number): string {
    return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
