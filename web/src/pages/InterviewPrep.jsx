// Week 2 / 02 - interview profiles, generated question sets, answer reviews and their history.
import React, { useEffect, useState } from "react";
import { api } from "../api.js";

const emptyProfile = { role: "", experienceLevel: "Intermediate", topics: "" };

export default function InterviewPrep() {
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState("");
  const [profileForm, setProfileForm] = useState(emptyProfile);
  const [practiceSets, setPracticeSets] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [questionCount, setQuestionCount] = useState(5);
  const [answerForm, setAnswerForm] = useState({ question: "", answer: "", rubric: "conceptual" });
  const [busy, setBusy] = useState(""); // "" | "profile" | "generate" | "review"
  const [error, setError] = useState("");

  const profile = profiles.find((candidate) => candidate._id === profileId);

  useEffect(() => {
    api("/profiles").then(setProfiles).catch((err) => setError(err.message));
  }, []);

  // Saved sets and reviews come from MongoDB, so they are still here after a page refresh.
  useEffect(() => {
    setPracticeSets([]);
    setReviews([]);
    if (!profileId) return undefined;
    let cancelled = false;
    Promise.all([api(`/profiles/${profileId}/practice-sets`), api(`/profiles/${profileId}/reviews`)])
      .then(([sets, history]) => {
        if (cancelled) return; // the user picked another profile while this was loading
        setPracticeSets(sets);
        setReviews(history);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [profileId]);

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

  async function createProfile(body) {
    const created = await run("profile", () => api("/profiles", "POST", body));
    if (!created) return;
    setProfiles((current) => [created, ...current]);
    setProfileForm(emptyProfile);
    setProfileId(created._id);
  }

  function submitProfile(event) {
    event.preventDefault();
    createProfile({
      role: profileForm.role,
      experienceLevel: profileForm.experienceLevel,
      topics: profileForm.topics.split(",").map((topic) => topic.trim()).filter(Boolean),
    });
  }

  async function generate() {
    const forProfile = profileId;
    const set = await run("generate", () => api("/practice/generate", "POST", { profileId: forProfile, questionCount: Number(questionCount) }));
    if (set && forProfile === set.profileId) setPracticeSets((current) => [set, ...current]);
  }

  async function submitAnswer(event) {
    event.preventDefault();
    const review = await run("review", () => api("/practice/review", "POST", { profileId, ...answerForm }));
    if (!review) return; // a failed request adds nothing to the history
    setReviews((current) => [review, ...current]);
    setAnswerForm({ ...answerForm, answer: "" });
  }

  return (
    <>
      <h1>Interview preparation</h1>
      <p className="lead">
        Save a profile, generate questions for it, then get feedback on an answer. Each request sends the saved
        profile to the model; the model keeps no memory between requests.
      </p>
      {error && <div role="alert" className="error">{error}</div>}

      <div className="grid">
        <section className="panel">
          <h2>Profiles</h2>
          {profiles.length === 0 && <p className="muted">No profiles yet.</p>}
          {profiles.map((candidate) => (
            <button
              key={candidate._id}
              className={`selectable ${candidate._id === profileId ? "active" : ""}`}
              disabled={!!busy}
              onClick={() => setProfileId(candidate._id)}
            >
              <strong>{candidate.role}</strong> <span className="tag">{candidate.experienceLevel}</span>
              <br />
              <span className="muted">{candidate.topics.join(", ")}</span>
            </button>
          ))}
        </section>

        <section className="panel">
          <h2>New profile</h2>
          <form onSubmit={submitProfile}>
            <label>
              Role
              <input required maxLength={120} value={profileForm.role} onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })} />
            </label>
            <div className="row">
              <label>
                Experience level
                <select value={profileForm.experienceLevel} onChange={(e) => setProfileForm({ ...profileForm, experienceLevel: e.target.value })}>
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </label>
              <label>
                Topics (comma separated)
                <input required value={profileForm.topics} onChange={(e) => setProfileForm({ ...profileForm, topics: e.target.value })} />
              </label>
            </div>
            <div className="actions">
              <button disabled={!!busy}>{busy === "profile" ? "Saving…" : "Save profile"}</button>
              <button
                type="button"
                className="secondary"
                disabled={!!busy}
                onClick={() => createProfile({ role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "browser APIs"] })}
              >
                Add sample profile
              </button>
            </div>
          </form>
        </section>
      </div>

      {!profile && <section className="panel"><p className="muted">Select a profile to practise.</p></section>}

      {profile && (
        <>
          <section className="panel">
            <h2>Practice questions for {profile.role}</h2>
            <div className="actions">
              <label style={{ margin: 0 }}>
                Number of questions (1–10)
                <input type="number" min="1" max="10" step="1" value={questionCount} onChange={(e) => setQuestionCount(e.target.value)} style={{ width: "7rem" }} />
              </label>
              <button disabled={!!busy} onClick={generate}>{busy === "generate" ? "Generating…" : "Generate questions"}</button>
            </div>
            {practiceSets.length === 0 && <p className="muted">No saved question sets for this profile yet.</p>}
            <ul className="list" style={{ marginTop: "0.9rem" }}>
              {practiceSets.map((set, index) => (
                <li key={set._id}>
                  <details open={index === 0}>
                    <summary className="muted">{set.questionCount} questions · saved {new Date(set.createdAt).toLocaleString()}</summary>
                    <pre className="pre">{set.questionsText}</pre>
                  </details>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>Get feedback on an answer</h2>
            <form onSubmit={submitAnswer}>
              <label>
                Question
                <input required maxLength={2000} value={answerForm.question} onChange={(e) => setAnswerForm({ ...answerForm, question: e.target.value })} />
              </label>
              <label>
                Your answer
                <textarea required maxLength={10000} value={answerForm.answer} onChange={(e) => setAnswerForm({ ...answerForm, answer: e.target.value })} />
              </label>
              <label>
                Rubric
                <select value={answerForm.rubric} onChange={(e) => setAnswerForm({ ...answerForm, rubric: e.target.value })}>
                  <option value="conceptual">Conceptual interview (correctness, missing concepts, reasoning)</option>
                  <option value="coding">Coding interview (correctness, edge cases, complexity, clarity)</option>
                </select>
              </label>
              <button disabled={!!busy}>{busy === "review" ? "Evaluating…" : "Evaluate answer"}</button>
            </form>
          </section>

          <section className="panel">
            <h2>Feedback history ({reviews.length})</h2>
            {reviews.length === 0 && <p className="muted">No saved feedback for this profile yet.</p>}
            <ul className="list">
              {reviews.map((review) => (
                <li key={review._id}>
                  <div className="item-head">
                    <strong>{review.question}</strong>
                    <span className="muted">
                      <span className="tag">{review.rubric}</span> {new Date(review.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="muted">Your answer: {review.answer}</p>
                  <pre className="pre">{review.feedback}</pre>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
