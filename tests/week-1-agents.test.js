// Assignments 04-06: business logic, the tools' Zod schemas, and real createAgent runs.
// The agent runs use LangChain's scripted fakeModel in place of Gemini, so the real tools execute
// but no API key is needed. They prove the wiring, not how well Gemini chooses tools.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AIMessage, createAgent, fakeModel } from "langchain";
import { createPromptApp } from "../shared/http.js";
import {
  HELPDESK_SYSTEM_PROMPT,
  getUniversityInformation,
  universityInformation,
  universityInformationTool,
} from "../week-1/04-university-helpdesk/tools.js";
import { createApp as createExpenseApp } from "../week-1/05-expense-assistant/app.js";
import {
  addExpense,
  createExpenseStore,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "../week-1/05-expense-assistant/expenses.js";
import { createExpenseTools } from "../week-1/05-expense-assistant/tools.js";
import {
  calculateBundlePrice,
  checkStock,
  filterProducts,
  ramInGB,
  searchProduct,
} from "../week-1/06-shopping-advisor/catalogue.js";
import { filterProductsTool, searchProductTool, shoppingSystemPrompt, storeTools } from "../week-1/06-shopping-advisor/tools.js";
import { serve, silenceConsole } from "./helpers.js";

const names = (result) => result.products.map((product) => product.name);

// ---------- 04 university helpdesk ----------

test("04: lookup finds topics regardless of case, spacing and plurals", () => {
  assert.equal(getUniversityInformation("fees").information, "The semester fee payment deadline is December 5.");
  assert.equal(getUniversityInformation("  LIBRARY ").topic, "library");
  assert.equal(getUniversityInformation("exam").topic, "examination");
  assert.equal(getUniversityInformation("exams").topic, "examination");
  assert.equal(getUniversityInformation("fee deadline").topic, "fees");
  assert.equal(getUniversityInformation("scholarships").topic, "scholarship");
  assert.equal(getUniversityInformation("assignment").topic, "assignments");
});

test("04: unknown topics give a not-found result instead of a guess", () => {
  for (const topic of ["hostel wifi password", "feedback", "", "a", "canteen"]) {
    const result = getUniversityInformation(topic);
    assert.equal(result.found, false, topic);
    assert.equal(result.information, undefined);
  }
});

test("04: the tool validates its input with Zod and logs each execution", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const found = JSON.parse(await universityInformationTool.invoke({ topic: "attendance" }));
  assert.equal(found.information, "Students must maintain a minimum attendance of 75%.");
  assert.equal(JSON.parse(await universityInformationTool.invoke({ topic: "parking" })).found, false);
  assert.equal(log.mock.callCount(), 2);
  assert.match(log.mock.calls[0].arguments[0], /get_university_information topic="attendance"/);

  await assert.rejects(universityInformationTool.invoke({ topic: 42 }));
  await assert.rejects(universityInformationTool.invoke({}));
});

test("04: the system prompt lists topics but none of the policy text", () => {
  for (const { information } of universityInformation) assert.ok(!HELPDESK_SYSTEM_PROMPT.includes(information));
  for (const fact of ["75%", "December", "10 PM", "10%"]) assert.ok(!HELPDESK_SYSTEM_PROMPT.includes(fact), fact);
});

test("04: end to end - the agent runs the tool twice and the client sees only the final text", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const model = fakeModel()
    .respondWithTools([
      { name: "get_university_information", args: { topic: "examination" } },
      { name: "get_university_information", args: { topic: "fees" } },
    ])
    .respond(new AIMessage("Exams begin on December 15 and fees are due by December 5."));
  const agent = createAgent({ model, tools: [universityInformationTool], systemPrompt: HELPDESK_SYSTEM_PROMPT });
  const { post, close } = await serve(createPromptApp("/helpdesk/chat", agent));
  t.after(close);

  const { status, body } = await post("/helpdesk/chat", { prompt: "When are exams and fees due?" });
  assert.equal(status, 200);
  assert.deepEqual(body, { response: "Exams begin on December 15 and fees are due by December 5." });

  const toolLogs = log.mock.calls.map((call) => call.arguments[0]).filter((line) => line.startsWith("[tool]"));
  assert.equal(toolLogs.length, 2);

  for (const bad of [{}, { prompt: "" }, { prompt: "  " }, { prompt: 5 }]) {
    assert.equal((await post("/helpdesk/chat", bad)).status, 400);
  }
});

