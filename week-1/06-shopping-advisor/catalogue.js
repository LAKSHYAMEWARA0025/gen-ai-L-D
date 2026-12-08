// Deterministic store logic. No AI in this file. All prices are fictional and in INR.

export const products = [
  { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45000, stock: 8, ram: "8GB" },
  { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55000, stock: 5, ram: "16GB" },
  { id: 3, name: "MacBook Air", category: "laptop", price: 90000, stock: 3, ram: "16GB" },
  { id: 4, name: "Dell Inspiron", category: "laptop", price: 60000, stock: 0, ram: "16GB" },
  { id: 5, name: "Logitech Mouse", category: "accessories", price: 1500, stock: 20 },
  { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3500, stock: 12 },
];

export const CURRENCY = "INR";

const normalize = (text) => String(text ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const singular = (word) => word.replace(/s$/, "");

// "16GB" -> 16. Products with no RAM field (accessories) give null.
export function ramInGB(ram) {
  const match = /^(\d+(?:\.\d+)?)\s*gb$/i.exec(String(ram ?? "").trim());
  return match ? Number(match[1]) : null;
}

// What tools return for a product: store facts plus an explicit availability flag.
const describe = (product) => ({
  name: product.name,
  category: product.category,
  price: product.price,
  currency: CURRENCY,
  ...(product.ram ? { ram: product.ram } : {}),
  stock: product.stock,
  available: product.stock > 0,
});

// Exact name first (ignoring case and spacing), then a partial match ("vivobook", "macbook").
function findProduct(productName, catalogue) {
  const wanted = normalize(productName);
  if (!wanted) return undefined;
  return (
    catalogue.find((product) => normalize(product.name) === wanted) ??
    catalogue.find((product) => normalize(product.name).includes(wanted) || wanted.includes(normalize(product.name)))
  );
}

const notFound = (productName) => ({
  found: false,
  productName: String(productName ?? "").trim(),
  message: "This product is not in the store catalogue.",
});

export function searchProduct(productName, catalogue = products) {
  const product = findProduct(productName, catalogue);
  return product ? { found: true, product: describe(product) } : notFound(productName);
}

export function checkStock(productName, catalogue = products) {
  const product = findProduct(productName, catalogue);
  if (!product) return notFound(productName);
  return { found: true, name: product.name, stock: product.stock, available: product.stock > 0 };
}

// maxPrice is inclusive. A RAM requirement excludes products that have no RAM value.
// Out-of-stock matches are returned with available=false so the agent can disclose them.
export function filterProducts({ category, maxPrice, minRamGB }, catalogue = products) {
  const wanted = singular(normalize(category));
  const matches = catalogue
    .filter((product) => singular(normalize(product.category)) === wanted)
    .filter((product) => maxPrice === undefined || product.price <= maxPrice)
    .filter((product) => {
      if (minRamGB === undefined) return true;
      const ram = ramInGB(product.ram);
      return ram !== null && ram >= minRamGB;
    })
    .sort((a, b) => a.price - b.price)
    .map(describe);

  return {
    count: matches.length,
    inStockCount: matches.filter((product) => product.available).length,
    products: matches,
    ...(matches.length === 0
      ? {
          message: "No products match these filters.",
          categories: [...new Set(catalogue.map((product) => product.category))],
        }
      : {}),
  };
}

// Bonus: combined price of selected products and quantities, checked against an optional budget.
export function calculateBundlePrice({ items, budget }, catalogue = products) {
  const lines = [];
  const problems = [];

  for (const { productName, quantity } of items) {
    const product = findProduct(productName, catalogue);
    if (!product) {
      problems.push(`"${productName}" is not in the store catalogue.`);
      continue;
    }
    if (product.stock < quantity) {
      problems.push(`${product.name}: ${quantity} requested but only ${product.stock} in stock.`);
    }
    lines.push({
      name: product.name,
      unitPrice: product.price,
      quantity,
      lineTotal: product.price * quantity,
      stock: product.stock,
    });
  }

  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const result = { currency: CURRENCY, items: lines, total, purchasableNow: problems.length === 0, problems };
  if (budget !== undefined) {
    result.budget = budget;
    result.withinBudget = total <= budget;
    result.difference = budget - total; // negative means over budget by that amount
  }
  return result;
}
