const TOKEN_KEY = 'interntrack_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Small fetch wrapper: adds the JWT, parses JSON, and throws Errors with readable messages.
async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running.');
  }

  let data;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) {
      throw new Error('The API returned an unreadable error. Check that the server is running and inspect its terminal.');
    }
    data = {};
  }
  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong');
    err.status = res.status;
    err.fields = data.errors || [];
    throw err;
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  requestPasswordReset: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, password) => request('/auth/reset-password', { method: 'POST', body: { token, password } }),
  me: () => request('/auth/me'),
  listApplications: ({ status, q, sort }) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    if (sort) params.set('sort', sort);
    return request(`/applications?${params}`);
  },
  stats: () => request('/applications/stats'),
  exportApplications: async (format) => {
    let response;
    try {
      const token = tokenStore.get();
      response = await fetch(`/api/applications/export?format=${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      throw new Error('Cannot reach the server. Check that the API is running.');
    }
    if (!response.ok) {
      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error('The API returned an unreadable error. Check that the server is running.');
      }
      throw new Error(data.message || 'Could not export applications');
    }
    return response.blob();
  },
  importJobPage: (url) => request('/applications/import', { method: 'POST', body: { url } }),
  createApplication: (body) => request('/applications', { method: 'POST', body }),
  updateApplication: (id, body) => request(`/applications/${id}`, { method: 'PUT', body }),
  updateReminderAction: (id, body) => request(`/applications/${id}/reminder-actions`, { method: 'PATCH', body }),
  addApplicationActivity: (id, text) => request(`/applications/${id}/activity`, { method: 'POST', body: { text } }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
};
