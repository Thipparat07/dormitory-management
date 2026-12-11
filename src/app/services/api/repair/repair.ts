import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Constants } from '../../../config/constants';
import { ApiResponse } from '../billing/billing';

export interface RepairItem {
  id: number;
  tenant_id: number;
  room_id: number;
  room_number?: string;
  floor_number?: number;
  tenant_name?: string;
  tenant_phone?: string;
  tenant_user_id?: number | null;
  tenant_profile_picture?: string | null;
  tenant_email?: string | null;
  title: string;
  description: string;
  admin_comment?: string | null;
  status: 'pending' | 'in_progress' | 'completed';
  request_image?: string | null;
  request_images?: string[];
  completion_image?: string | null;
  completion_images?: string[];
  created_at: string;
}

@Injectable({
  providedIn: 'root',
})
export class RepairService {
  private constants = inject(Constants);
  private http = inject(HttpClient);

  getImageUrl(img: string | null | undefined): string {
    if (!img) return '';
    if (img.startsWith('http://') || img.startsWith('https://') || img.startsWith('data:')) {
      return img;
    }
    const normalized = img.startsWith('/') ? img : `/${img}`;
    return `${this.constants.API_ENDPOINT}${normalized}`;
  }

  // Tenant
  getMyRepairs(roomId?: number | string | null): Observable<ApiResponse<RepairItem[]>> {
    let params = new HttpParams();
    if (roomId) params = params.set('room_id', String(roomId));
    return this.http.get<ApiResponse<RepairItem[]>>(
      `${this.constants.API_ENDPOINT}/api/repairs/my`,
      { params, withCredentials: true }
    );
  }

  createRepair(payload: {
    room_id: number;
    title: string;
    description: string;
    images?: string[];
  }): Observable<ApiResponse<{ id: number }>> {
    return this.http.post<ApiResponse<{ id: number }>>(
      `${this.constants.API_ENDPOINT}/api/repairs`,
      payload,
      { withCredentials: true }
    );
  }

  updateMyRepair(
    repairId: number,
    payload: { title: string; description: string; images?: string[]; retained_images?: string[] }
  ): Observable<ApiResponse> {
    return this.http.put<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/repairs/${repairId}`,
      payload,
      { withCredentials: true }
    );
  }

  // Owner
  getDormRepairs(dormitoryId: number, status?: string): Observable<ApiResponse<RepairItem[]>> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<ApiResponse<RepairItem[]>>(
      `${this.constants.API_ENDPOINT}/api/repairs/dormitory/${dormitoryId}`,
      { params, withCredentials: true }
    );
  }

  createOwnerRepair(
    dormitoryId: number,
    payload: { room_id: number; title: string; description: string; images?: string[] }
  ): Observable<ApiResponse<{ id: number }>> {
    return this.http.post<ApiResponse<{ id: number }>>(
      `${this.constants.API_ENDPOINT}/api/repairs/dormitory/${dormitoryId}`,
      payload,
      { withCredentials: true }
    );
  }

  updateOwnerRepair(
    dormitoryId: number,
    repairId: number,
    payload: {
      title?: string;
      description?: string;
      status?: 'pending' | 'in_progress' | 'completed';
      admin_comment?: string;
      images?: string[];
      retained_images?: string[];
      image_type?: 'request' | 'completion_proof';
    }
  ): Observable<ApiResponse> {
    return this.http.put<ApiResponse>(
      `${this.constants.API_ENDPOINT}/api/repairs/dormitory/${dormitoryId}/${repairId}`,
      payload,
      { withCredentials: true }
    );
  }
}
