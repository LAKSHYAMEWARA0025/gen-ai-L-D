import React, { useState } from "react";
import InterviewPrep from "./pages/InterviewPrep.jsx";
import ProjectReview from "./pages/ProjectReview.jsx";
import StudyPlans from "./pages/StudyPlans.jsx";
import TutorChat from "./pages/TutorChat.jsx";

const PAGES = [
  { group: "Week 2", id: "plans", label: "01 Study plans", render: () => <StudyPlans /> },
  { group: "Week 2", id: "interview", label: "02 Interview prep", render: () => <InterviewPrep /> },
  { group: "Week 2", id: "review", label: "03 Project review", render: () => <ProjectReview /> },
  // key= gives each chat mode its own component state.
  { group: "Week 3", id: "chat-memory", label: "02 Chat (server RAM)", render: () => <TutorChat key="memory" mode="memory" /> },
  { group: "Week 3", id: "chat-db", label: "03 Chat (MongoDB)", render: () => <TutorChat key="persistent" mode="persistent" /> },
];

export default function App() {
  const [pageId, setPageId] = useState(PAGES[0].id);
  const page = PAGES.find((candidate) => candidate.id === pageId);

  return (
    <div className="layout">
      <aside>
        <div className="brand">AI Engineering L&amp;D</div>
        <nav>
          {["Week 2", "Week 3"].map((group) => (
            <div key={group}>
              <small>{group}</small>
              {PAGES.filter((candidate) => candidate.group === group).map((candidate) => (
                <button
                  key={candidate.id}
                  className={candidate.id === pageId ? "active" : ""}
                  onClick={() => setPageId(candidate.id)}
                >
                  {candidate.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main>{page.render()}</main>
    </div>
  );
}
