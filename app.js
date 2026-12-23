(() => {
  const cfg = window.SANTA_CONFIG;
  const LETTERS = ["А", "Б", "В", "Г", "Д", "Е"];
  const TYPE_LABELS = {
    single: "Один ответ",
    multiple: "Несколько ответов",
    number: "Введи число",
    dial: "Крути тумблер"
  };

  // Views
  const views = {
    home: document.getElementById("view-home"),
    quiz: document.getElementById("view-quiz"),
    intermission: document.getElementById("view-intermission"),
    result: document.getElementById("view-result")
  };

  // DOM refs
  const brandNameEl = document.getElementById("brand-name");
  const heroEyebrowEl = document.getElementById("hero-eyebrow");
  const heroTitleEl = document.getElementById("hero-title");
  const heroSubtitleEl = document.getElementById("hero-subtitle");
  const roundsListEl = document.getElementById("rounds-list");
  const startBtn = document.getElementById("start-btn");
  const startBtnLabel = document.getElementById("start-btn-label");

  const quizContent = document.getElementById("quiz-content");
  const quizRoundChip = document.getElementById("quiz-round-chip");
  const quizStepCounter = document.getElementById("quiz-step-counter");
  const progressSegments = document.getElementById("progress-segments");
  const qTypeLabel = document.getElementById("q-type-label");
  const qRoundTitle = document.getElementById("q-round-title");
  const questionHeading = document.getElementById("question-heading");
  const questionHint = document.getElementById("question-hint");
  const answerStage = document.getElementById("answer-stage");
  const feedbackSheet = document.getElementById("feedback-sheet");
  const feedbackIcon = document.getElementById("feedback-icon");
  const feedbackCopy = document.getElementById("feedback-copy");
  const checkBtn = document.getElementById("check-btn");
  const checkBtnLabel = document.getElementById("check-btn-label");
  const nextBtn = document.getElementById("next-btn");
  const nextBtnLabel = document.getElementById("next-btn-label");

  const continueBtn = document.getElementById("continue-btn");
  const resultStats = document.getElementById("result-stats");
  const secretLabel = document.getElementById("secret-label");
  const secretCode = document.getElementById("secret-code");
  const secretHint = document.getElementById("secret-hint");
  const copyBtn = document.getElementById("copy-btn");
  const copyBtnLabel = document.getElementById("copy-btn-label");
  const replayBtn = document.getElementById("replay-btn");

  // State
  let activeView = "home";
  let roundIndex = 0;
  let questionIndex = 0;
  let firstTryCount = 0;
  let attemptedCurrent = false;
  let solvedCurrent = false;
  let isTransitioning = false;
  let preparedOptions = [];
  let selectedMulti = new Set();
  let dialValue = 0;
  let numberInputEl = null;

  const totalQuestions = cfg.rounds.reduce((sum, r) => sum + r.questions.length, 0);

  // Utility: pluralize Russian "вопрос"
  function pluralQ(n) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return "вопрос";
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "вопроса";
    return "вопросов";
  }

  // Utility: Fisher-Yates shuffle
  function shuffleItems(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Global Material 3 ripple handler
  document.addEventListener("pointerdown", (e) => {
    const target = e.target.closest(".ripple");
    if (!target || target.disabled) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.1;
    const ink = document.createElement("span");
    ink.className = "ripple-ink";
    ink.style.width = `${size}px`;
    ink.style.height = `${size}px`;
    ink.style.left = `${e.clientX - rect.left - size / 2}px`;
    ink.style.top = `${e.clientY - rect.top - size / 2}px`;
    target.appendChild(ink);
    ink.addEventListener("animationend", () => ink.remove());
  });

  // Smooth blur-and-collapse view switcher
  function switchView(nextName, onAfterEnter) {
    if (nextName === activeView || isTransitioning) return;
    isTransitioning = true;
    const prevEl = views[activeView];
    const nextEl = views[nextName];

    prevEl.classList.remove("is-active");
    prevEl.classList.add("is-leaving");

    setTimeout(() => {
      prevEl.classList.remove("is-leaving");
      nextEl.classList.add("is-active");
      activeView = nextName;
      isTransitioning = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (typeof onAfterEnter === "function") onAfterEnter();
    }, 260);
  }

  function hydrateHome() {
    brandNameEl.textContent = cfg.brandName;
    heroEyebrowEl.textContent = cfg.heroEyebrow;
    heroTitleEl.textContent = cfg.heroTitle;
    heroSubtitleEl.textContent = cfg.heroSubtitle;
    startBtnLabel.textContent = cfg.startButtonText || "Начать квест";

    roundsListEl.innerHTML = "";
    cfg.rounds.forEach((round) => {
      const row = document.createElement("div");
      row.className = `round-row ${round.tone === "pine" ? "is-pine" : ""}`;
      row.innerHTML = `
        <div class="round-row-icon" aria-hidden="true">
          <span class="material-symbols-rounded">${round.icon || "auto_awesome"}</span>
        </div>
        <div class="round-row-body">
          <strong>${round.title}</strong>
          <span>${round.questions.length} ${pluralQ(round.questions.length)} • ${round.subtitle || round.badge}</span>
        </div>
      `;
      roundsListEl.appendChild(row);
    });
  }

  function getGlobalIndex() {
    let idx = 0;
    for (let i = 0; i < roundIndex; i++) idx += cfg.rounds[i].questions.length;
    return idx + questionIndex;
  }

  function renderProgress(isPine) {
    const gIdx = getGlobalIndex();
    progressSegments.innerHTML = "";
    for (let i = 0; i < totalQuestions; i++) {
      const seg = document.createElement("div");
      seg.className = "progress-seg";
      if (isPine) seg.classList.add("is-pine");
      if (i < gIdx || (i === gIdx && solvedCurrent)) {
        seg.classList.add("is-done");
      } else if (i === gIdx) {
        seg.classList.add("is-active");
      }
      progressSegments.appendChild(seg);
    }
    const pct = Math.round(((gIdx + (solvedCurrent ? 1 : 0)) / totalQuestions) * 100);
    progressSegments.setAttribute("aria-valuenow", String(pct));
  }

  function transitionQuestion(renderFn) {
    quizContent.classList.remove("is-entering");
    quizContent.classList.add("is-leaving");
    setTimeout(() => {
      renderFn();
      quizContent.classList.remove("is-leaving");
      // force reflow for crisp restart
      void quizContent.offsetWidth;
      quizContent.classList.add("is-entering");
    }, 220);
  }

  function renderQuestion() {
    const round = cfg.rounds[roundIndex];
    const q = round.questions[questionIndex];
    const isPine = round.tone === "pine";
    const type = q.type || "single";

    attemptedCurrent = false;
    solvedCurrent = false;
    selectedMulti = new Set();
    numberInputEl = null;

    quizRoundChip.textContent = round.badge;
    quizRoundChip.className = `round-chip ${isPine ? "is-pine" : ""}`;
    quizStepCounter.textContent = `${questionIndex + 1} / ${round.questions.length}`;
    qTypeLabel.textContent = TYPE_LABELS[type] || "Вопрос";
    qTypeLabel.className = `q-type-label ${isPine ? "is-pine" : ""}`;
    qRoundTitle.textContent = round.title;

    questionHeading.textContent = q.question;
    if (q.hint) {
      questionHint.textContent = q.hint;
      questionHint.hidden = false;
    } else {
      questionHint.hidden = true;
    }

    feedbackSheet.hidden = true;
    feedbackSheet.classList.remove("is-warn");
    nextBtn.hidden = true;
    checkBtn.hidden = true;
    answerStage.innerHTML = "";

    renderProgress(isPine);

    if (type === "single") {
      renderSingleChoice(q);
    } else if (type === "multiple") {
      renderMultipleChoice(q);
    } else if (type === "number") {
      renderNumberInput(q);
    } else if (type === "dial") {
      renderRotaryDial(q, isPine);
    }
  }

  function markSolved(q) {
    solvedCurrent = true;
    if (!attemptedCurrent) firstTryCount += 1;

    const round = cfg.rounds[roundIndex];
    renderProgress(round.tone === "pine");

    feedbackSheet.classList.remove("is-warn");
    feedbackIcon.textContent = "check_circle";
    feedbackCopy.textContent = q.fact ? `Верно. ${q.fact}` : "Верно! Отличная работа.";
    feedbackSheet.hidden = false;

    checkBtn.hidden = true;

    const isLastInRound = questionIndex === round.questions.length - 1;
    const isLastRound = roundIndex === cfg.rounds.length - 1;
    if (isLastInRound && isLastRound) {
      nextBtnLabel.textContent = "Открыть секретный код";
    } else if (isLastInRound) {
      nextBtnLabel.textContent = "Завершить раунд";
    } else {
      nextBtnLabel.textContent = "Дальше";
    }
    nextBtn.hidden = false;
  }

  function markRetry(message) {
    attemptedCurrent = true;
    feedbackSheet.classList.add("is-warn");
    feedbackIcon.textContent = "info";
    feedbackCopy.textContent = message || "Пока мимо — попробуй ещё раз.";
    feedbackSheet.hidden = false;
  }

  // 1. SINGLE CHOICE
  function renderSingleChoice(q) {
    const items = q.options.map((label, originalIndex) => ({ label, originalIndex }));
    preparedOptions = q.shuffle === false ? items : shuffleItems(items);

    const list = document.createElement("div");
    list.className = "options-list";

    preparedOptions.forEach((item, pos) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-item ripple";
      btn.innerHTML = `
        <span class="option-indicator">${LETTERS[pos] || pos + 1}</span>
        <span>${item.label}</span>
      `;
      btn.addEventListener("click", () => {
        if (solvedCurrent) return;
        if (item.originalIndex === q.answer) {
          btn.classList.add("is-correct");
          btn.querySelector(".option-indicator").innerHTML =
            '<span class="material-symbols-rounded">check</span>';
          Array.from(list.children).forEach((el) => (el.disabled = true));
          markSolved(q);
        } else {
          btn.classList.add("is-wrong");
          btn.disabled = true;
          markRetry("Почти! Попробуй другой вариант.");
        }
      });
      list.appendChild(btn);
    });

    answerStage.appendChild(list);
  }

  // 2. MULTIPLE CHOICE
  function renderMultipleChoice(q) {
    const items = q.options.map((label, originalIndex) => ({ label, originalIndex }));
    preparedOptions = q.shuffle === false ? items : shuffleItems(items);

    const list = document.createElement("div");
    list.className = "options-list";

    preparedOptions.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-item ripple";
      btn.dataset.orig = String(item.originalIndex);
      btn.innerHTML = `
        <span class="option-indicator is-check">
          <span class="material-symbols-rounded">check</span>
        </span>
        <span>${item.label}</span>
      `;
      btn.addEventListener("click", () => {
        if (solvedCurrent) return;
        const oid = item.originalIndex;
        if (selectedMulti.has(oid)) {
          selectedMulti.delete(oid);
          btn.classList.remove("is-selected");
        } else {
          selectedMulti.add(oid);
          btn.classList.add("is-selected");
        }
        btn.classList.remove("is-wrong");
        checkBtn.disabled = selectedMulti.size === 0;
      });
      list.appendChild(btn);
    });

    answerStage.appendChild(list);
    checkBtnLabel.textContent = "Проверить выбор";
    checkBtn.disabled = true;
    checkBtn.hidden = false;

    checkBtn.onclick = () => {
      if (solvedCurrent) return;
      const expected = new Set(q.answer);
      const isMatch =
        selectedMulti.size === expected.size &&
        [...expected].every((idx) => selectedMulti.has(idx));

      if (isMatch) {
        Array.from(list.children).forEach((el) => {
          const oid = Number(el.dataset.orig);
          el.disabled = true;
          if (expected.has(oid)) {
            el.classList.remove("is-selected");
            el.classList.add("is-correct");
          }
        });
        markSolved(q);
      } else {
        Array.from(list.children).forEach((el) => {
          const oid = Number(el.dataset.orig);
          if (selectedMulti.has(oid) && !expected.has(oid)) {
            el.classList.add("is-wrong");
          }
        });
        if (selectedMulti.size < expected.size) {
          markRetry("Нужно отметить ещё варианты — проверь внимательнее.");
        } else {
          markRetry("Среди выбранных есть лишний вариант. Поправь и проверь снова.");
        }
      }
    };
  }

  // 3. NUMBER INPUT
  function renderNumberInput(q) {
    const min = typeof q.min === "number" ? q.min : -9999;
    const max = typeof q.max === "number" ? q.max : 9999;

    const panel = document.createElement("div");
    panel.className = "number-panel";
    panel.innerHTML = `
      <button type="button" class="stepper-btn ripple" data-delta="-1" aria-label="Уменьшить">
        <span class="material-symbols-rounded">remove</span>
      </button>
      <div class="number-field-wrap">
        <input
          type="number"
          inputmode="numeric"
          class="number-input"
          min="${min}"
          max="${max}"
          placeholder="${q.placeholder || "0"}"
          aria-label="Ответ числом"
        />
        ${q.unit ? `<span class="number-unit">${q.unit}</span>` : ""}
      </div>
      <button type="button" class="stepper-btn ripple" data-delta="1" aria-label="Увеличить">
        <span class="material-symbols-rounded">add</span>
      </button>
    `;

    numberInputEl = panel.querySelector(".number-input");
    const syncBtn = () => {
      checkBtn.disabled = numberInputEl.value.trim() === "";
    };

    numberInputEl.addEventListener("input", syncBtn);
    numberInputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !checkBtn.disabled && !solvedCurrent) {
        checkBtn.click();
      }
    });

    panel.querySelectorAll(".stepper-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (solvedCurrent) return;
        const delta = Number(btn.dataset.delta);
        const cur = numberInputEl.value.trim() === "" ? (min > 0 ? min - 1 : 0) : Number(numberInputEl.value);
        const next = Math.min(max, Math.max(min, cur + delta));
        numberInputEl.value = String(next);
        syncBtn();
      });
    });

    answerStage.appendChild(panel);
    checkBtnLabel.textContent = "Проверить число";
    checkBtn.disabled = true;
    checkBtn.hidden = false;

    checkBtn.onclick = () => {
      if (solvedCurrent) return;
      const val = Number(numberInputEl.value.trim());
      if (Number.isNaN(val)) {
        markRetry("Введи корректное число.");
        return;
      }
      if (val === q.answer) {
        numberInputEl.disabled = true;
        panel.querySelectorAll(".stepper-btn").forEach((b) => (b.disabled = true));
        markSolved(q);
      } else if (val < q.answer) {
        markRetry("Маловато! Попробуй число побольше.");
      } else {
        markRetry("Многовато! Попробуй число поменьше.");
      }
    };
  }

  // 4. TACTILE ROTARY DIAL ("Тумблер-колесо")
  function renderRotaryDial(q, isPine) {
    const min = typeof q.min === "number" ? q.min : 0;
    const max = typeof q.max === "number" ? q.max : 100;
    const step = typeof q.step === "number" && q.step > 0 ? q.step : 1;
    const tolerance = typeof q.tolerance === "number" ? q.tolerance : 0;
    const START_ANGLE = -135;
    const SWEEP = 270;

    dialValue = typeof q.initial === "number" ? q.initial : min;

    const widget = document.createElement("div");
    widget.className = "dial-widget";

    // Build crisp SVG ticks around perimeter
    const tickCount = Math.min(36, Math.max(12, Math.round((max - min) / step)));
    let ticksSvg = "";
    for (let i = 0; i <= tickCount; i++) {
      const ratio = i / tickCount;
      const deg = START_ANGLE + ratio * SWEEP;
      const rad = ((deg - 90) * Math.PI) / 180;
      const isMajor = i % Math.max(1, Math.round(tickCount / 4)) === 0;
      const rOuter = 112;
      const rInner = isMajor ? 99 : 104;
      const x1 = 118 + Math.cos(rad) * rInner;
      const y1 = 118 + Math.sin(rad) * rInner;
      const x2 = 118 + Math.cos(rad) * rOuter;
      const y2 = 118 + Math.sin(rad) * rOuter;
      ticksSvg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isMajor ? "#65574f" : "#c8bbb0"}" stroke-width="${isMajor ? 2.4 : 1.6}" stroke-linecap="round" />`;
    }

    // Arc background path helper
    function polar(cx, cy, r, deg) {
      const rad = ((deg - 90) * Math.PI) / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }
    function arcPath(cx, cy, r, startDeg, endDeg) {
      const [sx, sy] = polar(cx, cy, r, startDeg);
      const [ex, ey] = polar(cx, cy, r, endDeg);
      const large = endDeg - startDeg > 180 ? 1 : 0;
      return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
    }

    const accentColor = isPine ? "#1b5e3f" : "#8e1b24";

    widget.innerHTML = `
      <div class="dial-shell ${isPine ? "is-pine" : ""}" id="dial-shell" role="slider" tabindex="0"
           aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${dialValue}" aria-label="${q.question}">
        <svg class="dial-ticks-svg" viewBox="0 0 236 236" aria-hidden="true">
          <path d="${arcPath(118, 118, 92, START_ANGLE, START_ANGLE + SWEEP)}" fill="none" stroke="rgba(101,87,79,0.14)" stroke-width="5" stroke-linecap="round"/>
          <path id="dial-arc-active" d="" fill="none" stroke="${accentColor}" stroke-width="5" stroke-linecap="round"/>
          ${ticksSvg}
        </svg>
        <div class="dial-knob">
          <div class="dial-rotor" id="dial-rotor">
            <span class="dial-marker"></span>
          </div>
          <div class="dial-readout">
            <span class="dial-value" id="dial-value">${dialValue}</span>
            ${q.unit ? `<span class="dial-unit">${q.unit}</span>` : ""}
          </div>
        </div>
      </div>
      <div class="dial-controls">
        <button type="button" class="stepper-btn ripple" data-step="-1" aria-label="Меньше">
          <span class="material-symbols-rounded">remove</span>
        </button>
        <span class="dial-range-label">${min} — ${max}</span>
        <button type="button" class="stepper-btn ripple" data-step="1" aria-label="Больше">
          <span class="material-symbols-rounded">add</span>
        </button>
      </div>
    `;

    answerStage.appendChild(widget);

    const shell = widget.querySelector("#dial-shell");
    const rotor = widget.querySelector("#dial-rotor");
    const valueEl = widget.querySelector("#dial-value");
    const arcActive = widget.querySelector("#dial-arc-active");

    function applyValue(nextVal, vibrate = false) {
      const clamped = Math.min(max, Math.max(min, Math.round(nextVal / step) * step));
      const changed = clamped !== dialValue;
      dialValue = clamped;
      const ratio = (dialValue - min) / (max - min);
      const deg = START_ANGLE + ratio * SWEEP;
      rotor.style.transform = `rotate(${deg}deg)`;
      valueEl.textContent = String(dialValue);
      shell.setAttribute("aria-valuenow", String(dialValue));
      if (ratio > 0.005) {
        arcActive.setAttribute("d", arcPath(118, 118, 92, START_ANGLE, deg));
      } else {
        arcActive.setAttribute("d", "");
      }
      if (changed && vibrate && navigator.vibrate) {
        try { navigator.vibrate(6); } catch {}
      }
    }

    function updateFromPointer(clientX, clientY) {
      const rect = shell.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let deg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI + 90;
      if (deg > 180) deg -= 360;
      // Clamp cleanly to dial sweep (-135..+135)
      if (deg < START_ANGLE) deg = deg > -180 && deg < -170 ? START_ANGLE + SWEEP : START_ANGLE;
      if (deg > START_ANGLE + SWEEP) deg = START_ANGLE + SWEEP;
      const ratio = (deg - START_ANGLE) / SWEEP;
      applyValue(min + ratio * (max - min), true);
    }

    let dragging = false;
    shell.addEventListener("pointerdown", (e) => {
      if (solvedCurrent) return;
      dragging = true;
      shell.classList.add("is-dragging");
      shell.setPointerCapture(e.pointerId);
      updateFromPointer(e.clientX, e.clientY);
    });

    shell.addEventListener("pointermove", (e) => {
      if (!dragging || solvedCurrent) return;
      updateFromPointer(e.clientX, e.clientY);
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      shell.classList.remove("is-dragging");
      try { shell.releasePointerCapture(e.pointerId); } catch {}
    };
    shell.addEventListener("pointerup", endDrag);
    shell.addEventListener("pointercancel", endDrag);

    shell.addEventListener("keydown", (e) => {
      if (solvedCurrent) return;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        applyValue(dialValue + step, true);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        applyValue(dialValue - step, true);
      }
    });

    widget.querySelectorAll(".stepper-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (solvedCurrent) return;
        applyValue(dialValue + Number(btn.dataset.step) * step, true);
      });
    });

    applyValue(dialValue, false);

    checkBtnLabel.textContent = "Подтвердить значение";
    checkBtn.disabled = false;
    checkBtn.hidden = false;

    checkBtn.onclick = () => {
      if (solvedCurrent) return;
      if (Math.abs(dialValue - q.answer) <= tolerance) {
        widget.querySelectorAll(".stepper-btn").forEach((b) => (b.disabled = true));
        markSolved(q);
      } else if (dialValue < q.answer) {
        markRetry("Поверни ещё вправо — нужно значение побольше.");
      } else {
        markRetry("Перекрутил немного — поверни чуть влево.");
      }
    };
  }

  function handleNext() {
    const round = cfg.rounds[roundIndex];
    if (questionIndex < round.questions.length - 1) {
      questionIndex += 1;
      transitionQuestion(renderQuestion);
      return;
    }
    if (roundIndex < cfg.rounds.length - 1) {
      roundIndex += 1;
      questionIndex = 0;
      switchView("intermission");
      return;
    }
    secretLabel.textContent = cfg.secretLabel;
    secretCode.textContent = cfg.secretCode;
    secretHint.textContent = cfg.secretHint;
    resultStats.textContent = `Оба раунда пройдены. С первой попытки: ${firstTryCount} из ${totalQuestions}.`;
    copyBtnLabel.textContent = "Скопировать код";
    switchView("result");
  }

  // Event bindings
  startBtn.addEventListener("click", () => {
    roundIndex = 0;
    questionIndex = 0;
    firstTryCount = 0;
    renderQuestion();
    switchView("quiz");
  });

  continueBtn.addEventListener("click", () => {
    renderQuestion();
    switchView("quiz");
  });

  nextBtn.addEventListener("click", handleNext);

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(cfg.secretCode);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(secretCode);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
    copyBtnLabel.textContent = "Скопировано";
    setTimeout(() => (copyBtnLabel.textContent = "Скопировать код"), 2000);
  });

  replayBtn.addEventListener("click", () => {
    roundIndex = 0;
    questionIndex = 0;
    firstTryCount = 0;
    switchView("home");
  });

  hydrateHome();
})();
