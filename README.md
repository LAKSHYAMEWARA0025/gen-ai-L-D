# gen-ai-L&D

Solutions to the AI Engineering L&D assignments from
[mrinal1224/L-D-AI-Engineering-2028-A](https://github.com/mrinal1224/L-D-AI-Engineering-2028-A/tree/main/assignments).

Stack: JavaScript (ES modules), Node.js 20+, Express, the Gemini SDK, LangChain, Tavily and Zod.

## Week 1

| # | Assignment | Folder | Endpoint | Port | Keys needed |
| --- | --- | --- | --- | --- | --- |
| 01 | AI Customer Support Assistant | `week-1/01-customer-support` | `POST /support/reply` | 3001 | Gemini |
| 02 | AI Interview Feedback System | `week-1/02-interview-evaluator` | `POST /interview/evaluate` | 3002 | Gemini |
| 03 | AI Career Research Assistant | `week-1/03-career-research` | `POST /career/analyze` | 3003 | Gemini, Tavily |
| 04 | AI University Helpdesk Agent | `week-1/04-university-helpdesk` | `POST /helpdesk/chat` | 3004 | Gemini |
| 05 | AI Smart Expense Assistant | `week-1/05-expense-assistant` | `POST /expenses/chat` | 3005 | Gemini |
| 06 | AI Shopping Advisor | `week-1/06-shopping-advisor` | `POST /shopping/chat` | 3006 | Gemini, Tavily |

## Setup

```bash
npm install
cp .env.example .env    # then put your real keys in .env (it is git-ignored)
```

| Variable | Used by | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | all | Google AI Studio key |
| `GEMINI_MODEL` | all | defaults to `gemini-3.5-flash-lite` |
| `TAVILY_API_KEY` | 03, 06 | Tavily search key |
| `PORT` | all | optional override of the port in the table above |

## Run

```bash
npm run a1   # ... up to: npm run a6
npm test     # 37 tests, no API keys needed
```

Each server reads the single `.env` in the repository root and stops at startup with a clear message if a key
is missing.

## Responses (all endpoints)

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ "response": "<text>" }` | success; only the final text, never tool calls or tool output |
| 400 | `{ "error": "<what is wrong>" }` | invalid or missing fields, or malformed JSON; the model is not called |
| 502 | `{ "error": "AI service failed" }` | the model or search call failed, or returned no text |

## Endpoints

Ready-to-send examples for every acceptance scenario are in [`week-1/requests.http`](week-1/requests.http)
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

## Project layout

```
shared/            config (.env loading), the LangChain model, Express helpers shared by all six apps
week-1/NN-name/    index.js  = creates the model/agent once and starts the server
                   app.js    = routes and validation (01-03, 05)
                   prompt.js = prompts (01, 02)
                   tools.js  = LangChain tools and the agent's system prompt (04-06)
                   expenses.js / catalogue.js = plain JavaScript business logic (05, 06)
tests/             node:test suites
```

## Tool execution logs

Every tool prints a line when it actually runs, for example:

```
[tool] get_university_information topic="fees" -> found=true
[agent trace] get_university_information {"topic":"fees"}
```

`[tool]` lines come from inside the tool callback; `[agent trace]` lines list the calls the model requested.

## What the tests cover

`npm test` checks validation (400), failure handling (502), the response shape, prompt construction, all
business logic against the assignments' reference values, each tool's Zod schema, and full agent runs in which
the real tools execute. In those tests Gemini is replaced by a scripted fake model, so they do not measure the
quality of real model answers or whether Gemini picks the right tool; check that by running the servers with
real keys and sending the requests in `week-1/requests.http`.
