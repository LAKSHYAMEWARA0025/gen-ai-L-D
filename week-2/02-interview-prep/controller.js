import { badRequest, notFound, requireObjectId, requireOneOf, requireStringList, requireText } from "../../mern/http.js";
import { evaluateAnswer, generateQuestions } from "./interview.service.js";
import { AnswerReview, EXPERIENCE_LEVELS, InterviewProfile, PracticeSet, RUBRICS } from "./models.js";

async function findProfile(profileId, name = "profileId") {
  const profile = await InterviewProfile.findById(requireObjectId(profileId, name));
  if (!profile) throw notFound("Interview profile not found");
  return profile;
}

export function createInterviewController({ llm }) {
  return {
    async createProfile(req, res) {
      const { role, experienceLevel, topics } = req.body ?? {};
      const profile = await InterviewProfile.create({
        role: requireText(role, "role", 120),
        experienceLevel: requireOneOf(experienceLevel, "experienceLevel", EXPERIENCE_LEVELS),
        topics: requireStringList(topics, "topics"),
      });
      res.status(201).json(profile);
    },

    async listProfiles(req, res) {
      res.json(await InterviewProfile.find().sort({ createdAt: -1 }));
    },

    // POST /api/practice/generate
    async generatePractice(req, res) {
      const { profileId, questionCount = 5 } = req.body ?? {};
      requireObjectId(profileId, "profileId");
      if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
        throw badRequest("questionCount must be a whole number from 1 to 10");
      }
      const profile = await findProfile(profileId); // 404 before any model call

      const questionsText = await generateQuestions(llm, profile, questionCount);
      // Reached only with a successful, non-empty answer.
      res.status(201).json(await PracticeSet.create({ profileId: profile._id, questionCount, questionsText }));
    },

    // POST /api/practice/review
    async reviewAnswer(req, res) {
      const { profileId, question, answer, rubric = "conceptual" } = req.body ?? {};
      requireObjectId(profileId, "profileId");
      const review = {
        question: requireText(question, "question", 2000),
        answer: requireText(answer, "answer", 10000),
        rubric: requireOneOf(rubric, "rubric", RUBRICS),
      };
      const profile = await findProfile(profileId);

      const feedback = await evaluateAnswer(llm, profile, review);
      res.status(201).json(await AnswerReview.create({ profileId: profile._id, ...review, feedback }));
    },

    // GET /api/profiles/:id/reviews
    async listReviews(req, res) {
      const profile = await findProfile(req.params.id, "id");
      res.json(await AnswerReview.find({ profileId: profile._id }).sort({ createdAt: -1 }));
    },

    // GET /api/profiles/:id/practice-sets (extra: lets the page show saved question sets after a refresh)
    async listPracticeSets(req, res) {
      const profile = await findProfile(req.params.id, "id");
      res.json(await PracticeSet.find({ profileId: profile._id }).sort({ createdAt: -1 }));
    },
  };
}
