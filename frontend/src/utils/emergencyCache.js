import api from "./api";

const REFRESH_MS = 10 * 60 * 1000; // 10 minutes

let cache      = null;
let lastFetch  = 0;
let initialized = false;

async function fetchAndStore() {
  try {
    const { data } = await api.get("/community/emergency-data");
    cache     = data;
    lastFetch = Date.now();
  } catch {
    // Silently keep stale cache; non-critical path
  }
}

export function initEmergencyCache() {
  if (initialized) return;
  initialized = true;
  fetchAndStore();
  setInterval(fetchAndStore, REFRESH_MS);
}

export function getEmergencyCache() {
  return cache;
}

export function refreshEmergencyCache() {
  return fetchAndStore();
}
