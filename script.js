(() => {
  const pages = Array.from(document.querySelectorAll('.story .page'));
  const prevBtn = document.getElementById('prevPageBtn');
  const nextBtn = document.getElementById('nextPageBtn');
  const startBtn = document.getElementById('startReadingBtn');
  const indicator = document.getElementById('pageIndicator');
  const storyNav = document.getElementById('storyNav');
  const storyEl = document.getElementById('story');
  const root = document.documentElement;

  root.classList.add('story-ready');

  if (!storyEl || pages.length === 0) return;

  let currentIndex = 0;
  let touchStartX = 0;
  let touchStartY = 0;

  const DESTELLO_CYCLE_MS = 1200;
  const DESTELLO_PULSES = 4;
  const completedInteractions = new Set();
  const pageEnterCallbacks = new Map();

  function createDestelloController(destelloEl, cycleMs = DESTELLO_CYCLE_MS, pulses = DESTELLO_PULSES) {
    let timerId = null;

    function hide() {
      window.clearTimeout(timerId);
      if (!destelloEl) return;
      destelloEl.classList.remove('is-destello-active');
      destelloEl.classList.add('is-destello-done');
    }

    function playAt(left, top) {
      if (!destelloEl) return;
      window.clearTimeout(timerId);

      destelloEl.classList.remove('is-destello-done', 'is-destello-active');
      if (left) destelloEl.style.setProperty('--destello-x', left);
      if (top) destelloEl.style.setProperty('--destello-y', top);

      destelloEl.style.animation = 'none';
      void destelloEl.offsetWidth;
      destelloEl.style.animation = '';

      destelloEl.classList.add('is-destello-active');

      timerId = window.setTimeout(hide, cycleMs * pulses);
    }

    return { playAt, hide };
  }

  function registerPageEnter(pageIndex, cb) {
    if (pageIndex < 0 || typeof cb !== 'function') return;
    const list = pageEnterCallbacks.get(pageIndex) || [];
    list.push(cb);
    pageEnterCallbacks.set(pageIndex, list);
  }

  function isPageInteractionRequired(pageEl) {
    if (!pageEl) return false;
    return pageEl.dataset.requiresInteraction === 'true';
  }

  function isNextBlocked(index) {
    const page = pages[index];
    if (!page) return false;
    return isPageInteractionRequired(page) && !completedInteractions.has(index);
  }

 function updateEveningMood(index) {
  if (index === 0) return;

  const totalSteps = Math.max(pages.length - 2, 1);
  const progress = Math.min(Math.max((index - 1) / totalSteps, 0), 1);

  // De morado noche rico a violeta casi medianoche
  const topLightness = Math.round(13 - progress * 7);     // 13% -> 6%
  const bottomLightness = Math.round(24 - progress * 12); // 24% -> 12%

  root.style.setProperty('--sky-top', `hsl(274, 58%, ${topLightness}%)`);
  root.style.setProperty('--sky-bottom', `hsl(284, 52%, ${bottomLightness}%)`);
}

  function syncNavState() {
    const currentPage = pages[currentIndex];
    const isCover = currentIndex === 0;
    const isBackCover = Boolean(currentPage && currentPage.classList.contains('page--back-cover'));
    const isDedication = currentIndex === 1;
    const hideNav = isCover || isBackCover;

    document.body.classList.toggle('is-cover', isCover);
    document.body.classList.toggle('is-back-cover', isBackCover);
    document.body.classList.toggle('is-dedication', isDedication);

    if (storyNav) {
      if (hideNav && storyNav.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      storyNav.hidden = hideNav;
      storyNav.classList.toggle('d-none', hideNav);
      storyNav.setAttribute('aria-hidden', String(hideNav));
      storyNav.inert = hideNav;
    }

    if (indicator && !hideNav) {
      const totalPages = Math.max(pages.length - 2, 1);
      indicator.textContent = `${currentIndex} / ${totalPages}`;
    }

    if (prevBtn) {
      prevBtn.disabled = currentIndex <= 0;
    }

    if (nextBtn) {
      const atLastPage = currentIndex >= pages.length - 1;
      const blocked = isNextBlocked(currentIndex);
      nextBtn.disabled = atLastPage || blocked;
      nextBtn.classList.toggle('is-locked', blocked);
    }
  }

  function renderPages(justEntered = false) {
    pages.forEach((page, idx) => {
      const isCurrent = idx === currentIndex;
      if (!isCurrent && page.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      page.hidden = !isCurrent;
      page.setAttribute('aria-hidden', String(!isCurrent));
      page.inert = !isCurrent;
    });

    syncNavState();
    updateEveningMood(currentIndex);

    if (justEntered) {
      const callbacks = pageEnterCallbacks.get(currentIndex) || [];
      callbacks.forEach((cb) => cb());
    }
  }

  function goToPage(nextIndex) {
    if (nextIndex < 0 || nextIndex >= pages.length) return;
    if (nextIndex > currentIndex && isNextBlocked(currentIndex)) return;

    currentIndex = nextIndex;
    renderPages(true);
  }

  window.storyUnlockPage = (pageIndex) => {
    const page = pages[pageIndex];
    if (page) {
      page.dataset.requiresInteraction = 'false';
      page.classList.add('is-interaccion-lista');
    }
    completedInteractions.add(pageIndex);
    if (pageIndex === currentIndex) syncNavState();
  };

  window.storyLockPage = (pageIndex) => {
    const page = pages[pageIndex];
    if (page) {
      page.dataset.requiresInteraction = 'true';
      page.classList.remove('is-interaccion-lista');
    }
    completedInteractions.delete(pageIndex);
    if (pageIndex === currentIndex) syncNavState();
  };

  window.storyRegisterPageEnter = registerPageEnter;
  window.storyCreateDestello = createDestelloController;
  window.storyPrevPage = () => goToPage(currentIndex - 1);
  window.storyNextPage = () => goToPage(currentIndex + 1);

  if (startBtn) {
    startBtn.addEventListener('click', () => goToPage(1));
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => goToPage(currentIndex - 1));
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => goToPage(currentIndex + 1));
  }

  storyEl.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length === 0) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  storyEl.addEventListener('touchend', (e) => {
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    const deltaY = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) goToPage(currentIndex + 1);
      else goToPage(currentIndex - 1);
    }
  }, { passive: true });

  // --- Página 3 ---

  const page3BoyBtn = document.getElementById('page3BoyBtn');
  const page3Article = page3BoyBtn ? page3BoyBtn.closest('.page') : null;
  const page3Index = page3Article ? pages.indexOf(page3Article) : -1;
  const page3DestelloCtrl = createDestelloController(
    page3Article ? page3Article.querySelector('.cuento-destello') : null
  );
  const STARS_DURATION_MS = 4500;
  let starsHideTimer = null;

  if (page3BoyBtn && page3Index >= 0) {
    if (isPageInteractionRequired(page3Article) && !page3BoyBtn.classList.contains('is-lit')) {
      window.storyLockPage(page3Index);
    }

    registerPageEnter(page3Index, () => {
      if (completedInteractions.has(page3Index) || page3BoyBtn.classList.contains('is-lit')) {
        page3DestelloCtrl.hide();
        return;
      }
      page3DestelloCtrl.playAt('50%', '50%');
    });

    page3BoyBtn.addEventListener('click', () => {
      const page3Msg = document.getElementById('page3Msg');
      if (page3Msg) {
        page3Msg.textContent = '¡Eres Súper Lindo!';
        page3Msg.classList.add('is-visible');
      }
      if (page3BoyBtn.classList.contains('is-lit')) return;

      page3BoyBtn.classList.add('is-lit', 'show-stars');
      page3BoyBtn.setAttribute('aria-pressed', 'true');

      page3DestelloCtrl.hide();
      window.storyUnlockPage(page3Index);

      window.clearTimeout(starsHideTimer);
      starsHideTimer = window.setTimeout(() => {
        page3BoyBtn.classList.remove('show-stars');
      }, STARS_DURATION_MS);
    });
  }

  // --- Página 4 ---

  const page4El = document.querySelector('.page--4');
  const page4Index = page4El ? pages.indexOf(page4El) : -1;
  const page4Stage = document.getElementById('page4MissionStage');
  const page4YesBtn = document.getElementById('page4YesBtn');
  const page4NoBtn = document.getElementById('page4NoBtn');
  const page4TeaseEl = document.getElementById('page4MissionTease');

  if (page4El && page4Index >= 0 && page4Stage && page4YesBtn && page4NoBtn) {
    const sadMessages = [
      '¿En serio ibas a decir que no, amor?',
      '¡Buuuu! ¿No quieres buscar el lindo regalo conmigo, amor En serio?',
      '¡Uy! Se resbaló el "No", amor... así que mejor presiona el "Sí" Uyyyyyy⭐',
      '¡Ups! Te equivocaste de botón seguramente, mi súper esposo, ¿verdad?',
      '¡Casi! Pero esta misión solo acepta un "Sí"❤️',
      '¡Ya dime que sí, no seas malo conmigo, mi amor! Mmmmm'
    ];

    let teaseIndex = 0;
    let accepted = false;

    if (isPageInteractionRequired(page4El)) {
      window.storyLockPage(page4Index);
    }

    function showSadTease() {
      if (!page4TeaseEl) return;
      page4TeaseEl.textContent = sadMessages[teaseIndex % sadMessages.length];
      teaseIndex += 1;
      page4TeaseEl.classList.add('is-visible');
    }

    function moveNoButtonSafely() {
      if (accepted) return;

      if (!page4NoBtn.classList.contains('is-escaping')) {
        const rect = page4NoBtn.getBoundingClientRect();
        page4NoBtn.classList.add('is-escaping');
        page4NoBtn.style.left = `${rect.left}px`;
        page4NoBtn.style.top = `${rect.top}px`;
      }

      const padding = 16;
      const btnWidth = page4NoBtn.offsetWidth || 90;
      const btnHeight = page4NoBtn.offsetHeight || 44;
      const maxX = Math.max(padding, window.innerWidth - btnWidth - padding);
      const maxY = Math.max(padding, window.innerHeight - btnHeight - padding);
      const yesRect = page4YesBtn.getBoundingClientRect();

      let nextX = padding;
      let nextY = padding;

      for (let attempt = 0; attempt < 12; attempt++) {
        const candidateX = padding + Math.random() * (maxX - padding);
        const candidateY = padding + Math.random() * (maxY - padding);
        const overlapsYes =
          candidateX < yesRect.right + 16 &&
          candidateX + btnWidth > yesRect.left - 16 &&
          candidateY < yesRect.bottom + 16 &&
          candidateY + btnHeight > yesRect.top - 16;

        nextX = candidateX;
        nextY = candidateY;
        if (!overlapsYes) break;
      }

      page4NoBtn.style.left = `${Math.round(nextX)}px`;
      page4NoBtn.style.top = `${Math.round(nextY)}px`;
      showSadTease();
    }

    page4NoBtn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') moveNoButtonSafely();
    });

    page4NoBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      moveNoButtonSafely();
    });

    page4NoBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      moveNoButtonSafely();
    });

    page4YesBtn.addEventListener('click', () => {
      if (accepted) return;
      accepted = true;

      page4Stage.classList.add('is-accepted');
      page4NoBtn.classList.remove('is-escaping');
      page4NoBtn.style.left = '';
      page4NoBtn.style.top = '';
      page4YesBtn.textContent = '¡Misión aceptada!';

      if (page4TeaseEl) {
        page4TeaseEl.textContent = '¡Sabía que dirías que sí mi amor! Vamos por tu lindo regalo ...';
        page4TeaseEl.classList.add('is-visible');
      }

      window.storyUnlockPage(page4Index);
    });
  }

  // --- Página 6 ---

  (() => {
    const page = document.querySelector('.page--6');
    const stage = document.getElementById('page6BalloonStage');
    const btn = document.getElementById('page6KidBtn');
    const balloonTarget = document.getElementById('page6BalloonTarget');
    const comicPop = document.getElementById('page6ComicPop');
    const destello = stage ? stage.querySelector('.cuento-destello') : null;

    if (!page || !stage || !btn) return;

    const pageIndex = pages.indexOf(page);
    const destelloCtrl = createDestelloController(destello);

    let step = 'intro';

    if (comicPop) {
      comicPop.hidden = true;
      comicPop.classList.remove('is-visible');
    }

    if (pageIndex >= 0 && isPageInteractionRequired(page) && step !== 'popped') {
      window.storyLockPage(pageIndex);
    }

    registerPageEnter(pageIndex, () => {
      if (step === 'popped') {
        destelloCtrl.hide();
        return;
      }
      if (step === 'intro') {
        destelloCtrl.playAt('61%', '45%');
      } else if (step === 'balloon') {
        destelloCtrl.playAt('62%', '34%');
      }
    });

    function showBalloon() {
      if (step !== 'intro') return;
      step = 'balloon';

      stage.classList.remove('is-happy-only', 'is-popped');
      stage.classList.add('is-waiting-pop');
      page.classList.add('is-balloon-ready');

      if (pageIndex >= 0) window.storyLockPage(pageIndex);
      destelloCtrl.playAt('67%', '20%');
      btn.setAttribute('aria-label', 'Toca el globo para reventarlo');
    }

    function popBalloon() {
      if (step !== 'balloon') return;
      step = 'popped';

      stage.classList.remove('is-happy-only');
      stage.classList.add('is-waiting-pop', 'is-popped');
      destelloCtrl.hide();

      if (comicPop) {
        comicPop.hidden = false;
        comicPop.classList.remove('is-visible');
        void comicPop.offsetWidth;
        comicPop.classList.add('is-visible');
      }

      btn.setAttribute('aria-label', 'Globo reventado');
      if (pageIndex >= 0) window.storyUnlockPage(pageIndex);
    }

    if (balloonTarget) {
      balloonTarget.addEventListener('click', (event) => {
        if (step === 'balloon') {
          event.stopPropagation();
          popBalloon();
        }
      });
    }

    btn.addEventListener('click', () => {
      if (step === 'intro') showBalloon();
      else if (step === 'balloon') popBalloon();
    });
  })();

  // --- Página 7 ---

  const page7El = document.querySelector('.page--7');
  const page7Index = page7El ? pages.indexOf(page7El) : -1;
  const page7Stage = document.getElementById('page7ComfortStage');
  const page7Btn = document.getElementById('page7GirlBtn');
  const page7Hint = document.getElementById('page7TapHint');
  const page7Destello = page7Stage ? page7Stage.querySelector('.cuento-destello') : null;
  const page7Line2 = page7El ? page7El.querySelector('.page7-line--2') : null;
  const page7Line3 = page7El ? page7El.querySelector('.page7-line--3') : null;

  if (page7El && page7Index >= 0 && page7Stage && page7Btn) {
    const destelloCtrl = createDestelloController(page7Destello);
    let step = 'intro';

    if (isPageInteractionRequired(page7El) && step !== 'happy') {
      window.storyLockPage(page7Index);
    }

    registerPageEnter(page7Index, () => {
      if (step === 'happy') {
        destelloCtrl.hide();
        return;
      }
      if (step === 'intro') destelloCtrl.playAt('50%', '56%');
      else if (step === 'pout') destelloCtrl.playAt('58%', '58%');
    });

    function goToPout() {
      step = 'pout';
      page7Stage.classList.remove('is-intro', 'is-happy');
      page7Stage.classList.add('is-pout');
      page7Stage.setAttribute('data-step', 'pout');

      if (page7Line2) page7Line2.classList.add('is-visible');
      if (page7Hint) page7Hint.textContent = 'Acaríciame mi amor...';

      destelloCtrl.playAt('50%', '58%');
    }

    function goToHappy() {
      step = 'happy';
      page7Stage.classList.remove('is-intro', 'is-pout');
      page7Stage.classList.add('is-happy');
      page7Stage.setAttribute('data-step', 'happy');

      destelloCtrl.hide();

      if (page7Line3) page7Line3.classList.add('is-visible');
      if (page7Hint) page7Hint.textContent = '¡Ya estoy feliz contigo!';

      window.storyUnlockPage(page7Index);
    }

    page7Btn.addEventListener('click', () => {
      if (step === 'intro') goToPout();
      else if (step === 'pout') goToHappy();
    });
  }

  // --- Página 8 ---

  (() => {
    const page = document.querySelector('.page--8');
    const line2 = page ? page.querySelector('.page8-line--2') : null;
    const helpBtn = document.getElementById('page8HelpBtn');
    const piecesArea = document.getElementById('page8PiecesArea');
    const basket = document.getElementById('page8Basket');
    const basketCatch = document.getElementById('page8BasketCatch');
    const confettiBox = document.getElementById('page8Confetti');
    const pieces = Array.from(document.querySelectorAll('#page8PiecesArea .p8-piece'));
    const counterEl = document.getElementById('page8Counter');
    const afterCleanup = document.getElementById('page8AfterCleanup');
    const destelloLine1 = page ? page.querySelector('.cuento-destello--page8-line1') : null;
    const destelloLine2 = page ? page.querySelector('.cuento-destello--page8-line2') : null;

    if (!page || !helpBtn || !piecesArea) return;

    const pageIndex = pages.indexOf(page);
    const destelloCtrl1 = createDestelloController(destelloLine1);
    const destelloCtrl2 = createDestelloController(destelloLine2);

    let introStep = 1;
    let started = false;
    let collected = 0;
    let finishTimer = null;

    if (pageIndex >= 0 && isPageInteractionRequired(page)) {
      window.storyLockPage(pageIndex);
    }

    function syncPage8Destellos() {
      if (started || (pageIndex >= 0 && completedInteractions.has(pageIndex))) {
        destelloCtrl1.hide();
        destelloCtrl2.hide();
        return;
      }

      if (introStep === 1) {
        destelloCtrl2.hide();
        destelloCtrl1.playAt('50%', '50%');
      } else {
        destelloCtrl1.hide();
        destelloCtrl2.hide();
      }
    }

    if (pageIndex >= 0) {
      registerPageEnter(pageIndex, syncPage8Destellos);
    }

    function revealNextStoryLine() {
      if (introStep === 1 && line2) {
        introStep = 2;
        page.classList.add('is-line2-shown');
        line2.classList.add('is-visible');
        helpBtn.hidden = false;
        syncPage8Destellos();
      }
    }

    page.addEventListener('click', (e) => {
      if (started || e.target.closest('button')) return;
      revealNextStoryLine();
    });

    helpBtn.addEventListener('click', () => {
      if (started) return;
      started = true;
      helpBtn.hidden = true;
      helpBtn.style.display = 'none';
      piecesArea.hidden = false;
      syncPage8Destellos();
    });

    function triggerBasketCatch() {
      if (!basketCatch) return;
      basketCatch.classList.remove('is-active');
      void basketCatch.getBBox();
      basketCatch.classList.add('is-active');
    }

    function spawnConfettiBurst(count, spreadX, minLift, maxLift, delayBase) {
      if (!confettiBox) return;
      const colors = ['#ff4d6d', '#ffd166', '#52b788', '#90e0ef', '#ffffff', '#ff9f1c'];
      const frag = document.createDocumentFragment();

      const boxRect = confettiBox.getBoundingClientRect();
      const basketRect = basket ? basket.getBoundingClientRect() : null;

      let originX = boxRect.width * 0.5;
      let originY = boxRect.height * 0.68;

      if (basketRect && boxRect.width > 0 && boxRect.height > 0) {
        originX = (basketRect.left + basketRect.width * 0.5) - boxRect.left;
        originY = (basketRect.top + basketRect.height * 0.22) - boxRect.top;
      }

      for (let i = 0; i < count; i += 1) {
        const dot = document.createElement('span');
        const isRibbon = i % 3 !== 0;
        dot.className = isRibbon ? 'p8-confetti-piece p8-confetti-piece--ribbon' : 'p8-confetti-piece';

        const dx = (Math.random() - 0.5) * spreadX;
        const dy = -(minLift + Math.random() * (maxLift - minLift));
        const fallY = 48 + Math.random() * 48;
        const rot = (Math.random() > 0.5 ? 1 : -1) * (260 + Math.random() * 340);
        const sway = (Math.random() - 0.5) * 28;

        dot.style.left = `${originX}px`;
        dot.style.top = `${originY}px`;
        dot.style.background = colors[i % colors.length];
        dot.style.setProperty('--dx', `${dx.toFixed(1)}px`);
        dot.style.setProperty('--dy', `${dy.toFixed(1)}px`);
        dot.style.setProperty('--fall-y', `${fallY.toFixed(1)}px`);
        dot.style.setProperty('--sway', `${sway.toFixed(1)}px`);
        dot.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
        dot.style.animationDelay = `${(delayBase + Math.random() * 0.14).toFixed(2)}s`;
        frag.appendChild(dot);
      }
      confettiBox.appendChild(frag);
    }

    function spawnConfetti() {
      if (!confettiBox) return;
      confettiBox.innerHTML = '';
      spawnConfettiBurst(34, 210, 75, 130, 0);
      spawnConfettiBurst(18, 160, 55, 95, 0.22);
    }

    function getBasketCenterInSvg(svgEl) {
      const fallback = { x: 150, y: 160 };
      if (!svgEl || !basket) return fallback;

      const ctm = svgEl.getScreenCTM();
      if (!ctm) return fallback;

      const basketRect = basket.getBoundingClientRect();
      if (!basketRect.width || !basketRect.height) return fallback;

      const pt = svgEl.createSVGPoint();
      pt.x = basketRect.left + basketRect.width * 0.5;
      pt.y = basketRect.top + basketRect.height * 0.34;

      const svgPt = pt.matrixTransform(ctm.inverse());
      return { x: svgPt.x, y: svgPt.y };
    }

    function collectPiece(piece) {
      if (!started || piece.classList.contains('is-flying') || piece.classList.contains('is-collected')) {
        return;
      }

      const svgEl = piece.ownerSVGElement;
      const pieceBox = piece.getBBox();
      const pieceCenterX = pieceBox.x + pieceBox.width * 0.5;
      const pieceCenterY = pieceBox.y + pieceBox.height * 0.5;

      const target = getBasketCenterInSvg(svgEl);
      const dx = target.x - pieceCenterX;
      const dy = target.y - pieceCenterY;

      piece.classList.add('is-flying');

      requestAnimationFrame(() => {
        piece.style.transform = `translate(${dx}px, ${dy}px) scale(0.18) rotate(24deg)`;
        piece.style.opacity = '0.15';
      });

      window.setTimeout(() => {
        piece.classList.remove('is-flying');
        piece.style.transform = '';
        piece.style.opacity = '';
        piece.classList.add('is-collected');

        collected += 1;
        if (counterEl) {
          counterEl.textContent = `Toca los trocitos para llevarlos a la canasta (${collected} / ${pieces.length})`;
        }

        triggerBasketCatch();

        if (collected >= pieces.length) {
          if (basket) {
            basket.classList.remove('is-bump');
            void basket.offsetWidth;
            basket.classList.add('is-happy');
          }
          spawnConfetti();

          window.clearTimeout(finishTimer);
          finishTimer = window.setTimeout(() => {
            if (counterEl) counterEl.hidden = true;
            if (afterCleanup) afterCleanup.hidden = false;
            if (pageIndex >= 0) window.storyUnlockPage(pageIndex);
          }, 1250);
        } else if (basket) {
          basket.classList.remove('is-bump');
          void basket.offsetWidth;
          basket.classList.add('is-bump');
        }
      }, 520);
    }

    pieces.forEach((piece) => {
      piece.addEventListener('click', (e) => {
        e.stopPropagation();
        collectPiece(piece);
      });
      piece.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          collectPiece(piece);
        }
      });
    });

    window.page8RevealNextLine = revealNextStoryLine;
  })();

  // --- Página 9 ---

  (() => {
    const page = document.querySelector('.page--9');
    if (!page) return;

    const line2 = page.querySelector('.page9-line--2');
    const line3 = page.querySelector('.page9-line--3');
    const stage = document.getElementById('page9Stage');
    const scene = document.getElementById('page9Scene');
    const iceCream = document.getElementById('p9IceCream');
    const reclamo = document.getElementById('page9Reclamo');
    const destelloIntroEl = page.querySelector('.cuento-destello--page9-intro');
    const destelloBiteEl = page.querySelector('.cuento-destello--page9-bite');

    if (!stage) return;

    const pageIndex = pages.indexOf(page);
    const introDestello = createDestelloController(destelloIntroEl);
    const biteDestello = createDestelloController(destelloBiteEl);

    function lockAdvance() {
      page.setAttribute('data-requires-interaction', 'true');
      if (typeof window.storyLockPage === 'function' && pageIndex >= 0) {
        window.storyLockPage(pageIndex);
      }
    }

    function unlockAdvance() {
      page.setAttribute('data-requires-interaction', 'false');
      if (typeof window.storyUnlockPage === 'function' && pageIndex >= 0) {
        window.storyUnlockPage(pageIndex);
      }
    }

    lockAdvance();

    let revealed = false;
    let biteIndex = 0;
    let finished = false;

    const biteEvents = [
      {
        bite: 1,
        expr: 'is-expr-surprised',
        text: 'amor te comiste mi cerecita',
        hint: { left: '62%', top: '46%' }
      },
      {
        bite: 2,
        expr: 'is-expr-smile',
        text: 'uyyy esta bien amor verdad que es rico el helado de vainilla',
        hint: { left: '62%', top: '57%' }
      },
      {
        bite: 3,
        expr: 'is-expr-sad',
        text: 'amor te comiste mi heladito de fresa que malo',
        hint: { left: '62%', top: '67%' }
      },
      {
        bite: 4,
        expr: 'is-expr-surprised',
        text: 'amor mi heladito de chocolate, solo me dejaste el cono buuuu',
        hint: { left: '62%', top: '79%' }
      },
      {
        bite: 5,
        expr: 'is-expr-tender',
        text: 'Amor en serio te comiste hasta mi conito también?',
        hint: null
      }
    ];

    const exprClasses = ['is-expr-smile', 'is-expr-surprised', 'is-expr-sad', 'is-expr-tender'];

    function setHidden(el, hidden) {
      if (!el) return;
      el.hidden = hidden;
      el.style.display = hidden ? 'none' : '';
    }

    function setExpression(exprClass) {
      stage.classList.remove(...exprClasses);
      stage.classList.add(exprClass);
    }

    function clearHoverExpressions() {
      stage.classList.remove('is-hover-surprised', 'is-hover-mmm');
    }

    function syncPage9Destellos() {
      if (pageIndex >= 0 && completedInteractions.has(pageIndex)) {
        introDestello.hide();
        biteDestello.hide();
        return;
      }

      if (!revealed) {
        biteDestello.hide();
        introDestello.playAt('50%', '52%');
      } else if (!finished) {
        introDestello.hide();
        const nextHint = biteEvents[biteIndex]?.hint || { left: '62%', top: '35%' };
        biteDestello.playAt(nextHint.left, nextHint.top);
      } else {
        introDestello.hide();
        biteDestello.hide();
      }
    }

    if (pageIndex >= 0) {
      registerPageEnter(pageIndex, syncPage9Destellos);
    }

    function revealTaran() {
      if (revealed) return;
      revealed = true;

      if (line2) line2.classList.add('is-visible');
      if (line3) line3.classList.add('is-visible');

      stage.classList.add('is-scene-shown');
      introDestello.hide();
      setHidden(scene, false);
      setExpression('is-expr-smile');

      biteDestello.playAt('62%', '35%');
      lockAdvance();
    }

    function setHoverExpression(active) {
      if (finished || !revealed) {
        clearHoverExpressions();
        return;
      }
      clearHoverExpressions();
      if (!active) return;

      const nextBite = biteEvents[biteIndex]?.bite;
      if (nextBite === 2 || nextBite === 4) {
        stage.classList.add('is-hover-mmm');
      } else {
        stage.classList.add('is-hover-surprised');
      }
    }

    function eatNextBite() {
      if (!revealed || finished || biteIndex >= biteEvents.length) return;

      const current = biteEvents[biteIndex];
      const layer = page.querySelector(`.p9-bite-layer[data-bite="${current.bite}"]`);
      if (layer) layer.classList.add('is-eaten');

      clearHoverExpressions();
      setExpression(current.expr);

      if (reclamo) {
        reclamo.textContent = current.text;
        setHidden(reclamo, false);
      }

      biteIndex += 1;

      if (current.hint) {
        biteDestello.playAt(current.hint.left, current.hint.top);
      } else {
        biteDestello.hide();
        finished = true;
        unlockAdvance();
      }
    }

    if (destelloIntroEl) {
      destelloIntroEl.addEventListener('click', (e) => {
        e.stopPropagation();
        revealTaran();
      });
    }

    page.addEventListener('click', (e) => {
      if (!revealed && !e.target.closest('#p9IceCream')) {
        revealTaran();
      }
    });

    if (iceCream) {
      iceCream.addEventListener('pointerenter', () => setHoverExpression(true));
      iceCream.addEventListener('pointerleave', () => setHoverExpression(false));
      iceCream.addEventListener('pointerdown', () => setHoverExpression(true));
      window.addEventListener('pointerup', () => setHoverExpression(false));
      window.addEventListener('pointercancel', () => setHoverExpression(false));

      iceCream.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!revealed) {
          revealTaran();
          return;
        }
        eatNextBite();
      });

      iceCream.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (!revealed) {
            revealTaran();
          } else {
            eatNextBite();
          }
        }
      });
    }

    window.page9Advance = revealTaran;
  })();

  // --- Página 10 ---

  (() => {
    const page = document.querySelector('.page--10');
    const stage = document.getElementById('page10Stage');
    const svg = document.getElementById('page10Svg');
    const destelloEl = page ? page.querySelector('.cuento-destello--page10') : null;

    if (!stage) return;

    const pageIndex = page ? pages.indexOf(page) : -1;
    const destelloCtrl = createDestelloController(destelloEl);

    let mode = 'wink';
    let burstTimer = null;

    function lockAdvance() {
      if (page) page.setAttribute('data-requires-interaction', 'true');
      if (typeof window.storyLockPage === 'function' && pageIndex >= 0) {
        window.storyLockPage(pageIndex);
      }
    }

    function unlockAdvance() {
      if (page) page.setAttribute('data-requires-interaction', 'false');
      if (typeof window.storyUnlockPage === 'function' && pageIndex >= 0) {
        window.storyUnlockPage(pageIndex);
      }
    }

    function triggerStarsBurst() {
      window.clearTimeout(burstTimer);
      if (page) page.classList.remove('is-stars-burst');
      stage.classList.remove('is-stars-burst');
      void stage.offsetWidth;

      if (page) page.classList.add('is-stars-burst');
      stage.classList.add('is-stars-burst');

      burstTimer = window.setTimeout(() => {
        if (page) page.classList.remove('is-stars-burst');
        stage.classList.remove('is-stars-burst');
      }, 1350);
    }

    function activateThinking() {
      if (mode === 'thinking') return;
      mode = 'thinking';

      stage.classList.remove('is-wink');
      stage.classList.add('is-thinking');
      if (page) {
        page.classList.remove('is-wink');
        page.classList.add('is-thinking');
      }

      destelloCtrl.hide();
      triggerStarsBurst();
      unlockAdvance();
    }

    stage.classList.add('is-wink');
    stage.classList.remove('is-thinking');
    if (page) {
      page.classList.add('is-wink');
      page.classList.remove('is-thinking');
    }
    lockAdvance();

    if (pageIndex >= 0) {
      registerPageEnter(pageIndex, () => {
        if (mode === 'wink') {
          lockAdvance();
          destelloCtrl.playAt('50%', '60%');
        } else {
          destelloCtrl.hide();
          unlockAdvance();
        }
      });
    }

    if (destelloEl) {
      destelloEl.addEventListener('click', (event) => {
        event.stopPropagation();
        activateThinking();
      });
    }

    if (svg) {
      svg.addEventListener('click', activateThinking);
    }
  })();

  const lockStoryPage = (pageEl, idx) => {
    if (pageEl) pageEl.setAttribute('data-requires-interaction', 'true');
    if (typeof window.storyLockPage === 'function' && idx >= 0) {
      window.storyLockPage(idx);
    }
  };

  const unlockStoryPage = (pageEl, idx) => {
    if (pageEl) pageEl.setAttribute('data-requires-interaction', 'false');
    if (typeof window.storyUnlockPage === 'function' && idx >= 0) {
      window.storyUnlockPage(idx);
    }
    if (idx >= 0 && typeof window.storyCompleteInteraction === 'function') {
      window.storyCompleteInteraction(idx);
    }
  };

  // --- Página 11 ---

  (() => {
    const page = document.querySelector('.page--11');
    const stage = document.getElementById('page11Stage');
    const waitBanner = document.getElementById('page11WaitBanner');
    const destelloEl = page ? page.querySelector('.cuento-destello--page11') : null;

    if (!stage) return;

    const pageIndex = page ? pages.indexOf(page) : -1;
    const destelloCtrl = createDestelloController(destelloEl);

    let hintCount = Number(stage.dataset.hintCount || 0);
    let isWaiting = false;
    let unlocked = false;

    lockStoryPage(page, pageIndex);

    function syncPage11Destello() {
      if (!unlocked) lockStoryPage(page, pageIndex);
      if (isWaiting || (pageIndex >= 0 && completedInteractions.has(pageIndex))) {
        destelloCtrl.hide();
        return;
      }
      destelloCtrl.playAt('50%', '52%');
    }

    if (pageIndex >= 0) {
      registerPageEnter(pageIndex, syncPage11Destello);
    }

    function activateWait() {
      if (isWaiting) return;
      isWaiting = true;

      stage.classList.add('is-waiting');
      if (page) page.classList.add('is-waiting');

      if (waitBanner) {
        waitBanner.hidden = false;
        waitBanner.setAttribute('aria-hidden', 'false');
      }

      hintCount = 2;
      stage.dataset.hintCount = '2';
      stage.classList.add('is-hint-done');

      unlocked = true;
      destelloCtrl.hide();
      unlockStoryPage(page, pageIndex);
    }

    if (destelloEl) {
      destelloEl.addEventListener('click', (event) => {
        event.stopPropagation();
        activateWait();
      });
    }

    stage.addEventListener('click', activateWait);
  })();

 // --- Página 12 ---

 (() => {
    const page = document.querySelector('.page--12');
    const stage = document.getElementById('page12Stage');
    const destelloEl = page ? page.querySelector('.cuento-destello--page12') : null;

    console.log('[P12] init', {
      hasPage: Boolean(page),
      hasStage: Boolean(stage),
      hasDestello: Boolean(destelloEl)
    });

    if (!stage) return;

    const slides = Array.from(
      stage.querySelectorAll('.story-img:not(.page12-boo-frame .story-img), .page12-boo-frame')
    );
    const lines = page ? Array.from(page.querySelectorAll('.page12-line')) : [];
    const pageIndex = page ? pages.indexOf(page) : -1;
    const destelloCtrl = createDestelloController(destelloEl);

    console.log('[P12] slides:', slides.map((el, i) => ({
      i,
      tag: el.tagName,
      classes: el.className,
      isBooFrame: el.classList.contains('page12-boo-frame')
    })));

    let currentIndex = 0;
    let unlocked = false;

    lockStoryPage(page, pageIndex);

    function restartBooAnim(el, label, className = 'is-boo-play') {
      if (!el) {
        console.warn(`[P12] falta elemento ${label}`);
        return;
      }
      el.classList.remove(className);
      void el.offsetWidth;
      requestAnimationFrame(() => {
        el.classList.add(className);
        const cs = getComputedStyle(el);
        console.log(`[P12] ${label} anim`, {
          classes: el.className,
          opacity: cs.opacity,
          animationName: cs.animationName,
          animationPlayState: cs.animationPlayState,
          transform: cs.transform
        });
      });
    }

    function syncPage12Destello() {
      const isBoo = stage.classList.contains('is-boo');
      if (!unlocked) lockStoryPage(page, pageIndex);
      if (isBoo || unlocked || (pageIndex >= 0 && completedInteractions.has(pageIndex))) {
        destelloCtrl.hide();
        return;
      }
      destelloCtrl.playAt('50%', '52%');
    }

    if (pageIndex >= 0) {
      registerPageEnter(pageIndex, syncPage12Destello);
    }

    function renderSlide(index) {
      const maxIndex = Math.max(0, slides.length - 1);
      currentIndex = Math.max(0, Math.min(index, maxIndex));

      const isBoo = currentIndex === maxIndex;
      if (page) page.classList.toggle('is-boo', isBoo);
      stage.classList.toggle('is-boo', isBoo);

      console.log('[P12] renderSlide', {
        requestedIndex: index,
        currentIndex,
        maxIndex,
        isBoo,
        pageHidden: page ? page.hidden : null,
        stageRect: stage.getBoundingClientRect()
      });

      slides.forEach((slide, i) => {
        const active = i === currentIndex;
        slide.classList.toggle('is-active', active);

        if (slide.classList.contains('page12-boo-frame')) {
          const pum = slide.querySelector('.page12-boo-pum');
          const ray = slide.querySelector('.page12-boo-ray');
          const frameCs = getComputedStyle(slide);

          console.log('[P12] booFrame state', {
            active,
            frameOpacity: frameCs.opacity,
            frameZIndex: frameCs.zIndex,
            frameDisplay: frameCs.display
          });

          if (active) {
            restartBooAnim(pum, 'pum', 'is-boo-play');
            restartBooAnim(ray, 'ray', 'is-boo-play');
          } else {
            if (pum) pum.classList.remove('is-boo-play');
            if (ray) ray.classList.remove('is-boo-play');
          }
        }
      });

      if (lines.length) {
        lines.forEach((line, i) => {
          line.classList.toggle('is-visible', i <= currentIndex);
        });
      }

      if (isBoo && !unlocked) {
        unlocked = true;
        stage.dataset.hintCount = '2';
        stage.classList.add('is-hint-done');
        destelloCtrl.hide();
        unlockStoryPage(page, pageIndex);
      } else if (!isBoo && !unlocked) {
        stage.dataset.hintCount = String(Math.min(currentIndex, 1));
        syncPage12Destello();
      }
    }

    function nextSlide() {
      console.log('[P12] click nextSlide', { currentIndex, total: slides.length });
      if (currentIndex >= slides.length - 1) return;
      renderSlide(currentIndex + 1);
    }

    renderSlide(0);

    if (destelloEl) {
      destelloEl.addEventListener('click', (event) => {
        event.stopPropagation();
        nextSlide();
      });
    }

    stage.addEventListener('click', nextSlide);
  })();

  // --- Página 13 ---
  
  (() => {
    const page = document.querySelector('.page--13');
    const stage = document.getElementById('page13Stage');
    const jokeNote = document.getElementById('page13JokeNote');
    const destelloEl = page ? page.querySelector('.cuento-destello--page13') : null;

    if (!stage) return;

    const images = Array.from(stage.querySelectorAll('.story-img'));
    const lines = page ? Array.from(page.querySelectorAll('.page13-line')) : [];
    const pageIndex = page ? pages.indexOf(page) : -1;
    const destelloCtrl = createDestelloController(destelloEl);

    let currentIndex = 0;
    let unlocked = false;

    lockStoryPage(page, pageIndex);

    function syncPage13Destello() {
      if (!unlocked) lockStoryPage(page, pageIndex);
      if (unlocked || (pageIndex >= 0 && completedInteractions.has(pageIndex))) {
        destelloCtrl.hide();
        return;
      }
      destelloCtrl.playAt('50%', '52%');
    }

    if (pageIndex >= 0) {
      registerPageEnter(pageIndex, syncPage13Destello);
    }

    function renderImage(index) {
      const maxIndex = Math.max(0, images.length - 1);
      currentIndex = Math.max(0, Math.min(index, maxIndex));

      images.forEach((img, i) => {
        img.classList.toggle('is-active', i === currentIndex);
      });

      const isSeriousPart = currentIndex >= maxIndex && maxIndex > 0;
      stage.classList.toggle('is-joke-over', isSeriousPart);

      if (jokeNote) {
        jokeNote.hidden = !isSeriousPart;
      }

      if (lines.length >= 2) {
        lines[0].classList.toggle('is-visible', !isSeriousPart);
        lines[1].classList.toggle('is-visible', isSeriousPart);
      }

      if (isSeriousPart && !unlocked) {
        unlocked = true;
        stage.dataset.hintCount = '2';
        stage.classList.add('is-hint-done');
        destelloCtrl.hide();
        unlockStoryPage(page, pageIndex);
      }
    }

    function nextImage() {
      if (currentIndex >= images.length - 1) return;
      renderImage(currentIndex + 1);
    }

    renderImage(0);

    if (destelloEl) {
      destelloEl.addEventListener('click', (event) => {
        event.stopPropagation();
        nextImage();
      });
    }

    stage.addEventListener('click', nextImage);
  })();

 // --- Página 14 ---

