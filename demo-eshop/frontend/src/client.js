/**
 * The calls the shop UI makes to its backend.
 * @example const client = createClient("http://localhost:8080"); await client.products();
 */
export function createClient(base) {
  const json = async (path, body) => {
    const res = await fetch(base + path, body ? { method: "POST", body: JSON.stringify(body) } : undefined);
    if (!res.ok) throw new Error(`${path} returned ${res.status}`);
    return res.json();
  };
  return {
    products: () => json("/api/products"),
    cartTotal: (items) => json("/api/cart/total", { items }),
    login: (user, password) => json("/api/login", { user, password }),
  };
}
