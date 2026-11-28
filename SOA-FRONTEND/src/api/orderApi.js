import axiosInstance from './axiosInstance';

export const orderApi = {
  async placeOrder({ productId, quantity }) {
    const { data } = await axiosInstance.post('/orders', {
      productId: Number(productId),
      quantity: Number(quantity),
    });
    return data;
  },

  async getMyOrders() {
    const { data } = await axiosInstance.get('/orders');
    return Array.isArray(data) ? data : [];
  },

  async getOrderById(id) {
    const { data } = await axiosInstance.get(`/orders/${id}`);
    return data;
  },
};
