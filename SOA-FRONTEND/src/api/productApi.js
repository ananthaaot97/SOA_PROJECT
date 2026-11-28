import axiosInstance from './axiosInstance';

export const productApi = {
  async getAllProducts() {
    const { data } = await axiosInstance.get('/products');
    return Array.isArray(data) ? data : [];
  },

  async getProductById(id) {
    const { data } = await axiosInstance.get(`/products/${id}`);
    return data;
  },

  async createProduct({ name, price, quantity, imageUrl }) {
    const { data } = await axiosInstance.post('/products', {
      name: name.trim(),
      price: Number(price),
      quantity: Number(quantity),
      imageUrl: imageUrl?.trim() || null,
    });
    return data;
  },

  async updateProduct(id, { name, price, quantity, imageUrl }) {
    const payload = {
      name: name.trim(),
      price: Number(price),
      quantity: Number(quantity),
    };
    if (imageUrl !== undefined) {
      payload.imageUrl = imageUrl === null ? '' : imageUrl.trim();
    }
    const { data } = await axiosInstance.put(`/products/${id}`, payload);
    return data;
  },

  /**
   * Calls PUT /products/{id}/stock.
   * Note: Backend ProductService.reduceStock subtracts `quantity` from current stock.
   */
  async reduceProductStock(id, quantity) {
    const { data } = await axiosInstance.put(`/products/${id}/stock`, {
      quantity: Number(quantity),
    });
    return data;
  },

  async deleteProduct(id) {
    const { data } = await axiosInstance.delete(`/products/${id}`);
    return data;
  },

  async getProductsByVendorId(vendorId) {
    const { data } = await axiosInstance.get(`/products/vendor/${vendorId}`);
    return Array.isArray(data) ? data : [];
  },
};
