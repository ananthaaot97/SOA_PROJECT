import axiosInstance from './axiosInstance';

export const userProfileApi = {
  getProfile: async () => {
    const { data } = await axiosInstance.get('/users/profile');
    return data;
  },

  updateProfile: async (payload) => {
    const { data } = await axiosInstance.put('/users/profile', payload);
    return data;
  },

  uploadProfileImage: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await axiosInstance.post('/users/profile/image', formData, {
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
    const { data } = await axiosInstance.delete('/users/profile/image');
    return data;
  },
};
