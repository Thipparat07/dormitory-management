import Swal, { SweetAlertIcon } from 'sweetalert2';

const toastMixin = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2000,
  showClass: { popup: 'toast-fade-in' },
  hideClass: { popup: 'toast-fade-out' },
  customClass: {
    popup: 'compact-toast'
  }
});

/**
 * Show a clean toast notification in the top-right corner with smooth fade transitions.
 */
export function showToast(title: string, icon: SweetAlertIcon = 'success') {
  return toastMixin.fire({ icon, title });
}
