import axiosClient from './axiosClient';

/**
 * Hỏi bot hỗ trợ. Dùng được cho khách vãng lai; khi có token lưu sẵn axiosClient sẽ gửi kèm, để bot tra được
 * đơn của chính người gọi. `silent401`: token hết hạn không được đẩy khách tới /login chỉ vì họ chat.
 * Trả về { reply, intent }.
 */
export const askChatbot = (message) => axiosClient.post('/chatbot/ask', { message }, { silent401: true });
