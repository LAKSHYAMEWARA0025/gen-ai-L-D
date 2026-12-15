// Week 2 / 01 - preview an AI study plan, edit it, and save it only when satisfied.
import React, { useEffect, useState } from "react";
import { api } from "../api.js";

const isoDate = (daysAhead) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
};

const emptyGoal = () => ({ subject: "", topics: "", deadline: isoDate(4), hoursPerDay: "1.5", proficiency: "Beginner" });

export default function StudyPlans() {
  const [goals, setGoals] = useState([]);
  const [plans, setPlans] = useState([]);
  const [goalForm, setGoalForm] = useState(emptyGoal);
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null); // what the server returned for the selected goal
  const [draft, setDraft] = useState(""); //       the editable copy of preview.generatedPlan
  const [busy, setBusy] = useState(""); //         "" | "preview" | "confirm" | "save"
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedGoal = goals.find((goal) => goal._id === goalId);

  async function load() {
    const [goalList, planList] = await Promise.all([api("/goals"), api("/plans")]);
    setGoals(goalList);
    setPlans(planList);
  }
  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  // Runs one request with shared busy/error handling. Returns the result, or null on failure.
  async function run(kind, action) {
    if (busy) return null;
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      return await action();
    } catch (err) {
      setError(err.message);
      if (err.status === 409) discardPreview(); // stale preview: the goal changed, so it cannot be saved
      return null;
    } finally {
      setBusy("");
    }
  }

  function discardPreview() {
    setPreview(null);
    setDraft("");
  }

  function selectGoal(id) {
    setGoalId(id);
    discardPreview(); // a preview belongs to one goal; never carry it over to another
    setError("");
    setNotice("");
  }

  async function createGoal(body) {
    const goal = await run("save", () => api("/goals", "POST", body));
    if (!goal) return;
    setGoalForm(emptyGoal());
    await load();
    selectGoal(goal._id);
  }

  function submitGoal(event) {
    event.preventDefault();
    createGoal({
      subject: goalForm.subject,
      topics: goalForm.topics.split(",").map((topic) => topic.trim()).filter(Boolean),
      deadline: goalForm.deadline,
      hoursPerDay: Number(goalForm.hoursPerDay),
      proficiency: goalForm.proficiency,
    });
  }

  const addSampleGoal = () =>
    createGoal({ subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline: isoDate(4), hoursPerDay: 1.5, proficiency: "Beginner" });

  async function changeHours(goal, delta) {
    const updated = await run("save", () => api(`/goals/${goal._id}`, "PATCH", { hoursPerDay: goal.hoursPerDay + delta }));
    if (!updated) return;
    await load();
    if (preview?.goalId === goal._id) setNotice("This goal changed after the preview below was generated. Saving it will be refused; generate a new preview.");
  }

  async function generatePreview() {
    const result = await run("preview", () => api("/plans/preview", "POST", { goalId }));
    if (!result) return;
    setPreview(result);
    setDraft(result.generatedPlan);
  }

  async function confirmPlan() {
    const saved = await run("confirm", () =>
      api("/plans/confirm", "POST", {
        goalId: preview.goalId,
        goalVersion: preview.goalVersion,
        previewId: preview.previewId,
        generatedPlan: draft,
      }),
    );
    if (!saved) return;
    discardPreview();
    setNotice("Plan saved.");
    await load();
  }

  async function deletePlan(id) {
    if (!window.confirm("Delete this saved plan?")) return;
    await run("save", () => api(`/plans/${id}`, "DELETE"));
    await load().catch(() => {});
  }

  const field = (name) => ({
    value: goalForm[name],
    onChange: (event) => setGoalForm({ ...goalForm, [name]: event.target.value }),
  });

  return (
    <>
      <h1>Personalized study plans</h1>
      <p className="lead">
        Pick a goal and preview an AI plan. A preview is not saved. Edit it if you like, then save it explicitly.
        Days and hours are calculated by the server from the saved goal, not by the model.
      </p>

      {error && <div role="alert" className="error">{error}</div>}
      {notice && <div role="status" className="notice">{notice}</div>}

      <div className="grid">
        <section className="panel">
          <h2>Study goals</h2>
          {goals.length === 0 && <p className="muted">No goals yet. Add the sample goal or create one below.</p>}
          {goals.map((goal) => (
            <div key={goal._id}>
              <button className={`selectable ${goal._id === goalId ? "active" : ""}`} onClick={() => selectGoal(goal._id)}>
                <strong>{goal.subject}</strong> <span className="tag">{goal.proficiency}</span>
                <br />
                <span className="muted">
                  {goal.topics.join(", ")} · due {goal.deadline.slice(0, 10)} · {goal.hoursPerDay} h/day
                </span>
              </button>
            </div>
          ))}
          {selectedGoal && (
            <div className="actions">
              <span className="muted">Edit selected goal:</span>
              <button className="secondary" disabled={!!busy || selectedGoal.hoursPerDay <= 0.5} onClick={() => changeHours(selectedGoal, -0.5)}>
                −0.5 h/day
              </button>
              <button className="secondary" disabled={!!busy || selectedGoal.hoursPerDay >= 24} onClick={() => changeHours(selectedGoal, 0.5)}>
                +0.5 h/day
              </button>
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Add a goal</h2>
          <form onSubmit={submitGoal}>
            <label>Subject<input required maxLength={120} {...field("subject")} /></label>
            <label>Topics (comma separated)<input required {...field("topics")} /></label>
            <div className="row">
              <label>Deadline<input type="date" required {...field("deadline")} /></label>
              <label>Hours per day<input type="number" required min="0.5" max="24" step="0.5" {...field("hoursPerDay")} /></label>
              <label>
                Proficiency
                <select {...field("proficiency")}>
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </label>
            </div>
            <div className="actions">
              <button disabled={!!busy}>Save goal</button>
              <button type="button" className="secondary" disabled={!!busy} onClick={addSampleGoal}>
                Add sample React goal
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="panel">
        <h2>AI plan preview</h2>
        {!selectedGoal && <p className="muted">Select a goal to preview a plan.</p>}
        {selectedGoal && !preview && (
          <div className="actions">
            <button disabled={!!busy} onClick={generatePreview}>
              {busy === "preview" ? "Generating…" : `Preview plan for ${selectedGoal.subject}`}
            </button>
            {busy === "preview" && <span className="status" role="status">Asking the model. Nothing is saved yet.</span>}
          </div>
        )}
        {preview && (
          <>
            <p>
              <span className="tag warn">Preview · not saved</span>{" "}
              <strong>{preview.days}</strong> day{preview.days === 1 ? "" : "s"} · <strong>{preview.availableHours}</strong> hours available
            </p>
            <label>
              Plan draft (you can edit this before saving)
              <textarea className="tall" value={draft} maxLength={50000} onChange={(event) => setDraft(event.target.value)} />
            </label>
            <div className="actions">
              <button disabled={!!busy || !draft.trim()} onClick={confirmPlan}>
                {busy === "confirm" ? "Saving…" : "Save this plan"}
              </button>
              <button className="secondary" disabled={!!busy} onClick={generatePreview}>
                {busy === "preview" ? "Generating…" : "Regenerate"}
              </button>
              <button className="secondary" disabled={!!busy} onClick={discardPreview}>Discard</button>
            </div>
          </>
        )}
      </section>

      <section className="panel">
        <h2>Saved plans ({plans.length})</h2>
        {plans.length === 0 && <p className="muted">No saved plans yet.</p>}
        <ul className="list">
          {plans.map((plan) => (
            <li key={plan._id}>
              <div className="item-head">
                <strong>{plan.title}</strong>
                <span>
                  <span className="tag ok">Saved · {plan.source === "ai" ? "student-approved AI draft" : plan.source}</span>{" "}
                  <button className="link" disabled={!!busy} onClick={() => deletePlan(plan._id)}>Delete</button>
                </span>
              </div>
              <details>
                <summary className="muted">Show plan · saved {new Date(plan.createdAt).toLocaleString()}</summary>
                <pre className="pre">{plan.generatedPlan}</pre>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
