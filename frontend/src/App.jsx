import { Route, Routes } from 'react-router-dom';
import GuestRoute from './components/common/GuestRoute';
import MainLayout from './components/common/MainLayout';
import PrivateRoute from './components/common/PrivateRoute';
import ServerWakeNotice from './components/common/ServerWakeNotice';
import AdminDashboard from './pages/AdminDashboard';
import BookingPage from './pages/BookingPage';
import CustomerOrders from './pages/CustomerOrders';
import EmployeeManagement from './pages/EmployeeManagement';
import ForgotPassword from './pages/ForgotPassword';
import HomePage from './pages/HomePage';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import OrderManagement from './pages/OrderManagement';
import PaymentResult from './pages/PaymentResult';
import ProfilePage from './pages/ProfilePage';
import PromotionManagement from './pages/PromotionManagement';
import Register from './pages/Register';
import ServiceManagement from './pages/ServiceManagement';
import ServiceDetailPage from './pages/ServiceDetailPage';
import MyPromotionsPage from './pages/MyPromotionsPage';
import ShipperPage from './pages/ShipperPage';
import HandoverPage from './pages/HandoverPage';
import ReviewManagement from './pages/ReviewManagement';
import StaffRedirect from './components/common/StaffRedirect';

/**
 * Bản đồ route. Các vai trò khớp với backend:
 *   CUSTOMER        -> đặt đơn, xem đơn của mình
 *   ADMIN, EMPLOYEE -> quản lý đơn hàng, giao đơn cho shipper
 *   SHIPPER         -> trang giao nhận (lấy đồ, giao đồ, chụp ảnh, thu tiền)
 *   ADMIN           -> thống kê, bàn giao, dịch vụ, mã giảm giá, nhân viên
 * Nhân viên / shipper / admin không thấy trang chủ của khách (StaffRedirect).
 */
export default function App() {
  return (
    <>
    {/* báo "máy chủ đang khởi động" khi backend (gói free) vừa thức dậy, hiện ở mọi trang kể cả trang đăng nhập */}
    <ServerWakeNotice />
    <Routes>
      {/* các trang xác thực: toàn màn hình, không có Navbar/Footer. GuestRoute đẩy người đã đăng nhập đi chỗ khác (và xử lý
          redirect right after login / OTP verification / Google sign-in) */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>

      <Route element={<MainLayout />}>
        {/* công khai */}
        <Route index element={<StaffRedirect><HomePage /></StaffRedirect>} />
        <Route path="services/:id" element={<StaffRedirect><ServiceDetailPage /></StaffRedirect>} />

        {/* mọi người đã đăng nhập (VNPay chuyển trình duyệt về đây) */}
        <Route element={<PrivateRoute />}>
          <Route path="payment/result" element={<PaymentResult />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* khách hàng */}
        <Route element={<PrivateRoute roles={['CUSTOMER']} />}>
          <Route path="booking" element={<BookingPage />} />
          <Route path="my-orders" element={<CustomerOrders />} />
          <Route path="my-promotions" element={<MyPromotionsPage />} />
        </Route>

        {/* nhân viên */}
        <Route element={<PrivateRoute roles={['ADMIN', 'EMPLOYEE']} />}>
          <Route path="admin/orders" element={<OrderManagement />} />
          <Route path="admin/reviews" element={<ReviewManagement />} />
        </Route>
        <Route element={<PrivateRoute roles={['SHIPPER']} />}>
          <Route path="shipper" element={<ShipperPage />} />
        </Route>
        <Route element={<PrivateRoute roles={['ADMIN']} />}>
          <Route path="admin/dashboard" element={<AdminDashboard />} />
          <Route path="admin/handovers" element={<HandoverPage />} />
          <Route path="admin/services" element={<ServiceManagement />} />
          <Route path="admin/promotions" element={<PromotionManagement />} />
          <Route path="admin/employees" element={<EmployeeManagement />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  );
}
