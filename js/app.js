/**
 * Taman Ceria Islami — Main Application Logic
 * Mode Pengenalan tampil 1 gambar besar per layar (tidak di-list).
 */
(() => {
  const illustrations = window.Illustrations;
  const data = window.GameData;
  const audio = window.VoiceEngine;

  let stars = Number(localStorage.getItem('taman_ceria_stars') || '0');
  let currentMode = null;
  let currentPromptSpeech = '';
  let slideIndex = 0;
  let quizTarget = null;
  let quizLocked = false;

  // DOM Elements
  const screenHome = document.getElementById('screen-home');
  const screenGame = document.getElementById('screen-game');
  const btnHome = document.getElementById('btn-home');
  const starCountEl = document.getElementById('star-count');
  const gameBoard = document.getElementById('game-board');
  const stageHeader = document.querySelector('.stage-header');
  const stagePromptText = document.getElementById('stage-prompt-text');
  const btnRepeatVoice = document.getElementById('btn-repeat-voice');
  const speechCaptionBox = document.getElementById('speech-caption-box');
  const celebrationOverlay = document.getElementById('celebration-overlay');
  const celebrationTitle = document.getElementById('celebration-title');
  const confettiLayer = document.getElementById('confetti-layer');

  // Parent Modal Elements
  const btnParent = document.getElementById('btn-parent');
  const parentModal = document.getElementById('parent-modal');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const voiceModeSelect = document.getElementById('voice-mode-select');
  const browserVoiceSelect = document.getElementById('browser-voice-select');
  const voicePresetSelect = document.getElementById('voice-preset-select');
  const voiceSpeedInput = document.getElementById('voice-speed');
  const voiceSpeedVal = document.getElementById('voice-speed-val');
  const testVoiceInput = document.getElementById('test-voice-input');
  const btnTestVoice = document.getElementById('btn-test-voice');

  function populateVoiceDropdown() {
    if (!browserVoiceSelect) return;
    const savedUri = localStorage.getItem('taman_ceria_voice_uri') || '';
    const voices = audio.getAvailableVoices();
    browserVoiceSelect.innerHTML = '<option value="">Otomatis (Bahasa Indonesia Terbaik)</option>';
    voices.forEach((v) => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      const isId = (v.lang || '').toLowerCase().startsWith('id');
      opt.textContent = `${isId ? '🇮🇩 ' : ''}${v.name} (${v.lang})`;
      if (v.voiceURI === savedUri) opt.selected = true;
      browserVoiceSelect.appendChild(opt);
    });
  }

  /** Mengembalikan HTML gambar asli (foto) jika tersedia, fallback ke SVG */
  function renderMedia(key, altText) {
    const imgPath = data.images && data.images[key];
    if (imgPath) {
      return `<img src="${imgPath}" alt="${altText || key}" loading="eager" />`;
    }
    return illustrations[key] || '';
  }

  function init() {
    starCountEl.textContent = String(stars);

    // Render Home Mode Icons with real photos
    document.getElementById('icon-mode-animals').innerHTML = renderMedia('kucing', 'Hewan');
    document.getElementById('icon-mode-islamic').innerHTML = renderMedia('masjid', 'Masjid');
    document.getElementById('icon-mode-quiz').innerHTML = renderMedia('bulan', 'Tebak Gambar');
    document.getElementById('icon-mode-hijaiyah').innerHTML = renderMedia('quran', 'Hijaiyah');
    document.getElementById('icon-mode-habits').innerHTML = illustrations.bismillah;

    // Mode Buttons
    document.querySelectorAll('.mode-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playTapPop();
        openMode(btn.dataset.mode);
      });
    });

    btnHome.addEventListener('click', () => {
      audio.playTapPop();
      goHome();
    });

    btnRepeatVoice.addEventListener('click', () => {
      audio.playTapPop();
      if (currentPromptSpeech) {
        audio.speak(currentPromptSpeech);
      }
    });

    // Parent Modal
    btnParent.addEventListener('click', () => {
      parentModal.classList.remove('hidden');
    });
    const closeModal = () => parentModal.classList.add('hidden');
    btnCloseModal.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', closeModal);

    // Restore saved voice settings
    voiceModeSelect.value = localStorage.getItem('taman_ceria_voice_mode') || 'gadis';
    voicePresetSelect.value = localStorage.getItem('taman_ceria_voice_preset') || 'bunda';
    const savedRate = localStorage.getItem('taman_ceria_rate') || '0.95';
    voiceSpeedInput.value = savedRate;
    voiceSpeedVal.textContent = `${savedRate}x`;

    populateVoiceDropdown();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = populateVoiceDropdown;
    }

    voiceModeSelect.addEventListener('change', (e) => {
      audio.setMode(e.target.value);
      // Langsung putar contoh suara agar langsung terdengar perubahannya
      const txt = testVoiceInput.value.trim() || 'MasyaAllah, anak pintar!';
      audio.speak(txt, { audioKey: 'test_sample' });
    });

    browserVoiceSelect.addEventListener('change', (e) => {
      audio.setVoiceURI(e.target.value);
    });

    voicePresetSelect.addEventListener('change', (e) => {
      audio.setPreset(e.target.value);
    });

    voiceSpeedInput.addEventListener('input', (e) => {
      const val = e.target.value;
      voiceSpeedVal.textContent = `${val}x`;
      audio.setRate(val);
    });

    btnTestVoice.addEventListener('click', () => {
      const txt = testVoiceInput.value.trim();
      const defaultSample = 'MasyaAllah, anak pintar! Ayo sentuh gambar kucing!';
      const key = txt === defaultSample ? 'test_sample' : null;
      if (txt) audio.speak(txt, { audioKey: key });
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function addStar() {
    stars += 1;
    localStorage.setItem('taman_ceria_stars', String(stars));
    starCountEl.textContent = String(stars);
  }

  function goHome() {
    audio.stopSpeaking();
    audio.stopAnimalAudio();
    currentMode = null;
    screenGame.classList.remove('active');
    screenHome.classList.add('active');
    btnHome.classList.add('hidden');
  }

  function openMode(mode) {
    currentMode = mode;
    slideIndex = 0;
    screenHome.classList.remove('active');
    screenGame.classList.add('active');
    btnHome.classList.remove('hidden');

    if (mode === 'quiz') renderQuizRound();
    else if (mode === 'animals') renderSingleAnimal();
    else if (mode === 'islamic') renderSingleIslamic();
    else if (mode === 'hijaiyah') renderSingleHijaiyah();
    else if (mode === 'habits') renderSingleHabit();
  }

  // ---- HELPER: 1 GAMBAR BESAR PER LAYAR (FLASHCARD) ----
  function renderSingleCardStage({ items, showPromptHeader = false, promptHeader = '', buildCardInner, onTapItem }) {
    const item = items[slideIndex];
    currentPromptSpeech = promptHeader;
    stagePromptText.textContent = promptHeader;
    if (stageHeader) stageHeader.classList.toggle('hidden', !showPromptHeader);
    if (speechCaptionBox) speechCaptionBox.classList.add('hidden');

    gameBoard.className = 'single-stage';
    gameBoard.innerHTML = `
      <div class="single-nav-row">
        <button class="nav-arrow-btn" id="btn-prev-slide" aria-label="Sebelumnya">◀</button>
        <button class="single-hero-card" id="hero-card-btn">
          ${buildCardInner(item)}
        </button>
        <button class="nav-arrow-btn" id="btn-next-slide" aria-label="Berikutnya">▶</button>
      </div>
      <div class="progress-dots">
        ${items
          .map(
            (_, idx) =>
              `<span class="progress-dot ${idx === slideIndex ? 'active' : ''}"></span>`
          )
          .join('')}
      </div>
    `;

    const heroCard = document.getElementById('hero-card-btn');
    let touchStartX = 0;
    let touchStartY = 0;
    let justSwiped = false;

    const goPrev = () => {
      audio.stopSpeaking();
      audio.stopAnimalAudio();
      audio.playTapPop();
      slideIndex = (slideIndex - 1 + items.length) % items.length;
      rerenderCurrentSingle();
    };

    const goNext = () => {
      audio.stopSpeaking();
      audio.stopAnimalAudio();
      audio.playTapPop();
      slideIndex = (slideIndex + 1) % items.length;
      rerenderCurrentSingle();
    };

    const triggerPlay = () => {
      heroCard.classList.remove('is-speaking');
      void heroCard.offsetWidth;
      heroCard.classList.add('is-speaking');
      onTapItem(item);
    };

    heroCard.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        justSwiped = false;
      }
    }, { passive: true });

    heroCard.addEventListener('touchend', (e) => {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        justSwiped = true;
        if (dx < 0) goNext();
        else goPrev();
      }
    }, { passive: true });

    heroCard.addEventListener('click', () => {
      if (justSwiped) {
        justSwiped = false;
        return;
      }
      triggerPlay();
    });

    document.getElementById('btn-prev-slide').addEventListener('click', goPrev);
    document.getElementById('btn-next-slide').addEventListener('click', goNext);

    // Otomatis bunyi saat kartu muncul agar balita langsung mendengar
    triggerPlay();
  }

  function rerenderCurrentSingle() {
    if (currentMode === 'animals') renderSingleAnimal();
    else if (currentMode === 'islamic') renderSingleIslamic();
    else if (currentMode === 'hijaiyah') renderSingleHijaiyah();
    else if (currentMode === 'habits') renderSingleHabit();
  }

  // ---- MODE 1: PENGENALAN HEWAN (1 GAMBAR + NAMA + SUARA HEWAN ASLI) ----
  function renderSingleAnimal() {
    renderSingleCardStage({
      items: data.animals,
      showPromptHeader: false,
      buildCardInner: (animal) => `
        <div class="hero-media-wrap">${renderMedia(animal.id, animal.name)}</div>
        <div class="hero-title">${animal.name}</div>
      `,
      onTapItem: (animal) => {
        audio.stopSpeaking();
        audio.stopAnimalAudio();
        audio.speak(animal.name, {
          audioKey: animal.id,
          onEnd: () => {
            audio.playAnimalSound(animal.id);
          },
        });
      },
    });
  }

  // ---- MODE 2: PENGENALAN BENDA ISLAMI (1 GAMBAR + 1 KATA) ----
  function renderSingleIslamic() {
    renderSingleCardStage({
      items: data.islamicItems,
      showPromptHeader: false,
      buildCardInner: (item) => `
        <div class="hero-media-wrap">${renderMedia(item.id, item.name)}</div>
        <div class="hero-title">${item.name}</div>
      `,
      onTapItem: (item) => {
        audio.playTapPop();
        audio.speak(item.speech, { audioKey: item.id });
      },
    });
  }

  // ---- MODE 3: HURUF HIJAIYAH (HANYA HURUF ARAB BESAR + 1 KATA) ----
  function renderSingleHijaiyah() {
    renderSingleCardStage({
      items: data.hijaiyah,
      showPromptHeader: false,
      buildCardInner: (h) => `
        <div class="hero-hijaiyah-only">${h.glyph}</div>
        <div class="hero-title">${h.name}</div>
      `,
      onTapItem: (h) => {
        audio.playTapPop();
        audio.speak(h.speech, { audioKey: `hijaiyah_${h.id}` });
      },
    });
  }

  // ---- MODE 4: KEBIASAAN BAIK (1 ADEGAN) ----
  function renderSingleHabit() {
    renderSingleCardStage({
      items: data.habits,
      showPromptHeader: false,
      buildCardInner: (habit) => `
        <div class="hero-media-wrap">${illustrations[habit.id] || ''}</div>
        <div class="hero-title">${habit.title}</div>
        <div class="hero-badge">${habit.sub}</div>
      `,
      onTapItem: (habit) => {
        audio.playTapPop();
        audio.speak(habit.speech, { audioKey: `habit_${habit.id}` });
      },
    });
  }

  // ---- MODE 5: TEBAK GAMBAR ISLAMI & HEWAN ----
  function renderQuizRound() {
    quizLocked = false;
    if (stageHeader) stageHeader.classList.remove('hidden');
    if (speechCaptionBox) speechCaptionBox.classList.add('hidden');
    const pool = [...data.islamicItems, ...data.animals];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const choices = shuffled.slice(0, 3);
    quizTarget = choices[Math.floor(Math.random() * choices.length)];

    const prompt = `Coba sentuh gambar ${quizTarget.name}!`;
    currentPromptSpeech = prompt;
    stagePromptText.textContent = prompt;
    audio.speak(prompt, { audioKey: `quiz_ask_${quizTarget.id}` });

    gameBoard.className = 'game-board cols-3';
    gameBoard.innerHTML = '';

    choices.forEach((item) => {
      const card = document.createElement('button');
      card.className = 'picture-card quiz-card';
      card.innerHTML = `
        <div class="svg-wrap">${renderMedia(item.id, item.name)}</div>
        <div class="card-title">${item.name}</div>
      `;

      card.addEventListener('click', () => {
        if (quizLocked) return;
        if (item.id === quizTarget.id) {
          quizLocked = true;
          card.classList.add('is-correct');
          audio.playSuccessChime();
          addStar();

          const praise = `MasyaAllah, pintar! Itu gambar ${item.name}!`;
          showCelebration(praise);

          if (data.animals.some((a) => a.id === item.id)) {
            audio.playAnimalSound(item.id, () =>
              audio.speak(praise, { audioKey: `quiz_win_${item.id}` })
            );
          } else {
            audio.speak(praise, { audioKey: `quiz_win_${item.id}` });
          }

          setTimeout(() => {
            hideCelebration();
            if (currentMode === 'quiz') renderQuizRound();
          }, 3200);
        } else {
          card.classList.remove('is-wrong');
          void card.offsetWidth;
          card.classList.add('is-wrong');
          audio.playGentleBoing();
          audio.speak(`Itu ${item.name}. Yuk coba cari gambar ${quizTarget.name}!`, {
            audioKey: 'quiz_try_again',
          });
        }
      });

      gameBoard.appendChild(card);
    });
  }

  // ---- CELEBRATION & CONFETTI ----
  function showCelebration(titleText) {
    celebrationTitle.textContent = titleText.split('!')[0] + '!';
    celebrationOverlay.classList.remove('hidden');
    confettiLayer.innerHTML = '';

    const colors = ['#f5b041', '#17a589', '#ff7f6b', '#4ea8de', '#9b72cf'];
    for (let i = 0; i < 28; i++) {
      const dot = document.createElement('span');
      dot.className = 'confetti-dot';
      dot.style.left = `${Math.random() * 100}%`;
      dot.style.top = `${-10 - Math.random() * 20}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.animationDelay = `${Math.random() * 0.25}s`;
      confettiLayer.appendChild(dot);
    }
  }

  function hideCelebration() {
    celebrationOverlay.classList.add('hidden');
  }

  init();
})();
