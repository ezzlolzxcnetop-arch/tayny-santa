(() => {
  const cfg = window.SANTA_CONFIG;
  const LETTERS = ["А", "Б", "В", "Г"];

  const views = {
    home: document.getElementById("view-home"),
    quiz: document.getElementById("view-quiz"),
    intermission: document.getElementById("view-intermission"),
    result: document.getElementById("view-result")
  };

  // Elements
  const brandNameEl = document.getElementById("brand-name");
  const heroBadgeEl = document.getElementById("hero-badge");
  const heroTitleEl = document.getElementById("hero-title");
  const heroSubtitleEl = document.getElementById("hero-subtitle");
  const roundPreviewList = document.getElementById("round-preview-list");
  const startBtn = document.getElementById("start-btn");

  const quizRoundChip = document.getElementById("quiz-round-chip");
  const quizStepLabel = document.getElementById("quiz-step-label");
  const progressTrack = document.getElementById("progress-track");
  const progressBar = document.getElementById("progress-bar");
  const quizRoundIconWrap = document.getElementById("quiz-round-icon-wrap");
  const quizRoundIcon = document.getElementById("quiz-round-icon");
  const quizRoundTitle = document.getElementById("quiz-round-title");
  const questionText = document.getElementById("question-text");
  const optionsGrid = document.getElementById("options-grid");
  const feedbackBanner = document.getElementById("feedback-banner");
  const feedbackIcon = document.getElementById("feedback-icon");
  const feedbackText = document.getElementById("feedback-text");
  const nextBtn = document.getElementById("next-btn");
  const nextBtnLabel = document.getElementById("next-btn-label");

  const continueRoundBtn = document.getElementById("continue-round-btn");

  const resultStats = document.getElementById("result-stats");
  const secretLabel = document.getElementById("secret-label");
  const secretCodeValue = document.getElementById("secret-code-value");
  const secretHint = document.getElementById("secret-hint");
  const copyCodeBtn = document.getElementById("copy-code-btn");
  const copyBtnLabel = document.getElementById("copy-btn-label");
  const replayBtn = document.getElementById("replay-btn");

  const snowBtn = document.getElementById("sound-btn");
  const snowIcon = document.getElementById("snow-icon");

  // State
  let roundIndex = 0;
  let questionIndex = 0;
  let firstTryCorrect = 0;
  let attemptedCurrent = false;
  let questionSolved = false;
  let snowEnabled = true;

  const totalQuestions = cfg.rounds.reduce((sum, r) => sum + r.questions.length, 0);

  function showView(name) {
    Object.entries(views).forEach(([key, el]) => {
      el.classList.toggle("is-active", key === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hydrateLanding() {
    brandNameEl.textContent = cfg.brandName;
    heroBadgeEl.textContent = cfg.heroBadge;
    heroTitleEl.textContent = cfg.heroTitle;
    heroSubtitleEl.textContent = cfg.heroSubtitle;

    roundPreviewList.innerHTML = "";
    cfg.rounds.forEach((round) => {
      const card = document.createElement("div");
      card.className = `round-preview-item ${round.accent === "pine" ? "pine" : ""}`;
      card.innerHTML = `
        <div class="round-preview-icon" aria-hidden="true">
          <span class="material-symbols-rounded">${round.icon}</span>
        </div>
        <div class="round-preview-text">
          <strong>${round.title}</strong>
          <span>${round.questions.length} ${pluralizeQuestions(round.questions.length)} • ${round.badge}</span>
        </div>
      `;
      roundPreviewList.appendChild(card);
    });
  }

  function pluralizeQuestions(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "вопрос";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "вопроса";
    return "вопросов";
  }

  function getOverallIndex() {
    let idx = 0;
    for (let i = 0; i < roundIndex; i++) {
      idx += cfg.rounds[i].questions.length;
    }
    return idx + questionIndex;
  }

  function renderQuestion() {
    const round = cfg.rounds[roundIndex];
    const q = round.questions[questionIndex];
    const isPine = round.accent === "pine";

    attemptedCurrent = false;
    questionSolved = false;

    quizRoundChip.textContent = round.badge;
    quizRoundChip.className = `tonal-chip small ${isPine ? "pine-chip" : ""}`;
    quizStepLabel.textContent = `Вопрос ${questionIndex + 1} / ${round.questions.length}`;

    const pct = Math.round((getOverallIndex() / totalQuestions) * 100);
    progressBar.style.width = `${pct}%`;
    progressBar.classList.toggle("is-pine", isPine);
    progressTrack.setAttribute("aria-valuenow", String(pct));

    quizRoundIconWrap.classList.toggle("is-pine", isPine);
    quizRoundIcon.textContent = round.icon;
    quizRoundTitle.textContent = round.title;
    questionText.textContent = q.question;

    feedbackBanner.hidden = true;
    feedbackBanner.classList.remove("is-warn");
    nextBtn.hidden = true;

    optionsGrid.innerHTML = "";
    q.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `
        <span class="option-letter">${LETTERS[idx] || idx + 1}</span>
        <span>${opt}</span>
      `;
      btn.addEventListener("click", () => handleAnswer(btn, idx, q));
      optionsGrid.appendChild(btn);
    });

    showView("quiz");
  }

  function handleAnswer(btn, idx, q) {
    if (questionSolved) return;

    if (idx === q.answer) {
      questionSolved = true;
      if (!attemptedCurrent) firstTryCorrect += 1;

      btn.classList.add("is-correct");
      Array.from(optionsGrid.children).forEach((child) => {
        child.disabled = true;
      });

      const pct = Math.round(((getOverallIndex() + 1) / totalQuestions) * 100);
      progressBar.style.width = `${pct}%`;
      progressTrack.setAttribute("aria-valuenow", String(pct));

      feedbackBanner.classList.remove("is-warn");
      feedbackIcon.textContent = "check_circle";
      feedbackText.textContent = `Верно! ${q.fact}`;
      feedbackBanner.hidden = false;

      const round = cfg.rounds[roundIndex];
      const isLastInRound = questionIndex === round.questions.length - 1;
      const isLastRound = roundIndex === cfg.rounds.length - 1;

      if (isLastInRound && isLastRound) {
        nextBtnLabel.textContent = "Открыть секретный код";
      } else if (isLastInRound) {
        nextBtnLabel.textContent = "Завершить раунд";
      } else {
        nextBtnLabel.textContent = "Следующий вопрос";
      }
      nextBtn.hidden = false;
    } else {
      attemptedCurrent = true;
      btn.classList.add("is-wrong");
      btn.disabled = true;

      feedbackBanner.classList.add("is-warn");
      feedbackIcon.textContent = "sentiment_excited";
      feedbackText.textContent = "Почти! Попробуй другой вариант — у тебя точно получится.";
      feedbackBanner.hidden = false;
    }
  }

  function handleNext() {
    const round = cfg.rounds[roundIndex];
    if (questionIndex < round.questions.length - 1) {
      questionIndex += 1;
      renderQuestion();
      return;
    }

    if (roundIndex < cfg.rounds.length - 1) {
      roundIndex += 1;
      questionIndex = 0;
      showView("intermission");
      return;
    }

    showResult();
  }

  function showResult() {
    secretLabel.textContent = cfg.secretLabel;
    secretCodeValue.textContent = cfg.secretCode;
    secretHint.textContent = cfg.secretHint;
    resultStats.textContent = `Оба раунда пройдены! С первой попытки: ${firstTryCorrect} из ${totalQuestions}.`;
    copyBtnLabel.textContent = "Скопировать код";
    showView("result");
    launchConfetti();
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(cfg.secretCode);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(secretCodeValue);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
    copyBtnLabel.textContent = "Скопировано!";
    setTimeout(() => {
      copyBtnLabel.textContent = "Скопировать код";
    }, 2000);
  }

  function resetQuest() {
    roundIndex = 0;
    questionIndex = 0;
    firstTryCorrect = 0;
    showView("home");
  }

  // Events
  startBtn.addEventListener("click", () => {
    roundIndex = 0;
    questionIndex = 0;
    firstTryCorrect = 0;
    renderQuestion();
  });

  nextBtn.addEventListener("click", handleNext);
  continueRoundBtn.addEventListener("click", renderQuestion);
  copyCodeBtn.addEventListener("click", copyCode);
  replayBtn.addEventListener("click", resetQuest);

  snowBtn.addEventListener("click", () => {
    snowEnabled = !snowEnabled;
    snowBtn.classList.toggle("is-off", !snowEnabled);
    snowIcon.textContent = snowEnabled ? "ac_unit" : "blur_off";
  });

  // Gentle falling snow canvas
  const snowCanvas = document.getElementById("snow-canvas");
  const sCtx = snowCanvas.getContext("2d");
  let flakes = [];

  function resizeSnow() {
    snowCanvas.width = window.innerWidth;
    snowCanvas.height = window.innerHeight;
    const count = Math.min(48, Math.floor(window.innerWidth / 24));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * snowCanvas.width,
      y: Math.random() * snowCanvas.height,
      r: 2 + Math.random() * 4,
      speedY: 0.4 + Math.random() * 1.1,
      drift: (Math.random() - 0.5) * 0.6,
      alpha: 0.35 + Math.random() * 0.5
    }));
  }

  function tickSnow() {
    sCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
    if (snowEnabled) {
      flakes.forEach((f) => {
        f.y += f.speedY;
        f.x += f.drift;
        if (f.y > snowCanvas.height + 10) {
          f.y = -10;
          f.x = Math.random() * snowCanvas.width;
        }
        if (f.x > snowCanvas.width + 10) f.x = -10;
        if (f.x < -10) f.x = snowCanvas.width + 10;

        sCtx.beginPath();
        sCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        sCtx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        sCtx.fill();
      });
    }
    requestAnimationFrame(tickSnow);
  }

  window.addEventListener("resize", resizeSnow);
  resizeSnow();
  tickSnow();

  // Confetti celebration
  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#C81D25", "#1B6E47", "#F4B400", "#FFDAD6", "#B8F2D0", "#FFE0A6"];
    const pieces = Array.from({ length: 90 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 180,
      y: canvas.height * 0.25,
      vx: (Math.random() - 0.5) * 12,
      vy: -6 - Math.random() * 8,
      size: 6 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      gravity: 0.22 + Math.random() * 0.08
    }));

    let frame = 0;
    function step() {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      if (frame < 160) {
        requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(step);
  }

  hydrateLanding();
})();
