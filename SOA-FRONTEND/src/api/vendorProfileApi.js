import axiosInstance from './axiosInstance';

export const vendorProfileApi = {
  getProfile: async () => {
    const { data } = await axiosInstance.get('/vendors/profile');
    return data;
  },

  updateProfile: async (payload) => {
    const { data } = await axiosInstance.put('/vendors/profile', payload);
    return data;
  },

  uploadProfileImage: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await axiosInstance.post('/vendors/profile/image', formData, {
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(percent);
        }
      },
    });
    return data;
  },

  deleteProfileImage: async () => {
    const { data } = await axiosInstance.delete('/vendors/profile/image');
    return data;
  },
};
