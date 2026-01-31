import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/* =====================
   IN-MEMORY SESSION STORE (FREE MVP)
   auto-cleans to avoid leaks
===================== */

const sessionThemes = new Map();
const SESSION_LIMIT = 1000; // max active sessions

function storeSession(sessionId, themes) {
  if (sessionThemes.size >= SESSION_LIMIT) {
    // remove oldest session
    const firstKey = sessionThemes.keys().next().value;
    sessionThemes.delete(firstKey);
  }
  sessionThemes.set(sessionId, themes);
}

/* =====================
   CONSTANTS
===================== */

const ALLOWED_TRAITS = [
  "analysis",
  "risk",
  "impulse",
  "control",
  "confidence"
];

const ALL_THEMES = [
  "money",
  "time",
  "safety",
  "social",
  "planning",
  "technology",
  "travel",
  "communication",
  "awareness"
];

/* =====================
   UTILITIES
===================== */

function getUnusedThemes(sessionId, count) {
  const used = sessionThemes.get(sessionId) || [];
  const available = ALL_THEMES.filter(t => !used.includes(t));
  return available.slice(0, count);
}

function validateQuestions(data, expectedCount) {
  if (!Array.isArray(data) || data.length !== expectedCount) return false;

  for (const q of data) {
    if (
      typeof q.question !== "string" ||
      q.question.length < 10 ||
      !Array.isArray(q.options) ||
      q.options.length !== 2
    ) return false;

    for (const opt of q.options) {
      if (
        typeof opt.text !== "string" ||
        opt.text.length < 5 ||
        !ALLOWED_TRAITS.includes(opt.trait)
      ) return false;
    }
  }
  return true;
}

/* =====================
   ROUTE: GENERATE QUESTIONS
===================== */

app.post("/generate-questions", async (req, res) => {
  try {
    const { sessionId, count = 6 } = req.body;

    if (!sessionId || typeof sessionId !== "string") {
      return res.status(400).json({ error: "sessionId required" });
    }

    let themesToUse = getUnusedThemes(sessionId, count);

    // reset if themes exhausted
    if (themesToUse.length < count) {
      storeSession(sessionId, []);
      themesToUse = getUnusedThemes(sessionId, count);
    }

    const prompt = `
Create a FREE real-world intelligence assessment.

Audience:
- General users
- Students
- Professionals

Rules:
- Simple, neutral, modern language
- No academic IQ puzzles
- No business jargon
- Scenarios must be from everyday life
- EXACTLY 2 realistic options per question
- Avoid moral or judgmental wording
- Avoid repeating situations

Themes (one per question):
${themesToUse.join(", ")}

Traits allowed:
analysis, risk, impulse, control, confidence

IMPORTANT:
- Output ONLY valid JSON
- No explanations
- EXACTLY ${count} questions

JSON format:
[
  {
    "question": "string",
    "options": [
      { "text": "string", "trait": "analysis|risk|impulse|control|confidence" },
      { "text": "string", "trait": "analysis|risk|impulse|control|confidence" }
    ]
  }
]
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.6,
      messages: [{ role: "user", content: prompt }]
    });

    let raw = completion.choices?.[0]?.message?.content?.trim();

    if (!raw) {
      throw new Error("Empty AI response");
    }

    // strict JSON extraction
    if (!raw.startsWith("[")) {
      const start = raw.indexOf("[");
      const end = raw.lastIndexOf("]");
      if (start === -1 || end === -1) {
        throw new Error("Invalid JSON structure");
      }
      raw = raw.substring(start, end + 1);
    }

    const questions = JSON.parse(raw);

    if (!validateQuestions(questions, count)) {
      throw new Error("Question validation failed");
    }

    // persist themes
    const used = sessionThemes.get(sessionId) || [];
    storeSession(sessionId, [...used, ...themesToUse]);

    res.json({
      success: true,
      questions
    });

  } catch (err) {
    console.error("AI ERROR:", err.message);
    res.status(500).json({
      success: false,
      error: "Could not generate questions"
    });
  }
});

/* =====================
   START SERVER
===================== */

app.listen(PORT, () => {
  console.log(`🚀 ORIEN AI server running on http://localhost:${PORT}`);
});
