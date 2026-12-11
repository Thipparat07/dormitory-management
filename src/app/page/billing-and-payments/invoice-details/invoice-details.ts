import { ChangeDetectorRef, Component, inject, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription, of, switchMap } from 'rxjs';
import { Tenant } from '../../../services/api/tenant/tenant';
import { BillingService } from '../../../services/api/billing/billing';
import { DisplayBill, formatBillForDisplay } from '../billing/billing';

@Component({
  selector: 'app-invoice-details',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './invoice-details.html',
  styleUrl: './invoice-details.scss',
})
export class InvoiceDetails implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tenantService = inject(Tenant);
  private billingService = inject(BillingService);
  private cdr = inject(ChangeDetectorRef);

  bill: DisplayBill | null = null;
  roomId: string | null = null;
  dormId: number | null = null;
  isLoading = false;
  private sub: Subscription | null = null;

  constructor() {
    this.bill = history.state?.bill || null;
  }

  ngOnInit() {
    const billId = Number(this.route.snapshot.paramMap.get('id'));
    this.sub = this.route.queryParams.pipe(
      switchMap(params => {
        this.roomId = params['room_id'] || null;
        this.dormId = params['dorm_id'] ? Number(params['dorm_id']) : (this.bill?.dormitoryId || null);

        if (this.bill) {
          return of(null);
        }

        this.isLoading = true;
        if (this.dormId) {
          return this.billingService.getMyBills(this.dormId);
        }

        return this.tenantService.getMyDormitories().pipe(
          switchMap(res => {
            const dorms = (res.data || []).filter(d => d.join_status === 'approved');
            const matched = this.roomId
              ? dorms.find(d => String(d.room_id) === String(this.roomId))
              : dorms[0];
            if (!matched) return of(null);
            this.dormId = matched.id;
            return this.billingService.getMyBills(matched.id);
          })
        );
      })
    ).subscribe({
      next: (res) => {
        if (res && res.data && this.dormId) {
          const found = res.data.find(b => b.id === billId);
          if (found) {
            this.bill = formatBillForDisplay(found, this.dormId);
          }
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load invoice details:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  close() {
    this.router.navigate(['/tenant/billing'], {
      queryParams: { room_id: this.roomId }
    });
  }

  goToOverduePayment() {
    if (!this.bill) return;
    this.router.navigate(['/tenant/overdue'], {
      state: { bill: this.bill },
      queryParams: { room_id: this.roomId, dorm_id: this.dormId }
    });
  }
}
