import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

// Authentication
import { Login } from './page/Authentication/login/login';
import { Register } from './page/Authentication/register/register';
import { LoginSuccess } from './page/Authentication/login-success/login-success';
import { CompleteProfile } from './page/Authentication/complete-profile/complete-profile';

// Dashboards
import { TenantDashboard } from './page/Dashboards/tenant-dashboard/tenant-dashboard';
import { OwnerDashboard } from './page/Dashboards/owner-dashboard/owner-dashboard';

// Owner - Dormitory & Room Management
import { DormRegistration } from './page/dormitory-and-rooms/dorm-registration/dorm-registration';
import { RoomLayout } from './page/dormitory-and-rooms/room-layout/room-layout';
import { RoomBooking } from './page/dormitory-and-rooms/room-booking/room-booking';
import { RoomTypeManagement } from './page/dormitory-and-rooms/room-type-management/room-type-management';
import { RoomTenantDetails } from './page/dormitory-and-rooms/room-tenant-details/room-tenant-details';
import { OwnerBankAccount } from './page/owner-settings/owner-bank-account/owner-bank-account';
import { WaterElectricity } from './page/water-electricity/water-electricity';
import { WriteDownTheMeter } from './page/write-down-the-meter/write-down-the-meter';
import { OwnerBilling } from './page/owner-billing/owner-billing';
import { OwnerPayBill } from './page/owner-pay-bill/owner-pay-bill';
import { OwnerSummary } from './page/owner-summary/owner-summary';

// Tenant - Billing & Payments
import { Billing } from './page/billing-and-payments/billing/billing';
import { InvoiceDetails } from './page/billing-and-payments/invoice-details/invoice-details';
import { OverduePayment } from './page/billing-and-payments/overdue-payment/overdue-payment';
import { UploadSlip } from './page/billing-and-payments/upload-slip/upload-slip';
import { JoinDormitory } from './page/join-dormitory/join-dormitory';
import { TenantCompare } from './page/tenant-compare/tenant-compare';

// Shared / Other
import { DormInfo } from './page/dormitory-and-rooms/dorm-info/dorm-info';
import { MaintenanceReport } from './page/maintenance-report/maintenance-report';
import { NotFound } from './page/not-found/not-found';

export const routes: Routes = [
    { path: '', redirectTo: 'auth/login', pathMatch: 'full' },
    { path: 'login-success', redirectTo: 'auth/success', pathMatch: 'full' },
    { path: 'login', redirectTo: 'auth/login', pathMatch: 'full' },
    { path: 'register', redirectTo: 'auth/register', pathMatch: 'full' },
    { path: 'owner-dashboard', redirectTo: 'owner/dashboard', pathMatch: 'full' },
    { path: 'tenant-dashboard', redirectTo: 'tenant/dashboard', pathMatch: 'full' },

    // Authentication
    {
        path: 'auth',
        children: [
            { path: 'login', component: Login, title: 'เข้าสู่ระบบ' },
            { path: 'register', component: Register, title: 'สมัครสมาชิก' },
            { path: 'success', component: LoginSuccess, title: 'เข้าสู่ระบบสำเร็จ' },
            { path: 'complete-profile', component: CompleteProfile, title: 'กรอกเบอร์โทรศัพท์' },
        ]
    },

    // Owner Section
    {
        path: 'owner',
        canActivate: [authGuard],
        children: [
            { path: 'dashboard', component: OwnerDashboard, title: 'หน้าหลักเจ้าของหอพัก' },
            { path: 'registration', component: DormRegistration, title: 'ลงทะเบียนหอพัก' },
            {
                path: 'dormitory/:dormId',
                children: [
                    { path: 'layout', component: RoomLayout, title: 'ผังห้องพัก' },
                    { path: 'room-booking', component: RoomBooking, title: 'ค่าเช่าห้อง' },
                    { path: 'room-types', component: RoomTypeManagement, title: 'จัดการประเภทห้องพัก' },
                    { path: 'bank-account', component: OwnerBankAccount, title: 'บัญชีธนาคารรับชำระเงิน' },
                    { path: 'utility-rates', component: WaterElectricity, title: 'ตั้งค่าค่าน้ำ-ค่าไฟ' },
                    { path: 'meter-reading', component: WriteDownTheMeter, title: 'จดมิเตอร์น้ำ-ไฟ' },
                    { path: 'billing', component: OwnerBilling, title: 'บิลค่าเช่า' },
                    { path: 'pay-bill', component: OwnerPayBill, title: 'รับชำระเงิน' },
                    { path: 'summary', component: OwnerSummary, title: 'สรุปการแจ้ง' },
                    { path: 'room-details/:roomId', component: RoomTenantDetails, title: 'รายละเอียดห้องพักและผู้เช่า' },
                ]
            },
            // Legacy/Direct fallback if needed during transition
            { path: 'bank-account', component: OwnerBankAccount, title: 'บัญชีธนาคารรับชำระเงิน' },
        ]
    },

    // Tenant Section
    {
        path: 'tenant',
        canActivate: [authGuard],
        children: [
            { path: 'dashboard', component: TenantDashboard, title: 'หน้าหลักผู้เช่า' },
            { path: 'join', component: JoinDormitory, title: 'เชื่อมต่อหอพัก' },
            { path: 'billing', component: Billing, title: 'บิลค่าเช่า' },
            { path: 'invoice/:id', component: InvoiceDetails, title: 'รายละเอียดใบแจ้งหนี้' },
            { path: 'overdue', component: OverduePayment, title: 'ยอดค้างชำระ' },
            { path: 'upload-slip', component: UploadSlip, title: 'อัปโหลดหลักฐานการชำระเงิน' },
            { path: 'compare', component: TenantCompare, title: 'เปรียบเทียบค่าใช้จ่าย' },
        ]
    },

    // Shared Routes
    { path: 'dorm-info', component: DormInfo, canActivate: [authGuard], title: 'ข้อมูลหอพัก' },
    { path: 'maintenance-report', component: MaintenanceReport, canActivate: [authGuard], title: 'แจ้งเรื่องซ่อมบำรุง' },

    // 404 Not Found - MUST BE LAST
    { path: 'not-found', component: NotFound, title: 'ไม่พบหน้าที่คุณต้องการ' },
    { path: '**', redirectTo: 'not-found' }
];
