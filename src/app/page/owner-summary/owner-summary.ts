import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import Swal from 'sweetalert2';
import { showToast } from '../../shared/utils/toast';
import { HeaderOwner } from '../Dashboards/header-owner/header-owner';
import { RepairService, RepairItem } from '../../services/api/repair/repair';
import { Dormitory } from '../../services/api/dormitory/dormitory';

interface OccupiedRoomOption {
  id: number;
  room_number: string;
}

@Component({
  selector: 'app-owner-summary',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderOwner],
  templateUrl: './owner-summary.html',
  styleUrl: './owner-summary.scss',
})
export class OwnerSummary implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private repairService = inject(RepairService);
  private dormitoryService = inject(Dormitory);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  readonly MAX_IMAGES = 5;
  dormId: string | null = null;
  repairs: RepairItem[] = [];
  occupiedRooms: OccupiedRoomOption[] = [];
  statusFilter: string = 'all';

  isLoading = true;
  isSubmitting = false;

  // Add Modal
  isAddModalOpen = false;
  addForm = { room_id: null as number | null, title: '', description: '', images: [] as string[] };

  // Detail / Edit Modal
  selectedRepair: RepairItem | null = null;
  isDetailModalOpen = false;
  isEditMode = false;
  previewImageUrl: string | null = null;
  editForm = {
    title: '',
    description: '',
    status: 'pending' as 'pending' | 'in_progress' | 'completed',
    admin_comment: '',
    retainedCompletionImages: [] as string[],
    images: [] as string[],
  };

  ngOnInit(): void {
    this.route.parent?.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.dormId = params['dormId'] || null;
      if (this.dormId) {
        this.loadRepairs();
        this.loadOccupiedRooms();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadRepairs(): void {
    if (!this.dormId) return;
    this.isLoading = true;
    const filter = this.statusFilter === 'all' ? undefined : this.statusFilter;
    this.repairService.getDormRepairs(Number(this.dormId), filter).subscribe({
      next: (res) => {
        this.repairs = res.data || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load dorm repairs:', err);
        this.repairs = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  loadOccupiedRooms(): void {
    if (!this.dormId) return;
    this.dormitoryService.getRooms(Number(this.dormId)).subscribe({
      next: (res) => {
        const rooms = res.data?.rooms || res.data || [];
        this.occupiedRooms = rooms
          .filter((r: any) => r.status === 'occupied')
          .map((r: any) => ({ id: r.id, room_number: r.room_number }));
      }
    });
  }

  openAddModal(): void {
    this.addForm = {
      room_id: this.occupiedRooms[0]?.id ?? null,
      title: '',
      description: '',
      images: [],
    };
    this.isAddModalOpen = true;
  }

  closeAddModal(): void {
    this.isAddModalOpen = false;
  }

  private filterValidImageFiles(files: File[], remaining: number): File[] {
    if (files.length === 0) return [];
    const validFiles = files.filter(f => f.type.startsWith('image/') && !f.name.toLowerCase().endsWith('.heic'));
    if (validFiles.length < files.length) {
      Swal.fire({
        icon: 'warning',
        title: 'รองรับเฉพาะไฟล์รูปภาพมาตรฐาน',
        text: 'กรุณาเลือกไฟล์ .jpg, .png หรือ .webp',
        confirmButtonText: 'ตกลง'
      });
    }
    if (validFiles.length === 0) return [];
    if (remaining <= 0) {
      Swal.fire({ icon: 'warning', title: `เพิ่มรูปได้สูงสุดไม่เกิน ${this.MAX_IMAGES} รูป`, confirmButtonText: 'ตกลง' });
      return [];
    }
    return validFiles.slice(0, remaining);
  }

  onAddFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    const remaining = this.MAX_IMAGES - this.addForm.images.length;
    this.filterValidImageFiles(files, remaining).forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.addForm.images.push(reader.result);
          this.cdr.detectChanges();
        }
      };
      reader.readAsDataURL(file);
    });
  }

  submitAdd(): void {
    if (!this.dormId) return;
    if (!this.addForm.room_id || !this.addForm.title.trim()) {
      Swal.fire({ icon: 'warning', title: 'กรุณาเลือกห้องและกรอกเรื่องที่แจ้ง', confirmButtonText: 'ตกลง' });
      return;
    }

    this.isSubmitting = true;
    this.repairService.createOwnerRepair(Number(this.dormId), {
      room_id: this.addForm.room_id,
      title: this.addForm.title.trim(),
      description: this.addForm.description.trim(),
      images: this.addForm.images,
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.closeAddModal();
        showToast('เพิ่มรายการแจ้งซ่อมสำเร็จ');
        this.loadRepairs();
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message?.th || 'ไม่สามารถเพิ่มรายการได้';
        Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
        this.cdr.detectChanges();
      }
    });
  }

  openDetailModal(item: RepairItem): void {
    this.selectedRepair = item;
    this.isEditMode = true;
    this.editForm = {
      title: item.title,
      description: item.description,
      status: item.status,
      admin_comment: item.admin_comment || '',
      retainedCompletionImages: [...this.getCompletionImages(item)],
      images: [],
    };
    this.isDetailModalOpen = true;
  }

  closeDetailModal(): void {
    this.isDetailModalOpen = false;
    this.selectedRepair = null;
    this.isEditMode = false;
  }

  enableEdit(): void {
    this.isEditMode = true;
  }

  cancelEdit(): void {
    if (this.selectedRepair) {
      this.editForm = {
        title: this.selectedRepair.title,
        description: this.selectedRepair.description,
        status: this.selectedRepair.status,
        admin_comment: this.selectedRepair.admin_comment || '',
        retainedCompletionImages: [...this.getCompletionImages(this.selectedRepair)],
        images: [],
      };
    }
    this.isEditMode = false;
  }

  get totalEditImages(): number {
    const existingCount = this.editForm.status === 'completed'
      ? this.editForm.retainedCompletionImages.length
      : 0;
    return existingCount + this.editForm.images.length;
  }

  removeRetainedCompletionImage(index: number): void {
    this.editForm.retainedCompletionImages.splice(index, 1);
  }

  onEditFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    const remaining = this.MAX_IMAGES - this.totalEditImages;
    this.filterValidImageFiles(files, remaining).forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.editForm.images.push(reader.result);
          this.cdr.detectChanges();
        }
      };
      reader.readAsDataURL(file);
    });
  }

  onQuickStatusChange(): void {
    // Status changes are saved when clicking ยืนยัน
  }

  saveEdit(): void {
    if (!this.dormId || !this.selectedRepair) return;

    this.isSubmitting = true;
    const allowProofImages = this.editForm.status === 'in_progress' || this.editForm.status === 'completed';
    this.repairService.updateOwnerRepair(Number(this.dormId), this.selectedRepair.id, {
      status: this.editForm.status,
      admin_comment: this.editForm.admin_comment.trim(),
      ...(allowProofImages
        ? {
            images: this.editForm.images,
            retained_images: this.editForm.retainedCompletionImages,
            image_type: 'completion_proof' as const,
          }
        : {}),
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.closeDetailModal();
        showToast('อัปเดตรายการสำเร็จ');
        this.loadRepairs();
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message?.th || 'ไม่สามารถอัปเดตรายการได้';
        Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: msg, confirmButtonText: 'ตกลง' });
        this.cdr.detectChanges();
      }
    });
  }

  getStatusText(status: string): string {
    if (status === 'in_progress') return 'กำลังดำเนินการ';
    if (status === 'completed') return 'เสร็จสิ้น';
    return 'รอการยืนยัน';
  }

  getRequestImages(item: RepairItem): string[] {
    if (item.request_images && item.request_images.length > 0) return item.request_images;
    return item.request_image ? [item.request_image] : [];
  }

  getCompletionImages(item: RepairItem): string[] {
    if (item.completion_images && item.completion_images.length > 0) return item.completion_images;
    return item.completion_image ? [item.completion_image] : [];
  }

  getImageUrl(path: string | null | undefined): string {
    return this.repairService.getImageUrl(path);
  }

  openImagePreview(url: string): void {
    if (!url) return;
    this.previewImageUrl = url;
  }

  closeImagePreview(): void {
    this.previewImageUrl = null;
  }
}
