import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export function createGroup(accessToken, groupData) {
  return axios.post(`${API_URL}/api/groups`, groupData, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function getGroups(accessToken) {
  return axios.get(`${API_URL}/api/groups`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function addMember(accessToken, groupId, userId) {
  return axios.post(`${API_URL}/api/groups/${groupId}/members`, { userId }, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function removeMember(accessToken, groupId, userId) {
  return axios.delete(`${API_URL}/api/groups/${groupId}/members/${userId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function deleteGroup(accessToken, groupId) {
  return axios.delete(`${API_URL}/api/groups/${groupId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