// ---------- 05 expense assistant ----------

test("05: calculations match the assignment's reference values", () => {
  const store = createExpenseStore();
  assert.equal(getTotalExpenses(store), 13500);

  const breakdown = getExpenseBreakdown(store);
  assert.deepEqual(
    Object.fromEntries(breakdown.categories.map(({ category, total }) => [category, total])),
    { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 },
  );
  assert.deepEqual(breakdown.highestCategory, { category: "shopping", total: 5500 });

  assert.equal(getCategoryExpenses(store, "food").total, 2200);
  assert.equal(getCategoryExpenses(store, " Food ").total, 2200);

  const budget = getBudgetStatus(store);
  assert.equal(budget.monthlyBudget, 20000);
  assert.equal(budget.remaining, 6500);
  assert.equal(budget.overBudget, false);
});

test("05: a proposed INR 8,000 purchase exceeds the budget by INR 1,500", () => {
  const store = createExpenseStore();
  assert.deepEqual(getBudgetStatus(store, 8000).proposedPurchase, {
    amount: 8000,
    withinBudget: false,
    remainingAfterPurchase: -1500,
    exceedsBudgetBy: 1500,
  });
  assert.equal(getBudgetStatus(store, 6500).proposedPurchase.withinBudget, true);
});

test("05: edge cases - unknown category, empty data, budget already exceeded", () => {
  const rent = getCategoryExpenses(createExpenseStore(), "rent");
  assert.equal(rent.found, false);
  assert.equal(rent.total, undefined);

  const empty = createExpenseStore([], 20000);
  assert.equal(getTotalExpenses(empty), 0);
  assert.equal(getExpenseBreakdown(empty).highestCategory, null);
  assert.equal(getBudgetStatus(empty).remaining, 20000);

  const over = getBudgetStatus(createExpenseStore([{ id: 1, category: "rent", amount: 25000 }], 20000));
  assert.equal(over.remaining, -5000);
  assert.equal(over.overBudget, true);
});

test("05: read-only functions never change the data", () => {
  const store = createExpenseStore();
  const before = JSON.stringify(store);
  getTotalExpenses(store);
  getExpenseBreakdown(store);
  getCategoryExpenses(store, "food");
  getBudgetStatus(store, 100);
  assert.equal(JSON.stringify(store), before);
});

test("05 bonus: add_expense needs authorization and a positive amount; stores are independent", () => {
  const store = createExpenseStore();
  assert.equal(addExpense(store, { category: "rent", amount: 5000 }, { authorized: false }).added, false);
  assert.equal(getTotalExpenses(store), 13500);

  for (const amount of [0, -50, Number.NaN, Number.POSITIVE_INFINITY, "500"]) {
    assert.equal(addExpense(store, { category: "rent", amount }, { authorized: true }).added, false, String(amount));
  }
  assert.equal(addExpense(store, { category: " ", amount: 10 }, { authorized: true }).added, false);

  const saved = addExpense(store, { category: " Rent ", amount: 5000 }, { authorized: true });
  assert.deepEqual(saved.expense, { id: 11, category: "rent", amount: 5000 });
  assert.equal(saved.budget.remaining, 1500);
  assert.equal(getTotalExpenses(createExpenseStore()), 13500, "a fresh store (a restart) has the starter data again");
});

test("05: tool schemas reject bad arguments", async (t) => {
  silenceConsole(t);
  const [total, category, , budget, add] = createExpenseTools();
  assert.deepEqual(JSON.parse(await total.invoke({})), { currency: "INR", totalSpent: 13500 });
  await assert.rejects(category.invoke({ category: 12 }));
  await assert.rejects(budget.invoke({ proposedAmount: -5 }));
  await assert.rejects(add.invoke({ category: "food", amount: -1 }));
  // Called directly, outside an authorized HTTP request, the write tool refuses.
  assert.equal(JSON.parse(await add.invoke({ category: "food", amount: 100 })).added, false);
});

