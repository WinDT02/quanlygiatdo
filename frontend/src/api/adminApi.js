import axiosClient from './axiosClient';

/** Các endpoint dùng cho trang nhân viên / admin. Mỗi hàm trả về phần JSON body (xem axiosClient). */

// ---- thống kê (ADMIN) ----
/** `days` = độ dài chuỗi doanh thu; trang thống kê hỏi 31 nên một lần gọi đủ cho hôm nay / 7 ngày / tháng này. */
export const fetchDashboardStats = (days = 31) => axiosClient.get('/admin/dashboard/stats', { params: { days } });
/** Báo cáo năm: doanh thu 12 tháng, khách mới / quay lại, gói dùng nhiều nhất trong năm và trong `month`. */
export const fetchReport = (year, month) => axiosClient.get('/admin/dashboard/report', { params: { year, month } });

// ---- bàn giao của shipper (ADMIN) ----
export const fetchHandovers = () => axiosClient.get('/admin/handovers');
export const fetchHandoverCount = () => axiosClient.get('/admin/handovers/count');
export const confirmHandover = (orderId) => axiosClient.put(`/admin/handovers/${orderId}/confirm`);

// ---- đơn hàng (ADMIN + EMPLOYEE) ----
/** Trả về PageResponse: { content, page, size, totalElements, totalPages, first, last }. Bộ lọc rỗng thì không gửi. */
export function searchOrders({ status, keyword, page = 0, size = 10 }) {
  const params = { page, size };
  if (status && status !== 'ALL') params.status = status;
  if (keyword?.trim()) params.keyword = keyword.trim();
  return axiosClient.get('/orders', { params });
}
/** `cashCollected = true` cùng với COMPLETED cũng đánh dấu đơn COD là PAID (một request, một giao dịch). */
export const updateOrderStatus = (id, status, cashCollected) =>
  axiosClient.put(`/orders/${id}/status`, cashCollected === undefined ? { status } : { status, cashCollected });
/** Nhân viên xác nhận đã thu tiền mặt của đơn COD (UNPAID -> PAID). Trả về đơn đã cập nhật. */
export const markOrderPaid = (id) => axiosClient.put(`/orders/${id}/mark-paid`);
/** Nhân viên nhập số ký vượt gói sau khi cân đồ (0 = xóa phụ thu). Trả về đơn đã cập nhật. */
export const setOrderOverweight = (id, overweightKg) => axiosClient.put(`/orders/${id}/overweight`, { overweightKg });
/** Nhân viên xác nhận đã thu tiền phụ thu vượt cân (tiền mặt). Trả về đơn đã cập nhật. */
export const markSurchargePaid = (id) => axiosClient.put(`/orders/${id}/surcharge-paid`);
export const assignOrderEmployee = (id, employeeId) => axiosClient.put(`/orders/${id}/assign`, { employeeId });
/** Shipper đang hoạt động (ADMIN + EMPLOYEE) và giao đơn cho shipper (shipperId = EmployeeResponse.id). */
export const fetchShippers = () => axiosClient.get('/orders/shippers');
export const assignOrderShipper = (id, shipperId) => axiosClient.put(`/orders/${id}/shipper`, { shipperId });
/** Nhân viên xác nhận đã hoàn tiền cho đơn đã thanh toán rồi bị hủy. */
export const markOrderRefunded = (id) => axiosClient.put(`/orders/${id}/refunded`);
/** Tạo đơn tại quầy: { customerName, phone, items: [{ serviceId, quantity }], note, paidNow }. */
export const createWalkInOrder = (body) => axiosClient.post('/orders/walk-in', body);

// ---- dịch vụ (ADMIN) ----
export const fetchAllServices = () => axiosClient.get('/services', { params: { all: true } }); // gồm cả INACTIVE
export const createService = (body) => axiosClient.post('/services', body);
export const updateService = (id, body) => axiosClient.put(`/services/${id}`, body);
/** Xóa mềm: backend đặt dịch vụ về INACTIVE (đơn cũ vẫn trỏ tới nó). */
export const deleteService = (id) => axiosClient.delete(`/services/${id}`);

// ---- nhân viên (ADMIN) ----
export const fetchEmployees = (status) => axiosClient.get('/admin/employees', { params: status ? { status } : {} });
/** Trả về { employee, temporaryPassword } - temporaryPassword chỉ có khi server tự sinh mật khẩu. */
export const createEmployee = (body) => axiosClient.post('/admin/employees', body);
/** Sửa nhân viên (id = EmployeeResponse.id): { fullName, phone, address, resetPassword }. Trả về { employee, temporaryPassword }. */
export const updateEmployee = (id, body) => axiosClient.put(`/admin/employees/${id}`, body);
/** `userId` là EmployeeResponse.userId (không phải id nhân viên). */
export const updateUserStatus = (userId, status) => axiosClient.put(`/admin/users/${userId}/status`, { status });

// ---- khuyến mãi (ADMIN) ----
export const fetchAllPromotions = () => axiosClient.get('/promotions', { params: { all: true } }); // gồm cả đã hết hạn / đã tắt
export const createPromotion = (body) => axiosClient.post('/promotions', body);
export const updatePromotion = (id, body) => axiosClient.put(`/promotions/${id}`, body);
/** Xóa mềm: backend đặt active=false (đơn cũ vẫn tham chiếu tới khuyến mãi). */
export const deletePromotion = (id) => axiosClient.delete(`/promotions/${id}`);

// ---- đánh giá của khách (ADMIN + EMPLOYEE) ----
/** Trả về PageResponse { content, page, totalPages, totalElements }. unreplied=true: chỉ những đánh giá chưa trả lời. */
export const fetchReviewsForStaff = ({ unreplied = false, rating, page = 0, size = 10 } = {}) =>
  axiosClient.get('/reviews/manage', { params: { unreplied, page, size, ...(rating ? { rating } : {}) } });
export const fetchUnrepliedReviewCount = () => axiosClient.get('/reviews/manage/unreplied-count');
/** content rỗng = gỡ câu trả lời. */
export const replyReview = (id, content) => axiosClient.put(`/reviews/${id}/reply`, { content });
