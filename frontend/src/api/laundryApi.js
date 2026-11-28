import axiosClient from './axiosClient';

/** Các hàm bọc mỏng quanh endpoint backend dùng cho trang khách hàng. Mỗi hàm trả về JSON body. */

// ---- danh mục công khai ----
export const fetchServices = () => axiosClient.get('/services');
export const fetchPromotions = () => axiosClient.get('/promotions');
export const fetchServiceReviews = (serviceId, page = 0, size = 10) =>
  axiosClient.get(`/reviews/service/${serviceId}`, { params: { page, size } });

// ---- cần đăng nhập ----
export const checkPromotion = (code, subtotal) => axiosClient.post('/promotions/check', { code, subtotal });

export const createOrder = (payload) => axiosClient.post('/orders', payload);
export const fetchMyOrders = () => axiosClient.get('/orders/my-orders');
export const fetchOrder = (id) => axiosClient.get(`/orders/${id}`);
export const cancelOrder = (id) => axiosClient.put(`/orders/${id}/cancel`);

export const createReview = (orderId, rating, comment) => axiosClient.post('/reviews', { orderId, rating, comment });

/**
 * Trả về { paymentUrl, txnRef, expiresAt }.
 * purpose: 'ORDER' = trả tiền đơn, 'SURCHARGE' = trả tiền phụ thu vượt cân. Số tiền luôn do server lấy từ đơn.
 * Dùng POST vì mỗi lần gọi tạo một bản ghi thanh toán mới.
 */
export const createVnpayUrl = (orderId, purpose = 'ORDER') =>
  axiosClient.post('/payment/create-vnpay-url', null, { params: { orderId, purpose } });

/** Tạo một lần thanh toán VNPay và chuyển trình duyệt tới VNPay. Ném lỗi nếu không tạo được URL. */
export async function redirectToVnpay(orderId, purpose = 'ORDER') {
  const { paymentUrl } = await createVnpayUrl(orderId, purpose);
  window.location.href = paymentUrl;
}

/** Khách chọn trả phụ thu bằng tiền mặt (nhân viên thu khi giao đồ / khi khách tới tiệm). Trả về đơn đã cập nhật. */
export const chooseSurchargeCash = (orderId) => axiosClient.put(`/orders/${orderId}/surcharge-cash`);
