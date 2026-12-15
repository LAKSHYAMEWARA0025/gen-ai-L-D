# gen-ai-L&D

Solutions to the AI Engineering L&D assignments from
[mrinal1224/L-D-AI-Engineering-2028-A](https://github.com/mrinal1224/L-D-AI-Engineering-2028-A/tree/main/assignments).

Stack: JavaScript (ES modules), Node.js 20+, Express, the Gemini SDK, LangChain, Tavily, Zod, MongoDB/Mongoose and React.

| Week | Topic | Assignments | Details |
| --- | --- | --- | --- |
| 1 | Gemini SDK, LangChain, Tavily, custom tools, agents | 6 Express backends | [week-1/README.md](week-1/README.md) |
| 2 | AI inside MERN apps: preview/confirm, saved context, human approval | 3 features (API + React) | [week-2/README.md](week-2/README.md) |
| 3 | Conversation memory: stateless → array → Map → MongoDB | 3 milestones (API + React) | [week-3/README.md](week-3/README.md) |

## Setup

```bash
npm install            # servers and tests
npm run web:install    # React client (weeks 2 and 3)
cp .env.example .env   # then put your real keys in .env (it is git-ignored)
```

| Variable | Used by | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | everything | Google AI Studio key |
| `GEMINI_MODEL` | everything | defaults to `gemini-3.5-flash-lite` |
| `TAVILY_API_KEY` | week 1: 03 and 06 | Tavily search key |
| `MONGO_URI` | weeks 2 and 3 | optional, see MongoDB below |
| `API_PORT` | weeks 2 and 3 | defaults to 4000 |
| `TRACE_MODEL_INPUT` | week 3 | set to `1` to print what is sent to the model |

## Run

**Week 1** — one server per assignment:

```bash
npm run a1   # ... up to: npm run a6     (ports 3001-3006)
```

**Weeks 2 and 3** — one API and one React client, in two terminals:

```bash
npm run api   # http://localhost:4000/api
npm run web   # http://localhost:5173
```

The client's sidebar has one page per UI assignment. `npm run w3:stages` runs the Week 3 memory-stage
comparison in the terminal.

### MongoDB

Set `MONGO_URI` in `.env` to use your own MongoDB (local install or Atlas).

If `MONGO_URI` is empty, `npm run api` starts a bundled development MongoDB (the `mongodb-memory-server`
package) with its data in `.mongo-data/`, so nothing has to be installed and data still survives a server
restart. The first run downloads the MongoDB binary once. This fallback is for local development only.

## Tests

```bash
npm test   # 89 tests, no API keys and no MongoDB install needed
```

The tests replace Gemini with a scripted fake model and use a throwaway in-memory MongoDB. They check what the
code is responsible for: validation (400), missing records (404), state conflicts (409), provider failures
(502), database failures (500), what gets saved and when, calculations, tool schemas, and exactly which
messages are sent to the model. They do not measure the quality of real model answers; for that, run the
servers with real keys and use the `requests.http` file in each week's folder.

## Project layout

```
shared/     .env loading, the LangChain model client, Express helpers for week 1
mern/       the week 2 + 3 API: app, database connection, the single model-calling service, error handling
week-1/     NN-name/  one Express app per assignment
week-2/     NN-name/  models, prompt(s), service, controller, routes for each feature
week-3/     01-memory-tutor/ (stages, Map store, chat handler)   03-persistent-history/ (MongoDB store, history API)
web/        React client (Vite): one page per UI assignment in web/src/pages/
tests/      node:test suites
```

## Note for Windows

This folder's name contains `&`, which breaks the command shims npm creates on Windows (for example `vite`
or `npx vite` fail with "is not recognized"). The scripts here avoid it by calling tools through `node`
directly, so use `npm run web` rather than `npx vite`.
