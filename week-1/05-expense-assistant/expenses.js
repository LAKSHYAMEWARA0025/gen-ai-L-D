// Deterministic business logic. No AI in this file: the same data always gives the same numbers.

const starterExpenses = [
  { id: 1, category: "food", amount: 450 },
  { id: 2, category: "travel", amount: 1200 },
  { id: 3, category: "shopping", amount: 2500 },
  { id: 4, category: "food", amount: 800 },
  { id: 5, category: "entertainment", amount: 1500 },
  { id: 6, category: "travel", amount: 600 },
  { id: 7, category: "food", amount: 950 },
  { id: 8, category: "shopping", amount: 3000 },
  { id: 9, category: "utilities", amount: 1800 },
  { id: 10, category: "entertainment", amount: 700 },
];

export const CURRENCY = "INR";

// In-memory store for one simulated month. Copies the starter data, so restarting the server resets it.
export function createExpenseStore(expenses = starterExpenses, monthlyBudget = 20000) {
  return { expenses: expenses.map((expense) => ({ ...expense })), monthlyBudget };
}

const normalizeCategory = (category) => String(category ?? "").trim().toLowerCase();

export function getTotalExpenses(store) {
  return store.expenses.reduce((sum, expense) => sum + expense.amount, 0);
}

// Amounts accumulated per category (not a count of records), highest first.
export function getExpenseBreakdown(store) {
  const totals = {};
  for (const { category, amount } of store.expenses) {
    totals[category] = (totals[category] ?? 0) + amount;
  }
  const categories = Object.entries(totals)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
  return { currency: CURRENCY, categories, highestCategory: categories[0] ?? null };
}

// Unknown categories give found=false (not a silent zero), so the agent can say nothing is recorded.
export function getCategoryExpenses(store, category) {
  const wanted = normalizeCategory(category);
  const matching = store.expenses.filter((expense) => expense.category === wanted);
  if (matching.length === 0) {
    return {
      found: false,
      category: wanted,
      message: "No expenses are recorded under this category.",
      recordedCategories: [...new Set(store.expenses.map((expense) => expense.category))],
    };
  }
  return {
    found: true,
    category: wanted,
    total: matching.reduce((sum, expense) => sum + expense.amount, 0),
    transactions: matching.length,
    currency: CURRENCY,
  };
}

// proposedAmount is optional: when given, the "can I afford X?" arithmetic is also done here in JavaScript.
export function getBudgetStatus(store, proposedAmount) {
  const totalSpent = getTotalExpenses(store);
  const remaining = store.monthlyBudget - totalSpent;
  const status = {
    currency: CURRENCY,
    monthlyBudget: store.monthlyBudget,
    totalSpent,
    remaining,
    overBudget: remaining < 0,
  };
  if (proposedAmount !== undefined) {
    const remainingAfter = remaining - proposedAmount;
    status.proposedPurchase = {
      amount: proposedAmount,
      withinBudget: remainingAfter >= 0,
      remainingAfterPurchase: remainingAfter,
      exceedsBudgetBy: remainingAfter < 0 ? -remainingAfter : 0,
    };
  }
  return status;
}

// Bonus. `authorized` is decided by application code (the HTTP layer), never by the model.
export function addExpense(store, { category, amount }, { authorized }) {
  if (authorized !== true) {
    return {
      added: false,
      reason:
        'Not authorized. Nothing was changed. The user must resend the request with "authorizeWrite": true in the JSON body.',
    };
  }
  const cleanCategory = normalizeCategory(category);
  if (!cleanCategory) return { added: false, reason: "A category is required." };
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    return { added: false, reason: "The amount must be a positive number." };
  }
  const expense = {
    id: store.expenses.reduce((max, item) => Math.max(max, item.id), 0) + 1,
    category: cleanCategory,
    amount,
  };
  store.expenses.push(expense);
  return {
    added: true,
    expense,
    note: "Saved in memory only; it will be lost when the server restarts.",
    budget: getBudgetStatus(store),
  };
}
