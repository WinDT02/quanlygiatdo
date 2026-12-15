import { BadgePercent, Bike, ClipboardList, LayoutDashboard, Shirt, Ticket, Users, WashingMachine, Home, CalendarPlus, HandCoins, MessageSquareText } from 'lucide-react';

/** Vai trò -> các mục menu. Thêm trang vào menu ở đây, Navbar sẽ render. `end` = khớp chính xác cho NavLink. */
export const NAV_LINKS = {
  GUEST: [
    { to: '/', label: 'Trang chủ', icon: Home, end: true },
    { to: '/booking', label: 'Đặt giặt', icon: CalendarPlus },
  ],
  CUSTOMER: [
    { to: '/', label: 'Trang chủ', icon: Home, end: true },
    { to: '/booking', label: 'Đặt giặt', icon: CalendarPlus },
    { to: '/my-orders', label: 'Đơn của tôi', icon: ClipboardList },
    { to: '/my-promotions', label: 'Ưu đãi của tôi', icon: Ticket },
  ],
  // nhân viên / shipper / admin không có "Trang chủ": trang chủ là trang bán hàng dành cho khách
  EMPLOYEE: [
    { to: '/admin/orders', label: 'Đơn hàng', icon: ClipboardList },
    { to: '/admin/reviews', label: 'Đánh giá', icon: MessageSquareText },
  ],
  SHIPPER: [{ to: '/shipper', label: 'Giao nhận', icon: Bike }],
  ADMIN: [
    { to: '/admin/dashboard', label: 'Thống kê', icon: LayoutDashboard },
    { to: '/admin/orders', label: 'Đơn hàng', icon: ClipboardList },
    { to: '/admin/handovers', label: 'Bàn giao', icon: HandCoins },
    { to: '/admin/reviews', label: 'Đánh giá', icon: MessageSquareText },
    { to: '/admin/services', label: 'Dịch vụ', icon: WashingMachine },
    { to: '/admin/promotions', label: 'Mã giảm giá', icon: BadgePercent },
    { to: '/admin/employees', label: 'Nhân viên', icon: Users },
  ],
};

/** Trang mỗi vai trò được đưa tới sau khi đăng nhập. */
export const HOME_BY_ROLE = {
  CUSTOMER: '/',
  EMPLOYEE: '/admin/orders',
  SHIPPER: '/shipper',
  ADMIN: '/admin/dashboard',
};

/** Vai trò nội bộ: không xem trang chủ bán hàng (vào "/" sẽ được đưa thẳng tới trang làm việc). */
export const STAFF_ROLES = ['ADMIN', 'EMPLOYEE', 'SHIPPER'];

export const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  EMPLOYEE: 'Nhân viên',
  SHIPPER: 'Shipper',
  CUSTOMER: 'Khách hàng',
};

export const BRAND_ICON = Shirt;
