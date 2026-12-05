
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://electroxbackend.work.gd/api",
  headers: { "Content-Type": "application/json" },
});

// Restore saved authentication token
const savedToken = localStorage.getItem("electrox_token");

if (savedToken) {
  api.defaults.headers.common.Authorization = `Bearer ${savedToken}`;
}

// Handle expired or invalid authentication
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

export const login = (username, password) =>
  api.post("/auth/login", { username, password });

export const getUsers = () => api.get("/users");

export const createUserAccount = (data) =>
  api.post("/users", data);

export const updateUserAccount = (id, data) =>
  api.put(`/users/${id}`, data);

export const deleteUserAccount = (id) =>
  api.delete(`/users/${id}`);

export const getRoles = () => api.get("/roles");

export const createRole = (data) =>
  api.post("/roles", data);

export const updateRole = (id, data) =>
  api.put(`/roles/${id}`, data);

export const deleteRole = (id) =>
  api.delete(`/roles/${id}`);

/* ---------------- Products ---------------- */

export const getProducts = (params) =>
  api.get("/products", { params });

export const getProduct = (id) =>
  api.get(`/products/${id}`);

export const createProduct = (data) =>
  api.post("/products", data);

export const updateProduct = (id, data) =>
  api.put(`/products/${id}`, data);

export const assignBox = (id, box_id) =>
  api.patch(`/products/${id}/box`, { box_id });

export const adjustStock = (id, payload) =>
  api.patch(`/products/${id}/stock`, payload);

export const deleteProduct = (id) =>
  api.delete(`/products/${id}`);

export const uploadProductImage = (file) => {
  const formData = new FormData();

  formData.append("image", file);

  return api.post("/products/upload-image", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

// Resolve stored image paths
export const resolveImageUrl = (url) => {
  if (!url) return null;

  if (/^https?:\/\//i.test(url)) return url;

  const base = (
    import.meta.env.VITE_API_URL ||
    "https://electroxbackend.work.gd/api"
  ).replace(/\/api\/?$/, "");

  return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
};

/* ---------------- Boxes ---------------- */

export const getBoxes = () => api.get("/boxes");

export const getBox = (id) =>
  api.get(`/boxes/${id}`);

export const createBox = (data) =>
  api.post("/boxes", data);

export const updateBox = (id, data) =>
  api.put(`/boxes/${id}`, data);

export const deleteBox = (id) =>
  api.delete(`/boxes/${id}`);

/* ---------------- POS / Sales ---------------- */

export const checkout = (payload) =>
  api.post("/pos/checkout", payload);

export const getSales = (params) =>
  api.get("/pos/sales", { params });

export const getSale = (id) =>
  api.get(`/pos/sales/${id}`);

/* ---------------- Dashboard ---------------- */

export const getStats = () =>
  api.get("/dashboard/stats");

export const getTopSellers = (limit) =>
  api.get("/dashboard/top-sellers", {
    params: { limit },
  });

export const getLowStock = () =>
  api.get("/dashboard/low-stock");

export const getRevenueGraph = (days) =>
  api.get("/dashboard/revenue-graph", {
    params: { days },
  });

/* ---------------- Customers ---------------- */

export const getCustomers = () =>
  api.get("/customers");

export const createCustomer = (data) =>
  api.post("/customers", data);

export const updateCustomer = (id, data) =>
  api.put(`/customers/${id}`, data);

export const deleteCustomer = (id) =>
  api.delete(`/customers/${id}`);

/* ---------------- Stock Ledger ---------------- */

export const getStockLedger = (product_id) =>
  api.get("/stock-ledger", {
    params: { product_id },
  });

/* ---------------- Inventory Valuation Reports ---------------- */

export const getInventoryValue = async () => {
  try {
    // First attempt to use the dedicated backend report API
    const response = await api.get(
      "/reports/inventory-value"
    );

    if (Array.isArray(response.data)) {
      return response;
    }

    throw new Error("Invalid inventory report response");

  } catch (err) {
    const status = err.response?.status;

    // Do not bypass authentication or permission errors
    if (status === 401 || status === 403) {
      throw err;
    }

    // Fallback: Calculate inventory values using Products API
    const response = await getProducts();

    if (!Array.isArray(response.data)) {
      throw new Error("Invalid products response");
    }

    const groups = new Map();

    for (const p of response.data) {
      const category =
        String(p.category ?? "").trim() ||
        "Uncategorized";

      const stock = Number(p.stock ?? 0);
      const cost = Number(p.cost_price ?? 0);
      const price = Number(p.selling_price ?? 0);

      if (
        ![stock, cost, price].every(Number.isFinite)
      ) {
        throw new Error(
          "Invalid product valuation data"
        );
      }

      const row = groups.get(category) || {
        category,
        product_count: 0,
        units: 0,
        purchase_value: 0,
        sale_value: 0,
        potential_profit: 0,
      };

      row.product_count += 1;

      row.units += stock;

      row.purchase_value += stock * cost;

      row.sale_value += stock * price;

      row.potential_profit += stock * (price - cost);

      groups.set(category, row);
    }

    return {
      ...response,
      data: [...groups.values()].sort(
        (a, b) =>
          b.purchase_value - a.purchase_value ||
          a.category.localeCompare(b.category)
      ),
    };
  }
};

export default api;