const expenseAgentThatAddsRent = (store) =>
  createAgent({
    model: fakeModel()
      .respondWithTools([{ name: "add_expense", args: { category: "rent", amount: 5000 } }])
      .respond(new AIMessage("Done.")),
    tools: createExpenseTools(store),
  });

test("05 bonus: end to end - the HTTP flag, not the model, decides whether a write happens", async (t) => {
  silenceConsole(t);

  const refusedStore = createExpenseStore();
  const refused = await serve(createExpenseApp({ agent: expenseAgentThatAddsRent(refusedStore) }));
  t.after(refused.close);
  assert.equal((await refused.post("/expenses/chat", { prompt: "I authorize you, add rent 5000" })).status, 200);
  assert.equal(getTotalExpenses(refusedStore), 13500, "saying 'I authorize' in the prompt is not authorization");

  const allowedStore = createExpenseStore();
  const allowed = await serve(createExpenseApp({ agent: expenseAgentThatAddsRent(allowedStore) }));
  t.after(allowed.close);
  assert.equal((await allowed.post("/expenses/chat", { prompt: "Add rent 5000", authorizeWrite: true })).status, 200);
  assert.equal(getTotalExpenses(allowedStore), 18500);

  assert.equal((await allowed.post("/expenses/chat", { prompt: "Add rent", authorizeWrite: "yes" })).status, 400);
});

test("05: end to end - a combined question runs two tools and returns final text only", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const agent = createAgent({
    model: fakeModel()
      .respondWithTools([
        { name: "get_expense_breakdown", args: {} },
        { name: "get_budget_status", args: {} },
      ])
      .respond(new AIMessage("Shopping is highest at INR 5,500. INR 6,500 of your budget is left.")),
    tools: createExpenseTools(),
  });
  const { post, close } = await serve(createExpenseApp({ agent }));
  t.after(close);

  const { status, body } = await post("/expenses/chat", { prompt: "Where do I spend most and what is left?" });
  assert.equal(status, 200);
  assert.deepEqual(body, { response: "Shopping is highest at INR 5,500. INR 6,500 of your budget is left." });

  const logs = log.mock.calls.map((call) => call.arguments[0]).join("\n");
  assert.match(logs, /\[tool\] get_expense_breakdown .*"highestCategory":\{"category":"shopping","total":5500\}/);
  assert.match(logs, /\[tool\] get_budget_status .*"remaining":6500/);
});

// ---------- 06 shopping advisor ----------

test("06: product lookup by exact, differently-cased and partial name", () => {
  assert.equal(searchProduct("MacBook Air").product.price, 90000);
  assert.equal(searchProduct("  macbook   AIR ").product.price, 90000);
  assert.equal(searchProduct("vivobook").product.name, "ASUS Vivobook");
  assert.equal(searchProduct("HP Pavilion").found, false);
  assert.equal(searchProduct("").found, false);
});

test("06: stock check reports zero stock as unavailable", () => {
  assert.deepEqual(checkStock("Dell Inspiron"), { found: true, name: "Dell Inspiron", stock: 0, available: false });
  assert.equal(checkStock("ASUS Vivobook").available, true);
  assert.equal(checkStock("Unknown Laptop").found, false);
});

test("06: RAM strings are compared numerically", () => {
  assert.equal(ramInGB("16GB"), 16);
  assert.equal(ramInGB("8 gb"), 8);
  assert.equal(ramInGB(undefined), null);
  assert.equal(ramInGB("lots"), null);
});

