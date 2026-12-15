/**
 * Ảnh banner chạy ở đầu trang chủ.
 * Đang dùng ảnh miễn phí từ Unsplash (giấy phép Unsplash, dùng được cho web). Muốn dùng ảnh thật của tiệm:
 * chép ảnh vào thư mục frontend/public/banner/ (ví dụ 1.jpg) rồi đổi image thành '/banner/1.jpg'.
 * Ảnh nên ngang, khoảng 1600 x 700 px.
 */
const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&h=700&q=70`;

export const BANNERS = [
  {
    image: unsplash('1610678751896-8aed7ac465e5'),
    label: 'Giặt sấy theo kg',
    title: 'Giặt sạch, sấy khô, gấp gọn',
    text: 'Chọn một mốc 3, 6 hoặc 10 kg cho mỗi loại gói, biết trước giá tiền khi đặt.',
    cta: { to: '/booking', label: 'Đặt giặt ngay' },
  },
  {
    image: unsplash('1648627667032-d02d79b28066'),
    label: 'Gói giặt nhanh',
    title: 'Sáng gửi đồ, chiều có đồ',
    text: 'Gói giặt nhanh hoàn thành trong vòng 6 giờ cho những ngày cần gấp.',
    cta: { to: '/booking', label: 'Xem gói giặt nhanh' },
  },
  {
    image: unsplash('1765015981535-40522c75e509'),
    label: 'Giặt hấp · ủi',
    title: 'Vest, đầm, đồ vải mỏng',
    text: 'Giặt khô và ủi phẳng theo đúng chất liệu, kiểm tra từng món trước khi trả.',
    cta: { to: '/#bang-gia', label: 'Xem bảng giá' },
  },
  {
    image: unsplash('1639739767611-cc582846849f'),
    label: 'Lấy & giao tận nơi',
    title: 'Shipper tới tận nhà',
    text: 'Shipper của tiệm tới lấy đồ, giao trả và chụp ảnh bàn giao cho bạn.',
    cta: { to: '/booking', label: 'Hẹn shipper' },
  },
  {
    image: unsplash('1527986654082-0b5b3fef2632'),
    label: 'Chăn ga gối · giày',
    title: 'Đồ cồng kềnh để tiệm lo',
    text: 'Giặt sạch sâu chăn, ga, gối, đệm và vệ sinh giày các loại chất liệu.',
    cta: { to: '/#bang-gia', label: 'Xem dịch vụ' },
  },
];

export const BANNER_INTERVAL_MS = 5000;
