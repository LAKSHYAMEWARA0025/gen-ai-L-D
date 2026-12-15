# Week 1 — LLM apps, tools and agents

Six Express backends. Setup and run instructions are in the [root README](../README.md).

| # | Assignment | Folder | Endpoint | Port | Keys needed |
| --- | --- | --- | --- | --- | --- |
| 01 | AI Customer Support Assistant | `01-customer-support` | `POST /support/reply` | 3001 | Gemini |
| 02 | AI Interview Feedback System | `02-interview-evaluator` | `POST /interview/evaluate` | 3002 | Gemini |
| 03 | AI Career Research Assistant | `03-career-research` | `POST /career/analyze` | 3003 | Gemini, Tavily |
| 04 | AI University Helpdesk Agent | `04-university-helpdesk` | `POST /helpdesk/chat` | 3004 | Gemini |
| 05 | AI Smart Expense Assistant | `05-expense-assistant` | `POST /expenses/chat` | 3005 | Gemini |
| 06 | AI Shopping Advisor | `06-shopping-advisor` | `POST /shopping/chat` | 3006 | Gemini, Tavily |

## Responses (all endpoints)

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ "response": "<text>" }` | success; only the final text, never tool calls or tool output |
| 400 | `{ "error": "<what is wrong>" }` | invalid or missing fields, or malformed JSON; the model is not called |
| 502 | `{ "error": "AI service failed" }` | the model or search call failed, or returned no text |

## Endpoints

Ready-to-send examples for every acceptance scenario are in [`requests.http`](requests.http)
(open it with the VS Code "REST Client" extension, or copy the bodies into Postman).

### 01 `POST /support/reply`

```json
{ "customerName": "Rahul", "complaint": "I received a damaged product yesterday.", "tone": "professional" }
```

All three fields are required strings; `tone` is `professional`, `friendly` or `apologetic`. Uses the native
`@google/genai` SDK with one reusable client. The four company policies are passed as context, and the complaint
is fenced off as customer data.

### 02 `POST /interview/evaluate`

```json
{
  "topic": "JavaScript",
  "difficulty": "beginner",
  "question": "What is a closure in JavaScript?",
  "candidateAnswer": "A closure is when a function is inside another function."
}
```

Four required non-empty strings. Uses LangChain `llm.invoke()` (no agent). The response has six labelled lines:
Score, Verdict, Strengths, Missing concepts, Improved answer, Follow-up.
**Bonus:** optional `referenceAnswer` string to grade against.

### 03 `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

`currentSkills` must be an array of strings (empty is allowed). Uses `createAgent()` with Tavily Search.
**Bonus:** optional `weeksAvailable` (whole number 1 to 52, default 4) sets the roadmap length.

### 04 `POST /helpdesk/chat`

```json
{ "prompt": "What happens if my attendance is 70%?" }
```

One custom tool, `get_university_information(topic)`, with a Zod schema. The system prompt names the topics but
contains none of the policies, so every fact has to come through the tool.

### 05 `POST /expenses/chat`

```json
{ "prompt": "Where am I spending the most money and how much budget is left?" }
```

Tools: `get_total_expenses`, `get_category_expenses`, `get_expense_breakdown`, `get_budget_status` (accepts an
optional `proposedAmount` for "can I spend another X?"). All arithmetic is JavaScript.
**Bonus:** `add_expense`. It writes only when the request body carries `"authorizeWrite": true`; that check is
application code, so wording in the prompt cannot bypass it. Data is in memory and resets on restart.

### 06 `POST /shopping/chat`

```json
{ "prompt": "I need a laptop within 60000 with at least 16GB RAM. What should I buy from your store?" }
```

Tools: `search_product`, `filter_products` (inclusive `maxPrice`, optional `minRamGB`), `check_stock`, plus
Tavily Search for online comparisons. **Bonus:** `calculate_bundle_price` for combined price against a budget.

## Tool execution logs

Every tool prints a line when it actually runs, for example:

```
[tool] get_university_information topic="fees" -> found=true
[agent trace] get_university_information {"topic":"fees"}
```

`[tool]` lines come from inside the tool callback; `[agent trace]` lines list the calls the model requested.

