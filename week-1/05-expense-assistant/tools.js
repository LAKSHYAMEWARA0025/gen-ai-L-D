import { tool } from "@langchain/core/tools";
import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import {
  addExpense,
  createExpenseStore,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "./expenses.js";

// Per-request permission set by the HTTP layer. The add_expense tool reads it; the model cannot change it.
export const requestContext = new AsyncLocalStorage();

const logged = (name, input, result) => {
  console.log(`[tool] ${name} ${JSON.stringify(input)} -> ${JSON.stringify(result)}`);
  return JSON.stringify(result);
};

export function createExpenseTools(store = createExpenseStore()) {
  const totalTool = tool(
    async (input) => logged("get_total_expenses", input, { currency: "INR", totalSpent: getTotalExpenses(store) }),
    {
      name: "get_total_expenses",
      description: "Total amount spent this month across all categories, in INR.",
      schema: z.object({}),
    },
  );

  const categoryTool = tool(
    async (input) => logged("get_category_expenses", input, getCategoryExpenses(store, input.category)),
    {
      name: "get_category_expenses",
      description:
        "Amount spent this month in one category, in INR. Returns found=false when no expenses are recorded for it.",
      schema: z.object({
        category: z.string().describe('Expense category in lowercase, e.g. "food", "travel", "shopping"'),
      }),
    },
  );

  const breakdownTool = tool(
    async (input) => logged("get_expense_breakdown", input, getExpenseBreakdown(store)),
    {
      name: "get_expense_breakdown",
      description:
        "Spending grouped by category in INR, highest first, plus the highest category. " +
        "Use for 'where does my money go', comparisons between categories and saving suggestions.",
      schema: z.object({}),
    },
  );

  const budgetTool = tool(
    async (input) => logged("get_budget_status", input, getBudgetStatus(store, input.proposedAmount)),
    {
      name: "get_budget_status",
      description:
        "Monthly budget, total spent and remaining balance in INR. To check whether a planned purchase is " +
        "affordable, pass proposedAmount and the tool returns the exact shortfall or balance left after it.",
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .finite()
          .optional()
          .describe("Optional planned extra spend in INR to test against the remaining budget"),
      }),
    },
  );

  // Bonus tool: writes only when the HTTP request itself carried authorizeWrite: true.
  const addExpenseTool = tool(
    async (input) =>
      logged(
        "add_expense",
        input,
        addExpense(store, input, { authorized: requestContext.getStore()?.authorizeWrite === true }),
      ),
    {
      name: "add_expense",
      description:
        "Record a new expense in memory. Only call when the user explicitly asks to add or record an expense. " +
        "The server refuses unless the request was authorized; if refused, relay the reason to the user.",
      schema: z.object({
        category: z.string().min(1).describe("Expense category in lowercase"),
        amount: z.number().positive().finite().describe("Amount in INR, greater than zero"),
      }),
    },
  );

  return [totalTool, categoryTool, breakdownTool, budgetTool, addExpenseTool];
}

export const EXPENSE_SYSTEM_PROMPT = `You are a personal expense assistant. All amounts are in INR for one month.

- Every number you state must come from a tool result. Never do arithmetic yourself and never estimate.
- Pick tools by what the question needs; combined questions need several calls (for example the breakdown and the budget status).
- "Can I spend another X?" -> call get_budget_status with proposedAmount = X and report its result exactly.
- If a category has no recorded expenses (found=false), say so; do not treat it as zero spending or guess.
- Suggestions for saving money are your advice, not data: base them on the actual breakdown (name the categories and amounts) and present them as suggestions.
- Only call add_expense when the user explicitly asks to record an expense. If the tool refuses, explain what it said and do not claim anything was saved. When it succeeds, mention that the change is in memory only and resets when the server restarts.
- Reply in clear natural language, writing amounts like "INR 13,500". Do not mention tools or JSON.`;
