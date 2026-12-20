import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://electroxbackend.work.gd/api",
  headers: { "Content-Type": "application/json" },
});

// On startup, re-attach any saved token so a page refresh doesn't lose auth.
const savedToken = localStorage.getItem("electrox_token");
if (savedToken) api.defaults.headers.common.Authorization = `Bearer ${savedToken}`;

// If the token is invalid/expired, force back to the login screen.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("electrox_token");
      delete api.defaults.headers.common.Authorization;
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

/* ---------------- Auth / Users / Roles ---------------- */
export const login = (username, password) => api.post("/auth/login", { username, password });
export const getUsers = () => api.get("/users");
export const createUserAccount = (data) => api.post("/users", data);
export const updateUserAccount = (id, data) => api.put(`/users/${id}`, data);
export const deleteUserAccount = (id) => api.delete(`/users/${id}`);
export const getRoles = () => api.get("/roles");
export const createRole = (data) => api.post("/roles", data);
export const updateRole = (id, data) => api.put(`/roles/${id}`, data);
export const deleteRole = (id) => api.delete(`/roles/${id}`);

/* ---------------- Products ---------------- */
export const getProducts = (params, signal) => api.get("/products", { params, signal, timeout: 30000 });
export const getDemandSnapshot = () => api.get("/products/demand-snapshot", { responseType: "text" });
export const getProduct = (id, signal) => api.get(`/products/${id}`, { signal, timeout: 30000 });
export const createProduct = (data) => api.post("/products", data);
export const updateProduct = (id, data) => api.put(`/products/${id}`, data);
export const assignBox = (id, box_id) => api.patch(`/products/${id}/box`, { box_id });
export const adjustStock = (id, payload) => api.patch(`/products/${id}/stock`, payload);
export const deleteProduct = (id) => api.delete(`/products/${id}`);
export const uploadProductImage = (file) => {
  const formData = new FormData();
  formData.append("image", file);
  return api.post("/products/upload-image", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// Resolves a stored image path (e.g. "/uploads/products/xyz.jpg") to a full URL
export const resolveImageUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;
  const url = value.trim();
  if (/^data:image\//i.test(url)) return url;
  const base = (import.meta.env.VITE_API_URL || "https://electroxbackend.work.gd/api").replace(/\/api\/?$/, "");
  try {
    const parsed = new URL(url, new URL(base + "/", window.location.origin));
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    // Avoid blocked mixed-content images when opened from the HTTPS inventory.
    if (window.location.protocol === "https:" && parsed.protocol === "http:") parsed.protocol = "https:";
    return parsed.href;
  } catch { return null; }
};

// Only the inventory's own uploaded images have locally generated thumbnails.
export function resolveThumbnailUrl(value) {
  const original = resolveImageUrl(value);
  if (!original) return null;
  try {
    const url = new URL(original);
    const base = new URL((import.meta.env.VITE_API_URL || "https://electroxbackend.work.gd/api"), window.location.origin);
    if (window.location.protocol === "https:" && base.protocol === "http:") base.protocol = "https:";
    if (url.origin !== base.origin) return null;
    const match = url.pathname.match(/^\/uploads\/products\/([^/]+)$/);
    if (!match || !/\.(jpe?g|png|webp|gif|bmp|tiff?|ico|avif|heic|heif)$/i.test(match[1])) return null;
    url.pathname = "/uploads/product-thumbnails/" + match[1] + ".webp";
    return url.href;
  } catch { return null; }
}

/* ---------------- Boxes ---------------- */
export const getBoxes = () => api.get("/boxes");
export const getBox = (id) => api.get(`/boxes/${id}`);
export const createBox = (data) => api.post("/boxes", data);
export const updateBox = (id, data) => api.put(`/boxes/${id}`, data);
export const deleteBox = (id) => api.delete(`/boxes/${id}`);

/* ---------------- POS / Sales ---------------- */
export const checkout = (payload) => api.post("/pos/checkout", payload);
export const getSales = (params, signal) => api.get("/pos/sales", { params, signal, timeout: 30000 });
export const getSale = (id) => api.get(`/pos/sales/${id}`);

/* ---------------- Dashboard ---------------- */
export const getStats = (days) => api.get("/dashboard/stats", { params: { days } });
export const getTopSellers = (limit, days) => api.get("/dashboard/top-sellers", { params: { limit, days } });
export const getLowStock = (limit) => api.get("/dashboard/low-stock", { params: { limit } });
export const getRevenueGraph = (days) => api.get("/dashboard/revenue-graph", { params: { days } });

/* ---------------- Customers ---------------- */
export const getCustomers = () => api.get("/customers");
export const createCustomer = (data) => api.post("/customers", data);
export const updateCustomer = (id, data) => api.put(`/customers/${id}`, data);
export const deleteCustomer = (id) => api.delete(`/customers/${id}`);

/* ---------------- Stock Ledger ---------------- */
export const getStockLedger = (product_id) => api.get("/stock-ledger", { params: { product_id } });

// Merge legacy standalone subcategories and hierarchical category names.
export const reportParentCategory = (value) => {
  const parent = String(value ?? "").split(">")[0].trim();
  const key = parent.toLowerCase();
  if (["chargers", "battery chargers", "laptop chargers", "mobile chargers", "wireless chargers"].includes(key)) return "Chargers";
  if (["cables", "ac cables", "dc cables", "power cables", "mobile cables", "display cables", "network cables", "usb cables", "connectors", "others"].includes(key)) return "Cables";
  if (["sensor", "sensors"].includes(key)) return "Sensors";
  return parent || "Uncategorized";
};

export const mergeInventoryCategories = (rows) => {
  const groups = new Map();
  for (const source of rows) {
    const category = reportParentCategory(source.category);
    const key = category.toLowerCase();
    const row = groups.get(key) || { category, product_count: 0, units: 0, purchase_value: 0, sale_value: 0, potential_profit: 0 };
    for (const field of ["product_count", "units", "purchase_value", "sale_value", "potential_profit"]) {
      const value = Number(source[field]);
      if (!Number.isFinite(value)) throw new Error(`Invalid inventory value: ${field}`);
      row[field] += value;
    }
    groups.set(key, row);
  }
  return [...groups.values()].sort((a,b) => b.purchase_value - a.purchase_value || a.category.localeCompare(b.category));
};

export const getInventoryValue = async (days = 0) => {
  try {
    const response = await api.get("/reports/inventory-value", { params: { days } });
    if (!Array.isArray(response.data)) throw new Error("Invalid inventory response");
    return { ...response, data: mergeInventoryCategories(response.data) };
  } catch (error) {
    if ([401,403].includes(error.response?.status)) throw error;
    const response = await getProducts();
    const products = response.data;
    if (!Array.isArray(products)) throw new Error("Products API did not return a list");
    const dateKey = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
    const cutoff = dateKey(new Date(Date.now() - (days - 1) * 86400000));
    const groups = new Map();
    for (const p of products) {
      if (days) {
        if (!p.created_at || !Number.isFinite(new Date(p.created_at).getTime())) throw new Error("Missing product creation date");
        if (dateKey(new Date(p.created_at)) < cutoff) continue;
      }
      const category = reportParentCategory(p.category);
      const [units, cost, price] = [p.stock, p.cost_price, p.selling_price].map(Number);
      if (![units,cost,price].every(Number.isFinite)) throw new Error("Invalid product prices or stock");
      const row = groups.get(category) || { category, product_count: 0, units: 0, purchase_value: 0, sale_value: 0, potential_profit: 0 };
      row.product_count++;
      row.units += units;
      row.purchase_value += units * cost;
      row.sale_value += units * price;
      row.potential_profit += units * (price - cost);
      groups.set(category, row);
    }
    return { ...response, data: mergeInventoryCategories([...groups.values()]) };
  }
};

export default api;