(() => {
  const page = document.querySelector('.page--14');
  const stage = document.getElementById('page14Stage');
  const lantern = document.getElementById('p14Lantern');
  const pathCue = document.getElementById('p14PathCue');
  const trailGlow = document.getElementById('p14TrailGlow');
  const footprintsGroup = document.getElementById('p14Footprints');
  const thanksEl = document.getElementById('page14Thanks');
  const nextBtn = document.getElementById('nextPageBtn');

  if (!page || !stage || !trailGlow || !footprintsGroup) return;

  const pageIndex = typeof pages !== 'undefined'
    ? pages.indexOf(page)
    : Array.from(document.querySelectorAll('.story .page')).indexOf(page);

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const totalLen = typeof trailGlow.getTotalLength === 'function'
    ? trailGlow.getTotalLength()
    : 420;

  let step = 0;
  let rafId = null;
  let lightTimer = null;
  const footprintItems = [];
  const fadeTimers = [];

  trailGlow.style.setProperty('--p14-trail-len', `${totalLen}`);
  trailGlow.style.strokeDasharray = `${totalLen}`;
  trailGlow.style.strokeDashoffset = `${totalLen}`;

function createHumanFootprint(angleDeg, side) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'p14-footprint-group');
    const footAngle = angleDeg + (side === 1 ? 8 : -8);
    g.setAttribute('transform', `rotate(${footAngle.toFixed(1)})`);

    const sole = document.createElementNS(SVG_NS, 'ellipse');
    sole.setAttribute('class', 'p14-footprint-sole');
    sole.setAttribute('cx', '0');
    sole.setAttribute('cy', '0');
    sole.setAttribute('rx', '6.6');
    sole.setAttribute('ry', '3.3');
    g.appendChild(sole);

    return g;
  }

  function buildFootprints() {
    const frag = document.createDocumentFragment();
    footprintItems.length = 0;

    const count = 12;
    const startRatio = 0.08;
    const endRatio = 0.94;

    for (let i = 0; i < count; i += 1) {
      const ratio = startRatio + (i / (count - 1)) * (endRatio - startRatio);
      const dist = totalLen * ratio;
      const p1 = trailGlow.getPointAtLength(Math.max(0, dist - 2));
      const p2 = trailGlow.getPointAtLength(Math.min(totalLen, dist + 2));

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;

      const side = i % 2 === 0 ? 1 : -1;
      const offset = side * 8.2;
      const cx = p1.x + (-dy / len) * offset;
      const cy = p1.y + (dx / len) * offset;
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

      const wrapper = document.createElementNS(SVG_NS, 'g');
      wrapper.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`);

      const foot = createHumanFootprint(angleDeg, side);
      wrapper.appendChild(foot);
      frag.appendChild(wrapper);

      footprintItems.push({ el: foot, ratio, triggered: false });
    }

    footprintsGroup.replaceChildren(frag);
  }

  buildFootprints();

  function clearLighting() {
    if (lightTimer !== null) {
      clearTimeout(lightTimer);
      lightTimer = null;
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    while (fadeTimers.length) {
      clearTimeout(fadeTimers.pop());
    }
  }

  function getActivePageIndex() {
    if (typeof currentIndex === 'number') return currentIndex;
    const allPages = Array.from(document.querySelectorAll('.story .page'));
    return allPages.findIndex((p) => !p.hidden && p.getAttribute('aria-hidden') !== 'true');
  }

  function isCurrentPage() {
    if (page.hidden || page.getAttribute('aria-hidden') === 'true') return false;
    const activeIdx = getActivePageIndex();
    if (activeIdx >= 0 && pageIndex >= 0) {
      return activeIdx === pageIndex;
    }
    return page.classList.contains('is-active') || page.classList.contains('is-current');
  }

  function clearPage14NextVisuals() {
    document.body.classList.remove('p14-next-locked', 'p14-next-lit');
    if (nextBtn) nextBtn.classList.remove('p14-next-lit');
  }

  function syncNextButtonState() {
    const activeIdx = getActivePageIndex();
    const isPage14Active = isCurrentPage() && (pageIndex < 0 || activeIdx === pageIndex);

    if (!isPage14Active) {
      clearPage14NextVisuals();
      return;
    }

    if (step === 2) {
      page.setAttribute('data-requires-interaction', 'false');
      document.body.classList.remove('p14-next-locked');
      document.body.classList.add('p14-next-lit');
      if (nextBtn) {
        nextBtn.classList.add('p14-next-lit');
        nextBtn.classList.remove('is-locked');
        nextBtn.disabled = false;
      }
      if (pageIndex >= 0 && typeof window.storyUnlockPage === 'function') {
        window.storyUnlockPage(pageIndex);
      }
      if (pageIndex >= 0 && typeof window.storyCompleteInteraction === 'function') {
        window.storyCompleteInteraction(pageIndex);
      }
    } else {
      page.setAttribute('data-requires-interaction', 'true');
      clearPage14NextVisuals();
      if (pageIndex >= 0 && typeof window.storyLockPage === 'function') {
        window.storyLockPage(pageIndex);
      }
    }
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (isCurrentPage()) {
        clearPage14NextVisuals();
      }
    }, true);
  }

  document.addEventListener('click', (event) => {
    const activeIdx = getActivePageIndex();
    if (pageIndex >= 0 && activeIdx !== pageIndex) {
      clearPage14NextVisuals();
      return;
    }
    if (event.target.closest('[data-page], .story-nav, .nav-btn, #prevPageBtn, #nextPageBtn')) {
      requestAnimationFrame(syncNextButtonState);
    }
  });

  function triggerFootprintStep(item) {
    item.triggered = true;
    item.el.classList.remove('is-faded');
    item.el.classList.add('is-stepping');

    const timerId = setTimeout(() => {
      item.el.classList.remove('is-stepping');
      item.el.classList.add('is-faded');
    }, 420);
    fadeTimers.push(timerId);
  }

  function startAutoPathLighting() {
    clearLighting();
    footprintItems.forEach((item) => {
      item.triggered = false;
      item.el.classList.remove('is-stepping', 'is-faded');
    });

    const duration = 2300;
    const startTime = performance.now();

    function tick(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - progress) ** 2;

      trailGlow.style.strokeDashoffset = `${totalLen * (1 - eased)}`;

      footprintItems.forEach((item) => {
        if (!item.triggered && eased >= item.ratio) {
          triggerFootprintStep(item);
        }
      });

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
        step = 2;
        stage.dataset.hintCount = '2';
        stage.classList.add('is-hint-done', 'is-path-complete');
        page.classList.add('is-path-complete');
        syncNextButtonState();
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function acceptLantern() {
    if (step !== 0) return;

    step = 1;
    lantern?.classList.remove('is-off');
    page.classList.remove('is-intro', 'is-question');
    page.classList.add('is-accepted');
    stage.classList.remove('is-intro', 'is-question');
    stage.classList.add('is-accepted');
    syncNextButtonState();

    if (thanksEl) thanksEl.hidden = false;
    lightTimer = setTimeout(startAutoPathLighting, 420);
  }

  if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
    registerPageEnter(pageIndex, () => {
      syncNextButtonState();
    });
  }

  [lantern, pathCue].forEach((el) => {
    el?.addEventListener('click', (event) => {
      event.stopPropagation();
      acceptLantern();
    });
    el?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        acceptLantern();
      }
    });
  });

  if (isCurrentPage()) {
    syncNextButtonState();
  }
})();

// --- Página 15 ---

(() => {
  const LOG = (...args) => console.log('[P15]', ...args);
  const WARN = (...args) => console.warn('[P15]', ...args);

  const page = document.querySelector('.page--15');
  const stage = document.getElementById('page15Stage');
  const skyWrap = document.getElementById('page15SkyWrap');
  const planeSvg = document.getElementById('page15PlaneSvg');
  const planeEl = document.getElementById('p15Plane');
  const sentBadge = document.getElementById('page15SentBadge');
  const cloudsGroup = document.getElementById('page15Clouds') || (stage ? stage.querySelector('.p15-clouds') : null);
  const destelloEl = page ? page.querySelector('.cuento-destello--page15') : null;

  LOG('init refs:', {
    page: !!page,
    stage: !!stage,
    skyWrap: !!skyWrap,
    planeSvg: !!planeSvg,
    planeEl: !!planeEl,
    sentBadge: !!sentBadge,
    cloudsGroup: !!cloudsGroup,
    destelloEl: !!destelloEl,
  });

  if (!page || !stage || !skyWrap) {
    WARN('faltan elementos base; abortando');
    return;
  }

  const FLIGHT_DURATION_MS = 5750;
  stage.style.setProperty('--p15-flight-duration', `${FLIGHT_DURATION_MS}ms`);

  const pageIndex = typeof pages !== 'undefined'
    ? pages.indexOf(page)
    : Array.from(document.querySelectorAll('.story .page')).indexOf(page);

  const destelloCtrl = typeof createDestelloController === 'function'
    ? createDestelloController(destelloEl)
    : null;

  let step = 0;
  let hintCount = Number(stage.dataset.hintCount || 0);
  let sentTimer = null;

  function isAlreadyCompleted() {
    return typeof completedInteractions !== 'undefined' && pageIndex >= 0 && completedInteractions.has(pageIndex);
  }

  function logComputedAnim(label) {
    const cloud = cloudsGroup ? cloudsGroup.querySelector('.mailbox-cloud--1') : null;
    const stageCs = getComputedStyle(stage);
    const cloudsCs = cloudsGroup ? getComputedStyle(cloudsGroup) : null;
    const cloudCs = cloud ? getComputedStyle(cloud) : null;
    const planeCs = planeEl ? getComputedStyle(planeEl) : null;
    const badgeCs = sentBadge ? getComputedStyle(sentBadge) : null;

    LOG(label, {
      step,
      classes: [...stage.classList],
      varDuration: stageCs.getPropertyValue('--p15-flight-duration').trim(),
      cloudsOpacity: cloudsCs?.opacity,
      firstCloudAnim: cloudCs?.animationName,
      firstCloudDur: cloudCs?.animationDuration,
      firstCloudOpacity: cloudCs?.opacity,
      planeAnim: planeCs?.animationName,
      planeDur: planeCs?.animationDuration,
      planeOpacity: planeCs?.opacity,
      badgeHidden: sentBadge?.hidden,
      badgeOpacity: badgeCs?.opacity,
    });
  }

  if (pageIndex >= 0 && typeof isPageInteractionRequired === 'function' && isPageInteractionRequired(page)) {
    if (typeof window.storyLockPage === 'function') {
      window.storyLockPage(pageIndex);
    }
  }

  function registerHintTap() {
    if (hintCount >= 2) return;
    hintCount += 1;
    stage.dataset.hintCount = String(hintCount);
    if (hintCount >= 2) {
      stage.classList.add('is-hint-done');
    }
  }

  function syncPage15Destello() {
    if (!destelloCtrl) return;
    if (step >= 1 || isAlreadyCompleted()) {
      destelloCtrl.hide();
      return;
    }
    destelloCtrl.playAt('56%', '52%');
  }

  function applySentState() {
    step = 2;
    stage.classList.remove('is-ready', 'is-flying');
    stage.classList.add('is-sent', 'is-hint-done');
    stage.dataset.hintCount = '2';

    if (cloudsGroup) cloudsGroup.removeAttribute('hidden');
    if (sentBadge) sentBadge.hidden = false;
    page.setAttribute('data-requires-interaction', 'false');
    logComputedAnim('applySentState');
  }

  function resetInitialState() {
    if (sentTimer) {
      clearTimeout(sentTimer);
      sentTimer = null;
    }
    step = 0;
    hintCount = 0;
    stage.dataset.hintCount = '0';
    stage.classList.remove('is-flying', 'is-sent', 'is-hint-done');
    stage.classList.add('is-ready');
    if (cloudsGroup) cloudsGroup.removeAttribute('hidden');
    if (sentBadge) sentBadge.hidden = true;
    logComputedAnim('resetInitialState');
  }

  if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
    registerPageEnter(pageIndex, () => {
      LOG('registerPageEnter', { pageIndex, alreadyDone: isAlreadyCompleted(), step });
      skyWrap.hidden = false;
      if (isAlreadyCompleted() || step === 2) {
        applySentState();
      } else {
        resetInitialState();
      }
      syncPage15Destello();
    });
  }

  function sendPlane() {
    LOG('sendPlane disparado', { step, alreadyDone: isAlreadyCompleted() });
    if (step !== 0 || isAlreadyCompleted()) {
      WARN('sendPlane bloqueado por guardia', { step, alreadyDone: isAlreadyCompleted() });
      return;
    }
    step = 1;

    if (cloudsGroup) cloudsGroup.removeAttribute('hidden');
    if (sentBadge) sentBadge.hidden = true;
    stage.classList.remove('is-ready', 'is-sent');
    stage.classList.add('is-flying');

    registerHintTap();
    syncPage15Destello();
    logComputedAnim('inicio is-flying');

    if (sentTimer) clearTimeout(sentTimer);
    sentTimer = setTimeout(() => {
      sentTimer = null;
      LOG('fin de FLIGHT_DURATION_MS -> applySentState');
      applySentState();

      if (typeof window.storyUnlockPage === 'function' && pageIndex >= 0) {
        window.storyUnlockPage(pageIndex);
      }
      if (typeof window.storyCompleteInteraction === 'function' && pageIndex >= 0) {
        window.storyCompleteInteraction(pageIndex);
      }
    }, FLIGHT_DURATION_MS);
  }

  if (planeSvg) {
    planeSvg.addEventListener('click', (e) => {
      LOG('click en planeSvg', e.target);
      sendPlane();
    });
    planeSvg.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        LOG('keydown en planeSvg', e.key);
        sendPlane();
      }
    });
  }

  if (destelloEl) {
    destelloEl.addEventListener('click', (e) => {
      e.stopPropagation();
      LOG('click en destelloEl');
      sendPlane();
    });
  }

  skyWrap.hidden = false;
  if (isAlreadyCompleted()) {
    applySentState();
  } else {
    resetInitialState();
  }
  syncPage15Destello();
})();

  const getStoryPageIndex = (pageEl) => {
    if (!pageEl) return -1;
    if (typeof pages !== 'undefined' && Array.isArray(pages)) {
      return pages.indexOf(pageEl);
    }
    return Array.from(document.querySelectorAll('.story .page')).indexOf(pageEl);
  };

  const lockStoryPageIfRequired = (pageEl, pageIndex) => {
    if (!pageEl || pageIndex < 0) return;
    const needsLock = pageEl.dataset.requiresInteraction === 'true' ||
      (typeof isPageInteractionRequired === 'function' && isPageInteractionRequired(pageEl));
    if (needsLock && typeof window.storyLockPage === 'function') {
      window.storyLockPage(pageIndex);
    }
  };

  const completeStoryPageInteraction = (pageEl, pageIndex) => {
    if (pageEl) pageEl.classList.add('is-interaccion-lista');
    if (pageIndex < 0) return;
    if (typeof window.storyUnlockPage === 'function') {
      window.storyUnlockPage(pageIndex);
    }
    if (typeof window.storyCompleteInteraction === 'function') {
      window.storyCompleteInteraction(pageIndex);
    }
  };

  // --- Página 16 ---

  (() => {
    const page = document.querySelector('.page--16');
    const stage = document.getElementById('page16MailboxStage');
    const flagBtn = document.getElementById('page16FlagBtn');
    const hint = document.getElementById('page16TapHint');

    if (!stage || !flagBtn) return;

    const pageIndex = typeof pages !== 'undefined'
      ? pages.indexOf(page)
      : Array.from(document.querySelectorAll('.story .page')).indexOf(page);

    let isOpened = false;

    if (page && page.dataset.requiresInteraction === 'true' && pageIndex >= 0) {
      if (typeof window.storyLockPage === 'function') {
        window.storyLockPage(pageIndex);
      }
    }

    function openMailbox() {
      if (isOpened) return;
      isOpened = true;

      stage.classList.add('is-opened');

      if (page) {
        page.classList.add('is-mail-opened');
      }

      flagBtn.setAttribute('aria-label', 'Banderita abajo, carta recibida');
      if (hint) {
        hint.textContent = '¡Llegó una cartita Amor!';
      }

      if (typeof window.storyUnlockPage === 'function' && pageIndex >= 0) {
        window.storyUnlockPage(pageIndex);
      }
      if (typeof window.storyCompleteInteraction === 'function' && pageIndex >= 0) {
        window.storyCompleteInteraction(pageIndex);
      }
    }

    flagBtn.addEventListener('click', openMailbox);
    flagBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMailbox();
      }
    });
  })();

  // --- Página 17 ---

  (() => {
    const envBtn = document.getElementById('page17EnvelopeBtn');
    const sealEl = document.getElementById('page17Seal');
    const page17Article = envBtn ? envBtn.closest('.page') : null;
    const page17Index = getStoryPageIndex(page17Article);
    const hintEl = document.getElementById('page17EnvelopeHint');
    const destelloCtrl = typeof createDestelloController === 'function' && page17Article
      ? createDestelloController(page17Article.querySelector('.cuento-destello'))
      : null;

    if (!envBtn) return;

    let isOpened = envBtn.classList.contains('is-open');

    function syncPage17LockState() {
      if (!page17Article) return;
      if (isOpened) {
        page17Article.setAttribute('data-requires-interaction', 'false');
        completeStoryPageInteraction(page17Article, page17Index);
        if (destelloCtrl) destelloCtrl.hide();
        return;
      }
      page17Article.setAttribute('data-requires-interaction', 'true');
      lockStoryPageIfRequired(page17Article, page17Index);
      if (destelloCtrl) destelloCtrl.playAt('50%', '56%');
    }

    function openPage17Envelope() {
      if (isOpened) return;
      isOpened = true;
      envBtn.classList.add('is-open');
      envBtn.setAttribute('aria-pressed', 'true');
      if (hintEl) {
        hintEl.textContent = '¡Uyyy! Vayamos a leer la carta juntos mi amor...';
      }
      syncPage17LockState();
    }

    syncPage17LockState();

    if (page17Index >= 0 && typeof registerPageEnter === 'function') {
      registerPageEnter(page17Index, syncPage17LockState);
    }

    const triggerTarget = sealEl || envBtn;
    triggerTarget.addEventListener('click', (e) => {
      if (sealEl && e.target !== envBtn && !sealEl.contains(e.target)) return;
      openPage17Envelope();
    });

    if (sealEl) {
      sealEl.style.cursor = 'pointer';
      sealEl.setAttribute('role', 'button');
      sealEl.setAttribute('tabindex', '0');
      sealEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPage17Envelope();
        }
      });
    }

    envBtn.addEventListener('click', (e) => {
      if (sealEl && !isOpened && !sealEl.contains(e.target)) return;
      openPage17Envelope();
    });
  })();

  // --- Página 18 ---

  (() => {
    const cartaBtn = document.getElementById('page18CartaBtn');
    const hint = cartaBtn ? cartaBtn.querySelector('.carta-zoom-hint') : null;

    if (!cartaBtn) return;

    function setZoom(zoomed) {
      cartaBtn.classList.toggle('is-zoomed', zoomed);
      cartaBtn.setAttribute('aria-expanded', String(zoomed));
      if (hint) {
        hint.textContent = zoomed ? 'Toca para cerrar' : 'Toca para acercar';
      }
    }

    cartaBtn.addEventListener('click', () => {
      setZoom(!cartaBtn.classList.contains('is-zoomed'));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && cartaBtn.classList.contains('is-zoomed')) {
        setZoom(false);
      }
    });
  })();

 // --- Página 19 ---

  (() => {
    const card = document.getElementById('page19RiddleCard');
    if (!card) return;

    const page = card.closest('.page');
    const pageIndex = getStoryPageIndex(page);
    const items = Array.from(card.querySelectorAll('.riddle-item'));
    const progressEl = document.getElementById('page19Progress');
    const revealAllBtn = document.getElementById('page19RevealAll');
    const readSteps = new Set([1]);
    let isCompleted = false;

    function syncPage19LockState() {
      if (!page) return;
      if (isCompleted) {
        page.setAttribute('data-requires-interaction', 'false');
        completeStoryPageInteraction(page, pageIndex);
      } else {
        page.setAttribute('data-requires-interaction', 'true');
        lockStoryPageIfRequired(page, pageIndex);
      }
    }

    function checkRiddleCompleted() {
      if (items.length > 0 && readSteps.size >= items.length) {
        isCompleted = true;
      }
      syncPage19LockState();
    }

    function updateProgress() {
      if (progressEl) {
        progressEl.textContent = `${readSteps.size} / ${items.length} leídas`;
      }
      if (revealAllBtn && readSteps.size === items.length) {
        revealAllBtn.textContent = '¿Ya adivinaste? ¡Vamos a comprobarlo mi amor!';
      }
      checkRiddleCompleted();
    }

    syncPage19LockState();

    if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
      registerPageEnter(pageIndex, syncPage19LockState);
    }

    items.forEach((item) => {
      const trigger = item.querySelector('.riddle-trigger');
      if (!trigger) return;

      trigger.addEventListener('click', () => {
        if (!item.classList.contains('is-open')) {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
        }

        const step = Number(trigger.dataset.step || 0);
        if (step > 0) {
          readSteps.add(step);
          updateProgress();
        }
      });
    });

    if (revealAllBtn) {
      revealAllBtn.addEventListener('click', () => {
        items.forEach((item) => {
          const trigger = item.querySelector('.riddle-trigger');
          const step = Number(trigger?.dataset.step || 0);
          item.classList.add('is-open');
          if (trigger) trigger.setAttribute('aria-expanded', 'true');
          if (step > 0) readSteps.add(step);
        });
        updateProgress();
      });
    }

    updateProgress();
  })();

// --- Página 20 ---

(() => {
  const LOG = '[P20]';
  const stage = document.getElementById('page20FlowerStage');
  const btn = document.getElementById('page20KidBtn');
  const page = btn ? btn.closest('.page') : null;
  const pageIndex = typeof getStoryPageIndex === 'function' ? getStoryPageIndex(page) : -1;
  const destelloCtrl = typeof createDestelloController === 'function' && stage
    ? createDestelloController(stage.querySelector('.cuento-destello'))
    : null;

  console.log(LOG, 'init:', {
    stage: !!stage,
    btn: !!btn,
    page: !!page,
    pageIndex,
    auraEl: !!stage?.querySelector('.page20-aura'),
    confettiPieces: stage?.querySelectorAll('.p20-piece').length ?? 0,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });

  if (!stage || !btn) {
    console.error(LOG, 'Falta stage o btn.');
    return;
  }

  let isRevealed = stage.classList.contains('is-revealed');
  let burstTimer = null;

  if (typeof lockStoryPageIfRequired === 'function') {
    lockStoryPageIfRequired(page, pageIndex);
  }

  function triggerConfettiBurst() {
    window.clearTimeout(burstTimer);
    stage.classList.remove('is-confetti-burst');
    void stage.offsetWidth;
    stage.classList.add('is-confetti-burst');

    burstTimer = window.setTimeout(() => {
      stage.classList.remove('is-confetti-burst');
    }, 2650);
  }

  function logGlowState(tag) {
    const auraEl = stage.querySelector('.page20-aura');
    const roseEl = stage.querySelector('.page20-magic-rose');
    const pieceEl = stage.querySelector('.p20-piece');
    const auraStyle = auraEl ? getComputedStyle(auraEl) : null;
    const roseStyle = roseEl ? getComputedStyle(roseEl) : null;
    const pieceStyle = pieceEl ? getComputedStyle(pieceEl) : null;

    console.log(LOG, tag, {
      stageClasses: [...stage.classList],
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      auraOpacity: auraStyle?.opacity,
      auraTransform: auraStyle?.transform,
      roseOpacity: roseStyle?.opacity,
      roseFilter: roseStyle?.filter,
      pieceAnimName: pieceStyle?.animationName,
    });
  }

  function reveal() {
    if (isRevealed || stage.classList.contains('is-revealed')) {
      console.log(LOG, 'Ya estaba revelado.');
      return;
    }
    isRevealed = true;
    stage.classList.add('is-revealed');
    btn.setAttribute('aria-pressed', 'true');
    triggerConfettiBurst();

    if (destelloCtrl) destelloCtrl.hide();
    if (typeof completeStoryPageInteraction === 'function') {
      completeStoryPageInteraction(page, pageIndex);
    }

    logGlowState('al hacer click / revelar');
    requestAnimationFrame(() => logGlowState('siguiente frame (rAF)'));
    setTimeout(() => logGlowState('a los 600ms'), 600);
  }

  if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
    registerPageEnter(pageIndex, () => {
      console.log(LOG, 'registerPageEnter', { pageIndex, isRevealed });
      if (isRevealed) {
        if (typeof completeStoryPageInteraction === 'function') {
          completeStoryPageInteraction(page, pageIndex);
        }
        if (destelloCtrl) destelloCtrl.hide();
        return;
      }
      if (typeof lockStoryPageIfRequired === 'function') {
        lockStoryPageIfRequired(page, pageIndex);
      }
      if (destelloCtrl) destelloCtrl.playAt('56%', '61%');
    });
  }

  btn.addEventListener('click', () => {
    console.log(LOG, 'click en page20KidBtn');
    reveal();
  });

  window.debugPage20 = () => {
    isRevealed = false;
    stage.classList.remove('is-revealed', 'is-confetti-burst');
    btn.setAttribute('aria-pressed', 'false');
    void stage.offsetWidth;
    reveal();
  };
})();

 // --- Página 21 ---

  (() => {
    const stage = document.getElementById('page21GiftStage');
    const btn = document.getElementById('page21KidBtn');
    const note = document.getElementById('page21GiftNote');
    const page = btn ? btn.closest('.page') : null;
    const pageIndex = getStoryPageIndex(page);
    const destelloCtrl = typeof createDestelloController === 'function' && stage
      ? createDestelloController(stage.querySelector('.cuento-destello'))
      : null;

    if (!stage || !btn) return;

    let isGifted = stage.classList.contains('is-gifted');

    function syncPage21LockState() {
      if (!page) return;
      if (isGifted || stage.classList.contains('is-gifted')) {
        isGifted = true;
        page.setAttribute('data-requires-interaction', 'false');
        completeStoryPageInteraction(page, pageIndex);
        if (destelloCtrl) destelloCtrl.hide();
        return;
      }
      page.setAttribute('data-requires-interaction', 'true');
      lockStoryPageIfRequired(page, pageIndex);
      if (destelloCtrl) destelloCtrl.playAt('66%', '46%');
    }

    syncPage21LockState();

    if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
      registerPageEnter(pageIndex, syncPage21LockState);
    }

    btn.addEventListener('click', () => {
      if (isGifted || stage.classList.contains('is-gifted')) return;
      isGifted = true;
      stage.classList.add('is-gifted');
      btn.setAttribute('aria-pressed', 'true');
      if (note) {
        note.textContent = 'Solamente tú podías hacerla florecer así de lindo!';
      }
      syncPage21LockState();
    });
  })();

  // --- Página 22 ---

  (() => {
    const btn = document.getElementById('page22ReunionBtn');
    const hint = document.getElementById('page22Hint');
    const page = btn ? btn.closest('.page') : null;
    const pageIndex = getStoryPageIndex(page);
    const destelloCtrl = typeof createDestelloController === 'function' && btn
      ? createDestelloController(btn.querySelector('.cuento-destello'))
      : null;

    if (!btn) return;

    let isUnited = btn.classList.contains('is-united');
    lockStoryPageIfRequired(page, pageIndex);

    if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
      registerPageEnter(pageIndex, () => {
        if (isUnited) {
          completeStoryPageInteraction(page, pageIndex);
          if (destelloCtrl) destelloCtrl.hide();
          return;
        }
        lockStoryPageIfRequired(page, pageIndex);
        if (destelloCtrl) destelloCtrl.playAt('50%', '52%');
      });
    }

    btn.addEventListener('click', () => {
      if (isUnited || btn.classList.contains('is-united')) return;
      isUnited = true;
      btn.classList.add('is-united');
      btn.setAttribute('aria-pressed', 'true');

      if (page) {
        page.classList.add('is-united');
      }

      if (hint) {
        hint.textContent = 'Para Toda La Vida';
      }

      if (destelloCtrl) {
        destelloCtrl.hide();
      }

      completeStoryPageInteraction(page, pageIndex);
    });
  })();

  // --- Página 23 ---

  (() => {
    const btn = document.getElementById('page23ToggleBtn');
    const hint = document.getElementById('page23Hint');
    const page = btn ? btn.closest('.page') : null;
    const pageIndex = getStoryPageIndex(page);
    const destelloCtrl = typeof createDestelloController === 'function' && btn
      ? createDestelloController(btn.querySelector('.cuento-destello'))
      : null;

    if (!btn) return;

    let hasInteracted = btn.classList.contains('is-swapped') || Boolean(page && page.classList.contains('is-swapped'));

    function syncPage23View() {
      if (page) {
        page.classList.toggle('is-swapped', hasInteracted);
      }
      btn.classList.toggle('is-swapped', hasInteracted);
      btn.setAttribute('aria-pressed', String(hasInteracted));
    }

    function syncPage23LockState() {
      if (!page) return;
      syncPage23View();
      if (hasInteracted) {
        page.setAttribute('data-requires-interaction', 'false');
        completeStoryPageInteraction(page, pageIndex);
        if (destelloCtrl) destelloCtrl.hide();
        return;
      }
      page.setAttribute('data-requires-interaction', 'true');
      lockStoryPageIfRequired(page, pageIndex);
      if (destelloCtrl) destelloCtrl.playAt('50%', '50%');
    }

    syncPage23LockState();

    if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
      registerPageEnter(pageIndex, syncPage23LockState);
    }

    btn.addEventListener('click', () => {
      if (hasInteracted) return;
      hasInteracted = true;

      if (hint) {
        hint.textContent = 'Toca para volver a ver el tiempo';
      }

      syncPage23LockState();
    });
  })();

  // --- Página 24 ---

  (() => {
    const stage = document.getElementById('page24ConstellationStage');
    if (!stage) return;

    let hasTwinkled = false;
    stage.style.cursor = 'pointer';
    stage.addEventListener('click', () => {
      if (hasTwinkled) return;
      hasTwinkled = true;
      const stars = stage.querySelectorAll('.p24-star');
      stars.forEach((star, i) => {
        star.style.animation = 'none';
        void star.getBoundingClientRect();
        star.style.animation = `p24StarTwinkle 1.1s ease-in-out ${i * 0.05}s 2`;
      });
    });
  })();

 // --- Página 25 ---
 
(() => {
  const stage = document.getElementById('page25FinaleStage');
  const container = document.getElementById('page25Particles');
  const mainEl = document.getElementById('p25TypeMain');
  const subEl = document.getElementById('p25TypeSub');
  const page = stage ? stage.closest('.page') : null;
  const pageIndex = typeof getStoryPageIndex === 'function' ? getStoryPageIndex(page) : -1;

  if (!stage || !container || !mainEl || !subEl) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const XLINK_NS = 'http://www.w3.org/1999/xlink';
  const glyphs = ['#p25Star', '#p25Heart', '#p25Flake'];
  let hasPlayed = false;
  let runToken = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function spawnParticles(count = 44) {
    container.innerHTML = '';

    for (let i = 0; i < count; i += 1) {
      const useEl = document.createElementNS(SVG_NS, 'use');
      const glyph = glyphs[i % glyphs.length];
      const startX = 90 + Math.random() * 420;
      const startY = 85 + Math.random() * 135;
      const dx = (Math.random() - 0.5) * 140;
      const dy = 60 + Math.random() * 120;
      const rot = (Math.random() > 0.5 ? 1 : -1) * (180 + Math.random() * 360);
      const scale = (0.75 + Math.random() * 1.1).toFixed(2);
      const dur = (2.2 + Math.random() * 1.8).toFixed(2);
      const delay = (0.45 + Math.random() * 1.65).toFixed(2);

      useEl.setAttributeNS(null, 'href', glyph);
      useEl.setAttributeNS(XLINK_NS, 'xlink:href', glyph);
      useEl.setAttribute('x', startX.toFixed(1));
      useEl.setAttribute('y', startY.toFixed(1));
      useEl.setAttribute('class', 'p25-particle');

      if (glyph === '#p25Flake') {
        useEl.setAttribute('stroke', '#FFFDF0');
        useEl.setAttribute('stroke-width', '1.1');
        useEl.setAttribute('fill', 'none');
      } else {
        useEl.setAttribute('fill', i % 4 === 0 ? '#FFF275' : '#FFFDF0');
      }

      useEl.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      useEl.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      useEl.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
      useEl.style.setProperty('--scale', scale);
      useEl.style.setProperty('--dur', `${dur}s`);
      useEl.style.setProperty('--delay', `${delay}s`);

      container.appendChild(useEl);
    }
  }

  async function typeText(el, baseDelay, token) {
    const text = el.dataset.text || '';
    if (!text) return;

    el.textContent = '';
    el.classList.add('p25-cursor');

    for (let i = 0; i < text.length; i += 1) {
      if (token !== runToken) return;

      const char = text[i];
      el.textContent += char;

      let pause = baseDelay + (Math.random() * 80 - 25);
      if (char === '.' || char === ',') pause += 340;
      else if (char === ',' || char === ';') pause += 220;
      if (char === ' ') pause *= 0.8;

      await sleep(Math.max(80, pause));
    }
  }

  async function playFinaleOnce() {
    if (hasPlayed) return;
    hasPlayed = true;
    const token = ++runToken;

    spawnParticles(44);
    stage.classList.add('is-playing');

    mainEl.textContent = '';
    mainEl.classList.add('p25-cursor');

    await sleep(600);
    await typeText(mainEl, 250, token);
    if (token !== runToken) return;

    await sleep(650);
    mainEl.classList.remove('p25-cursor');

    await typeText(subEl, 135, token);
    if (token !== runToken) return;

    subEl.classList.remove('p25-cursor');
  }

  if (pageIndex >= 0 && typeof registerPageEnter === 'function') {
    registerPageEnter(pageIndex, playFinaleOnce);
  } else {
    playFinaleOnce();
  }
})();

(() => {
  const backBtn = document.getElementById('backCoverPrevBtn');
  if (!backBtn) return;

  backBtn.addEventListener('click', () => {
    if (typeof window.storyPrevPage === 'function') {
      window.storyPrevPage();
      return;
    }
    if (typeof prevPage === 'function') {
      prevPage();
      return;
    }
    const navPrev = document.querySelector('.story__nav .story__prev, .story__prev');
    if (navPrev) {
      navPrev.click();
    }
  });
})();

  renderPages(false);
})();