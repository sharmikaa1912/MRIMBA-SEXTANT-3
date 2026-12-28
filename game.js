(() => {
  "use strict";

  const canvas = document.querySelector("#game-canvas");
  const canvasFrame = document.querySelector("#game-frame");
  const context = canvas.getContext("2d");
  const pitchDisplay = document.querySelector("#pitch-display");
  const pitchDownButton = document.querySelector("#pitch-down");
  const pitchUpButton = document.querySelector("#pitch-up");
  const alignmentStatus = document.querySelector("#alignment-status");
  const alignmentProgress = document.querySelector("#alignment-progress");
  const alignmentProgressFill = document.querySelector("#alignment-progress-fill");
  const objectiveStatusLabel = document.querySelector("#objective-status");
  const noteProgress = document.querySelector("#note-progress");
  const notePips = document.querySelectorAll(".note-pips i");
  const mirrorAngleDisplays = [
    document.querySelector("#mirror-a-display"),
    document.querySelector("#mirror-b-display")
  ];
  const mirrorAngleButtons = document.querySelectorAll("[data-mirror-adjust]");
  const mainMenu = document.querySelector("#main-menu");
  const pageShell = document.querySelector(".page-shell");
  const menuPlayButton = document.querySelector("#menu-play-button");
  const instructionsButton = document.querySelector("#instructions-button");
  const instructionsDialog = document.querySelector("#instructions-dialog");
  const instructionsCloseButton = document.querySelector("#instructions-close");
  const instructionsPlayButton = document.querySelector("#instructions-play-button");
  const menuSoundButton = document.querySelector("#menu-sound-button");
  const menuSoundLabel = document.querySelector("#menu-sound-label");
  const menuUnlockStatus = document.querySelector("#menu-unlock-status");
  const overlay = document.querySelector("#game-overlay");
  const overlaySymbol = document.querySelector("#overlay-symbol");
  const overlayKicker = document.querySelector("#overlay-kicker");
  const overlayTitle = document.querySelector("#overlay-title");
  const overlayCopy = document.querySelector("#overlay-copy");
  const overlayHint = document.querySelector("#overlay-hint");
  const levelTwoUnlock = document.querySelector("#level-two-unlock");
  const levelTwoUnlockDetail = document.querySelector("#level-two-unlock-detail");
  const startButton = document.querySelector("#start-button");
  const startLabel = document.querySelector("#start-label");
  const pauseButton = document.querySelector("#pause-button");
  const soundButton = document.querySelector("#sound-button");
  const statusLabel = document.querySelector("#voyage-status");
  const noteCountLabel = document.querySelector("#note-count");
  const lanternCountLabel = document.querySelector("#lantern-count");
  const playerStatusLabel = document.querySelector("#player-status");
  const playerStatusDetail = document.querySelector("#player-status-detail");
  const toast = document.querySelector("#game-toast");
  const mobileControls = document.querySelector("#mobile-controls");

  const WORLD = { width: 960, height: 570 };
  const NOTE_TOTAL = 2;
  const LEVEL_TWO_UNLOCK_KEY = "marimba-sextant.level-two-unlocked";
  const keys = new Set();
  const pointer = { angle: 0 };
  const player = { x: WORLD.width / 2, y: WORLD.height / 2, radius: 13, speed: 205, vx: 0, vy: 0, heading: -.12, invulnerable: 0 };
  const palette = ["#f1cb85", "#a9d8bd", "#a9c7dc", "#e7a885", "#d4b1cf", "#a8d7ce", "#f0d18a"];
  const shoals = [
    { x: .18, y: .52, driftX: .045, driftY: .035, speed: .32, phase: .4, radius: 25 },
    { x: .75, y: .66, driftX: .05, driftY: .04, speed: .27, phase: 2.1, radius: 29 }
  ];

  let state = "ready";
  let notes = [];
  let stars = [];
  let particles = [];
  let destination = null;
  let safeLane = null;
  let pitchAngle = 180;
  const mirrorAngles = [-22, 28];
  let alignmentArmed = true;
  let wakeTimer = 0;
  let collected = 0;
  let lives = 3;
  let levelTwoUnlocked = false;
  let progressStorageAvailable = true;
  let elapsed = 0;
  let lastFrame = 0;
  let height = WORLD.height;
  let audioEnabled = true;
  let audioContext = null;
  let menuLeaving = false;
  let toastTimer = 0;
  let animationId = 0;

  function seededRandom(seed) {
    let value = seed;
    return () => {
      value = (value * 16807) % 2147483647;
      return (value - 1) / 2147483646;
    };
  }

  function createStars() {
    const random = seededRandom(947);
    stars = Array.from({ length: 76 }, () => ({
      x: random(),
      y: random(),
      size: .4 + random() * 1.25,
      phase: random() * Math.PI * 2,
      speed: .5 + random() * 1.5
    }));
  }

  function createNotes() {
    const positions = [{ x: .25, y: .72 }, { x: .75, y: .28 }];
    notes = positions.map((point, index) => ({
      x: point.x * WORLD.width,
      y: point.y * height,
      radius: 8,
      color: palette[index],
      phase: index * 1.7,
      collected: false,
      frequency: [392, 440, 523.25, 587.33, 659.25, 783.99, 880][index]
    }));
  }

  function getShoalPosition(shoal, time) {
    return {
      x: (shoal.x + Math.sin(time * shoal.speed + shoal.phase) * shoal.driftX) * WORLD.width,
      y: (shoal.y + Math.cos(time * shoal.speed * .72 + shoal.phase) * shoal.driftY) * height,
      radius: shoal.radius + Math.sin(time * .8 + shoal.phase) * 1.5
    };
  }

  function normalizeDegrees(angle) {
    return (angle % 360 + 360) % 360;
  }

  function updatePitchDisplay() {
    pitchDisplay.textContent = `${String(Math.round(pitchAngle)).padStart(3, "0")}°`;
  }

  function updateMirrorDisplays() {
    mirrorAngleDisplays.forEach((display, index) => {
      display.textContent = `${mirrorAngles[index] > 0 ? "+" : ""}${mirrorAngles[index]}°`;
    });
  }

  function playTuningFeedback() {
    const alignment = getSextantAlignment(elapsed);
    updateAlignmentStatus(alignment);
    if (alignment.aligned) {
      playTone(523.25, .18, .07, "sine");
    } else {
      playTone(196 + Math.min(alignment.error, 90) * 1.15, .12, .035, "triangle");
    }
  }

  function adjustPitch(amount) {
    if (state !== "running") return;
    pitchAngle = normalizeDegrees(pitchAngle + amount);
    alignmentArmed = true;
    updatePitchDisplay();
    playTuningFeedback();
  }

  function adjustMirror(index, amount) {
    if (state !== "running") return;
    const nextAngle = Math.max(-60, Math.min(60, mirrorAngles[index] + amount));
    if (nextAngle === mirrorAngles[index]) return;
    mirrorAngles[index] = nextAngle;
    alignmentArmed = true;
    updateMirrorDisplays();
    playTuningFeedback();
  }

  function getSextantAlignment(time) {
    const firstMirror = {
      x: WORLD.width * .3,
      y: height * .48,
      angle: mirrorAngles[0] * Math.PI / 180 + Math.sin(time * .24) * .1
    };
    const secondMirror = {
      x: WORLD.width * .7,
      y: height * .48,
      angle: mirrorAngles[1] * Math.PI / 180 + Math.sin(time * .2 + 1.4) * .09
    };
    const target = notes.find((note) => !note.collected) || { x: WORLD.width * .5, y: height * .82 };
    const targetBearing = Math.atan2(target.y - secondMirror.y, target.x - secondMirror.x);
    const requiredPitch = normalizeDegrees((targetBearing - 2 * (secondMirror.angle - firstMirror.angle)) * 180 / Math.PI);
    const difference = ((pitchAngle - requiredPitch + 540) % 360) - 180;
    const beamBearing = targetBearing + difference * Math.PI / 180;
    const targetDistance = Math.hypot(target.x - secondMirror.x, target.y - secondMirror.y);
    return {
      firstMirror,
      secondMirror,
      target,
      requiredPitch,
      error: Math.abs(difference),
      beamTip: {
        x: secondMirror.x + Math.cos(beamBearing) * targetDistance,
        y: secondMirror.y + Math.sin(beamBearing) * targetDistance
      },
      aligned: Math.abs(difference) <= 5
    };
  }

  function pointToSegmentDistance(point, startX, startY, endX, endY) {
    const segmentX = endX - startX;
    const segmentY = endY - startY;
    const lengthSquared = segmentX * segmentX + segmentY * segmentY;
    if (!lengthSquared) return Math.hypot(point.x - startX, point.y - startY);
    const projection = Math.max(0, Math.min(1, ((point.x - startX) * segmentX + (point.y - startY) * segmentY) / lengthSquared));
    return Math.hypot(point.x - (startX + projection * segmentX), point.y - (startY + projection * segmentY));
  }

  function isInsideSafeLane(point, radius) {
    return safeLane && elapsed < safeLane.expiresAt &&
      pointToSegmentDistance(point, safeLane.startX, safeLane.startY, safeLane.endX, safeLane.endY) <= safeLane.width + radius;
  }

  function setPlayerStatus(status, detail, mood) {
    if (playerStatusLabel.textContent !== status) playerStatusLabel.textContent = status;
    if (playerStatusDetail.textContent !== detail) playerStatusDetail.textContent = detail;
    playerStatusLabel.dataset.state = mood;
  }

  function updatePlayerStatus() {
    if (state !== "running") return;
    if (player.invulnerable > 0) {
      setPlayerStatus("STEADYING", "Course cleared · steer clear", "recovering");
      return;
    }
    if (isInsideSafeLane(player, player.radius)) {
      setPlayerStatus("SAFE LANE", "Protected while inside the green beam", "safe");
      return;
    }
    const nearShoal = shoals.some((shoalDefinition) => {
      const shoal = getShoalPosition(shoalDefinition, elapsed);
      return Math.hypot(player.x - shoal.x, player.y - shoal.y) < shoal.radius * 2.3 + player.radius;
    });
    if (nearShoal) {
      setPlayerStatus("SHOAL NEARBY", "Turn away or align the mirrors", "warning");
      return;
    }
    setPlayerStatus("SAILING", "Follow the gold pointer", "calm");
  }

  function updateNoteProgress() {
    noteCountLabel.textContent = `${collected}/${NOTE_TOTAL}`;
    noteProgress.setAttribute("aria-valuenow", String(collected));
    noteProgress.setAttribute("aria-valuetext", `${collected} of ${NOTE_TOTAL} notes found`);
    notePips.forEach((pip, index) => pip.classList.toggle("is-found", index < collected));
    if (collected === NOTE_TOTAL) {
      objectiveStatusLabel.textContent = "Both notes brought home";
    } else if (collected > 0) {
      objectiveStatusLabel.textContent = "Find the final resonant note";
    } else {
      objectiveStatusLabel.textContent = "Gather both resonant notes";
    }
  }

  function updateAlignmentStatus(alignment) {
    const safeLaneOpen = safeLane && elapsed < safeLane.expiresAt;
    const progress = safeLaneOpen
      ? 100
      : Math.round(Math.max(0, Math.min(1, (45 - alignment.error) / 40)) * 100);
    const progressValue = String(progress);
    const progressText = safeLaneOpen ? "Safe lane open · fully aligned" : `${progress}% toward mirror lock`;
    if (alignmentProgress.getAttribute("aria-valuenow") !== progressValue) {
      alignmentProgress.setAttribute("aria-valuenow", progressValue);
    }
    if (alignmentProgress.getAttribute("aria-valuetext") !== progressText) {
      alignmentProgress.setAttribute("aria-valuetext", progressText);
    }
    const width = `${progress}%`;
    if (alignmentProgressFill.style.width !== width) alignmentProgressFill.style.width = width;
    alignmentProgress.classList.toggle("is-active", Boolean(safeLaneOpen || alignment.aligned));

    if (safeLaneOpen) {
      alignmentStatus.textContent = `SAFE LANE · ${Math.max(0, safeLane.expiresAt - elapsed).toFixed(1)}s`;
      alignmentStatus.classList.add("is-active");
      return;
    }
    alignmentStatus.classList.remove("is-active");
    alignmentStatus.textContent = alignment.aligned
      ? (alignmentArmed ? "MIRRORS ALIGNED · LOCKED" : "LOCK HELD · TUNE AGAIN")
      : `ALIGN MIRRORS · Δ ${Math.round(alignment.error)}°`;
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    const previousHeight = height;
    const scale = canvas.width / WORLD.width;
    height = canvas.height / scale;
    const heightRatio = height / previousHeight;
    player.y *= heightRatio;
    if (destination) destination.y *= heightRatio;
    if (safeLane) {
      safeLane.startY *= heightRatio;
      safeLane.endY *= heightRatio;
    }
    notes.forEach((note) => { note.y *= heightRatio; });
    particles.forEach((particle) => {
      particle.y *= heightRatio;
      particle.vy *= heightRatio;
    });
    context.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
  }

  function getAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    if (!audioContext) audioContext = new AudioContextConstructor();
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }

  function playTone(frequency, duration, volume, type) {
    if (!audioEnabled) return;
    const audio = getAudioContext();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    oscillator.type = type || "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function syncSoundButtons() {
    soundButton.setAttribute("aria-pressed", String(audioEnabled));
    soundButton.setAttribute("aria-label", audioEnabled ? "Turn sound off" : "Turn sound on");
    menuSoundButton.setAttribute("aria-pressed", String(audioEnabled));
    menuSoundButton.setAttribute("aria-label", audioEnabled ? "Sound on" : "Sound off");
    menuSoundLabel.textContent = audioEnabled ? "Sound on" : "Sound off";
  }

  function toggleSound() {
    audioEnabled = !audioEnabled;
    syncSoundButtons();
    if (audioEnabled) {
      getAudioContext();
      playTone(523.25, .22, .08, "sine");
    }
  }

  function updateLevelUnlockDisplay() {
    menuUnlockStatus.hidden = !levelTwoUnlocked;
    menuUnlockStatus.textContent = progressStorageAvailable
      ? "✦ LEVEL 02 UNLOCKED · NEXT CHART COMING SOON"
      : "✦ LEVEL 02 UNLOCKED · THIS VISIT ONLY";
    levelTwoUnlockDetail.textContent = progressStorageAvailable
      ? "Next chart coming soon · progress saved on this browser"
      : "Next chart coming soon · unlocked for this visit";
  }

  function loadLevelUnlock() {
    try {
      levelTwoUnlocked = window.localStorage.getItem(LEVEL_TWO_UNLOCK_KEY) === "true";
    } catch (error) {
      progressStorageAvailable = false;
      console.warn("Level unlock progress could not be read from browser storage.", error);
    }
    updateLevelUnlockDisplay();
  }

  function unlockLevelTwo() {
    if (levelTwoUnlocked) return;
    levelTwoUnlocked = true;
    if (progressStorageAvailable) {
      try {
        window.localStorage.setItem(LEVEL_TWO_UNLOCK_KEY, "true");
      } catch (error) {
        progressStorageAvailable = false;
        console.warn("Level 2 was unlocked for this visit but could not be saved.", error);
      }
    }
    updateLevelUnlockDisplay();
  }

  function beginMenuVoyage() {
    if (menuLeaving) return;
    menuLeaving = true;
    if (audioEnabled) getAudioContext();
    mainMenu.classList.add("is-leaving");
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550;
    window.setTimeout(() => {
      mainMenu.hidden = true;
      document.body.classList.remove("menu-open");
      pageShell.inert = false;
      mobileControls.inert = false;
      startVoyage();
      pauseButton.focus({ preventScroll: true });
    }, delay);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 1500);
  }

  function setOverlay(type) {
    const content = {
      ready: {
        symbol: "✳",
        kicker: "THE NIGHT IS YOURS",
        title: "The First Resonance",
        copy: "A calm first chart: follow the two golden nodes, tune the mirrors, and gather both notes. The shoals drift slowly, so take your time.",
        button: "Begin the voyage",
        hint: "Level 1 · Two notes · Three lanterns",
        status: "The First Resonance"
      },
      paused: {
        symbol: "Ⅱ",
        kicker: "A MOMENT OF STILLNESS",
        title: "The sea can wait.",
        copy: "Take all the time you need. The stars will be right where you left them.",
        button: "Continue sailing",
        hint: `${collected} of ${NOTE_TOTAL} notes found · ${lives} lanterns lit`,
        status: "Paused"
      },
      won: {
        symbol: "✧",
        kicker: "THE FIRST RESONANCE",
        title: "The sea sings back.",
        copy: "Both notes are home, and the amphitheater is singing again. A lovely first voyage.",
        button: "Sail once more",
        hint: `${formatTime(elapsed)} at sea · Two notes brought home`,
        status: "Home at last"
      },
      lost: {
        symbol: "☾",
        kicker: "THE SHOALS DREW NEAR",
        title: "Another night awaits.",
        copy: "The shoals carried you gently back to shore. Your first chart is ready to try again, at your own pace.",
        button: "Try another voyage",
        hint: `${collected} of ${NOTE_TOTAL} notes found · A fresh chart is ready`,
        status: "Back on shore"
      }
    }[type];

    overlaySymbol.textContent = content.symbol;
    overlayKicker.textContent = content.kicker;
    overlayTitle.textContent = content.title;
    overlayCopy.textContent = content.copy;
    startLabel.textContent = content.button;
    overlayHint.textContent = content.hint;
    statusLabel.textContent = content.status;
    overlay.dataset.state = type;
    levelTwoUnlock.hidden = !(type === "won" && levelTwoUnlocked);
    if (type === "ready") {
      updateNoteProgress();
      setPlayerStatus("READY TO SAIL", "Find both notes and keep clear of shoals", "ready");
    } else if (type === "paused") {
      setPlayerStatus("PAUSED", "Voyage on hold", "paused");
    } else if (type === "won") {
      setPlayerStatus("HOME SAFE", "Both notes brought home", "complete");
    } else if (type === "lost") {
      setPlayerStatus("BACK ON SHORE", "Try again when you are ready", "lost");
      objectiveStatusLabel.textContent = "Voyage ended · try another chart";
    }
    overlay.classList.remove("is-hidden");
    if (type !== "ready") startButton.focus({ preventScroll: true });
  }

  function startVoyage() {
    if (state === "paused") {
      state = "running";
      canvasFrame.classList.add("is-playing");
      overlay.classList.add("is-hidden");
      pauseButton.setAttribute("aria-label", "Pause voyage");
      statusLabel.textContent = "The First Resonance";
      setPlayerStatus("SAILING", "Follow the gold pointer", "calm");
      pauseButton.focus({ preventScroll: true });
      lastFrame = performance.now();
      mobileControls.classList.add("is-active");
      return;
    }
    collected = 0;
    lives = 3;
    elapsed = 0;
    particles = [];
    destination = null;
    safeLane = null;
    alignmentArmed = true;
    wakeTimer = 0;
    player.x = WORLD.width / 2;
    player.y = height / 2;
    player.vx = 0;
    player.vy = 0;
    player.heading = -.12;
    player.invulnerable = 0;
    pitchAngle = 180;
    mirrorAngles[0] = -22;
    mirrorAngles[1] = 28;
    updatePitchDisplay();
    updateMirrorDisplays();
    createNotes();
    updateNoteProgress();
    lanternCountLabel.textContent = String(lives);
    state = "running";
    canvasFrame.classList.add("is-playing");
    overlay.classList.add("is-hidden");
    pauseButton.disabled = false;
    pauseButton.setAttribute("aria-label", "Pause voyage");
    statusLabel.textContent = "The First Resonance";
    setPlayerStatus("SAILING", "Follow the gold pointer", "calm");
    pauseButton.focus({ preventScroll: true });
    mobileControls.classList.add("is-active");
    getAudioContext();
    showToast("Level 1 · follow both golden nodes");
    lastFrame = performance.now();
  }

  function togglePause() {
    if (state === "running") {
      state = "paused";
      keys.clear();
      canvasFrame.classList.remove("is-playing");
      mobileControls.classList.remove("is-active");
      pauseButton.setAttribute("aria-label", "Resume voyage");
      setOverlay("paused");
    } else if (state === "paused") {
      startVoyage();
    }
  }

  function update(delta) {
    if (state !== "running") return;
    elapsed += delta;
    player.invulnerable = Math.max(0, player.invulnerable - delta);

    let dx = 0;
    let dy = 0;
    if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
    if (keys.has("arrowright") || keys.has("d")) dx += 1;
    if (keys.has("arrowup") || keys.has("w")) dy -= 1;
    if (keys.has("arrowdown") || keys.has("s")) dy += 1;
    const keyboardInput = ["arrowleft", "a", "arrowright", "d", "arrowup", "w", "arrowdown", "s"].some((key) => keys.has(key));
    if (keyboardInput) destination = null;
    let targetSpeed = player.speed;
    if (destination && !keyboardInput) {
      const offsetX = destination.x - player.x;
      const offsetY = destination.y - player.y;
      const distance = Math.hypot(offsetX, offsetY);
      if (distance < 9) {
        player.x = destination.x;
        player.y = destination.y;
        player.vx = 0;
        player.vy = 0;
        destination = null;
      } else {
        dx = offsetX / distance;
        dy = offsetY / distance;
        targetSpeed = Math.min(player.speed, Math.sqrt(distance) * 16);
      }
    }
    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 0) {
      dx /= magnitude;
      dy /= magnitude;
    }
    const targetVx = dx * targetSpeed;
    const targetVy = dy * targetSpeed;
    player.vx += (targetVx - player.vx) * Math.min(1, delta * 6);
    player.vy += (targetVy - player.vy) * Math.min(1, delta * 6);
    if (!dx && !dy) {
      player.vx *= Math.max(0, 1 - delta * 3);
      player.vy *= Math.max(0, 1 - delta * 3);
    }
    player.x = Math.max(25, Math.min(WORLD.width - 25, player.x + player.vx * delta));
    player.y = Math.max(31, Math.min(height - 31, player.y + player.vy * delta));
    const velocity = Math.hypot(player.vx, player.vy);
    if (velocity > 8) {
      const desiredHeading = Math.atan2(player.vy, player.vx) + Math.PI / 2;
      const turn = Math.atan2(Math.sin(desiredHeading - player.heading), Math.cos(desiredHeading - player.heading));
      player.heading += turn * Math.min(1, delta * 8);
    }
    if (velocity > 42) {
      wakeTimer += delta;
      if (wakeTimer >= .085) {
        wakeTimer %= .085;
        particles.push({
          x: player.x - Math.sin(player.heading) * 15,
          y: player.y + Math.cos(player.heading) * 15,
          vx: -player.vx * .08 + (Math.random() - .5) * 7,
          vy: -player.vy * .08 + (Math.random() - .5) * 7,
          life: .34,
          maxLife: .34,
          size: 1 + Math.random() * 1.7,
          color: "#b7d2c8",
          opacity: .43
        });
      }
    } else {
      wakeTimer = 0;
    }

    const target = notes.find((note) => !note.collected);
    if (target) {
      pointer.angle = Math.atan2(target.y - player.y, target.x - player.x);
      if (Math.hypot(target.x - player.x, target.y - player.y) < 27) collectNote(target);
    } else {
      pointer.angle += delta * .4;
    }

    const alignment = getSextantAlignment(elapsed);
    updateAlignmentStatus(alignment);
    if (alignment.aligned && alignmentArmed) {
      alignmentArmed = false;
      safeLane = {
        startX: player.x,
        startY: player.y,
        endX: alignment.target.x,
        endY: alignment.target.y,
        width: 29,
        expiresAt: elapsed + 8.5
      };
      playTone(659.25, .48, .1, "sine");
      playTone(987.77, .7, .055, "triangle");
      createBurst((player.x + alignment.target.x) / 2, (player.y + alignment.target.y) / 2, "#a9e3ce", 18);
      showToast("Mirror lock · safe lane open");
    }

    for (const shoalDefinition of shoals) {
      const shoal = getShoalPosition(shoalDefinition, elapsed);
      if (player.invulnerable === 0 && !isInsideSafeLane(player, player.radius) &&
        Math.hypot(player.x - shoal.x, player.y - shoal.y) < player.radius + shoal.radius * .65) {
        lives -= 1;
        lanternCountLabel.textContent = String(lives);
        player.invulnerable = 1.35;
        keys.clear();
        destination = null;
        let pushX = player.x - shoal.x;
        let pushY = player.y - shoal.y;
        let pushLength = Math.hypot(pushX, pushY);
        if (pushLength < .001) {
          pushX = -player.vx;
          pushY = -player.vy;
          pushLength = Math.hypot(pushX, pushY) || 1;
          if (pushX === 0 && pushY === 0) pushX = 1;
        }
        const pushDirectionX = pushX / pushLength;
        const pushDirectionY = pushY / pushLength;
        const safeDistance = player.radius + shoal.radius * .65 + 18;
        player.x = Math.max(25, Math.min(WORLD.width - 25, shoal.x + pushDirectionX * safeDistance));
        player.y = Math.max(31, Math.min(height - 31, shoal.y + pushDirectionY * safeDistance));
        player.vx = pushDirectionX * 110;
        player.vy = pushDirectionY * 110;
        playTone(155, .32, .11, "triangle");
        createBurst(player.x, player.y, "#d28f73", 11);
        showToast(lives > 0 ? `A shoal drifted close · ${lives} lantern${lives === 1 ? "" : "s"} left` : "The shoals carried you home");
        if (lives <= 0) finishVoyage("lost");
        break;
      }
    }
    updatePlayerStatus();

    particles = particles.filter((particle) => particle.life > 0);
    for (const particle of particles) {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.life -= delta;
    }
  }

  function collectNote(note) {
    note.collected = true;
    collected += 1;
    updateNoteProgress();
    playTone(note.frequency, .8, .14, "sine");
    playTone(note.frequency * 2.01, .42, .035, "triangle");
    createBurst(note.x, note.y, note.color, 16);
    showToast(collected === NOTE_TOTAL ? "The First Resonance is complete" : "A resonant note found");
    if (collected === NOTE_TOTAL) {
      finishVoyage("won");
    }
  }

  function finishVoyage(result) {
    state = result;
    keys.clear();
    destination = null;
    safeLane = null;
    canvasFrame.classList.remove("is-playing");
    pauseButton.disabled = true;
    mobileControls.classList.remove("is-active");
    if (result === "won") {
      unlockLevelTwo();
      playTone(783.99, 1.2, .14, "sine");
    }
    setOverlay(result);
  }

  function createBurst(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 100;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: .35 + Math.random() * .5,
        maxLife: .85,
        size: 1 + Math.random() * 2,
        color
      });
    }
  }

  function drawBackground(time) {
    const gradient = context.createLinearGradient(0, 0, WORLD.width, height);
    gradient.addColorStop(0, "#102e38");
    gradient.addColorStop(.52, "#0b2932");
    gradient.addColorStop(1, "#09232c");
    context.fillStyle = gradient;
    context.fillRect(0, 0, WORLD.width, height);

    for (const star of stars) {
      const alpha = .25 + (Math.sin(time * star.speed + star.phase) + 1) * .22;
      context.globalAlpha = alpha;
      context.fillStyle = "#d5d9bb";
      context.beginPath();
      context.arc(star.x * WORLD.width, star.y * height, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    drawAmphitheater(time);
    drawSextant(time);

    for (let row = 0; row < Math.ceil(height / 42); row += 1) {
      const y = 44 + row * 42;
      context.beginPath();
      for (let x = 0; x <= WORLD.width; x += 12) {
        const wave = Math.sin(x * .012 + time * .55 + row * .7) * 3.4 + Math.sin(x * .006 - time * .32 + row) * 2;
        if (x === 0) context.moveTo(x, y + wave);
        else context.lineTo(x, y + wave);
      }
      context.strokeStyle = `rgba(133, 186, 176, ${.018 + (row % 4) * .004})`;
      context.lineWidth = 1;
      context.stroke();
    }
  }

  function drawAmphitheater(time) {
    const centerX = WORLD.width / 2;
    const centerY = height * .38;
    const baseY = height * .45;
    const outerRadiusX = WORLD.width * .49;
    const outerRadiusY = height * .52;

    const stageGlow = context.createRadialGradient(centerX, height * .2, 1, centerX, height * .2, WORLD.width * .55);
    stageGlow.addColorStop(0, "rgba(204, 157, 83, .11)");
    stageGlow.addColorStop(.58, "rgba(143, 115, 72, .035)");
    stageGlow.addColorStop(1, "rgba(143, 115, 72, 0)");
    context.fillStyle = stageGlow;
    context.fillRect(0, 0, WORLD.width, height * .62);

    context.fillStyle = "rgba(5, 20, 24, .38)";
    context.beginPath();
    context.moveTo(0, baseY);
    context.quadraticCurveTo(WORLD.width * .08, height * .06, centerX, height * .1);
    context.quadraticCurveTo(WORLD.width * .92, height * .06, WORLD.width, baseY);
    context.lineTo(WORLD.width, baseY + height * .07);
    context.quadraticCurveTo(centerX, height * .31, 0, baseY + height * .07);
    context.closePath();
    context.fill();

    for (let tier = 0; tier < 3; tier += 1) {
      const radiusX = WORLD.width * (.49 - tier * .055);
      const radiusY = height * (.53 - tier * .07);
      const tierGlow = .11 + tier * .055;
      context.beginPath();
      context.ellipse(centerX, centerY, radiusX, radiusY, 0, Math.PI, Math.PI * 2);
      context.strokeStyle = `rgba(226, 187, 116, ${tierGlow})`;
      context.lineWidth = tier === 2 ? 1.4 : 1;
      context.shadowColor = "rgba(227, 181, 101, .26)";
      context.shadowBlur = tier === 2 ? 12 : 5;
      context.stroke();
    }
    context.shadowBlur = 0;

    const pillarPositions = [.05, .18, .31, .69, .82, .95];
    for (const position of pillarPositions) {
      const x = WORLD.width * position;
      const offsetX = x - centerX;
      const archY = centerY - outerRadiusY * Math.sqrt(Math.max(0, 1 - (offsetX * offsetX) / (outerRadiusX * outerRadiusX)));
      const pillar = context.createLinearGradient(x, archY, x, baseY + height * .07);
      pillar.addColorStop(0, "rgba(241, 203, 132, .02)");
      pillar.addColorStop(.18, "rgba(230, 190, 119, .23)");
      pillar.addColorStop(1, "rgba(209, 168, 97, .035)");
      context.strokeStyle = pillar;
      context.lineWidth = position === .05 || position === .95 ? 2 : 1.3;
      context.beginPath();
      context.moveTo(x, archY);
      context.lineTo(x, baseY + height * .07);
      context.stroke();
      context.fillStyle = "rgba(239, 200, 125, .32)";
      context.fillRect(x - 3, archY - 1, 6, 2);
    }

    const lanternPositions = [.25, .5, .75];
    for (let index = 0; index < lanternPositions.length; index += 1) {
      const x = WORLD.width * lanternPositions[index];
      const y = height * (.245 + (index === 1 ? -.035 : 0));
      const pulse = .65 + (Math.sin(time * 1.7 + index * 2.2) + 1) * .17;
      const lanternGlow = context.createRadialGradient(x, y, 1, x, y, 54);
      lanternGlow.addColorStop(0, `rgba(255, 215, 144, ${.24 * pulse})`);
      lanternGlow.addColorStop(.18, `rgba(244, 191, 105, ${.09 * pulse})`);
      lanternGlow.addColorStop(1, "rgba(244, 191, 105, 0)");
      context.fillStyle = lanternGlow;
      context.beginPath();
      context.arc(x, y, 54, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = `rgba(255, 223, 160, ${.48 * pulse})`;
      context.beginPath();
      context.arc(x, y, 2.2, 0, Math.PI * 2);
      context.fill();
    }

    for (let key = 0; key < 7; key += 1) {
      const x = centerX + (key - 3) * 18;
      const keyHeight = 12 + (3 - Math.abs(key - 3)) * 4;
      const y = baseY - height * .13 + Math.abs(key - 3) * 3;
      context.fillStyle = `rgba(224, 185, 116, ${.16 + Math.sin(time * 2 + key) * .035})`;
      context.shadowColor = "rgba(247, 205, 132, .28)";
      context.shadowBlur = 8;
      context.fillRect(x - 3, y - keyHeight, 6, keyHeight);
    }
    context.shadowBlur = 0;

    context.save();
    context.beginPath();
    context.rect(0, baseY, WORLD.width, height - baseY);
    context.clip();
    for (let ripple = 0; ripple < 12; ripple += 1) {
      const spread = 12 + ripple * 18;
      const drift = Math.sin(time * .65 + ripple * .8) * (8 + ripple);
      const y = baseY + 13 + ripple * 13;
      context.beginPath();
      context.moveTo(centerX - spread + drift, y);
      context.quadraticCurveTo(centerX + drift, y + Math.sin(time + ripple) * 3, centerX + spread + drift, y + 1);
      context.strokeStyle = `rgba(231, 190, 119, ${.12 - ripple * .007})`;
      context.lineWidth = ripple % 3 === 0 ? 1.2 : .7;
      context.stroke();
    }
    context.restore();

    context.save();
    context.font = "16px Georgia, serif";
    context.textAlign = "center";
    context.fillStyle = "rgba(231, 198, 139, .53)";
    for (let note = 0; note < 2; note += 1) {
      const x = WORLD.width * (.34 + note * .32);
      const y = height * (.2 + Math.sin(time * .65 + note * 1.8) * .018);
      context.globalAlpha = .46 + (Math.sin(time * 1.2 + note) + 1) * .19;
      context.fillText(note % 2 === 0 ? "♪" : "♫", x, y);
    }
    context.restore();
  }

  function drawSextant(time) {
    const alignment = getSextantAlignment(elapsed);
    const first = alignment.firstMirror;
    const second = alignment.secondMirror;
    const target = alignment.target;
    const glow = Math.max(.12, 1 - alignment.error / 45);
    const beamColor = alignment.aligned ? "169, 227, 206" : "235, 194, 122";

    context.save();
    context.globalCompositeOperation = "lighter";
    context.lineCap = "round";
    context.strokeStyle = `rgba(${beamColor}, ${.08 + glow * .15})`;
    context.lineWidth = alignment.aligned ? 4 : 2;
    context.shadowColor = alignment.aligned ? "rgba(134, 232, 198, .6)" : "rgba(239, 191, 111, .36)";
    context.shadowBlur = alignment.aligned ? 15 : 8;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.lineTo(alignment.beamTip.x, alignment.beamTip.y);
    context.stroke();
    context.setLineDash([3, 7]);
    context.strokeStyle = `rgba(${beamColor}, ${.18 + glow * .27})`;
    context.lineWidth = 1;
    context.shadowBlur = 0;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.lineTo(alignment.beamTip.x, alignment.beamTip.y);
    context.stroke();
    context.setLineDash([]);

    [first, second].forEach((mirror, index) => {
      const direction = mirror.angle;
      context.save();
      context.translate(mirror.x, mirror.y);
      context.rotate(direction);
      context.strokeStyle = `rgba(255, 220, 151, ${.55 + glow * .35})`;
      context.lineWidth = 2.5;
      context.shadowColor = "rgba(242, 190, 107, .8)";
      context.shadowBlur = 9;
      context.beginPath();
      context.moveTo(-12, 0);
      context.lineTo(12, 0);
      context.stroke();
      context.restore();

      const pulse = .8 + Math.sin(time * 2.1 + index) * .2;
      context.fillStyle = `rgba(247, 211, 147, ${.2 * pulse})`;
      context.beginPath();
      context.arc(mirror.x, mirror.y, 16, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = `rgba(255, 224, 169, ${.35 + glow * .3})`;
      context.lineWidth = 1;
      context.beginPath();
      context.arc(mirror.x, mirror.y, 9, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = alignment.aligned ? "#b5ead5" : "#f2d394";
      context.beginPath();
      context.arc(mirror.x, mirror.y, 4.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#fff2cf";
      context.font = "bold 18px monospace";
      context.textAlign = "center";
      context.fillText(index === 0 ? "A" : "B", mirror.x, mirror.y + 4);
    });

    context.strokeStyle = `rgba(${beamColor}, ${.3 + glow * .35})`;
    context.lineWidth = 1;
    context.beginPath();
    context.arc(target.x, target.y, 11 + Math.sin(time * 2.8) * 1.4, 0, Math.PI * 2);
    context.stroke();
    if (!alignment.aligned) {
      context.strokeStyle = "rgba(240, 151, 117, .9)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(alignment.beamTip.x - 4, alignment.beamTip.y - 4);
      context.lineTo(alignment.beamTip.x + 4, alignment.beamTip.y + 4);
      context.moveTo(alignment.beamTip.x + 4, alignment.beamTip.y - 4);
      context.lineTo(alignment.beamTip.x - 4, alignment.beamTip.y + 4);
      context.stroke();
    }
    context.restore();
  }

  function drawSafeLane(time) {
    if (!safeLane || elapsed >= safeLane.expiresAt) return;
    const remaining = safeLane.expiresAt - elapsed;
    const opacity = Math.min(1, remaining);
    context.save();
    context.lineCap = "round";
    context.strokeStyle = `rgba(121, 218, 183, ${.1 * opacity})`;
    context.lineWidth = safeLane.width * 2;
    context.beginPath();
    context.moveTo(safeLane.startX, safeLane.startY);
    context.lineTo(safeLane.endX, safeLane.endY);
    context.stroke();
    context.setLineDash([8, 8]);
    context.strokeStyle = `rgba(172, 238, 210, ${(.3 + Math.sin(time * 5) * .08) * opacity})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(safeLane.startX, safeLane.startY);
    context.lineTo(safeLane.endX, safeLane.endY);
    context.stroke();
    context.setLineDash([]);
    context.restore();
  }

  function drawShoals(time) {
    for (let index = 0; index < shoals.length; index += 1) {
      const shoal = getShoalPosition(shoals[index], elapsed);
      const distanceToPlayer = Math.hypot(player.x - shoal.x, player.y - shoal.y);
      const nearShoal = distanceToPlayer < shoal.radius * 2.3 + player.radius;
      const safeCrossing = nearShoal && isInsideSafeLane(player, player.radius);
      const indicatorColor = safeCrossing ? "169, 227, 206" : nearShoal ? "240, 151, 117" : "246, 202, 125";
      const pulse = .9 + Math.sin(time * 2 + index) * .1;
      const glow = context.createRadialGradient(shoal.x, shoal.y, 2, shoal.x, shoal.y, shoal.radius * 2.7);
      glow.addColorStop(0, `rgba(${indicatorColor}, ${nearShoal ? .24 : .2})`);
      glow.addColorStop(.55, `rgba(${indicatorColor}, ${nearShoal ? .11 : .08})`);
      glow.addColorStop(1, `rgba(${indicatorColor}, 0)`);
      context.fillStyle = glow;
      context.beginPath();
      context.arc(shoal.x, shoal.y, shoal.radius * 2.7, 0, Math.PI * 2);
      context.fill();

      context.save();
      context.setLineDash([7, 6]);
      context.lineDashOffset = -time * 7;
      context.strokeStyle = `rgba(${indicatorColor}, ${(nearShoal ? .88 : .62) * pulse})`;
      context.lineWidth = nearShoal ? 2.2 : 1.7;
      context.beginPath();
      context.ellipse(shoal.x, shoal.y, shoal.radius * 2.05, shoal.radius * 1.45, Math.sin(time * .4 + index) * .08, 0, Math.PI * 2);
      context.stroke();
      context.restore();

      const rocks = [
        { x: -.55, y: .12, scale: .58 },
        { x: -.16, y: -.22, scale: .78 },
        { x: .28, y: .08, scale: 1 },
        { x: .62, y: -.1, scale: .54 }
      ];
      for (let rockIndex = 0; rockIndex < rocks.length; rockIndex += 1) {
        const rock = rocks[rockIndex];
        const bob = Math.sin(time * .85 + rockIndex + index) * 1.5;
        const rockX = shoal.x + rock.x * shoal.radius;
        const rockY = shoal.y + rock.y * shoal.radius + bob;
        context.fillStyle = "#342f28";
        context.strokeStyle = "rgba(255, 213, 145, .82)";
        context.lineWidth = 1.5;
        context.beginPath();
        context.ellipse(rockX, rockY, shoal.radius * .3 * rock.scale, shoal.radius * .22 * rock.scale, -.2, 0, Math.PI * 2);
        context.fill();
        context.stroke();
        context.fillStyle = "rgba(255, 229, 174, .8)";
        context.beginPath();
        context.arc(rockX - 2, rockY - 2, 1.4, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = "rgba(8, 25, 30, .84)";
      context.fillRect(shoal.x - 58, shoal.y - shoal.radius * 1.75 - 25, 116, 24);
      context.strokeStyle = `rgba(${indicatorColor}, ${nearShoal ? .9 : .64})`;
      context.lineWidth = 1;
      context.strokeRect(shoal.x - 58, shoal.y - shoal.radius * 1.75 - 25, 116, 24);
      context.fillStyle = safeCrossing ? "#c0f1df" : nearShoal ? "#ffc2ae" : "#ffe0a2";
      context.font = "bold 18px monospace";
      context.textAlign = "center";
      context.fillText(`SHOAL 0${index + 1}`, shoal.x, shoal.y - shoal.radius * 1.75 - 8);
    }
  }

  function drawNotes(time) {
    for (const note of notes) {
      if (note.collected) continue;
      const pulse = 1 + Math.sin(time * 3 + note.phase) * .14;
      const radius = note.radius * pulse;
      const glow = context.createRadialGradient(note.x, note.y, 1, note.x, note.y, 27);
      glow.addColorStop(0, `${note.color}55`);
      glow.addColorStop(1, `${note.color}00`);
      context.fillStyle = glow;
      context.beginPath();
      context.arc(note.x, note.y, 27, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = note.color;
      context.globalAlpha = .35;
      context.beginPath();
      context.arc(note.x, note.y, radius + 5, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.beginPath();
      context.arc(note.x, note.y, radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#fff8de";
      context.globalAlpha = .75;
      context.beginPath();
      context.arc(note.x - 2, note.y - 2, 2, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
  }

  function drawBoat(time) {
    const speed = Math.hypot(player.vx, player.vy);
    const bob = Math.sin(time * 2.4) * 1.8 + Math.sin(time * 8) * Math.min(speed / player.speed, 1) * .55;
    context.save();
    context.translate(player.x, player.y + bob);
    if (player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) context.globalAlpha = .4;

    const glow = context.createRadialGradient(0, 0, 2, 0, 0, 42);
    glow.addColorStop(0, `rgba(230, 186, 113, ${.12 + Math.min(speed / player.speed, 1) * .12})`);
    glow.addColorStop(1, "rgba(230, 186, 113, 0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(0, 0, 42, 0, Math.PI * 2);
    context.fill();

    context.rotate(player.heading);
    context.fillStyle = "rgba(2, 15, 19, .45)";
    context.beginPath();
    context.ellipse(0, 9, 16 + Math.min(speed / player.speed, 1) * 3, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#b98250";
    context.strokeStyle = "#f0d9a8";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, -17);
    context.quadraticCurveTo(11, -7, 10, 5);
    context.lineTo(5, 11);
    context.lineTo(-5, 11);
    context.lineTo(-10, 5);
    context.quadraticCurveTo(-11, -7, 0, -17);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = "#e6d1a5";
    context.beginPath();
    context.moveTo(-1, -13);
    context.lineTo(-1, -2);
    context.lineTo(8, -4);
    context.closePath();
    context.fill();
    context.fillStyle = "#c8a572";
    context.beginPath();
    context.moveTo(-1, -10);
    context.lineTo(-1, -3);
    context.lineTo(-7, -5);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(244, 224, 184, .82)";
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(0, -15);
    context.lineTo(0, 8);
    context.stroke();
    context.fillStyle = "#f2d89e";
    context.beginPath();
    context.arc(0, -16, 1.8, 0, Math.PI * 2);
    context.fill();

    context.restore();

    context.save();
    context.translate(player.x, player.y + bob);
    context.rotate(pointer.angle);
    context.globalAlpha = .8;
    context.strokeStyle = "#e7c179";
    context.fillStyle = "#e7c179";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, -27);
    context.lineTo(0, -42);
    context.stroke();
    context.beginPath();
    context.moveTo(0, -46);
    context.lineTo(-3, -40);
    context.lineTo(3, -40);
    context.closePath();
    context.fill();
    context.restore();

    context.strokeStyle = `rgba(224, 199, 144, ${.14 + Math.min(speed / player.speed, 1) * .18})`;
    context.lineWidth = 1;
    context.beginPath();
    context.ellipse(player.x, player.y + bob + 8, 22 + Math.sin(time * 3) * 2 + Math.min(speed / player.speed, 1) * 7, 7 + Math.min(speed / player.speed, 1) * 2, 0, 0, Math.PI * 2);
    context.stroke();
  }

  function drawParticles() {
    for (const particle of particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife) * (particle.opacity || 1);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawDestination(time) {
    if (!destination) return;
    const pulse = 8 + Math.sin(time * 5) * 1.5;
    context.save();
    context.strokeStyle = "rgba(231, 193, 121, .32)";
    context.lineWidth = 1;
    context.setLineDash([3, 8]);
    context.beginPath();
    context.moveTo(player.x, player.y);
    context.lineTo(destination.x, destination.y);
    context.stroke();
    context.setLineDash([]);

    context.strokeStyle = "rgba(241, 208, 145, .72)";
    context.beginPath();
    context.arc(destination.x, destination.y, pulse + 7, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = .9;
    context.beginPath();
    context.arc(destination.x, destination.y, pulse, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#f4d28f";
    context.beginPath();
    context.arc(destination.x, destination.y, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function draw() {
    if (!context || !canvas.width || !canvas.height) return;
    const time = elapsed + performance.now() / 1000;
    drawBackground(time);
    drawShoals(time);
    drawSafeLane(time);
    drawNotes(time);
    drawParticles();
    drawDestination(time);
    drawBoat(time);
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, .04);
    lastFrame = timestamp;
    update(delta);
    draw();
    animationId = window.requestAnimationFrame(frame);
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
    return `${minutes}:${remainder}`;
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (key === "escape" && instructionsDialog.open) {
      event.preventDefault();
      instructionsDialog.close();
      return;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === "escape" || key === "p") {
      togglePause();
      return;
    }
    if (key === "q" || key === "e") {
      if (!event.repeat) adjustPitch(key === "q" ? -2 : 2);
      return;
    }
    if (key === "z" || key === "x" || key === "n" || key === "m") {
      if (!event.repeat) {
        const mirror = key === "z" || key === "x" ? 0 : 1;
        const amount = key === "z" || key === "n" ? -2 : 2;
        adjustMirror(mirror, amount);
      }
      return;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) keys.add(key);
    if ((key === "enter" || key === " ") && state !== "running" && mainMenu.hidden) startVoyage();
  }

  function handleKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function chartCourse(event) {
    if (state !== "running" || (event.button !== undefined && event.button !== 0)) return;
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WORLD.width;
    const y = ((event.clientY - bounds.top) / bounds.height) * height;
    destination = {
      x: Math.max(32, Math.min(WORLD.width - 32, x)),
      y: Math.max(38, Math.min(height - 38, y))
    };
    showToast("Course charted");
    playTone(659.25, .16, .035, "sine");
  }

  function setTouchDirection(event, active) {
    const button = event.target.closest("[data-direction]");
    if (!button) return;
    const directions = {
      up: "arrowup",
      down: "arrowdown",
      left: "arrowleft",
      right: "arrowright"
    };
    const key = directions[button.dataset.direction];
    if (active) {
      event.preventDefault();
      keys.add(key);
      if (button.setPointerCapture && event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
    } else {
      keys.delete(key);
    }
  }

  startButton.addEventListener("click", startVoyage);
  pauseButton.addEventListener("click", togglePause);
  canvas.addEventListener("pointerdown", chartCourse);
  canvasFrame.addEventListener("wheel", (event) => {
    if (state !== "running") return;
    event.preventDefault();
    adjustPitch(event.deltaY < 0 ? 2 : -2);
  }, { passive: false });
  pitchDownButton.addEventListener("click", () => adjustPitch(-2));
  pitchUpButton.addEventListener("click", () => adjustPitch(2));
  mirrorAngleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      adjustMirror(Number(button.dataset.mirror), Number(button.dataset.mirrorAdjust));
    });
  });
  menuPlayButton.addEventListener("click", beginMenuVoyage);
  instructionsButton.addEventListener("click", () => instructionsDialog.showModal());
  instructionsCloseButton.addEventListener("click", () => instructionsDialog.close());
  instructionsPlayButton.addEventListener("click", () => instructionsDialog.close());
  soundButton.addEventListener("click", toggleSound);
  menuSoundButton.addEventListener("click", toggleSound);
  window.addEventListener("keydown", handleKeyDown, { passive: false });
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => {
    keys.clear();
    if (state === "running") togglePause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "running") togglePause();
  });
  mobileControls.addEventListener("pointerdown", (event) => setTouchDirection(event, true));
  mobileControls.addEventListener("pointerup", (event) => setTouchDirection(event, false));
  mobileControls.addEventListener("pointercancel", (event) => setTouchDirection(event, false));
  mobileControls.addEventListener("lostpointercapture", (event) => setTouchDirection(event, false));
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("beforeunload", () => {
    if (animationId) window.cancelAnimationFrame(animationId);
    if (audioContext) audioContext.close();
  });

  createStars();
  loadLevelUnlock();
  syncSoundButtons();
  updatePitchDisplay();
  updateMirrorDisplays();
  setOverlay("ready");
  resizeCanvas();
  updateAlignmentStatus(getSextantAlignment(elapsed));
  lastFrame = performance.now();
  animationId = window.requestAnimationFrame(frame);
  menuPlayButton.focus({ preventScroll: true });
})();
