import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { switchMap } from 'rxjs';
import Swal from 'sweetalert2';
import { showToast } from '../../shared/utils/toast';
import { Header } from '../Dashboards/header/header';
import { RepairService, RepairItem } from '../../services/api/repair/repair';
import { Tenant } from '../../services/api/tenant/tenant';

@Component({
  selector: 'app-maintenance-report',
  standalone: true,
  imports: [CommonModule, FormsModule, Header, RouterModule],
  templateUrl: './maintenance-report.html',
  styleUrl: './maintenance-report.scss',
})
export class MaintenanceReport implements OnInit {
  private route = inject(ActivatedRoute);
  private repairService = inject(RepairService);
  private tenantService = inject(Tenant);
  private cdr = inject(ChangeDetectorRef);

  readonly MAX_IMAGES = 5;
  roomId: number | string | null = null;
  isAddReportModalOpen = false;
  isAddReportMenuOpen = false;
  isDetailModalOpen = false;
  isEditMode = false;
  isLoading = true;
  isSubmitting = false;

  selectedImages: string[] = [];
  reports: RepairItem[] = [];
  selectedRepair: RepairItem | null = null;
  editForm = {
    title: '',
    description: '',
    retainedImages: [] as string[],
    newImages: [] as string[],
  };

  ngOnInit() {
    this.route.queryParams.pipe(
      switchMap(params => {
        this.roomId = params['room_id'] || null;
        if (this.roomId) {
          return this.repairService.getMyRepairs(this.roomId);
        }
        return this.tenantService.getMyDormitories().pipe(
          switchMap(res => {
            const approved = (res.data || []).find(d => d.join_status === 'approved');
            if (approved?.room_id) {
              this.roomId = approved.room_id;
            }
            return this.repairService.getMyRepairs(this.roomId);
          })
        );
      })
    ).subscribe({
      next: (res) => {
        this.reports = res.data || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load repairs:', err);
        this.reports = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  loadRepairs() {
    this.isLoading = true;
    this.repairService.getMyRepairs(this.roomId).subscribe({
      next: (res) => {
        this.reports = res.data || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  toggleAddReportMenu() {
    this.isAddReportMenuOpen = !this.isAddReportMenuOpen;
  }

  openAddReportModal() {
    this.isAddReportModalOpen = true;
    this.isAddReportMenuOpen = false;
    this.selectedImages = [];
  }

  closeAddReportModal() {
    this.isAddReportModalOpen = false;
    this.selectedImages = [];
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    if (files.length === 0) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const validFiles = files.filter(f => allowedTypes.includes(f.type.toLowerCase()));
    if (validFiles.length < files.length) {
      Swal.fire({
        icon: 'warning',
        title: 'รองรับเฉพาะไฟล์รูปภาพมาตรฐาน',
        text: 'กรุณาเลือกไฟล์ .jpg, .png หรือ .webp เท่านั้น',
        confirmButtonText: 'ตกลง'
      });
    }
    if (validFiles.length === 0) return;

    const currentCount = this.isEditMode
      ? this.editForm.retainedImages.length + this.editForm.newImages.length
      : this.selectedImages.length;
    const remaining = this.MAX_IMAGES - currentCount;

    if (remaining <= 0) {
      Swal.fire({ icon: 'warning', title: `เพิ่มรูปได้สูงสุดไม่เกิน ${this.MAX_IMAGES} รูป`, confirmButtonText: 'ตกลง' });
      return;
    }

    if (validFiles.length > remaining) {
      Swal.fire({
        icon: 'info',
        title: `เพิ่มรูปได้สูงสุด ${this.MAX_IMAGES} รูป`,
        text: `ระบบจะเลือกเพิ่มให้ ${remaining} รูปแรก`,
        confirmButtonText: 'ตกลง'
      });
    }

    validFiles.slice(0, remaining).forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        if (this.isEditMode) {
          this.editForm.newImages.push(reader.result);
        } else {
          this.selectedImages.push(reader.result);
        }
        this.cdr.detectChanges();
      };
      reader.readAsDataURL(file);
    });
  }

  removeAddImage(index: number) {
    this.selectedImages.splice(index, 1);
  }

  removeRetainedImage(index: number) {
    this.editForm.retainedImages.splice(index, 1);
  }

  removeNewEditImage(index: number) {
    this.editForm.newImages.splice(index, 1);
  }

  get totalEditImages(): number {
    return this.editForm.retainedImages.length + this.editForm.newImages.length;
  }

  submitReport(subject: string, details: string) {
    if (!subject.trim()) {
      Swal.fire({ icon: 'warning', title: 'กรุณากรอกเรื่องที่แจ้ง', confirmButtonText: 'ตกลง' });
      return;
    }
    if (!this.roomId) {
      Swal.fire({ icon: 'error', title: 'ไม่พบข้อมูลห้องพัก', confirmButtonText: 'ตกลง' });
      return;
    }

    this.isSubmitting = true;
    this.repairService.createRepair({
      room_id: Number(this.roomId),
      title: subject.trim(),
      description: details.trim(),
      images: this.selectedImages,
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.closeAddReportModal();
        showToast('แจ้งซ่อมสำเร็จ');
        this.loadRepairs();
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message?.th || 'ไม่สามารถส่งรายการแจ้งซ่อมได้';
        Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
        this.cdr.detectChanges();
      }
    });
  }

  openDetailModal(report: RepairItem) {
    this.selectedRepair = report;
    this.isEditMode = false;
    this.editForm = {
      title: report.title,
      description: report.description,
      retainedImages: [...(report.request_images || (report.request_image ? [report.request_image] : []))],
      newImages: [],
    };
    this.isDetailModalOpen = true;
  }

  closeDetailModal() {
    this.isDetailModalOpen = false;
    this.selectedRepair = null;
    this.isEditMode = false;
    this.selectedImages = [];
  }

  editReport() {
    if (!this.selectedRepair) return;
    this.isEditMode = true;
    this.editForm = {
      title: this.selectedRepair.title,
      description: this.selectedRepair.description,
      retainedImages: [...(this.selectedRepair.request_images || (this.selectedRepair.request_image ? [this.selectedRepair.request_image] : []))],
      newImages: [],
    };
  }

  saveEdit() {
    if (!this.selectedRepair) return;
    if (!this.editForm.title.trim()) {
      Swal.fire({ icon: 'warning', title: 'กรุณากรอกเรื่องที่แจ้ง', confirmButtonText: 'ตกลง' });
      return;
    }

    this.isSubmitting = true;
    this.repairService.updateMyRepair(this.selectedRepair.id, {
      title: this.editForm.title.trim(),
      description: this.editForm.description.trim(),
      retained_images: this.editForm.retainedImages,
      images: this.editForm.newImages,
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.closeDetailModal();
        showToast('แก้ไขสำเร็จ');
        this.loadRepairs();
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message?.th || 'ไม่สามารถแก้ไขข้อมูลได้';
        Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
        this.cdr.detectChanges();
      }
    });
  }

  cancelEdit() {
    this.isEditMode = false;
  }

  getRequestImages(report: RepairItem): string[] {
    if (report.request_images && report.request_images.length > 0) return report.request_images;
    return report.request_image ? [report.request_image] : [];
  }

  getCompletionImages(report: RepairItem): string[] {
    if (report.completion_images && report.completion_images.length > 0) return report.completion_images;
    return report.completion_image ? [report.completion_image] : [];
  }

  getStatusText(status: string): string {
    if (status === 'in_progress') return 'กำลังดำเนินการ';
    if (status === 'completed') return 'เสร็จสิ้น';
    return 'รอการยืนยัน';
  }

  getImageUrl(path: string | null | undefined): string {
    return this.repairService.getImageUrl(path);
  }

  previewImageUrl: string | null = null;

  openImagePreview(url: string): void {
    if (!url) return;
    this.previewImageUrl = url;
  }

  closeImagePreview(): void {
    this.previewImageUrl = null;
  }
}
