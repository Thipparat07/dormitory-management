import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Constants } from '../../../config/constants';

export interface BillServiceItem {
  service_name: string;
  amount: number | string;
}

export interface BillItem {
  id: number;
  tenant_id: number;
  room_id: number;
  dormitory_id?: number;
  room_number?: string;
  floor_number?: number;
  bill_generation_day?: number | null;
  bill_due_date?: number | null;
  billing_type?: 'prepaid' | 'postpaid' | null;
  tenant_name?: string;
  tenant_phone?: string;
  tenant_user_id?: number | null;
  tenant_email?: string | null;
  tenant_profile_picture?: string | null;
  month_year: string;
  room_rate: number | string;
  water_previous?: number | null;
  water_current?: number | null;
  water_unit: number;
  water_cost: number | string;
  electricity_previous?: number | null;
  electricity_current?: number | null;
  electricity_unit: number;
  electricity_cost: number | string;
  furniture_fee: number | string;
  total: number | string;
  status: 'unpaid' | 'pending' | 'paid';
  payment_image?: string | null;
  payment_uploaded_at?: string | null;
  services?: BillServiceItem[];
  created_at?: string;
}

export interface OwnerBillItem extends Omit<BillItem, 'id' | 'status'> {
  id: number | null;
  status: 'no_meter' | 'draft' | 'unpaid' | 'pending' | 'paid';
}

export function getRoomRateMonthDisplay(monthYear: string, billingType?: 'prepaid' | 'postpaid' | null): string {
  const [yearStr, monthStr] = (monthYear || '').split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthYear;
  if (billingType === 'prepaid') {
    const nextDate = new Date(year, month, 1); // month is 1-based, so Date(year, month, 1) is next month
    return `${nextDate.getMonth() + 1}/${nextDate.getFullYear()}`;
  }
  return `${month}/${year}`;
}

export function getBillDueDate(bill: {
  month_year?: string | null;
  bill_due_date?: number | null;
  bill_generation_day?: number | null;
}): Date | null {
  const [yearStr, monthStr] = (bill.month_year || '').split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month || month < 1 || month > 12) return null;

  const genDay = Number(bill.bill_generation_day || 0);
  const dueDayRaw = Number(bill.bill_due_date || genDay || 5);

  let targetYear = year;
  let targetMonth = month;
  // Cross-month billing cycle: e.g. generated on 25th, due on 5th of next month
  if (genDay > 0 && bill.bill_due_date && dueDayRaw < genDay) {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  }

  const lastDayOfMonth = new Date(targetYear, targetMonth, 0).getDate();
  const dueDay = Math.min(Math.max(1, dueDayRaw), lastDayOfMonth);
  return new Date(targetYear, targetMonth - 1, dueDay, 23, 59, 59, 999);
}

export function isBillOverdue(bill: {
  month_year?: string | null;
  bill_due_date?: number | null;
  bill_generation_day?: number | null;
}): boolean {
  const dueDate = getBillDueDate(bill);
  if (!dueDate) return false;
  return new Date() > dueDate;
}

export function getUnpaidStatusLabel(bill: {
  month_year?: string | null;
  bill_due_date?: number | null;
  bill_generation_day?: number | null;
}): string {
  return isBillOverdue(bill) ? 'ค้างชำระ (เลยกำหนด)' : 'รอชำระเงิน';
}

export function getBillVisualStatus(bill: {
  status: string;
  month_year?: string | null;
  bill_due_date?: number | null;
  bill_generation_day?: number | null;
}): string {
  if (bill.status === 'unpaid' && !isBillOverdue(bill)) {
    return 'waiting';
  }
  return bill.status;
}

export interface ApiResponse<T = any> {
  status: string;
  message?: {
    th?: string;
    en?: string;
  } | string;
  timestamp?: string;
  data?: T;
}

@Injectable({
  providedIn: 'root',
})
export class BillingService {
  private constants = inject(Constants);
  private http = inject(HttpClient);

  getMyBills(dormitoryId: number, roomId?: number): Observable<ApiResponse<BillItem[]>> {
    let params = new HttpParams();
    if (roomId) params = params.set('room_id', String(roomId));
    return this.http.get<ApiResponse<BillItem[]>>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/my-bills`,
      { params, withCredentials: true }
    );
  }

  uploadPaymentProof(dormitoryId: number, billId: number, image: string): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/bills/${billId}/payment`,
      { image },
      { withCredentials: true }
    );
  }

  getBills(dormitoryId: number, monthYear?: string, status?: string): Observable<ApiResponse<OwnerBillItem[]>> {
    let params = new HttpParams();
    if (monthYear) params = params.set('month_year', monthYear);
    if (status) params = params.set('status', status);

    return this.http.get<ApiResponse<OwnerBillItem[]>>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/bills`,
      { params, withCredentials: true }
    );
  }

  generateBill(
    dormitoryId: number,
    payload: { room_id: number; month_year: string; services?: BillServiceItem[] }
  ): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/bills/generate`,
      payload,
      { withCredentials: true }
    );
  }

  generateAllBills(dormitoryId: number, monthYear: string): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/bills/generate-all`,
      { month_year: monthYear },
      { withCredentials: true }
    );
  }

  updateBillStatus(
    dormitoryId: number,
    billId: number,
    status: 'paid' | 'unpaid',
    reason?: string
  ): Observable<ApiResponse> {
    return this.http.put<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/bills/${billId}/status`,
      { status, reason },
      { withCredentials: true }
    );
  }

  getBillStats(dormitoryId: number, roomId?: number): Observable<ApiResponse> {
    let params = new HttpParams();
    if (roomId) params = params.set('room_id', String(roomId));
    return this.http.get<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/bills/${dormitoryId}/stats/expenses`,
      { params, withCredentials: true }
    );
  }
}
