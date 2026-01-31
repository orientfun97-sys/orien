/* =====================================================
   ORIEN — REAL-WORLD IQ ASSESSMENT ENGINE (FREE)
   Modern • Clean • UX-safe • Scalable
===================================================== */

/* =====================
   CONFIGURATION
===================== */

const CONFIG = {
  TOTAL_QUESTIONS: 6,
  TIME_LIMIT: 10,
  TIMEOUT_POINTS: 2,
  SPEED_BONUS_THRESHOLD: 7,
  SPEED_PENALTY_THRESHOLD: 3
};

/* =====================
   QUESTION BANK
===================== */

const QUESTION_BANK = [
  {
    text: "Your phone battery is at 5% and an important call is expected.",
    options: [
      { label: "Reduce brightness and close background apps.", points: 10 },
      { label: "Continue using the phone normally.", points: 3 }
    ]
  },
  {
    text: "You are late for an interview and traffic is heavy.",
    options: [
      { label: "Take a predictable route even if longer.", points: 8 },
      { label: "Try an unknown shortcut.", points: 4 }
    ]
  },
  {
    text: "You receive a message promising free rewards from an unknown sender.",
    options: [
      { label: "Ignore or verify the source first.", points: 10 },
      { label: "Open the link to check.", points: 2 }
    ]
  },
  {
    text: "Two tasks compete for your attention: one urgent, one important.",
    options: [
      { label: "Handle urgent first, then important.", points: 6 },
      { label: "Prioritize important despite urgency.", points: 10 }
    ]
  },
  {
    text: "Your train is delayed and you must reach quickly.",
    options: [
      { label: "Check alternate transport options.", points: 8 },
      { label: "Wait without checking alternatives.", points: 4 }
    ]
  },
  {
    text: "You don’t understand something during a meeting.",
    options: [
      { label: "Ask a clarifying question.", points: 10 },
      { label: "Stay silent to avoid attention.", points: 3 }
    ]
  },
  {
    text: "You have limited money for the rest of the month.",
    options: [
      { label: "Plan expenses and cut non-essentials.", points: 10 },
      { label: "Spend normally and adjust later.", points: 4 }
    ]
  },
  {
    text: "Someone gives advice without full context.",
    options: [
      { label: "Cross-check before acting.", points: 9 },
      { label: "Follow it immediately.", points: 3 }
    ]
  }
];

/* =====================
   APPLICATION STATE
===================== */

const state = {
  questions: [],
  currentIndex: 0,
  timeLeft: CONFIG.TIME_LIMIT,
  timerId: null,
  totalScore: 0,
  locked: false // prevents double answer
};

/* =====================
   DOM REFERENCES
===================== */

const UI = {
  question: document.getElementById("question"),
  options: document.querySelectorAll(".option"),
  progress: document.getElementById("progress"),
  timer: document.getElementById("timer"),
  progressBar: document.getElementById("progressBar") // optional
};

/* =====================
   UTILITIES
===================== */

function shuffle(array) {
  return [...array]
    .map(item => ({ item, r: Math.random() }))
    .sort((a, b) => a.r - b.r)
    .map(({ item }) => item);
}

function clamp(value, min = 0) {
  return Math.max(value, min);
}

function lockOptions(lock = true) {
  state.locked = lock;
  UI.options.forEach(btn => (btn.disabled = lock));
}

/* =====================
   INITIALIZATION
===================== */

function initAssessment() {
  state.questions = shuffle(QUESTION_BANK).slice(
    0,
    CONFIG.TOTAL_QUESTIONS
  );

  renderQuestion();
}

/* =====================
   RENDER QUESTION
===================== */

function renderQuestion() {
  const current = state.questions[state.currentIndex];
  if (!current) return;

  const options = shuffle(current.options);

  UI.question.textContent = current.text;

  UI.options.forEach((btn, index) => {
    btn.textContent = options[index].label;
    btn.disabled = false;
    btn.onclick = () => handleAnswer(options[index].points);
  });

  UI.progress.textContent = `Question ${state.currentIndex + 1} of ${CONFIG.TOTAL_QUESTIONS}`;

  // progress bar (if exists)
  if (UI.progressBar) {
    const percent =
      (state.currentIndex / CONFIG.TOTAL_QUESTIONS) * 100;
    UI.progressBar.style.width = `${percent}%`;
  }

  lockOptions(false);
  startTimer();
}

/* =====================
   TIMER
===================== */

function startTimer() {
  clearInterval(state.timerId);
  state.timeLeft = CONFIG.TIME_LIMIT;
  UI.timer.textContent = `⏱ ${state.timeLeft}s`;

  state.timerId = setInterval(() => {
    state.timeLeft--;
    UI.timer.textContent = `⏱ ${state.timeLeft}s`;

    if (state.timeLeft <= 0) handleTimeout();
  }, 1000);
}

/* =====================
   ANSWER HANDLING
===================== */

function handleAnswer(basePoints) {
  if (state.locked) return;

  lockOptions(true);
  clearInterval(state.timerId);

  let points = basePoints;

  // Speed intelligence
  if (state.timeLeft >= CONFIG.SPEED_BONUS_THRESHOLD) {
    points += 1;
  } else if (state.timeLeft <= CONFIG.SPEED_PENALTY_THRESHOLD) {
    points -= 1;
  }

  state.totalScore += clamp(points);

  setTimeout(goNext, 180); // smooth transition gap
}

function handleTimeout() {
  if (state.locked) return;

  lockOptions(true);
  clearInterval(state.timerId);

  state.totalScore += CONFIG.TIMEOUT_POINTS;

  setTimeout(goNext, 180);
}

/* =====================
   FLOW CONTROL
===================== */

function goNext() {
  state.currentIndex++;

  if (state.currentIndex < CONFIG.TOTAL_QUESTIONS) {
    renderQuestion();
  } else {
    finishAssessment();
  }
}

/* =====================
   FINAL RESULT
===================== */

function finishAssessment() {
  const maxScore = CONFIG.TOTAL_QUESTIONS * 10;
  const iqScore = Math.round(
    (state.totalScore / maxScore) * 100
  );

  localStorage.setItem("orien_iq_score", iqScore);
  window.location.href = "result.html";
}

/* =====================
   START
===================== */

initAssessment();
