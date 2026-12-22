// 초등 한국사 5초 퀴즈 탐험대 앱 로직
(function () {
  'use strict';

  const STORAGE_KEYS = {
    MASTERED: 'historyMasteredIds',
    RECENT: 'historyRecentIds',
    ROUNDS: 'historyRoundRecords',
    BEST_STREAK: 'historyBestStreak',
    BEST_PCT: 'historyBestPct',
    TOTAL_PLAYED: 'historyTotalPlayed',
    SOUND: 'historySoundEnabled'
  };

  // 전체 문제 은행 병합 (교과서 핵심 160 + 초등·한능검 기출 60 = 220문제)
  const ALL_QUESTIONS = []
    .concat(
      (typeof HISTORY_QUESTIONS !== 'undefined' ? HISTORY_QUESTIONS : []).map((q) =>
        Object.assign({ category: 'textbook' }, q)
      )
    )
    .concat(
      typeof HISTORY_EXAM_QUESTIONS !== 'undefined' ? HISTORY_EXAM_QUESTIONS : []
    );

  const EXAM_ROUNDS = typeof HISTORY_EXAM_ROUNDS !== 'undefined' ? HISTORY_EXAM_ROUNDS : [];

  const RING_CIRCUMFERENCE = 2 * Math.PI * 42; // r=42
  const CHOICE_LABELS = ['①', '②', '③', '④'];

  // 상태 관리
  const state = {
    activeSetupTab: 'bank', // 'bank' | 'rounds'
    selectedMode: 'all', // 'all' | 'textbook' | 'exam'
    selectedEra: 'all',
    questionCount: 10,
    timerSeconds: 5,
    roundTimerSeconds: 15,
    activeTimerSeconds: 5,
    activeRoundNum: null, // null이면 문제 은행, 1~10이면 회차 모의고사
    autoNext: false,
    unmasteredFirst: false,
    soundEnabled: true,

    // 현재 퀴즈 세션
    quizQuestions: [],
    currentIndex: 0,
    currentShuffledChoices: [],
    currentCorrectIndex: 0,
    answered: false,

    score: 0,
    streak: 0,
    maxStreak: 0,
    totalAnswerTimeMs: 0,
    answeredCount: 0,
    results: [], // { questionObj, chosenText, correctText, status: 'correct'|'wrong'|'timeout', timeMs }

    // 타이머 핸들
    timerRafId: null,
    timerStartTs: 0,
    lastTickSecond: -1,
    autoNextTimeoutId: null,

    // 오디오 컨텍스트
    audioCtx: null
  };

  // DOM 요소 캐시
  const dom = {};

  function cacheDom() {
    dom.screenSetup = document.getElementById('screen-setup');
    dom.screenQuiz = document.getElementById('screen-quiz');
    dom.screenResult = document.getElementById('screen-result');

    dom.btnSoundToggle = document.getElementById('btn-sound-toggle');
    dom.soundIcon = document.getElementById('sound-icon');
    dom.soundLabel = document.getElementById('sound-label');
    dom.headerMasteryText = document.getElementById('header-mastery-text');
    dom.headerMasteryBar = document.getElementById('header-mastery-bar');

    dom.statMastered = document.getElementById('stat-mastered');
    dom.statRoundsPassed = document.getElementById('stat-rounds-passed');
    dom.statBestStreak = document.getElementById('stat-best-streak');
    dom.statBestPct = document.getElementById('stat-best-pct');

    dom.mainModeTabs = document.getElementById('main-mode-tabs');
    dom.tabPanelBank = document.getElementById('tab-panel-bank');
    dom.tabPanelRounds = document.getElementById('tab-panel-rounds');
    dom.roundTimerRow = document.getElementById('round-timer-row');
    dom.roundsGrid = document.getElementById('rounds-grid');

    dom.modeSelectorGrid = document.getElementById('mode-selector-grid');
    dom.modeCountAll = document.getElementById('mode-count-all');
    dom.modeCountTextbook = document.getElementById('mode-count-textbook');
    dom.modeCountExam = document.getElementById('mode-count-exam');
    dom.availableCountHint = document.getElementById('available-count-hint');
    dom.countPresetGrid = document.getElementById('count-preset-grid');
    dom.customCountSlider = document.getElementById('custom-count-slider');
    dom.customCountInput = document.getElementById('custom-count-input');
    dom.eraSelectorGrid = document.getElementById('era-selector-grid');
    dom.timerPresetRow = document.getElementById('timer-preset-row');
    dom.optAutoNext = document.getElementById('opt-auto-next');
    dom.optUnmasteredFirst = document.getElementById('opt-unmastered-first');
    dom.btnStartQuiz = document.getElementById('btn-start-quiz');

    dom.quizQCounter = document.getElementById('quiz-q-counter');
    dom.quizQEra = document.getElementById('quiz-q-era');
    dom.quizQStreak = document.getElementById('quiz-q-streak');
    dom.quizLiveScore = document.getElementById('quiz-live-score');
    dom.btnQuitQuiz = document.getElementById('btn-quit-quiz');
    dom.quizOverallFill = document.getElementById('quiz-overall-fill');

    dom.timerLinearTrack = document.getElementById('timer-linear-track');
    dom.timerLinearFill = document.getElementById('timer-linear-fill');
    dom.timerRingBox = document.getElementById('timer-ring-box');
    dom.timerRingProgress = document.getElementById('timer-ring-progress');
    dom.timerSeconds = document.getElementById('timer-seconds');

    dom.questionNumLabel = document.getElementById('question-num-label');
    dom.examTagBadge = document.getElementById('exam-tag-badge');
    dom.examClueBox = document.getElementById('exam-clue-box');
    dom.examClueTitle = document.getElementById('exam-clue-title');
    dom.examClueLines = document.getElementById('exam-clue-lines');
    dom.questionText = document.getElementById('question-text');
    dom.choicesGrid = document.getElementById('choices-grid');

    dom.feedbackPanel = document.getElementById('feedback-panel');
    dom.feedbackStatus = document.getElementById('feedback-status');
    dom.feedbackExplanation = document.getElementById('feedback-explanation');
    dom.autoNextHint = document.getElementById('auto-next-hint');
    dom.btnNextQuestion = document.getElementById('btn-next-question');

    dom.resultRankEmoji = document.getElementById('result-rank-emoji');
    dom.resultRankTitle = document.getElementById('result-rank-title');
    dom.resultGradeBanner = document.getElementById('result-grade-banner');
    dom.resultScoreBig = document.getElementById('result-score-big');
    dom.resCorrectCount = document.getElementById('res-correct-count');
    dom.resWrongCount = document.getElementById('res-wrong-count');
    dom.resMaxStreak = document.getElementById('res-max-streak');
    dom.resAvgTime = document.getElementById('res-avg-time');
    dom.btnNextRound = document.getElementById('btn-next-round');
    dom.btnRetryWrong = document.getElementById('btn-retry-wrong');
    dom.btnRetrySame = document.getElementById('btn-retry-same');
    dom.btnBackSetup = document.getElementById('btn-back-setup');
    dom.eraBreakdownGrid = document.getElementById('era-breakdown-grid');
    dom.reviewList = document.getElementById('review-list');
  }

  // ==========================
  // Web Audio 효과음 엔진
  // ==========================
  function ensureAudioContext() {
    if (!state.soundEnabled) return null;
    try {
      if (!state.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) state.audioCtx = new AudioCtx();
      }
      if (state.audioCtx && state.audioCtx.state === 'suspended') {
        state.audioCtx.resume();
      }
      return state.audioCtx;
    } catch (e) {
      return null;
    }
  }

  function playTone(freq, duration, type, volume, delay) {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playTickSound(urgent) {
    if (urgent) {
      playTone(920, 0.08, 'triangle', 0.14, 0);
    } else {
      playTone(620, 0.06, 'sine', 0.08, 0);
    }
  }

  function playCorrectSound() {
    playTone(587.33, 0.12, 'triangle', 0.15, 0);     // D5
    playTone(880.0, 0.22, 'triangle', 0.16, 0.09);   // A5
  }

  function playWrongSound() {
    playTone(300, 0.14, 'sawtooth', 0.1, 0);
    playTone(220, 0.24, 'sawtooth', 0.1, 0.12);
  }

  function playTimeoutSound() {
    playTone(440, 0.12, 'square', 0.09, 0);
    playTone(349.23, 0.12, 'square', 0.09, 0.12);
    playTone(261.63, 0.26, 'square', 0.09, 0.24);
  }

  function playFanfareSound() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.22, 'triangle', 0.14, idx * 0.1);
    });
  }

  // ==========================
  // LocalStorage 관리
  // ==========================
  function loadMasteredIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.MASTERED) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveMasteredId(id) {
    try {
      const list = loadMasteredIds();
      if (!list.includes(id)) {
        list.push(id);
        localStorage.setItem(STORAGE_KEYS.MASTERED, JSON.stringify(list));
      }
    } catch (e) {
      console.warn('Failed to save mastered ID:', e);
    }
  }

  function loadRecentIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function recordRecentIds(newIds) {
    try {
      const prev = loadRecentIds().filter((id) => !newIds.includes(id));
      const merged = prev.concat(newIds);
      const maxKeep = Math.max(20, ALL_QUESTIONS.length - 15);
      const trimmed = merged.length > maxKeep ? merged.slice(merged.length - maxKeep) : merged;
      localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(trimmed));
    } catch (e) {
      console.warn('Failed to save recent IDs:', e);
    }
  }

  function loadRoundRecords() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.ROUNDS) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function saveRoundRecord(roundNum, pct) {
    try {
      const records = loadRoundRecords();
      const key = String(roundNum);
      const prev = records[key];
      if (!prev || pct >= prev.bestPct) {
        records[key] = { bestPct: pct, grade: getExamGradeInfo(pct).grade };
        localStorage.setItem(STORAGE_KEYS.ROUNDS, JSON.stringify(records));
      }
    } catch (e) {
      console.warn('Failed to save round record:', e);
    }
  }

  function getExamGradeInfo(pct) {
    if (pct >= 80) return { grade: '4급', passed: true, cls: 'g4', badge: '🥇 4급 합격', detail: '한능검 기본 4급 합격! (80점 이상)' };
    if (pct >= 70) return { grade: '5급', passed: true, cls: 'g5', badge: '🥈 5급 합격', detail: '한능검 기본 5급 합격! (70점 이상)' };
    if (pct >= 60) return { grade: '6급', passed: true, cls: 'g6', badge: '🥉 6급 합격', detail: '한능검 기본 6급 합격! (60점 이상)' };
    return { grade: '미달', passed: false, cls: 'fail', badge: '📝 재도전', detail: '합격 기준(60점)까지 조금만 더 힘내요!' };
  }

  function updateSavedStatsDisplay() {
    const mastered = loadMasteredIds();
    const total = ALL_QUESTIONS.length;
    const pct = total > 0 ? Math.round((mastered.length / total) * 100) : 0;
    const bestStreak = parseInt(localStorage.getItem(STORAGE_KEYS.BEST_STREAK) || '0', 10) || 0;
    const bestPct = parseInt(localStorage.getItem(STORAGE_KEYS.BEST_PCT) || '0', 10) || 0;
    const records = loadRoundRecords();
    const passedCount = Object.values(records).filter((r) => r && r.bestPct >= 60).length;

    dom.headerMasteryText.textContent = `${mastered.length} / ${total}`;
    dom.headerMasteryBar.style.width = `${pct}%`;

    dom.statMastered.textContent = `${mastered.length} / ${total}`;
    dom.statRoundsPassed.textContent = `${passedCount} / ${EXAM_ROUNDS.length}회`;
    dom.statBestStreak.textContent = `${bestStreak}연속`;
    dom.statBestPct.textContent = `${bestPct}%`;
  }

  function updateSoundButtonUI() {
    dom.soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    dom.soundLabel.textContent = state.soundEnabled ? '효과음 ON' : '효과음 OFF';
    dom.btnSoundToggle.classList.toggle('muted', !state.soundEnabled);
  }

  // ==========================
  // 유틸리티
  // ==========================
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getPoolByMode(mode) {
    if (mode === 'textbook') return ALL_QUESTIONS.filter((q) => q.category === 'textbook');
    if (mode === 'exam') return ALL_QUESTIONS.filter((q) => q.category === 'exam');
    return ALL_QUESTIONS.slice();
  }

  function getPoolForEra(eraId) {
    const modePool = getPoolByMode(state.selectedMode);
    if (eraId === 'all') return modePool;
    return modePool.filter((q) => q.era === eraId);
  }

  function showScreen(name) {
    dom.screenSetup.classList.toggle('active', name === 'setup');
    dom.screenQuiz.classList.toggle('active', name === 'quiz');
    dom.screenResult.classList.toggle('active', name === 'result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==========================
  // 설정 화면 초기화 및 UI 연동
  // ==========================
  function updateModeCounts() {
    dom.modeCountAll.textContent = `${ALL_QUESTIONS.length}문제`;
    dom.modeCountTextbook.textContent = `${getPoolByMode('textbook').length}문제`;
    dom.modeCountExam.textContent = `${getPoolByMode('exam').length}문제`;
  }

  function renderEraButtons() {
    const modePool = getPoolByMode(state.selectedMode);
    const total = modePool.length;
    let html = `
      <button type="button" class="era-btn ${state.selectedEra === 'all' ? 'active' : ''}" data-era="all">
        <span>🌏</span>
        <span>전체 시대</span>
        <span class="era-count">${total}</span>
      </button>
    `;

    Object.values(HISTORY_ERAS).forEach((era) => {
      const count = modePool.filter((q) => q.era === era.id).length;
      html += `
        <button type="button" class="era-btn ${state.selectedEra === era.id ? 'active' : ''}" data-era="${era.id}">
          <span>${era.icon}</span>
          <span>${era.name}</span>
          <span class="era-count">${count}</span>
        </button>
      `;
    });

    dom.eraSelectorGrid.innerHTML = html;
  }

  function syncQuestionCountLimits() {
    const pool = getPoolForEra(state.selectedEra);
    const maxCount = pool.length;

    dom.availableCountHint.textContent = `선택 가능: 최대 ${maxCount}문제`;
    dom.customCountSlider.max = String(maxCount);
    dom.customCountInput.max = String(maxCount);

    if (state.questionCount > maxCount) {
      state.questionCount = maxCount;
    }
    if (state.questionCount < 1) {
      state.questionCount = 1;
    }

    dom.customCountSlider.value = String(state.questionCount);
    dom.customCountInput.value = String(state.questionCount);

    const presetButtons = dom.countPresetGrid.querySelectorAll('.count-btn');
    presetButtons.forEach((btn) => {
      const val = parseInt(btn.dataset.count, 10);
      btn.disabled = val > maxCount;
      btn.classList.toggle('active', val === state.questionCount);
    });

    updateStartButtonLabel();
  }

  function setQuestionCount(num) {
    const maxCount = getPoolForEra(state.selectedEra).length;
    const clamped = Math.max(1, Math.min(maxCount, num));
    state.questionCount = clamped;
    dom.customCountSlider.value = String(clamped);
    dom.customCountInput.value = String(clamped);

    const presetButtons = dom.countPresetGrid.querySelectorAll('.count-btn');
    presetButtons.forEach((btn) => {
      btn.classList.toggle('active', parseInt(btn.dataset.count, 10) === clamped);
    });

    updateStartButtonLabel();
  }

  function updateStartButtonLabel() {
    const timerLabel = state.timerSeconds > 0 ? `${state.timerSeconds}초 ` : '';
    const modePrefix =
      state.selectedMode === 'exam'
        ? '기출 '
        : state.selectedMode === 'textbook'
          ? '교과서 '
          : '';
    const eraLabel = state.selectedEra === 'all' ? '한국사' : HISTORY_ERAS[state.selectedEra].name;
    dom.btnStartQuiz.textContent = `🚀 ${eraLabel} ${modePrefix}${state.questionCount}문제 ${timerLabel}퀴즈 시작!`;
  }

  // ==========================
  // 퀴즈 시작 및 진행 (스마트 문제 은행 로테이션)
  // ==========================
  function pickSmartQuestions(pool, count) {
    const recentIds = loadRecentIds();
    const recentIndexMap = new Map();
    recentIds.forEach((id, idx) => recentIndexMap.set(id, idx));

    const freshPool = shuffleArray(pool.filter((q) => !recentIndexMap.has(q.id)));
    // 최근에 본 문제들도 가장 오래전에 본 순서대로 섞어서 보충
    const seenPool = pool
      .filter((q) => recentIndexMap.has(q.id))
      .sort((a, b) => recentIndexMap.get(a.id) - recentIndexMap.get(b.id));

    if (state.unmasteredFirst) {
      const mastered = new Set(loadMasteredIds());
      const unmasteredFresh = freshPool.filter((q) => !mastered.has(q.id));
      const unmasteredSeen = seenPool.filter((q) => !mastered.has(q.id));
      const masteredFresh = freshPool.filter((q) => mastered.has(q.id));
      const masteredSeen = seenPool.filter((q) => mastered.has(q.id));
      return unmasteredFresh
        .concat(unmasteredSeen, masteredFresh, masteredSeen)
        .slice(0, count);
    }

    return freshPool.concat(seenPool).slice(0, count);
  }

  // 한능검 기본 회차별 20문항 구성 (선사3 → 삼국4 → 고려3 → 조선전기3 → 조선후기3 → 근현대4, 회차 간 중복 0)
  function buildExamRoundQuestions(roundNum) {
    const idx = roundNum - 1;
    const plan = [
      { era: 'prehistoric', tb: 2, ex: 1 },
      { era: 'three_kingdoms', tb: 3, ex: 1 },
      { era: 'goryeo', tb: 2, ex: 1 },
      { era: 'joseon_early', tb: 2, ex: 1 },
      { era: 'joseon_late', tb: 2, ex: 1 },
      { era: 'modern', tb: 3, ex: 1 }
    ];

    const list = [];
    plan.forEach((step) => {
      const tbPool = ALL_QUESTIONS.filter((q) => q.era === step.era && q.category === 'textbook');
      const exPool = ALL_QUESTIONS.filter((q) => q.era === step.era && q.category === 'exam');

      const tbStart = idx * step.tb;
      const exStart = idx * step.ex;
      for (let k = 0; k < step.tb; k++) {
        if (tbPool[tbStart + k]) list.push(tbPool[tbStart + k]);
      }
      for (let k = 0; k < step.ex; k++) {
        if (exPool[exStart + k]) list.push(exPool[exStart + k]);
      }
    });

    return list;
  }

  function renderRoundsGrid() {
    const records = loadRoundRecords();
    dom.roundsGrid.innerHTML = EXAM_ROUNDS.map((info) => {
      const rec = records[String(info.round)];
      const gradeInfo = rec ? getExamGradeInfo(rec.bestPct) : null;
      const isPassed = gradeInfo && gradeInfo.passed;
      const scoreHtml = rec
        ? `<span class="grade-chip ${gradeInfo.cls}">${gradeInfo.badge}</span> <span>최고 ${rec.bestPct}점</span>`
        : '<span>아직 도전 전 · 20문항 (100점 만점)</span>';

      return `
        <div class="round-card ${isPassed ? 'passed' : ''}">
          <div>
            <div class="round-card-top">
              <span class="round-num-badge">🎓 제${info.round}회</span>
              <span class="round-level-tag">${info.level}</span>
            </div>
            <div class="round-title">${info.title}</div>
            <div class="round-subtitle">${info.subtitle}</div>
          </div>
          <div class="round-card-footer">
            <div class="round-best-score">${scoreHtml}</div>
            <button type="button" class="round-start-btn" data-round="${info.round}">
              ${rec ? '다시 풀기 →' : '시험 시작 →'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function startExamRound(roundNum) {
    state.activeRoundNum = roundNum;
    state.activeTimerSeconds = state.roundTimerSeconds;
    const roundQuestions = buildExamRoundQuestions(roundNum);
    startQuiz(roundQuestions, true);
  }

  function startQuiz(customQuestionList, keepOrder) {
    ensureAudioContext();
    clearAllTimers();

    let selectedList;
    if (Array.isArray(customQuestionList) && customQuestionList.length > 0) {
      selectedList = keepOrder ? customQuestionList.slice() : shuffleArray(customQuestionList);
    } else {
      state.activeRoundNum = null;
      state.activeTimerSeconds = state.timerSeconds;
      const pool = getPoolForEra(state.selectedEra);
      selectedList = pickSmartQuestions(pool, state.questionCount);
      recordRecentIds(selectedList.map((q) => q.id));
    }

    state.quizQuestions = selectedList;
    state.currentIndex = 0;
    state.score = 0;
    state.streak = 0;
    state.maxStreak = 0;
    state.totalAnswerTimeMs = 0;
    state.answeredCount = 0;
    state.results = [];

    showScreen('quiz');
    renderCurrentQuestion();
  }

  function clearAllTimers() {
    if (state.timerRafId) {
      cancelAnimationFrame(state.timerRafId);
      state.timerRafId = null;
    }
    if (state.autoNextTimeoutId) {
      clearTimeout(state.autoNextTimeoutId);
      state.autoNextTimeoutId = null;
    }
  }

  function renderCurrentQuestion() {
    clearAllTimers();
    state.answered = false;

    const q = state.quizQuestions[state.currentIndex];
    const total = state.quizQuestions.length;
    const eraInfo = HISTORY_ERAS[q.era];

    // 상단 상태 업데이트
    const roundPrefix = state.activeRoundNum ? `제${state.activeRoundNum}회 · ` : '';
    dom.quizQCounter.textContent = `${roundPrefix}문제 ${state.currentIndex + 1} / ${total}`;
    dom.quizQEra.textContent = `${eraInfo.icon} ${eraInfo.name}`;
    dom.quizLiveScore.textContent = `정답 ${state.score}개`;
    dom.quizOverallFill.style.width = `${(state.currentIndex / total) * 100}%`;

    if (state.streak >= 2) {
      dom.quizQStreak.textContent = `🔥 ${state.streak}연속 정답!`;
      dom.quizQStreak.classList.add('visible');
    } else {
      dom.quizQStreak.classList.remove('visible');
    }

    // 문제 번호 & 기출 배지 & 자료 카드 & 본문
    const qNumFormatted = String(state.currentIndex + 1).padStart(2, '0');
    dom.questionNumLabel.textContent = `QUESTION ${qNumFormatted}`;
    dom.questionText.textContent = q.question;

    if (q.examTag) {
      dom.examTagBadge.textContent = `📝 ${q.examTag}`;
      dom.examTagBadge.classList.add('visible');
    } else {
      dom.examTagBadge.classList.remove('visible');
    }

    if (q.clueBox && Array.isArray(q.clueBox.lines) && q.clueBox.lines.length > 0) {
      dom.examClueTitle.textContent = q.clueBox.title || '📜 역사 자료 보기';
      dom.examClueLines.innerHTML = q.clueBox.lines
        .map((line) => `<div>${line}</div>`)
        .join('');
      dom.examClueBox.classList.add('visible');
    } else {
      dom.examClueBox.classList.remove('visible');
    }

    // 4지선다 보기 셔플
    const indexedChoices = q.choices.map((text, idx) => ({
      text,
      isCorrect: idx === q.answer
    }));
    const shuffled = shuffleArray(indexedChoices);
    state.currentShuffledChoices = shuffled;
    state.currentCorrectIndex = shuffled.findIndex((c) => c.isCorrect);

    dom.choicesGrid.innerHTML = shuffled
      .map(
        (choice, idx) => `
          <button type="button" class="choice-btn" data-idx="${idx}">
            <span class="choice-num">${CHOICE_LABELS[idx]}</span>
            <span class="choice-text">${choice.text}</span>
          </button>
        `
      )
      .join('');

    // 피드백 패널 숨기기
    dom.feedbackPanel.className = 'feedback-panel';
    dom.autoNextHint.textContent = '';

    // 타이머 시작
    if (state.activeTimerSeconds > 0) {
      dom.timerRingBox.classList.remove('hidden', 'danger');
      dom.timerLinearTrack.style.display = 'block';
      dom.timerRingProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
      dom.timerRingProgress.style.strokeDashoffset = '0';
      dom.timerLinearFill.style.width = '100%';
      dom.timerLinearFill.className = 'timer-linear-fill';
      dom.timerSeconds.textContent = String(state.activeTimerSeconds);

      state.timerStartTs = performance.now();
      state.lastTickSecond = state.activeTimerSeconds;
      playTickSound(false);
      state.timerRafId = requestAnimationFrame(updateTimerFrame);
    } else {
      dom.timerRingBox.classList.add('hidden');
      dom.timerLinearTrack.style.display = 'none';
      state.timerStartTs = performance.now();
    }
  }

  function updateTimerFrame(now) {
    if (state.answered) return;

    const totalMs = state.activeTimerSeconds * 1000;
    const elapsedMs = now - state.timerStartTs;
    const remainingMs = Math.max(0, totalMs - elapsedMs);
    const ratio = remainingMs / totalMs;
    const displaySec = Math.ceil(remainingMs / 1000);

    // 원형 링 & 리니어 바 갱신
    dom.timerRingProgress.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - ratio)}`;
    dom.timerLinearFill.style.width = `${ratio * 100}%`;
    dom.timerSeconds.textContent = String(displaySec);

    // 긴박감 스타일 전환
    if (remainingMs <= 2000) {
      dom.timerRingBox.classList.add('danger');
      dom.timerLinearFill.className = 'timer-linear-fill danger';
    } else if (remainingMs <= totalMs * 0.5) {
      dom.timerLinearFill.className = 'timer-linear-fill warning';
    }

    // 매 초 똑딱 효과음
    if (displaySec < state.lastTickSecond && displaySec > 0) {
      state.lastTickSecond = displaySec;
      playTickSound(displaySec <= 2);
    }

    if (remainingMs <= 0) {
      handleTimeout();
      return;
    }

    state.timerRafId = requestAnimationFrame(updateTimerFrame);
  }

  function handleChoiceSelect(chosenIdx) {
    if (state.answered) return;
    state.answered = true;
    clearAllTimers();

    const elapsedMs = Math.max(100, performance.now() - state.timerStartTs);
    const q = state.quizQuestions[state.currentIndex];
    const isCorrect = chosenIdx === state.currentCorrectIndex;
    const chosenText = state.currentShuffledChoices[chosenIdx].text;
    const correctText = state.currentShuffledChoices[state.currentCorrectIndex].text;

    state.totalAnswerTimeMs += elapsedMs;
    state.answeredCount += 1;

    // 버튼 상태 표시
    const buttons = dom.choicesGrid.querySelectorAll('.choice-btn');
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === state.currentCorrectIndex) {
        btn.classList.add('correct');
      } else if (idx === chosenIdx && !isCorrect) {
        btn.classList.add('wrong');
      } else {
        btn.classList.add('dimmed');
      }
    });

    if (isCorrect) {
      state.score += 1;
      state.streak += 1;
      if (state.streak > state.maxStreak) state.maxStreak = state.streak;
      saveMasteredId(q.id);
      updateSavedStatsDisplay();
      playCorrectSound();

      dom.quizLiveScore.textContent = `정답 ${state.score}개`;
      if (state.streak >= 2) {
        dom.quizQStreak.textContent = `🔥 ${state.streak}연속 정답!`;
        dom.quizQStreak.classList.add('visible');
      }

      const secText = (elapsedMs / 1000).toFixed(1);
      showFeedback('correct', `⭕ 정답입니다! (${secText}초 만에 해결!)`, q.explanation);
    } else {
      state.streak = 0;
      dom.quizQStreak.classList.remove('visible');
      playWrongSound();
      showFeedback('wrong', `❌ 아쉬워요! 정답은 "${correctText}"입니다.`, q.explanation);
    }

    state.results.push({
      questionObj: q,
      chosenText,
      correctText,
      status: isCorrect ? 'correct' : 'wrong',
      timeMs: elapsedMs
    });
  }

  function handleTimeout() {
    if (state.answered) return;
    state.answered = true;
    clearAllTimers();

    const q = state.quizQuestions[state.currentIndex];
    const correctText = state.currentShuffledChoices[state.currentCorrectIndex].text;

    state.streak = 0;
    dom.quizQStreak.classList.remove('visible');
    dom.timerSeconds.textContent = '0';
    dom.timerRingProgress.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;
    dom.timerLinearFill.style.width = '0%';
    dom.timerRingBox.classList.remove('danger');

    const buttons = dom.choicesGrid.querySelectorAll('.choice-btn');
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === state.currentCorrectIndex) {
        btn.classList.add('correct');
      } else {
        btn.classList.add('dimmed');
      }
    });

    playTimeoutSound();
    showFeedback('timeout', `⏰ 시간 초과! 정답은 "${correctText}"입니다.`, q.explanation);

    state.results.push({
      questionObj: q,
      chosenText: '시간 초과 (미응답)',
      correctText,
      status: 'timeout',
      timeMs: state.activeTimerSeconds * 1000
    });
  }

  function showFeedback(type, statusText, explanation) {
    dom.feedbackPanel.className = `feedback-panel visible is-${type}`;
    dom.feedbackStatus.textContent = statusText;
    dom.feedbackExplanation.textContent = `💡 ${explanation}`;

    const isLast = state.currentIndex === state.quizQuestions.length - 1;
    dom.btnNextQuestion.textContent = isLast ? '🏆 결과 확인하기 →' : '다음 문제 →';

    if (state.autoNext) {
      dom.autoNextHint.textContent = '2.5초 후 자동으로 넘어갑니다...';
      state.autoNextTimeoutId = setTimeout(() => {
        goNextQuestion();
      }, 2500);
    } else {
      dom.autoNextHint.textContent = '';
    }
  }

  function goNextQuestion() {
    clearAllTimers();
    if (state.currentIndex + 1 < state.quizQuestions.length) {
      state.currentIndex += 1;
      renderCurrentQuestion();
    } else {
      finishQuiz();
    }
  }

  // ==========================
  // 결과 화면 & 오답 노트
  // ==========================
  function finishQuiz() {
    clearAllTimers();
    dom.quizOverallFill.style.width = '100%';

    const total = state.quizQuestions.length;
    const correct = state.score;
    const wrong = total - correct;
    const pct = Math.round((correct / total) * 100);
    const avgSec = state.answeredCount > 0
      ? (state.totalAnswerTimeMs / state.answeredCount / 1000).toFixed(1)
      : '0.0';

    // 최고 기록 및 회차 합격 기록 저장
    try {
      const prevStreak = parseInt(localStorage.getItem(STORAGE_KEYS.BEST_STREAK) || '0', 10) || 0;
      if (state.maxStreak > prevStreak) {
        localStorage.setItem(STORAGE_KEYS.BEST_STREAK, String(state.maxStreak));
      }
      const prevPct = parseInt(localStorage.getItem(STORAGE_KEYS.BEST_PCT) || '0', 10) || 0;
      if (pct > prevPct) {
        localStorage.setItem(STORAGE_KEYS.BEST_PCT, String(pct));
      }
      const prevPlayed = parseInt(localStorage.getItem(STORAGE_KEYS.TOTAL_PLAYED) || '0', 10) || 0;
      localStorage.setItem(STORAGE_KEYS.TOTAL_PLAYED, String(prevPlayed + 1));

      if (state.activeRoundNum) {
        saveRoundRecord(state.activeRoundNum, pct);
      }
    } catch (e) {
      console.warn('Stats save error:', e);
    }

    updateSavedStatsDisplay();
    renderRoundsGrid();
    playFanfareSound();

    // 회차 모의고사일 경우 한능검 기본 급수 합격 배너 표시
    if (state.activeRoundNum) {
      const gradeInfo = getExamGradeInfo(pct);
      dom.resultGradeBanner.className = `result-grade-banner visible ${gradeInfo.cls}`;
      dom.resultGradeBanner.textContent = `🎓 제${state.activeRoundNum}회 결과: ${gradeInfo.detail}`;
      dom.btnRetrySame.textContent = `🔄 제${state.activeRoundNum}회 다시 풀기`;
      if (state.activeRoundNum < EXAM_ROUNDS.length) {
        dom.btnNextRound.style.display = 'inline-block';
        dom.btnNextRound.textContent = `➡️ 제${state.activeRoundNum + 1}회 도전하기`;
      } else {
        dom.btnNextRound.style.display = 'none';
      }
    } else {
      dom.resultGradeBanner.className = 'result-grade-banner';
      dom.btnNextRound.style.display = 'none';
      dom.btnRetrySame.textContent = '🚀 같은 설정으로 다시 도전';
    }

    // 등급 판정
    let rankEmoji = '🌱';
    let rankTitle = '한국사 새싹! 한 번 더 도전해 봐요';
    if (pct === 100) {
      rankEmoji = '👑';
      rankTitle = '완벽해요! 초등 한국사 박사!';
    } else if (pct >= 80) {
      rankEmoji = '🎖️';
      rankTitle = '훌륭해요! 한국사 우등생!';
    } else if (pct >= 60) {
      rankEmoji = '🧭';
      rankTitle = '잘했어요! 한국사 탐험가!';
    }

    dom.resultRankEmoji.textContent = rankEmoji;
    dom.resultRankTitle.textContent = rankTitle;
    dom.resultScoreBig.textContent = `${correct} / ${total} (${pct}점)`;
    dom.resCorrectCount.textContent = `${correct}개`;
    dom.resWrongCount.textContent = `${wrong}개`;
    dom.resMaxStreak.textContent = `${state.maxStreak}연속`;
    dom.resAvgTime.textContent = `${avgSec}초`;

    // 시대별 성적표 렌더링
    const eraStats = {};
    state.results.forEach((r) => {
      const eraId = r.questionObj.era;
      if (!eraStats[eraId]) eraStats[eraId] = { total: 0, correct: 0 };
      eraStats[eraId].total += 1;
      if (r.status === 'correct') eraStats[eraId].correct += 1;
    });

    dom.eraBreakdownGrid.innerHTML = Object.keys(HISTORY_ERAS)
      .filter((eraId) => eraStats[eraId])
      .map((eraId) => {
        const era = HISTORY_ERAS[eraId];
        const st = eraStats[eraId];
        const epct = Math.round((st.correct / st.total) * 100);
        const color = epct >= 80 ? '#6ee7b7' : epct >= 60 ? '#fde68a' : '#fda4af';
        return `
          <div class="era-breakdown-card">
            <span>${era.icon} ${era.name}</span>
            <strong style="color:${color};">${st.correct}/${st.total} (${epct}%)</strong>
          </div>
        `;
      })
      .join('');

    // 오답 노트 렌더링
    const missed = state.results.filter((r) => r.status !== 'correct');
    if (missed.length > 0) {
      dom.btnRetryWrong.style.display = 'inline-block';
      dom.btnRetryWrong.textContent = `🔁 틀린 문제 ${missed.length}개만 다시 풀기`;
      dom.reviewList.innerHTML = missed
        .map((item) => {
          const era = HISTORY_ERAS[item.questionObj.era];
          const statusBadge =
            item.status === 'timeout'
              ? '<span class="review-tag-timeout">⏰ 시간 초과</span>'
              : '<span class="review-tag-wrong">❌ 오답</span>';
          return `
            <div class="review-item">
              <div class="review-item-header">
                <span class="review-era">${era.icon} ${era.name}</span>
                ${statusBadge}
              </div>
              <div class="review-question">${item.questionObj.question}</div>
              <div class="review-answers">
                <span class="review-my-ans">내 답: ${item.chosenText}</span>
                <span class="review-correct-ans">정답: ${item.correctText}</span>
              </div>
              <div class="review-exp">💡 ${item.questionObj.explanation}</div>
            </div>
          `;
        })
        .join('');
    } else {
      dom.btnRetryWrong.style.display = 'none';
      dom.reviewList.innerHTML = `
        <div class="review-empty">
          🎉 틀린 문제가 하나도 없어요! 모든 문제를 완벽하게 맞혔습니다!
        </div>
      `;
    }

    showScreen('result');
  }

  // ==========================
  // 이벤트 바인딩
  // ==========================
  function bindEvents() {
    // 효과음 토글
    dom.btnSoundToggle.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      try {
        localStorage.setItem(STORAGE_KEYS.SOUND, state.soundEnabled ? '1' : '0');
      } catch {}
      updateSoundButtonUI();
      if (state.soundEnabled) playTickSound(false);
    });

    // 메인 탭 전환 (문제 은행 vs 회차별 모의고사)
    dom.mainModeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.main-tab-btn');
      if (!btn) return;
      state.activeSetupTab = btn.dataset.tab;
      dom.mainModeTabs.querySelectorAll('.main-tab-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      dom.tabPanelBank.classList.toggle('active', state.activeSetupTab === 'bank');
      dom.tabPanelRounds.classList.toggle('active', state.activeSetupTab === 'rounds');
    });

    // 회차별 타이머 선택
    dom.roundTimerRow.addEventListener('click', (e) => {
      const btn = e.target.closest('.timer-btn');
      if (!btn) return;
      state.roundTimerSeconds = parseInt(btn.dataset.seconds, 10);
      dom.roundTimerRow.querySelectorAll('.timer-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });

    // 회차별 시작 버튼
    dom.roundsGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.round-start-btn');
      if (!btn) return;
      const roundNum = parseInt(btn.dataset.round, 10);
      startExamRound(roundNum);
    });

    // 문제 유형(모드) 선택
    dom.modeSelectorGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-btn');
      if (!btn) return;
      state.selectedMode = btn.dataset.mode;
      dom.modeSelectorGrid.querySelectorAll('.mode-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderEraButtons();
      syncQuestionCountLimits();
    });

    // 문제 수 프리셋 버튼
    dom.countPresetGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.count-btn');
      if (!btn || btn.disabled) return;
      setQuestionCount(parseInt(btn.dataset.count, 10));
    });

    // 슬라이더 & 직접 입력
    dom.customCountSlider.addEventListener('input', (e) => {
      setQuestionCount(parseInt(e.target.value, 10));
    });

    dom.customCountInput.addEventListener('change', (e) => {
      const val = parseInt(e.target.value, 10);
      setQuestionCount(isNaN(val) ? 10 : val);
    });

    // 시대 선택
    dom.eraSelectorGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.era-btn');
      if (!btn) return;
      state.selectedEra = btn.dataset.era;
      dom.eraSelectorGrid.querySelectorAll('.era-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      syncQuestionCountLimits();
    });

    // 타이머 선택
    dom.timerPresetRow.addEventListener('click', (e) => {
      const btn = e.target.closest('.timer-btn');
      if (!btn) return;
      state.timerSeconds = parseInt(btn.dataset.seconds, 10);
      dom.timerPresetRow.querySelectorAll('.timer-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      updateStartButtonLabel();
    });

    // 편의 옵션
    dom.optAutoNext.addEventListener('change', (e) => {
      state.autoNext = e.target.checked;
    });

    dom.optUnmasteredFirst.addEventListener('change', (e) => {
      state.unmasteredFirst = e.target.checked;
    });

    // 퀴즈 시작
    dom.btnStartQuiz.addEventListener('click', () => {
      startQuiz();
    });

    // 객관식 보기 클릭
    dom.choicesGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.choice-btn');
      if (!btn || btn.disabled) return;
      handleChoiceSelect(parseInt(btn.dataset.idx, 10));
    });

    // 다음 문제
    dom.btnNextQuestion.addEventListener('click', () => {
      goNextQuestion();
    });

    // 그만하기
    dom.btnQuitQuiz.addEventListener('click', () => {
      clearAllTimers();
      showScreen('setup');
    });

    // 결과 화면 액션 버튼들
    dom.btnNextRound.addEventListener('click', () => {
      if (state.activeRoundNum && state.activeRoundNum < EXAM_ROUNDS.length) {
        startExamRound(state.activeRoundNum + 1);
      }
    });

    dom.btnRetryWrong.addEventListener('click', () => {
      const missedQuestions = state.results
        .filter((r) => r.status !== 'correct')
        .map((r) => r.questionObj);
      if (missedQuestions.length > 0) {
        state.activeRoundNum = null;
        startQuiz(missedQuestions, false);
      }
    });

    dom.btnRetrySame.addEventListener('click', () => {
      if (state.activeRoundNum) {
        startExamRound(state.activeRoundNum);
      } else {
        startQuiz();
      }
    });

    dom.btnBackSetup.addEventListener('click', () => {
      updateSavedStatsDisplay();
      renderRoundsGrid();
      syncQuestionCountLimits();
      showScreen('setup');
    });

    // 키보드 단축키 (1~4 보기 선택, Enter/Space 다음 문제)
    document.addEventListener('keydown', (e) => {
      if (!dom.screenQuiz.classList.contains('active')) return;
      if (!state.answered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < state.currentShuffledChoices.length) {
          handleChoiceSelect(idx);
        }
      } else if (state.answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        goNextQuestion();
      }
    });
  }

  // ==========================
  // 초기화
  // ==========================
  function init() {
    cacheDom();

    try {
      const savedSound = localStorage.getItem(STORAGE_KEYS.SOUND);
      if (savedSound !== null) state.soundEnabled = savedSound === '1';
    } catch {}

    updateSoundButtonUI();
    updateModeCounts();
    renderEraButtons();
    renderRoundsGrid();
    syncQuestionCountLimits();
    updateSavedStatsDisplay();
    bindEvents();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
