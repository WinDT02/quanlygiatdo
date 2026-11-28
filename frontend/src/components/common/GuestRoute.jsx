import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { HOME_BY_ROLE } from '../../config/navigation';

/**
 * Dành cho các trang chỉ khách chưa đăng nhập nên thấy (đăng nhập, đăng ký, quên mật khẩu).
 * Khi người dùng đã xác thực - sẵn từ trước, hoặc vừa xong sau khi đăng nhập / xác minh OTP / đăng nhập Google - nó đưa
 * họ tới trang họ muốn vào ban đầu (state.from, do PrivateRoute đặt), nếu không thì về trang chủ theo vai trò.
 * Vì vậy các trang xác thực chỉ gọi loginSuccess() và không tự điều hướng.
 */
export default function GuestRoute() {
  const { isAuthenticated, loading, role } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }
  if (isAuthenticated) {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}` : (HOME_BY_ROLE[role] ?? '/');
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
