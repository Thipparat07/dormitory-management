import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Constants } from '../../../config/constants';

export interface BankPayload {
  dormitory_id: number;
  bank_name: string;
  account_name: string;
  account_number: string;
}

export interface BankOption {
  value: string;
  label: string;
  logo: string;
}

export const BANK_OPTIONS: BankOption[] = [
  { value: 'ธนาคารกสิกรไทย', label: 'ธนาคารกสิกรไทย (KBANK)', logo: 'assets/image/banks/KBANK.png' },
  { value: 'ธนาคารไทยพาณิชย์', label: 'ธนาคารไทยพาณิชย์ (SCB)', logo: 'assets/image/banks/SCB.png' },
  { value: 'ธนาคารกรุงเทพ', label: 'ธนาคารกรุงเทพ (BBL)', logo: 'assets/image/banks/BBL.png' },
  { value: 'ธนาคารกรุงไทย', label: 'ธนาคารกรุงไทย (KTB)', logo: 'assets/image/banks/KTB.png' },
  { value: 'ธนาคารกรุงศรีอยุธยา', label: 'ธนาคารกรุงศรีอยุธยา (BAY)', logo: 'assets/image/banks/BAY.png' },
  { value: 'ธนาคารทหารไทยธนชาต', label: 'ธนาคารทหารไทยธนชาต (ttb)', logo: 'assets/image/banks/TTB.png' },
  { value: 'ธนาคารออมสิน', label: 'ธนาคารออมสิน (GSB)', logo: 'assets/image/banks/GSB.png' },
  { value: 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร', label: 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)', logo: 'assets/image/banks/BAAC.png' },
  { value: 'ธนาคารอาคารสงเคราะห์', label: 'ธนาคารอาคารสงเคราะห์ (ธอส.)', logo: 'assets/image/banks/GHB.png' },
  { value: 'ธนาคารเกียรตินาคินภัทร', label: 'ธนาคารเกียรตินาคินภัทร (KKP)', logo: 'assets/image/banks/KKP.png' },
  { value: 'ธนาคารซีไอเอ็มบี ไทย', label: 'ธนาคารซีไอเอ็มบี ไทย (CIMB)', logo: 'assets/image/banks/CIMB.png' },
  { value: 'ธนาคารทิสโก้', label: 'ธนาคารทิสโก้ (TISCO)', logo: 'assets/image/banks/TISCO.png' },
  { value: 'ธนาคารยูโอบี', label: 'ธนาคารยูโอบี (UOB)', logo: 'assets/image/banks/UOB.png' },
  { value: 'ธนาคารแลนด์ แอนด์ เฮ้าส์', label: 'ธนาคารแลนด์ แอนด์ เฮ้าส์ (LH Bank)', logo: 'assets/image/banks/LHB.png' },
  { value: 'ธนาคารไทยเครดิต', label: 'ธนาคารไทยเครดิต (Thai Credit)', logo: 'assets/image/banks/TCRB.png' },
  { value: 'ธนาคารอิสลามแห่งประเทศไทย', label: 'ธนาคารอิสลามแห่งประเทศไทย (iBank)', logo: 'assets/image/banks/IBANK.png' },
  { value: 'ธนาคารไอซีบีซี (ไทย)', label: 'ธนาคารไอซีบีซี (ไทย) (ICBC)', logo: 'assets/image/banks/ICBC.png' },
  { value: 'ธนาคารซิตี้แบงก์', label: 'ธนาคารซิตี้แบงก์ (Citibank)', logo: 'assets/image/banks/CITI.png' },
  { value: 'ธนาคารเอชเอสบีซี', label: 'ธนาคารเอชเอสบีซี (HSBC)', logo: 'assets/image/banks/HSBC.png' },
];

const BANK_LOGO_MAP: Record<string, string> = Object.fromEntries(
  BANK_OPTIONS.map((b) => [b.value, b.logo])
);

export function getBankLogoPath(bankName?: string | null): string {
  if (!bankName) return 'assets/image/logo_bank.png';
  return BANK_LOGO_MAP[bankName.trim()] || 'assets/image/logo_bank.png';
}

export interface BankResponse {
  status: string;
  message?: {
    th?: string;
    en?: string;
  } | string;
  timestamp?: string;
  data?: any;
}

@Injectable({
  providedIn: 'root',
})
export class Bank {
  private constants = inject(Constants);
  private http = inject(HttpClient);

  getBanks(dormitoryId: number) {
    return this.http.get<any>(`${this.constants.API_ENDPOINT}/api/banks/${dormitoryId}`, { withCredentials: true });
  }

  createBank(payload: BankPayload): Observable<BankResponse> {
    return this.http.post<BankResponse>(
      `${this.constants.API_ENDPOINT}/api/banks`,
      payload,
      { withCredentials: true }
    );
  }

  updateBank(bankId: number, payload: Partial<BankPayload>): Observable<BankResponse> {
    return this.http.put<BankResponse>(
      `${this.constants.API_ENDPOINT}/api/banks/${bankId}`,
      payload,
      { withCredentials: true }
    );
  }

  deleteBank(bankId: number): Observable<BankResponse> {
    return this.http.delete<BankResponse>(
      `${this.constants.API_ENDPOINT}/api/banks/${bankId}`,
      { withCredentials: true }
    );
  }
}
