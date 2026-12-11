import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/api/login/auth-service';
import { ChangeDetectorRef, inject, OnInit } from '@angular/core';
import { Dormitory } from '../../../services/api/dormitory/dormitory';
import Swal from 'sweetalert2';
import { showToast } from '../../../shared/utils/toast';

@Component({
  selector: 'app-header-owner',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header-owner.html',
  styleUrl: './header-owner.scss',
})
export class HeaderOwner implements OnInit {
  private _dormId: number | string | null = null;
  @Input() set dormId(value: number | string | null) {
    this._dormId = value;
    console.debug('HeaderOwner dormId changed:', value);
    if (value) {
      this.fetchDormitoryDetails();
    }
  }
  get dormId(): number | string | null {
    return this._dormId;
  }
  @Input() activeTab: string = '';

  isMenuOpen = false;
  isSettingsMenuOpen = false;
  isMobileMenuOpen = false; // New property for mobile nav
  userName = '';
  profilePicture: string | null = null;
  joinCode: string = '';
  dormData: any = null;

  private authService = inject(AuthService);
  private dormitoryService = inject(Dormitory);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);

  constructor() { }

  ngOnInit(): void {
    this.fetchUser();
    if (this.dormId) {
      this.fetchDormitoryDetails();
    }
  }

  fetchDormitoryDetails() {
    if (!this.dormId) return;
    this.dormitoryService.getDormitoryById(this.dormId).subscribe({
      next: (res) => {
        if (res.status === 'success' && res.data) {
          this.dormData = res.data;
          this.joinCode = res.data.join_code || '';
          this.cdr.detectChanges();
        }
      },
      error: (err) => console.error('Error fetching dorm details in header', err)
    });
  }

  copyJoinCode() {
    if (this.joinCode) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(this.joinCode).then(() => {
          showToast(`คัดลอกรหัส ${this.joinCode} เรียบร้อยแล้ว`);
        });
      }
    }
  }

  openEditDormModal() {
    if (!this.dormId || !this.dormData) return;
    this.isSettingsMenuOpen = false;
    const d = this.dormData;

    const escapeHtml = (v: any) =>
      String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    Swal.fire({
      title: 'แก้ไขข้อมูลหอพักและรอบบิล',
      width: 520,
      html: `
        <div style="text-align:left; display:flex; flex-direction:column; gap:10px; font-size:0.9rem;">
          <label>ชื่อหอพัก
            <input id="swal-dorm-name" class="swal2-input" style="margin:4px 0 0; width:100%;" value="${escapeHtml(d.name)}">
          </label>
          <label>เบอร์โทรติดต่อ
            <input id="swal-dorm-phone" class="swal2-input" style="margin:4px 0 0; width:100%;" value="${escapeHtml(d.phone)}">
          </label>
          <label>ที่อยู่หอพัก
            <input id="swal-dorm-address" class="swal2-input" style="margin:4px 0 0; width:100%;" value="${escapeHtml(d.address)}">
          </label>
          <div style="display:flex; gap:10px;">
            <label style="flex:1;">วันทำบิลทุกวันที่ (1-31)
              <input id="swal-dorm-gen" type="number" min="1" max="31" class="swal2-input" style="margin:4px 0 0; width:100%;" value="${Number(d.bill_generation_day || 1)}">
            </label>
            <label style="flex:1;">วันครบกำหนดชำระ (1-31)
              <input id="swal-dorm-due" type="number" min="1" max="31" class="swal2-input" style="margin:4px 0 0; width:100%;" value="${Number(d.bill_due_date || 5)}">
            </label>
          </div>
          <div style="display:flex; gap:10px;">
            <label style="flex:1;">รูปแบบการทำบิล
              <select id="swal-dorm-type" class="swal2-select" style="margin:4px 0 0; width:100%; display:block;">
                <option value="postpaid" ${d.billing_type === 'postpaid' ? 'selected' : ''}>จ่ายค่าห้องหลังเข้าอยู่</option>
                <option value="prepaid" ${d.billing_type === 'prepaid' ? 'selected' : ''}>จ่ายค่าห้องก่อนเข้าอยู่</option>
              </select>
            </label>
            <label style="flex:1;">การส่งบิล
              <select id="swal-dorm-mode" class="swal2-select" style="margin:4px 0 0; width:100%; display:block;">
                <option value="manual" ${d.bill_delivery_mode !== 'auto' ? 'selected' : ''}>Manual (กดส่งเอง)</option>
                <option value="auto" ${d.bill_delivery_mode === 'auto' ? 'selected' : ''}>Auto (ส่งอัตโนมัติตามวัน)</option>
              </select>
            </label>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'บันทึกการเปลี่ยนแปลง',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#f13d2f',
      preConfirm: () => {
        const name = (document.getElementById('swal-dorm-name') as HTMLInputElement)?.value.trim();
        const phone = (document.getElementById('swal-dorm-phone') as HTMLInputElement)?.value.trim();
        const address = (document.getElementById('swal-dorm-address') as HTMLInputElement)?.value.trim();
        const bill_generation_day = Number((document.getElementById('swal-dorm-gen') as HTMLInputElement)?.value);
        const bill_due_date = Number((document.getElementById('swal-dorm-due') as HTMLInputElement)?.value);
        const billing_type = (document.getElementById('swal-dorm-type') as HTMLSelectElement)?.value;
        const bill_delivery_mode = (document.getElementById('swal-dorm-mode') as HTMLSelectElement)?.value;

        if (!name || !phone || !address) {
          Swal.showValidationMessage('กรุณากรอกชื่อหอพัก เบอร์โทร และที่อยู่ให้ครบถ้วน');
          return false;
        }
        if (!Number.isInteger(bill_generation_day) || bill_generation_day < 1 || bill_generation_day > 31 ||
            !Number.isInteger(bill_due_date) || bill_due_date < 1 || bill_due_date > 31) {
          Swal.showValidationMessage('วันทำบิลและวันครบกำหนดต้องเป็นตัวเลข 1-31');
          return false;
        }
        return { name, phone, address, bill_generation_day, bill_due_date, billing_type, bill_delivery_mode };
      }
    }).then((result) => {
      if (!result.isConfirmed || !result.value) return;
      this.dormitoryService.updateDormitory(this.dormId!, result.value).subscribe({
        next: (res) => {
          if (res?.data) {
            this.dormData = res.data;
          }
          showToast('อัปเดตข้อมูลหอพักเรียบร้อยแล้ว');
          this.cdr.detectChanges();
        },
        error: (err) => {
          const msg = err?.error?.message?.th || 'ไม่สามารถอัปเดตข้อมูลหอพักได้';
          Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg });
        }
      });
    });
  }

  fetchUser() {
    const cachedUser = this.authService.currentUser;
    if (cachedUser) {
      this.userName = cachedUser.full_name || cachedUser.email;
      this.profilePicture = cachedUser.profile_picture || null;
      return;
    }

    this.authService.checkAuthStatus().subscribe({
      next: (res: any) => {
        if (res.data && res.data.user) {
          this.userName = res.data.user.full_name || res.data.user.email;
          this.profilePicture = res.data.user.profile_picture || null;
          this.cdr.detectChanges();
        }
      }
    });
  }

  toggleMenu() {
    this.isMenuOpen = !this.isMenuOpen;
    // Close settings menu if open
    if (this.isMenuOpen) {
      this.isSettingsMenuOpen = false;
    }
  }

  toggleSettingsMenu() {
    this.isSettingsMenuOpen = !this.isSettingsMenuOpen;
    // Close user menu if open
    if (this.isSettingsMenuOpen) {
      this.isMenuOpen = false;
    }
  }

  toggleMobileMenu() {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
    if (this.isMobileMenuOpen) {
      this.isMenuOpen = false;
      this.isSettingsMenuOpen = false;
    }
  }

  closeMobileMenu() {
    this.isMobileMenuOpen = false;
  }

  featureNotReady() {
    Swal.fire({
      icon: 'info',
      title: 'กำลังพัฒนา',
      text: 'ฟีเจอร์นี้กำลังอยู่ระหว่างการพัฒนา',
      confirmButtonText: 'ตกลง'
    });
  }

  logout() {
    this.authService.logout().subscribe({
      next: () => {
        showToast('ออกจากระบบสำเร็จ');
        localStorage.removeItem('isLoggedIn');
        this.router.navigate(['/auth/login']);
      },
      error: (err) => {
        console.error('Logout failed', err);
        localStorage.removeItem('isLoggedIn');
        this.router.navigate(['/auth/login']);
      }
    });
  }
}