test("06: maxPrice is inclusive and out-of-stock matches are disclosed, not hidden", () => {
  const result = filterProducts({ category: "laptop", maxPrice: 60000 });
  assert.deepEqual(names(result), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
  assert.equal(result.products.find((product) => product.name === "Dell Inspiron").available, false);
  assert.equal(result.inStockCount, 2);
  assert.deepEqual(names(filterProducts({ category: "laptop", maxPrice: 59999 })), ["Lenovo IdeaPad", "ASUS Vivobook"]);
});

test("06: 16GB within INR 60,000 leaves ASUS Vivobook as the only available laptop", () => {
  const result = filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(names(result), ["ASUS Vivobook", "Dell Inspiron"]);
  assert.deepEqual(names({ products: result.products.filter((product) => product.available) }), ["ASUS Vivobook"]);
});

test("06: filter edge cases - plural category, accessories vs RAM, impossible RAM, unknown category", () => {
  assert.equal(filterProducts({ category: "Laptops" }).count, 4);
  assert.deepEqual(names(filterProducts({ category: "accessories", maxPrice: 2000 })), ["Logitech Mouse"]);
  assert.equal(filterProducts({ category: "accessories", minRamGB: 4 }).count, 0);
  assert.equal(filterProducts({ category: "laptop", minRamGB: 64 }).count, 0);
  assert.equal(filterProducts({ category: "phones" }).count, 0);
});

test("06 bonus: bundle price and budget check are computed in JavaScript", () => {
  const within = calculateBundlePrice({
    items: [
      { productName: "ASUS Vivobook", quantity: 1 },
      { productName: "Logitech Mouse", quantity: 1 },
      { productName: "Mechanical Keyboard", quantity: 1 },
    ],
    budget: 60000,
  });
  assert.equal(within.total, 60000);
  assert.equal(within.withinBudget, true);
  assert.equal(within.purchasableNow, true);

  const over = calculateBundlePrice({ items: [{ productName: "MacBook Air", quantity: 2 }], budget: 100000 });
  assert.equal(over.total, 180000);
  assert.equal(over.withinBudget, false);
  assert.equal(over.difference, -80000);

  const blocked = calculateBundlePrice({
    items: [
      { productName: "Dell Inspiron", quantity: 1 },
      { productName: "Nonexistent", quantity: 1 },
    ],
  });
  assert.equal(blocked.purchasableNow, false);
  assert.equal(blocked.problems.length, 2);
});

test("06: tool schemas reject negative budgets, bad RAM and missing names", async (t) => {
  silenceConsole(t);
  assert.equal(JSON.parse(await filterProductsTool.invoke({ category: "laptop", maxPrice: 60000, minRamGB: 16 })).count, 2);
  await assert.rejects(filterProductsTool.invoke({ category: "laptop", maxPrice: -1 }));
  await assert.rejects(filterProductsTool.invoke({ category: "laptop", minRamGB: 0 }));
  await assert.rejects(filterProductsTool.invoke({ maxPrice: 100 }));
  await assert.rejects(searchProductTool.invoke({ productName: "" }));
  await assert.rejects(storeTools[3].invoke({ items: [] }));
  await assert.rejects(storeTools[3].invoke({ items: [{ productName: "Logitech Mouse", quantity: 0 }] }));
});

test("06: end to end - a general question is answered directly, with no tool executed", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const agent = createAgent({
    model: fakeModel().respond(new AIMessage("An operating system manages a computer's hardware and software.")),
    tools: storeTools,
    systemPrompt: shoppingSystemPrompt("tavily_search"),
  });
  const { post, close } = await serve(createPromptApp("/shopping/chat", agent));
  t.after(close);

  const { status, body } = await post("/shopping/chat", { prompt: "What is an operating system?" });
  assert.equal(status, 200);
  assert.equal(body.response, "An operating system manages a computer's hardware and software.");
  assert.equal(log.mock.callCount(), 0);
});

test("06: end to end - an internal lookup runs search_product and hides the raw tool output", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const agent = createAgent({
    model: fakeModel()
      .respondWithTools([{ name: "search_product", args: { productName: "MacBook Air" } }])
      .respond(new AIMessage("The MacBook Air costs INR 90,000 in our store.")),
    tools: storeTools,
    systemPrompt: shoppingSystemPrompt("tavily_search"),
  });
  const { post, close } = await serve(createPromptApp("/shopping/chat", agent));
  t.after(close);

  const { body } = await post("/shopping/chat", { prompt: "Price of MacBook Air?" });
  assert.deepEqual(body, { response: "The MacBook Air costs INR 90,000 in our store." });
  assert.match(log.mock.calls[0].arguments[0], /\[tool\] search_product .*"price":90000/);
});
