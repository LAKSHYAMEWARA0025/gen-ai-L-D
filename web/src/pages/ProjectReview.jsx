// Week 2 / 03 - rubric, submission, AI draft review, and explicit instructor approval.
import React, { useEffect, useState } from "react";
import { api } from "../api.js";

const SAMPLE_RUBRIC = {
  title: "Express REST API",
  assignmentInstructions: "Build a REST API for a to-do list with validated input and clear error responses.",
  criteria: [
    { name: "Functionality", description: "The required endpoints exist and behave as specified." },
    { name: "Validation", description: "Request data is validated before it is used or stored." },
    { name: "Error handling", description: "Failures return appropriate status codes and messages." },
    { name: "Code organization", description: "Routes, controllers and models are separated and readable." },
  ],
};

const emptySubmission = { projectName: "", summary: "", codeExcerpt: "" };

export default function ProjectReview() {
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [rubricId, setRubricId] = useState("");
  const [submissionForm, setSubmissionForm] = useState(emptySubmission);
  const [submissionId, setSubmissionId] = useState("");
  const [reviews, setReviews] = useState([]);
  const [edits, setEdits] = useState({}); // review id -> the instructor's working copy of the feedback
  const [busy, setBusy] = useState(""); // "" | "save" | "generate" | "approve"
  const [error, setError] = useState("");

  const submission = submissions.find((candidate) => candidate._id === submissionId);

  const loadLists = async () => {
    const [rubricList, submissionList] = await Promise.all([api("/rubrics"), api("/submissions")]);
    setRubrics(rubricList);
    setSubmissions(submissionList);
    setRubricId((current) => current || rubricList[0]?._id || "");
  };
  useEffect(() => {
    loadLists().catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    setReviews([]);
    setEdits({});
    if (!submissionId) return undefined;
    let cancelled = false;
    api(`/submissions/${submissionId}/reviews`)
      .then((list) => !cancelled && setReviews(list))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [submissionId]);

  async function run(kind, action) {
    if (busy) return null;
    setBusy(kind);
    setError("");
    try {
      return await action();
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy("");
    }
  }

  async function addSampleRubric() {
    const rubric = await run("save", () => api("/rubrics", "POST", SAMPLE_RUBRIC));
    if (!rubric) return;
    await loadLists();
    setRubricId(rubric._id);
  }

  async function submitSubmission(event) {
    event.preventDefault();
    const created = await run("save", () => api("/submissions", "POST", { rubricId, ...submissionForm }));
    if (!created) return;
    setSubmissionForm(emptySubmission);
    await loadLists();
    setSubmissionId(created._id);
  }

  async function generateDraft() {
    const forSubmission = submissionId;
    const review = await run("generate", () => api(`/submissions/${forSubmission}/reviews`, "POST", {}));
    if (review && review.submissionId === submissionId) setReviews((current) => [review, ...current]);
  }

  async function approve(review) {
    const finalFeedback = edits[review._id] ?? review.draftFeedback;
    const approved = await run("approve", () => api(`/reviews/${review._id}/approve`, "PATCH", { finalFeedback }));
    if (!approved) return;
    setReviews((current) => current.map((item) => (item._id === approved._id ? approved : item)));
    await loadLists(); // the submission's status is now "reviewed"
  }

  const field = (name) => ({
    value: submissionForm[name],
    onChange: (event) => setSubmissionForm({ ...submissionForm, [name]: event.target.value }),
  });

  return (
    <>
      <h1>Project submission review</h1>
      <p className="lead">
        The model drafts feedback from the rubric and the text you paste here. It does not run code or open
        repositories. A draft is never released on its own: an instructor edits it and approves it explicitly.
        Use synthetic submissions only.
      </p>
      {error && <div role="alert" className="error">{error}</div>}

      <div className="grid">
        <section className="panel">
          <h2>Rubrics</h2>
          {rubrics.length === 0 && <p className="muted">No rubrics yet.</p>}
          <ul className="list">
            {rubrics.map((rubric) => (
              <li key={rubric._id}>
                <strong>{rubric.title}</strong>
                <div className="muted">{rubric.criteria.map((criterion) => criterion.name).join(" · ")}</div>
              </li>
            ))}
          </ul>
          <div className="actions">
            <button className="secondary" disabled={!!busy} onClick={addSampleRubric}>Add sample rubric</button>
          </div>
        </section>

        <section className="panel">
          <h2>New submission</h2>
          <form onSubmit={submitSubmission}>
            <label>
              Rubric
              <select required value={rubricId} onChange={(event) => setRubricId(event.target.value)}>
                <option value="">Select a rubric</option>
                {rubrics.map((rubric) => <option key={rubric._id} value={rubric._id}>{rubric.title}</option>)}
              </select>
            </label>
            <label>Project name<input required maxLength={150} {...field("projectName")} /></label>
            <label>Summary<textarea required maxLength={5000} {...field("summary")} /></label>
            <label>Code excerpt (optional)<textarea maxLength={20000} {...field("codeExcerpt")} /></label>
            <button disabled={!!busy || !rubricId}>Save submission</button>
          </form>
        </section>
      </div>

      <div className="grid">
        <section className="panel">
          <h2>Submissions</h2>
          {submissions.length === 0 && <p className="muted">No submissions yet.</p>}
          {submissions.map((candidate) => (
            <button
              key={candidate._id}
              className={`selectable ${candidate._id === submissionId ? "active" : ""}`}
              disabled={!!busy}
              onClick={() => setSubmissionId(candidate._id)}
            >
              <strong>{candidate.projectName}</strong>{" "}
              <span className={`tag ${candidate.status === "reviewed" ? "ok" : "warn"}`}>{candidate.status}</span>
              <br />
              <span className="muted">{candidate.rubricId?.title ?? "Rubric deleted"}</span>
            </button>
          ))}
        </section>

        <section className="panel">
          <h2>Reviews{submission ? ` for ${submission.projectName}` : ""}</h2>
          {!submission && <p className="muted">Select a submission to see or draft its reviews.</p>}
          {submission && (
            <>
              <div className="actions" style={{ marginBottom: "0.9rem" }}>
                <button disabled={!!busy} onClick={generateDraft}>
                  {busy === "generate" ? "Drafting…" : reviews.length ? "Generate another draft" : "Generate AI draft"}
                </button>
                {busy === "generate" && <span className="status" role="status">Asking the model…</span>}
              </div>
              {reviews.length === 0 && <p className="muted">No reviews yet.</p>}
              {reviews.map((review) =>
                review.status === "approved" ? (
                  <div className="box approved" key={review._id}>
                    <div className="item-head">
                      <span className="tag ok">Approved by instructor</span>
                      <span className="muted">{new Date(review.approvedAt).toLocaleString()}</span>
                    </div>
                    <pre className="pre">{review.finalFeedback}</pre>
                    <details>
                      <summary className="muted">Original AI draft</summary>
                      <pre className="pre">{review.draftFeedback}</pre>
                    </details>
                  </div>
                ) : (
                  <div className="box" key={review._id}>
                    <div className="item-head">
                      <span className="tag warn">AI draft · not released</span>
                      <span className="muted">{new Date(review.createdAt).toLocaleString()}</span>
                    </div>
                    <label>
                      Feedback to release (edit the draft before approving)
                      <textarea
                        className="tall"
                        maxLength={20000}
                        value={edits[review._id] ?? review.draftFeedback}
                        onChange={(event) => setEdits({ ...edits, [review._id]: event.target.value })}
                      />
                    </label>
                    <button disabled={!!busy || !(edits[review._id] ?? review.draftFeedback).trim()} onClick={() => approve(review)}>
                      {busy === "approve" ? "Approving…" : "Approve and release"}
                    </button>
                  </div>
                ),
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
