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

/** Trả về { paymentUrl, txnRef, expiresAt }. */
export const createVnpayUrl = (orderId) => axiosClient.get('/payment/create-vnpay-url', { params: { orderId } });

/** Tạo một lần thanh toán VNPay cho đơn và chuyển trình duyệt tới VNPay. Ném lỗi nếu không tạo được URL. */
export async function redirectToVnpay(orderId) {
  const { paymentUrl } = await createVnpayUrl(orderId);
  window.location.href = paymentUrl;
}
