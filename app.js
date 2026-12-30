/* ==========================================================================
   陈祥 & 龙柏因 · 婚礼请柬交互逻辑 (WeChat Mobile H5 Optimized)
   ========================================================================== */

(function () {
  "use strict";

  const WEDDING_INFO = {
    groom: "陈祥",
    bride: "龙柏因",
    dateISO: "2027-01-16T12:00:00+08:00",
    dateDisplay: "2027年1月16日（农历腊月初九）",
    venueFull: "宁夏银川市金凤区亲水宴会中心 三楼樱花蜜意厅",
  };

  const INITIAL_WISHES = [
    { name: "挚友 浩然", text: "祝陈祥 & 龙柏因新婚快乐，百年好合，永结同心！" },
    { name: "闺蜜 小雅", text: "凤冠霞帔太惊艳啦！愿柏因永远被宠成公主 ✨" },
    { name: "表哥 一家", text: "良辰吉日喜结良缘，腊月初九银川樱花蜜意厅不见不散！" },
    { name: "同学 子轩", text: "郎才女貌天作之合，祝往后余生三餐四季皆浪漫 ❤️" },
    { name: "同事 林姐", text: "恭喜二位迈入人生新篇章，白头偕老，早生贵子！" },
    { name: "好友 嘉宁", text: "从红妆到白纱，每一帧都好幸福，新婚大喜！" },
  ];

  const STORAGE_WISHES_KEY = "cx_lby_wedding_wishes_v3";
  const STORAGE_RSVP_KEY = "cx_lby_wedding_rsvp_v2";

  // Elements
  const envelopeOverlay = document.getElementById("envelope-overlay");
  const openInviteBtn = document.getElementById("open-invite-btn");
  const bottomDock = document.getElementById("bottom-dock");
  const bgmAudio = document.getElementById("bgm-audio");
  const toggleMusicBtn = document.getElementById("toggle-music-btn");
  const toggleDanmakuBtn = document.getElementById("toggle-danmaku-btn");
  const danmakuStage = document.getElementById("danmaku-stage");
  const danmakuStatusText = document.getElementById("danmaku-status-text");
  const danmakuDot = document.getElementById("danmaku-dot");
  const toastEl = document.getElementById("toast");

  let isMusicPlaying = false;
  let isDanmakuOn = true;
  let danmakuTimer = null;
  let danmakuCursor = 0;
  let wishes = loadWishes();

  /* ------------------------------------------------------------------------
     1. Toast Helper & Clipboard Copy
     ------------------------------------------------------------------------ */
  let toastTimeout = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-shown");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.classList.remove("is-shown");
    }, 2400);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch (_) {
      showToast("请长按手动复制：" + text);
    }
    document.body.removeChild(ta);
  }

  /* ------------------------------------------------------------------------
     2. WeChat & Mobile Audio Controller
     ------------------------------------------------------------------------ */
  function updateMusicUI(playing) {
    isMusicPlaying = playing;
    if (playing) {
      toggleMusicBtn.classList.add("is-playing");
      toggleMusicBtn.classList.remove("is-paused");
    } else {
      toggleMusicBtn.classList.remove("is-playing");
      toggleMusicBtn.classList.add("is-paused");
    }
  }

  function tryPlayMusic() {
    if (!bgmAudio) return;
    bgmAudio.volume = 0.95;
    const p = bgmAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => updateMusicUI(true)).catch(() => updateMusicUI(false));
    } else {
      updateMusicUI(!bgmAudio.paused);
    }
  }

  // WeChat built-in browser bridge auto-ready hook
  document.addEventListener(
    "WeixinJSBridgeReady",
    function () {
      if (bgmAudio) {
        bgmAudio.load();
      }
    },
    false
  );

  toggleMusicBtn.addEventListener("click", function () {
    if (!bgmAudio) return;
    if (bgmAudio.paused) {
      tryPlayMusic();
    } else {
      bgmAudio.pause();
      updateMusicUI(false);
    }
  });

  /* ------------------------------------------------------------------------
     3. Ceremonial Double-Door Envelope Opening
     ------------------------------------------------------------------------ */
  function openEnvelope() {
    if (envelopeOverlay.classList.contains("is-open")) return;
    envelopeOverlay.classList.add("is-open");
    envelopeOverlay.classList.add("envelope-Overlay-hidden");
    document.body.classList.remove("locked");

    tryPlayMusic();

    setTimeout(() => {
      bottomDock.classList.add("is-visible");
      startDanmakuLoop();
    }, 650);
  }

  openInviteBtn.addEventListener("click", openEnvelope);

  /* ------------------------------------------------------------------------
     4. Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ------------------------------------------------------------------------
     5. Live Wedding Countdown (2027-01-16 12:00 UTC+8)
     ------------------------------------------------------------------------ */
  const targetTime = new Date(WEDDING_INFO.dateISO).getTime();
  const cdDays = document.getElementById("cd-days");
  const cdHours = document.getElementById("cd-hours");
  const cdMins = document.getElementById("cd-mins");
  const cdSecs = document.getElementById("cd-secs");
  const cdTitle = document.getElementById("countdown-title");

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function tickCountdown() {
    const now = Date.now();
    let diff = targetTime - now;
    if (diff < 0) {
      cdTitle.textContent = "礼成圆满 · 我们已携手走过";
      diff = Math.abs(diff);
    }
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    cdDays.textContent = String(days);
    cdHours.textContent = pad2(hours);
    cdMins.textContent = pad2(mins);
    cdSecs.textContent = pad2(secs);
  }
  tickCountdown();
  setInterval(tickCountdown, 1000);

  /* ------------------------------------------------------------------------
     6. Blessing Danmaku & Blessing Wall
     ------------------------------------------------------------------------ */
  function loadWishes() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_WISHES_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) {
        return saved;
      }
    } catch (_) {}
    return INITIAL_WISHES.slice();
  }

  function saveWishes() {
    try {
      localStorage.setItem(STORAGE_WISHES_KEY, JSON.stringify(wishes.slice(0, 50)));
    } catch (_) {}
  }

  function renderBlessingList() {
    const listEl = document.getElementById("blessing-list");
    if (!listEl) return;
    listEl.innerHTML = "";
    wishes.forEach((item) => {
      const card = document.createElement("div");
      card.className = "blessing-item";
      const head = document.createElement("div");
      head.className = "blessing-item-head";
      const nameSpan = document.createElement("span");
      nameSpan.textContent = item.name;
      const tagSpan = document.createElement("span");
      tagSpan.textContent = "囍 祝福";
      head.appendChild(nameSpan);
      head.appendChild(tagSpan);

      const body = document.createElement("div");
      body.className = "blessing-item-body";
      body.textContent = item.text;

      card.appendChild(head);
      card.appendChild(body);
      listEl.appendChild(card);
    });
  }
  renderBlessingList();

  let lastTrack = -1;
  function spawnDanmaku(item, isVip) {
    if (!isDanmakuOn || !danmakuStage) return;
    const pill = document.createElement("div");
    pill.className = "danmaku-item" + (isVip ? " danmaku-item--vip" : "");
    pill.textContent = item.name + "：" + item.text;

    let track = Math.floor(Math.random() * 3);
    if (track === lastTrack) track = (track + 1) % 3;
    lastTrack = track;

    pill.style.top = 6 + track * 36 + "px";
    const dur = isVip ? 10.5 : 9.2 + Math.random() * 2.6;
    pill.style.animationDuration = dur.toFixed(1) + "s";

    danmakuStage.appendChild(pill);
    pill.addEventListener("animationend", () => {
      pill.remove();
    });
  }

  function startDanmakuLoop() {
    if (danmakuTimer) return;
    spawnDanmaku(wishes[0], false);
    danmakuCursor = 1;
    danmakuTimer = setInterval(() => {
      if (!isDanmakuOn || document.hidden || wishes.length === 0) return;
      const w = wishes[danmakuCursor % wishes.length];
      danmakuCursor++;
      spawnDanmaku(w, false);
    }, 2700);
  }

  toggleDanmakuBtn.addEventListener("click", function () {
    isDanmakuOn = !isDanmakuOn;
    if (isDanmakuOn) {
      danmakuStage.classList.remove("is-hidden");
      toggleDanmakuBtn.classList.remove("is-off");
      danmakuStatusText.textContent = "弹幕 开启";
      danmakuDot.style.background = "#e8c78a";
    } else {
      danmakuStage.classList.add("is-hidden");
      toggleDanmakuBtn.classList.add("is-off");
      danmakuStatusText.textContent = "弹幕 关闭";
      danmakuDot.style.background = "#888";
    }
  });

  // Quick wish chips
  const wishContentInput = document.getElementById("wish-content");
  const wishSenderInput = document.getElementById("wish-sender");
  document.querySelectorAll(".wish-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      wishContentInput.value = chip.getAttribute("data-wish") || "";
      wishContentInput.focus();
    });
  });

  document.getElementById("blessing-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const sender = wishSenderInput.value.trim();
    const content = wishContentInput.value.trim();
    if (!sender || !content) return;

    const newWish = { name: sender, text: content };
    wishes.unshift(newWish);
    saveWishes();
    renderBlessingList();

    if (!isDanmakuOn) {
      toggleDanmakuBtn.click();
    }
    spawnDanmaku(newWish, true);
    wishContentInput.value = "";
    showToast("祝福已化作金色弹幕送达 ✨");
  });

  /* ------------------------------------------------------------------------
     7. Guest RSVP Form & WeChat One-Tap Shareable Receipt
     ------------------------------------------------------------------------ */
  const rsvpForm = document.getElementById("rsvp-form");
  const rsvpReceipt = document.getElementById("rsvp-receipt");
  const receiptDetailText = document.getElementById("receipt-detail-text");
  const copyRsvpWechatBtn = document.getElementById("copy-rsvp-wechat-btn");
  let latestRsvpCopyStr = "";

  function showRsvpReceipt(data) {
    const remarkPart = data.remark ? "｜备注：" + data.remark : "";
    receiptDetailText.textContent =
      "尊敬的 " +
      data.name +
      "（" +
      data.attendance +
      " · " +
      data.count +
      "）" +
      remarkPart +
      "。席设：宁夏银川市金凤区亲水宴会中心·三楼樱花蜜意厅，恭候莅临！";

    latestRsvpCopyStr =
      "【婚礼赴宴回执】陈祥 & 龙柏因新婚快乐！\n" +
      "宾客姓名：" + data.name + "\n" +
      "出席状态：" + data.attendance + "（" + data.count + "）\n" +
      (data.phone ? "联系电话：" + data.phone + "\n" : "") +
      (data.remark ? "温馨备注：" + data.remark + "\n" : "") +
      "婚宴时间：2027年1月16日 11:30迎宾 / 12:00典礼\n" +
      "婚宴地点：银川市金凤区亲水宴会中心 三楼樱花蜜意厅";

    rsvpReceipt.classList.add("is-shown");
  }

  // Restore saved RSVP if present
  try {
    const savedRsvp = JSON.parse(localStorage.getItem(STORAGE_RSVP_KEY) || "null");
    if (savedRsvp && savedRsvp.name) {
      document.getElementById("rsvp-name").value = savedRsvp.name;
      document.getElementById("rsvp-count").value = savedRsvp.count || "2人";
      document.getElementById("rsvp-phone").value = savedRsvp.phone || "";
      document.getElementById("rsvp-remark").value = savedRsvp.remark || "";
      showRsvpReceipt(savedRsvp);
    }
  } catch (_) {}

  rsvpForm.addEventListener("submit", function (e) {
    e.preventDefault();
    const name = document.getElementById("rsvp-name").value.trim();
    if (!name) return;
    const attendanceEl = rsvpForm.querySelector('input[name="attendance"]:checked');
    const attendance = attendanceEl ? attendanceEl.value : "欣然赴宴";
    const count = document.getElementById("rsvp-count").value;
    const phone = document.getElementById("rsvp-phone").value.trim();
    const remark = document.getElementById("rsvp-remark").value.trim();

    const data = { name, attendance, count, phone, remark };
    try {
      localStorage.setItem(STORAGE_RSVP_KEY, JSON.stringify(data));
    } catch (_) {}

    showRsvpReceipt(data);
    showToast("赴宴回执已生成，可一键复制发给新人微信 💌");
  });

  copyRsvpWechatBtn.addEventListener("click", function () {
    if (!latestRsvpCopyStr) return;
    copyText(latestRsvpCopyStr, "回执已复制，去微信粘贴发给新人即可！");
  });

  /* ------------------------------------------------------------------------
     8. Map Navigation Bottom Sheet & Dock Shortcuts
     ------------------------------------------------------------------------ */
  const mapSheetBackdrop = document.getElementById("map-sheet-backdrop");
  function openMapSheet() {
    mapSheetBackdrop.classList.add("is-open");
  }
  function closeMapSheet() {
    mapSheetBackdrop.classList.remove("is-open");
  }

  document.getElementById("open-map-btn").addEventListener("click", openMapSheet);
  document.getElementById("map-card-preview").addEventListener("click", openMapSheet);
  document.getElementById("dock-map-btn").addEventListener("click", openMapSheet);
  document.getElementById("sheet-close-btn").addEventListener("click", closeMapSheet);
  mapSheetBackdrop.addEventListener("click", function (e) {
    if (e.target === mapSheetBackdrop) closeMapSheet();
  });

  document.getElementById("copy-address-btn").addEventListener("click", function () {
    copyText(WEDDING_INFO.venueFull, "已复制婚宴地址：亲水宴会中心 三楼樱花蜜意厅");
  });
  document.getElementById("sheet-copy-btn").addEventListener("click", function () {
    copyText(WEDDING_INFO.venueFull, "已复制婚宴地址：亲水宴会中心 三楼樱花蜜意厅");
    closeMapSheet();
  });

  document.getElementById("dock-rsvp-btn").addEventListener("click", function () {
    document.getElementById("rsvp-section").scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("dock-wish-btn").addEventListener("click", function () {
    document.getElementById("blessing-section").scrollIntoView({ behavior: "smooth" });
  });

  /* ------------------------------------------------------------------------
     9. Full-Screen Photo Lightbox with Touch Swipe
     ------------------------------------------------------------------------ */
  const galleryTriggers = Array.from(document.querySelectorAll(".zoom-trigger"));
  const gallerySources = galleryTriggers.map((img) => img.getAttribute("src"));
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCounter = document.getElementById("lightbox-counter");
  let currentGalleryIdx = 0;

  function showGalleryPhoto(idx) {
    currentGalleryIdx = (idx + gallerySources.length) % gallerySources.length;
    lightboxImg.src = gallerySources[currentGalleryIdx];
    lightboxCounter.textContent = currentGalleryIdx + 1 + " / " + gallerySources.length;
  }

  galleryTriggers.forEach((img, idx) => {
    img.addEventListener("click", () => {
      showGalleryPhoto(idx);
      lightbox.classList.add("is-open");
    });
  });

  document.getElementById("lightbox-prev-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    showGalleryPhoto(currentGalleryIdx - 1);
  });
  document.getElementById("lightbox-next-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    showGalleryPhoto(currentGalleryIdx + 1);
  });
  document.getElementById("lightbox-close-btn").addEventListener("click", () => {
    lightbox.classList.remove("is-open");
  });
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) lightbox.classList.remove("is-open");
  });

  let touchStartX = 0;
  lightbox.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
    },
    { passive: true }
  );
  lightbox.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(dx) > 42) {
        showGalleryPhoto(dx > 0 ? currentGalleryIdx - 1 : currentGalleryIdx + 1);
      }
    },
    { passive: true }
  );

  /* ------------------------------------------------------------------------
     10. Subtle Ambient Golden Shimmer & Soft Petals Canvas
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById("ambient-canvas");
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    let cw = 0;
    let ch = 0;
    const particles = [];
    const COUNT = 22;

    function resizeCanvas() {
      cw = canvas.clientWidth || 390;
      ch = canvas.clientHeight || 800;
      canvas.width = cw;
      canvas.height = ch;
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 1.6 + Math.random() * 2.6,
        vy: 0.28 + Math.random() * 0.45,
        vx: -0.18 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        isPetal: i % 3 === 0,
      });
    }

    function drawParticles() {
      ctx.clearRect(0, 0, cw, ch);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += 0.02;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.phase) * 0.25;
        if (p.y > ch + 10) {
          p.y = -10;
          p.x = Math.random() * cw;
        }
        if (p.x < -10) p.x = cw + 10;
        if (p.x > cw + 10) p.x = -10;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(p.phase) * 0.6);
        const alpha = 0.25 + 0.25 * Math.sin(p.phase);
        if (p.isPetal) {
          ctx.fillStyle = "rgba(218, 172, 118, " + alpha.toFixed(2) + ")";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.5, p.r * 0.85, 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(244, 224, 182, " + (alpha + 0.12).toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      requestAnimationFrame(drawParticles);
    }
    requestAnimationFrame(drawParticles);
  }
})();
