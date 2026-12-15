import axiosClient from './axiosClient';

/** Endpoint của trang giao nhận (chỉ vai trò SHIPPER). Mỗi hàm trả về phần JSON body. */
export const fetchShipperOrders = () => axiosClient.get('/shipper/orders');
export const markPickedUp = (id) => axiosClient.put(`/shipper/orders/${id}/picked-up`);
/** photo: data URL ảnh đã nén; cashCollected: shipper xác nhận đã nhận đủ tiền mặt. */
export const markDelivered = (id, photo, cashCollected) => axiosClient.put(`/shipper/orders/${id}/delivered`, { photo, cashCollected });
export const markDeliveryFailed = (id) => axiosClient.put(`/shipper/orders/${id}/failed`);
