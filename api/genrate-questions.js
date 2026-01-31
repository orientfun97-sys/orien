import OpenAI from "openai";

/* =====================
   OPENAI INIT
===================== */

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/* =====================
   IN-MEMORY SESSION CACHE
   (serverless-safe, soft memory)
===================== */

const sessionMemory = new Map();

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

const THEMES = [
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
   UTILS
===================== */

function getThemes(sessionId, count) {
  const used = sessionMemory.get(sessionId) || [];
  const available = THEMES.filter(t => !used.includes(t));

  const selected = available.slice(0, count);

  // reset if exhausted
  if (selected.length < count) {
    sessionMemory.set(sessionId, []);
    return THEMES.slice(0, count);
  }

  sessionMemory.set(sessionId, [...used, ...selected]);
  return selected;
}

function validateQuestions(data, count) {
  if (!Array.isArray(data) || data.length !== count) return false;

  for (const q of data) {
    if (
      typeof q.question !== "string" ||
      !Array.isArray(q.options) ||
      q.options.length !== 2
    ) return false;

    for (const opt of q.options) {
      if (
        typeof opt.text !== "string" ||
        !ALLOWED_TRAITS.includes(opt.trait)
      ) return false;
    }
  }
  return true;
}

/* =====================
   API HANDLER
===================== */

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { sessionId, count = 6 } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId required" });
    }

    const themes = getThemes(sessionId, count);

    const prompt = `
Create a FREE real-world intelligence assessment.

Audience:
- General users
- Students
- Professionals

Rules:
- Simple, calm, modern language
- No academic IQ puzzles
- No business jargon
- Daily-life situations only
- EXACTLY 2 realistic options per question
- Avoid moral or judgmental wording
- Avoid repeating situations

Themes (one per question):
${themes.join(", ")}

Traits allowed:
analysis, risk, impulse, control, confidence

IMPORTANT:
- Output ONLY valid JSON
- No explanation text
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

    let raw = completion.choices[0].message.content.trim();

    // strict JSON extraction
    if (!raw.startsWith("[")) {
      const start = raw.indexOf("[");
      const end = raw.lastIndexOf("]");
      if (start === -1 || end === -1) {
        throw new Error("Invalid AI response");
      }
      raw = raw.substring(start, end + 1);
    }

    const questions = JSON.parse(raw);

    if (!validateQuestions(questions, count)) {
      throw new Error("Invalid question structure");
    }

    res.status(200).json({
      success: true,
      questions
    });

  } catch (err) {
    console.error("API ERROR:", err.message);
    res.status(500).json({
      success: false,
      error: "Failed to generate questions"
    });
  }
}
