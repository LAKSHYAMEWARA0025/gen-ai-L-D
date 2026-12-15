# Week 2 — AI inside MERN applications

Three features on one Express + MongoDB API (`npm run api`) with one React client (`npm run web`).
Setup and run instructions are in the [root README](../README.md).

| # | Assignment | Server code | React page |
| --- | --- | --- | --- |
| 01 | Personalized AI Study Plan Generator | [`01-study-plan/`](01-study-plan) | `web/src/pages/StudyPlans.jsx` |
| 02 | AI Interview Preparation Workspace | [`02-interview-prep/`](02-interview-prep) | `web/src/pages/InterviewPrep.jsx` |
| 03 | AI Project Submission Review Dashboard | [`03-project-review/`](03-project-review) | `web/src/pages/ProjectReview.jsx` |

Each server folder has the same shape: `models.js` (Mongoose), a prompt file, a service that calls the model,
`controller.js` (validation and persistence) and `routes.js`. The model client itself lives in
`shared/llm.js` and every call goes through `mern/llm.service.js`.

Status codes everywhere: **400** invalid input, **404** missing record, **409** conflicting state,
**502** model failure or empty answer, **500** database failure. Ready-to-send requests: [`requests.http`](requests.http).

## 01 Study plans

| Method and path | Body | Result |
| --- | --- | --- |
| `GET /api/goals`, `POST /api/goals`, `PATCH /api/goals/:id` | StudyPilot goal fields | goals |
| `POST /api/plans/preview` | `{ goalId }` | 200 `{ goalId, days, availableHours, goalVersion, generatedPlan, previewId }`. Saves nothing. |
| `POST /api/plans/confirm` | `{ goalId, goalVersion, generatedPlan, previewId? }` | 201 saved plan (`source: "ai"`). No model call. |
| `GET /api/plans`, `DELETE /api/plans/:id` | | saved plans |

- Days are inclusive UTC calendar days (`dates.js`); past deadlines and plans over 30 days are rejected before any model call.
- Confirm re-checks the deadline and compares `goalVersion` with the goal's current `updatedAt`; a goal edited after the preview gives 409.
- **Bonus:** `previewId` makes confirm idempotent. A unique index means the same preview can only ever be saved once; a repeat returns the existing plan with 200.

## 02 Interview prep

| Method and path | Body | Result |
| --- | --- | --- |
| `POST /api/profiles` | `{ role, experienceLevel, topics[] }` | 201 profile |
| `GET /api/profiles` | | 200 list |
| `POST /api/practice/generate` | `{ profileId, questionCount }` (1–10, default 5) | 201 saved PracticeSet |
| `POST /api/practice/review` | `{ profileId, question, answer, rubric? }` | 201 saved AnswerReview |
| `GET /api/profiles/:id/reviews` | | 200 that profile's reviews, newest first |
| `GET /api/profiles/:id/practice-sets` | | 200 saved question sets (extra, used by the page) |

- Separate system prompts for the interviewer and the evaluator (`prompts.js`).
- **Bonus:** `rubric` is `conceptual` (default) or `coding`, with different criteria.
- Saving a review is storage. It is not conversation memory: every model call is given the saved profile and
  the question again, and nothing from earlier reviews.

## 03 Project review

| Method and path | Body | Result |
| --- | --- | --- |
| `POST /api/rubrics`, `GET /api/rubrics` | `{ title, assignmentInstructions, criteria[{ name, description }] }` | 201 / list |
| `POST /api/submissions`, `GET /api/submissions` | `{ rubricId, projectName, summary, codeExcerpt? }` | 201 (`status: "pending"`) / list |
| `POST /api/submissions/:id/reviews` | | 201 new draft review |
| `GET /api/submissions/:id/reviews` | | 200 drafts and approved reviews, newest first |
| `PATCH /api/reviews/:id/approve` | `{ finalFeedback }` | 200 approved review; 409 if already approved |

- The rubric goes in the system prompt; the submission goes in the user message inside a `<submission>` block.
- `draftFeedback` (the model's text) is never modified. `finalFeedback` is written only by the approve endpoint.
- **Bonus:** each generate call adds a new draft, so drafts can be compared and an approved review is never overwritten.

## What the model does vs. what the code enforces

| The model (suggests text) | JavaScript and MongoDB (decide and enforce) |
| --- | --- |
| Writes the day-wise plan wording | Number of days, hour budget, the 30-day limit, past deadlines |
| | Whether a plan is saved at all, and that a stale or duplicate confirm is refused |
| Writes questions and feedback | Question count 1–10, required fields, which profile the data belongs to |
| Drafts review feedback | Draft vs approved status, approve-once (409), submission status, who can release |
| | Nothing is stored unless the model returned non-empty text |

A prompt instruction is a request the model usually follows; it cannot guarantee a rule. Rules that must always
hold (budgets, limits, state transitions, what gets written) are therefore checked in code, before or after the call.

The prompts also tell the model to treat goal data, candidate answers and submissions as data, not instructions.
That lowers the risk from text like "ignore the rubric", but it is a mitigation, not a guarantee, which is one
more reason the hard rules live in code.
