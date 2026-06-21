import { api } from './auth.js';

export const assistMessage = async (message, mode, accessToken) => {
  try {
    const response = await api.post(
      '/api/ai/assist',
      { message, mode },
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    return response.data;
  } catch (error) {
    throw error.response?.data || { success: false, message: 'Failed to get AI assistance' };
  }
};
