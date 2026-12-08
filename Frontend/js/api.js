(() => {
  const cfg = window.PARKFIX_CONFIG || {};
  const base = (cfg.API_BASE_URL || "").replace(/\/$/, "");
  const tokenKey = "parkfix_token";

  async function request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    const token = localStorage.getItem(tokenKey);
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${base}${path}`, {
      ...options,
      headers,
      credentials: cfg.USE_COOKIES ? "include" : "same-origin"
    });
    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }

    if (!response.ok) {
      const message = data.message || data.error || `Request failed (${response.status})`;
      throw new Error(message);
    }
    return data;
  }

  window.ParkFixAPI = {
    register: (payload) => request("/register", { method: "POST", body: JSON.stringify(payload) }),
    login: async (payload) => {
      const data = await request("/login", { method: "POST", body: JSON.stringify(payload) });
      const token = data.token || data.access_token || data.accessToken;
      if (token) localStorage.setItem(tokenKey, token);
      if (data.user) localStorage.setItem("parkfix_user", JSON.stringify(data.user));
      return data;
    },
    parks: () => request("/parks"),
    reportComplaint: (payload) => request("/report-complaint", { method: "POST", body: JSON.stringify(payload) }),
    complaints: () => request("/complaints"),
    complaint: (id) => request(`/complaints/${encodeURIComponent(id)}`)
  };
})();
