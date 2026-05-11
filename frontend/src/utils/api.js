import axios from "axios";

const api = axios.create({ baseURL: "http://localhost:5000/api" });

api.interceptors.request.use(config => {
  const token = localStorage.getItem("umoyo_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const PENDING_KEY = "umoyo_pending_sync";

function savePendingRequest(method, url, data, headers) {
  const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
  pending.push({ method, url, data, headers, timestamp: Date.now() });
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
}

function isNetworkError(error) {
  return !error.response && (error.code === "ERR_NETWORK" || error.message === "Network Error");
}

// Wrap POST/PUT requests: queue them if offline, otherwise pass through normally.
const originalPost = api.post.bind(api);
const originalPut = api.put.bind(api);

api.post = async function (url, data, config) {
  try {
    return await originalPost(url, data, config);
  } catch (err) {
    if (isNetworkError(err)) {
      const token = localStorage.getItem("umoyo_token");
      savePendingRequest("POST", url, data, token ? { Authorization: `Bearer ${token}` } : {});
      throw Object.assign(new Error("Saved offline — will sync when back online"), { queued: true });
    }
    throw err;
  }
};

api.put = async function (url, data, config) {
  try {
    return await originalPut(url, data, config);
  } catch (err) {
    if (isNetworkError(err)) {
      const token = localStorage.getItem("umoyo_token");
      savePendingRequest("PUT", url, data, token ? { Authorization: `Bearer ${token}` } : {});
      throw Object.assign(new Error("Saved offline — will sync when back online"), { queued: true });
    }
    throw err;
  }
};

export async function retryPendingRequests() {
  const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
  if (!pending.length) return 0;

  const failed = [];
  for (const req of pending) {
    try {
      await axios({ method: req.method, url: `http://localhost:5000/api${req.url}`, data: req.data, headers: req.headers });
    } catch {
      failed.push(req);
    }
  }

  if (failed.length) {
    localStorage.setItem(PENDING_KEY, JSON.stringify(failed));
  } else {
    localStorage.removeItem(PENDING_KEY);
  }

  return pending.length - failed.length;
}

export function getPendingCount() {
  return JSON.parse(localStorage.getItem(PENDING_KEY) || "[]").length;
}

export default api;
