import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HOME_BY_ROLE, STAFF_ROLES } from '../../config/navigation';

/**
 * Bọc trang chủ: admin / nhân viên / shipper không cần trang bán hàng của khách,
 * nên vào "/" (hay bấm logo) là được đưa thẳng tới trang làm việc của vai trò mình.
 */
export default function StaffRedirect({ children }) {
  const { isAuthenticated, role } = useAuth();
  if (isAuthenticated && STAFF_ROLES.includes(role)) {
    return <Navigate to={HOME_BY_ROLE[role]} replace />;
  }
  return children;
}
