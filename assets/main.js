/**
 * ladmin.fr — Client-side enhancements.
 * Kept deliberately minimal; no framework, no external dependencies.
 */

(function () {
  // --- Scroll-triggered reveal animations ---
  if (!("IntersectionObserver" in window)) {
    document.querySelectorAll(".reveal").forEach((el) => el.classList.add("in-view"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
  }

  // --- Auto-reveal cards inside grids ---
  const cardSelectors =
    ".grid .card, .grid-2 .card, .grid-3 .card, .nb-compat-card, .scenario-card, .service-item, .photo-card, .sol-card, .step-item";
  document.querySelectorAll(cardSelectors).forEach((el, i) => {
    if (!el.classList.contains("reveal")) {
      el.classList.add("reveal");
      if (i % 3 === 1) el.classList.add("reveal-delay-1");
      if (i % 3 === 2) el.classList.add("reveal-delay-2");
    }
  });

  // --- Re-observe newly tagged elements ---
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -5% 0px", threshold: 0.05 }
    );
    document.querySelectorAll(".reveal:not(.in-view)").forEach((el) => obs.observe(el));
  }

  // --- Mobile burger menu (≤ 860px) ---
  const burger = document.querySelector(".nav-burger");
  const menu = document.getElementById("nav-menu");
  const backdrop = document.querySelector(".nav-backdrop");

  if (burger && menu && backdrop) {
    const open = () => {
      menu.classList.add("open");
      backdrop.hidden = false;
      burger.setAttribute("aria-expanded", "true");
      burger.setAttribute("aria-label", burger.dataset.labelClose || "Close menu");
      document.body.style.overflow = "hidden";
    };
    const close = () => {
      menu.classList.remove("open");
      backdrop.hidden = true;
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", burger.dataset.labelOpen || "Open menu");
      document.body.style.overflow = "";
    };
    burger.addEventListener("click", () => {
      if (menu.classList.contains("open")) close();
      else open();
    });
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.classList.contains("open")) close();
    });
    // Selector includes .nav-cta because it now lives inside .nav-menu —
    // without this branch click triggers scrollIntoView('#contact') but
    // leaves panel open and body.overflow="hidden" stuck.
    menu.querySelectorAll("a, .nav-cta").forEach((el) => {
      el.addEventListener("click", () => {
        if (window.matchMedia("(max-width: 860px)").matches) close();
      });
    });
    // If viewport rotates / resizes into desktop while panel is open,
    // close it so body scroll-lock doesn't outlive the visible reason.
    const desktopMq = window.matchMedia("(min-width: 861px)");
    desktopMq.addEventListener("change", (e) => {
      if (e.matches && menu.classList.contains("open")) close();
    });
  }

  // --- Logo FX: random electron along traces + SCADA screen text rotator ---
  // Honors prefers-reduced-motion and disables on narrow viewports where
  // overlay detail collapses (LEDs <2px, screens illegible).
  const logoSvg = document.querySelector(".nav-logo .logo-fx");
  const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const compactMq = window.matchMedia("(max-width: 860px)");
  if (logoSvg && !reducedMotionMq.matches && !compactMq.matches) {
    const electron = logoSvg.querySelector(".electron");
    const traceIds = [
      "logo-trace-1", "logo-trace-2", "logo-trace-3", "logo-trace-4",
      "logo-trace-5", "logo-trace-6", "logo-trace-7", "logo-trace-8"
    ];

    const runElectron = () => {
      if (reducedMotionMq.matches || compactMq.matches) return;
      const path = document.getElementById(
        traceIds[Math.floor(Math.random() * traceIds.length)]
      );
      if (!path || !electron) return;
      const len = path.getTotalLength();
      const duration = 1200;
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min((now - start) / duration, 1);
        const p = path.getPointAtLength(t * len);
        electron.setAttribute("cx", p.x);
        electron.setAttribute("cy", p.y);
        if (t < 1) {
          requestAnimationFrame(tick);
        } else {
          electron.setAttribute("cx", -50);
          electron.setAttribute("cy", -50);
          setTimeout(runElectron, 2000 + Math.random() * 2000);
        }
      };
      requestAnimationFrame(tick);
    };
    setTimeout(runElectron, 800);

    const screens = {
      "screen-1": ["T:23.4", "T:24.1", "T:23.8", "P:1.2b", "P:1.3b", "T:23.9"],
      "screen-2": ["0xFF7A", "0x00A1", "0xC3D1", "0xFFFE", "0xA42B", "0x10F0"],
      "screen-3": ["RUN", "OK", "ACK", "PING", "OK", "SYNC"],
    };
    Object.keys(screens).forEach((cls, i) => {
      const el = logoSvg.querySelector("." + cls);
      if (!el) return;
      let idx = 0;
      const cycle = () => {
        if (reducedMotionMq.matches || compactMq.matches) return;
        idx = (idx + 1) % screens[cls].length;
        el.textContent = screens[cls][idx];
        setTimeout(cycle, 2000 + Math.random() * 1000);
      };
      setTimeout(cycle, 1500 + i * 600);
    });
  }

  // --- Language switcher: preserve hash anchor when changing language ---
  document.querySelectorAll("[data-lang-switcher] a").forEach((a) => {
    a.addEventListener("click", (e) => {
      const hash = window.location.hash;
      if (hash) {
        e.preventDefault();
        window.location.href = a.href + hash;
      }
    });
  });

  // --- Contact form: field validation + honeypot + 3s timestamp guard ---
  // FormSubmit filters _honey server-side; _website + timestamp are our second
  // layer for bots that fill any visible field or submit faster than a human.
  // Field-level validation runs FIRST in the same submit-handler so an empty
  // submit shows inline errors instead of falling through to the honeypot
  // "blocked" message.
  const form = document.getElementById("contactForm");
  if (form) {
    const submittedAt = form.querySelector('[name="_submitted_at"]');
    const honeypot = form.querySelector('[name="_website"]');
    const errorBox = document.getElementById("contactFormError");
    const startTs = Date.now();
    if (submittedAt) submittedAt.value = String(startTs);

    // errorBox is always-rendered with empty textContent (no hidden toggle):
    // some screen-readers don't announce updates inside an element that was
    // hidden at DOM-load. Same pattern as new .field-error spans.
    const showError = (msg) => { if (errorBox) errorBox.textContent = msg; };
    const blockedMsg = (errorBox && errorBox.dataset.msgBlocked) || "";

    const validateField = (input, errorEl) => {
      const requiredMsg = errorEl.dataset.msgRequired;
      const emailMsg = errorEl.dataset.msgEmail;
      const consentMsg = errorEl.dataset.msgConsent;

      if (input.type === "checkbox" && input.required && !input.checked) {
        errorEl.textContent = consentMsg || requiredMsg || "";
        input.setAttribute("aria-invalid", "true");
        return false;
      }
      if (input.type !== "checkbox" && input.required && input.value.trim() === "") {
        errorEl.textContent = requiredMsg || "";
        input.setAttribute("aria-invalid", "true");
        return false;
      }
      if (input.type === "email" && input.value && !input.checkValidity()) {
        errorEl.textContent = emailMsg || "";
        input.setAttribute("aria-invalid", "true");
        return false;
      }
      errorEl.textContent = "";
      input.removeAttribute("aria-invalid");
      return true;
    };

    form.addEventListener("submit", (e) => {
      // Field validation FIRST. RGPD checkbox is included because it carries
      // aria-describedby="cf-consent-error" — the selector picks it up.
      let valid = true;
      form.querySelectorAll("[aria-describedby]").forEach((input) => {
        const errId = input.getAttribute("aria-describedby");
        const errEl = document.getElementById(errId);
        if (errEl && !validateField(input, errEl)) valid = false;
      });
      if (!valid) {
        e.preventDefault();
        return;
      }

      // Bot guards.
      if (honeypot && honeypot.value !== "") {
        e.preventDefault();
        showError(blockedMsg);
        return;
      }
      const elapsed = Date.now() - startTs;
      if (elapsed < 3000) {
        e.preventDefault();
        showError(blockedMsg);
      }
    });
  }

  // ============================================================
  // Phase 1 — Industrial Cockpit foundation behaviours
  // ============================================================

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");

  // --- Theme toggle (light / dark) with View Transitions when supported ---
  // Pre-paint <script> in head.njk has already applied the persisted choice
  // from localStorage; here we only handle user-initiated toggles.
  const themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    const currentTheme = () => {
      const explicit = root.getAttribute("data-theme");
      if (explicit === "light" || explicit === "dark") return explicit;
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    };
    const applyTheme = (next) => {
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (_) {}
    };

    themeBtn.addEventListener("click", (event) => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      // Origin point for the View Transition radial reveal.
      const rect = themeBtn.getBoundingClientRect();
      root.style.setProperty(
        "--toggle-x",
        ((rect.left + rect.width / 2) / window.innerWidth) * 100 + "%"
      );
      root.style.setProperty(
        "--toggle-y",
        ((rect.top + rect.height / 2) / window.innerHeight) * 100 + "%"
      );
      if (
        document.startViewTransition &&
        !reducedMotion.matches
      ) {
        document.startViewTransition(() => applyTheme(next));
      } else {
        applyTheme(next);
      }
    });
  }

  // --- Cursor tracking for bg-fx halo + aurora ---
  // Updates CSS custom properties on the relevant background layers.
  // rAF-throttled to one update per frame; bails on touch / no fine pointer.
  const halo = document.querySelector(".bg-fx-halo");
  const aurora = document.querySelector(".bg-fx-aurora");
  if ((halo || aurora) && finePointer.matches && !reducedMotion.matches) {
    let pending = false;
    let lastX = 50;
    let lastY = 30;
    const onMove = (event) => {
      lastX = (event.clientX / window.innerWidth) * 100;
      lastY = (event.clientY / window.innerHeight) * 100;
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        if (halo) {
          halo.style.setProperty("--mx", lastX);
          halo.style.setProperty("--my", lastY);
        }
        if (aurora) {
          aurora.style.setProperty("--aurora-x", lastX + "%");
          aurora.style.setProperty("--aurora-y", lastY + "%");
        }
        pending = false;
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    // Pause when tab is hidden — battery / CPU friendliness.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") {
        window.removeEventListener("pointermove", onMove);
      } else {
        window.addEventListener("pointermove", onMove, { passive: true });
      }
    });
  }

  // --- Cursor-light hover overlay on opt-in elements (.has-cursor-light) ---
  // CSS draws the gradient; JS only sets the --mx / --my percentages on
  // pointermove inside each element. No inertia (no library); plain follow.
  if (finePointer.matches && !reducedMotion.matches) {
    document.querySelectorAll(".has-cursor-light").forEach((el) => {
      el.addEventListener("pointermove", (event) => {
        const rect = el.getBoundingClientRect();
        el.style.setProperty(
          "--mx",
          ((event.clientX - rect.left) / rect.width) * 100
        );
        el.style.setProperty(
          "--my",
          ((event.clientY - rect.top) / rect.height) * 100
        );
      });
    });
  }

  // --- Split-text helper (data-split attribute) ---
  // Wraps each word in <span class="word" style="--i: N"> so CSS can stagger
  // the entrance animation. Skips already-processed nodes (idempotent).
  document.querySelectorAll("[data-split]").forEach((el) => {
    if (el.dataset.splitDone === "1") return;
    const text = el.textContent.trim();
    if (!text) return;
    el.textContent = "";
    text.split(/\s+/).forEach((word, i) => {
      const span = document.createElement("span");
      span.className = "word";
      span.style.setProperty("--i", i);
      span.textContent = word;
      el.appendChild(span);
      el.appendChild(document.createTextNode(" "));
    });
    el.dataset.splitDone = "1";
  });

  // --- Reveal-v2 fallback IntersectionObserver ---
  // CSS uses animation-timeline: view() where supported; this branch is the
  // graceful fallback for browsers that don't support scroll-driven anims.
  // Detect via @supports-style runtime check.
  const supportsViewTimeline =
    CSS &&
    CSS.supports &&
    CSS.supports("animation-timeline: view()");
  if (!supportsViewTimeline && "IntersectionObserver" in window) {
    const v2 = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            v2.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
    );
    document
      .querySelectorAll(".reveal-v2, [data-split]")
      .forEach((el) => v2.observe(el));
  }

  // ============================================================
  // Phase 2.1 — Hero cockpit widget
  // ============================================================

  // --- Magnetic CTA buttons ---
  // On pointermove within radius of element center, ease the button towards
  // cursor by MAGNET_PULL fraction. CSS spring eases the visual transition.
  // Skips coarse-pointer / reduced-motion environments entirely.
  if (finePointer.matches && !reducedMotion.matches) {
    const MAGNET_RADIUS = 90;
    const MAGNET_PULL = 0.32;
    document.querySelectorAll(".magnetic").forEach((btn) => {
      const setMagnet = (dx, dy) => {
        btn.style.setProperty("--magnet-x", dx.toFixed(1));
        btn.style.setProperty("--magnet-y", dy.toFixed(1));
      };
      btn.addEventListener("pointermove", (event) => {
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        const dist = Math.hypot(dx, dy);
        const reach = MAGNET_RADIUS + Math.max(rect.width, rect.height) / 2;
        if (dist < reach) {
          setMagnet(dx * MAGNET_PULL, dy * MAGNET_PULL);
        }
      });
      btn.addEventListener("pointerleave", () => setMagnet(0, 0));
      btn.addEventListener("blur", () => setMagnet(0, 0));
    });
  }

  // --- Cockpit live-jitter loop ---
  // For each .kpi[data-kpi-base], every (period ± 30%) seconds the displayed
  // number drifts by ±drift around the baseline, with subtle scale tick on
  // each update. Pauses when the cockpit is off-screen, when the tab is
  // hidden, and entirely under prefers-reduced-motion.
  const cockpitPanel = document.querySelector(".cockpit-panel");
  if (cockpitPanel && !reducedMotion.matches) {
    const tiles = Array.from(cockpitPanel.querySelectorAll(".kpi[data-kpi-base]"));
    let inViewport = true;
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => { inViewport = entries[0].isIntersecting; },
        { rootMargin: "0px 0px -5% 0px" }
      );
      io.observe(cockpitPanel);
    }

    const driftValue = (base, drift) => {
      // Composite "X/Y" — only X drifts within [0, Y]
      if (base.includes("/")) {
        const parts = base.split("/").map((s) => parseInt(s, 10));
        if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) return base;
        const [num, den] = parts;
        const next = Math.max(
          Math.max(0, num - 5),
          Math.min(den, num + Math.round((Math.random() - 0.5) * drift * 2))
        );
        return next + "/" + den;
      }
      const baseNum = parseFloat(base);
      if (Number.isNaN(baseNum)) return base;
      const decimals = (base.split(".")[1] || "").length;
      const next = baseNum + (Math.random() - 0.5) * drift * 2;
      return next.toFixed(decimals);
    };

    tiles.forEach((tile) => {
      const numEl = tile.querySelector(".kpi-num");
      if (!numEl) return;
      const base = tile.dataset.kpiBase;
      const drift = parseFloat(tile.dataset.kpiDrift) || 0;
      const period = (parseFloat(tile.dataset.kpiPeriod) || 30) * 1000;
      if (drift === 0) return;
      const tick = () => {
        if (!inViewport || document.visibilityState !== "visible") {
          return setTimeout(tick, period);
        }
        numEl.textContent = driftValue(base, drift);
        numEl.classList.add("kpi-num-tick");
        setTimeout(() => numEl.classList.remove("kpi-num-tick"), 220);
        // Random ±30% jitter around period to avoid synchronized refresh.
        setTimeout(tick, period * (0.85 + Math.random() * 0.3));
      };
      // Stagger initial fire so all 8 tiles don't update on the same frame.
      setTimeout(tick, Math.random() * Math.min(period, 4000));
    });
  }
})();
