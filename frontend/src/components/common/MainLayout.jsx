import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import ChatWidget from '../chat/ChatWidget';
import { useAuth } from '../../context/AuthContext';
import { STAFF_ROLES } from '../../config/navigation';

/** Khung trang: Navbar ở trên, trang theo route ở giữa, Footer ở dưới. Trợ lý chat chỉ dành cho khách. */
export default function MainLayout() {
  const { isAuthenticated, role } = useAuth();
  const isStaff = isAuthenticated && STAFF_ROLES.includes(role);
  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {!isStaff && <ChatWidget />}
    </div>
  );
}
