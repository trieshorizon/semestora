/* =========================================================
   SEMESTORA
   Private academic workspace — vanilla JavaScript
   All academic data stays in this browser.
========================================================= */
(() => {
  "use strict";

  const STORAGE_KEY = "semestora_workspace_v3";
  const PREFS_KEY = "semestora_preferences_v3";
  const MAX_EXAMS = 15;
  const MAX_COURSES = 40;
  const MAX_SCENARIOS = 20;
  const $ = (id) => document.getElementById(id);

  const PRESETS = {
    four: [
      { label: "A+", value: 4.0 },
      { label: "A", value: 3.75 },
      { label: "A-", value: 3.5 },
      { label: "B+", value: 3.25 },
      { label: "B", value: 3.0 },
      { label: "B-", value: 2.75 },
      { label: "C+", value: 2.5 },
      { label: "C", value: 2.25 },
      { label: "D", value: 2.0 },
      { label: "F", value: 0.0 },
    ],
    five: [
      { label: "A+", value: 5.0 },
      { label: "A", value: 4.5 },
      { label: "A-", value: 4.0 },
      { label: "B+", value: 3.5 },
      { label: "B", value: 3.0 },
      { label: "C", value: 2.0 },
      { label: "D", value: 1.0 },
      { label: "F", value: 0.0 },
    ],
  };

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const fmt = (value, digits = 2) =>
    Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : "—";
  const finite = (value) =>
    value !== "" &&
    value !== null &&
    value !== undefined &&
    Number.isFinite(Number(value));
  const uid = () =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const escapeHTML = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const localDateKey = (date = new Date()) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  function message(id, text, isError = false) {
    const node = $(id);
    if (!node) return;
    node.textContent = text;
    node.classList.toggle("error", isError);
  }

  function normaliseScale(scale) {
    if (!Array.isArray(scale)) return [];
    return scale
      .filter(
        (g) =>
          g &&
          String(g.label ?? "").trim() &&
          finite(g.value) &&
          Number(g.value) >= 0 &&
          Number(g.value) <= 10,
      )
      .map((g) => ({
        label: String(g.label).trim().slice(0, 8),
        value: Number(g.value),
      }));
  }

  function validLocalDateTime(date, time) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(String(date)) ||
      !/^\d{2}:\d{2}$/.test(String(time))
    )
      return false;
    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
    return (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month - 1 &&
      parsed.getDate() === day &&
      parsed.getHours() === hour &&
      parsed.getMinutes() === minute
    );
  }

  function cleanHistory(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (r) =>
          r && finite(r.sgpa) && finite(r.credits) && Number(r.credits) > 0,
      )
      .map((r) => ({
        id: String(r.id || uid()),
        name: String(r.name || "Untitled semester").slice(0, 60),
        date: String(r.date || new Date().toISOString()),
        courses: Array.isArray(r.courses)
          ? r.courses
              .filter((c) => c && finite(c.credits) && finite(c.gradePoint))
              .map((c) => ({
                name: String(c.name || "Course").slice(0, 70),
                credits: Number(c.credits),
                grade: String(c.grade || ""),
                gradePoint: Number(c.gradePoint),
                qualityPoints: Number(
                  c.qualityPoints ?? Number(c.credits) * Number(c.gradePoint),
                ),
              }))
          : [],
        credits: Number(r.credits),
        qualityPoints: Number(r.qualityPoints) || 0,
        sgpa: Number(r.sgpa),
        cgpa: finite(r.cgpa) ? Number(r.cgpa) : null,
        cumulativeCredits: finite(r.cumulativeCredits)
          ? Number(r.cumulativeCredits)
          : null,
        scaleMax: finite(r.scaleMax) ? Number(r.scaleMax) : 4,
      }));
  }

  function cleanExams(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (e) =>
          e &&
          typeof e.name === "string" &&
          e.name.trim() &&
          validLocalDateTime(e.date, e.time),
      )
      .slice(0, MAX_EXAMS)
      .map((e) => ({
        id: String(e.id || uid()),
        name: String(e.name).trim().slice(0, 70),
        date: String(e.date),
        time: String(e.time),
        location: String(e.location || "").slice(0, 70),
        notes: String(e.notes || "").slice(0, 180),
        createdAt: String(e.createdAt || new Date().toISOString()),
      }));
  }

  function cleanScenarios(list) {
    if (!Array.isArray(list)) return [];
    return list
      .slice(0, MAX_SCENARIOS)
      .filter((s) => s && typeof s === "object" && Array.isArray(s.courses))
      .map((s) => ({
        id: String(s.id || uid()),
        name: String(s.name || "Untitled scenario").slice(0, 50),
        createdAt: String(s.createdAt || new Date().toISOString()),
        courses: s.courses
          .filter((c) => c && finite(c.credits) && Number(c.credits) > 0)
          .map((c) => ({
            name: String(c.name || "Course").slice(0, 70),
            credits: Number(c.credits),
            grade: String(c.grade || ""),
            gradePoint: Number(c.gradePoint) || 0,
          })),
      }));
  }

  function loadWorkspace() {
    try {
      const currentStored = localStorage.getItem(STORAGE_KEY);
      if (!currentStored) {
        // Migrate semester records saved by earlier Semestora versions.
        const legacyStored = localStorage.getItem("semestora_data_v1");
        if (legacyStored) {
          const legacy = JSON.parse(legacyStored);
          if (legacy && typeof legacy === "object") {
            const legacyScale = normaliseScale(legacy.gradeScale);
            return {
              history: cleanHistory(legacy.history),
              exams: [],
              scenarios: [],
              gradeScale: legacyScale,
              currentPreset:
                legacyScale.length >= 2
                  ? "custom"
                  : legacy.currentPreset === "five"
                    ? "five"
                    : "four",
              focus: {
                goal: 120,
                today: 0,
                date: localDateKey(),
                totalSeconds: 0,
                streakDays: [],
              },
            };
          }
        }
      }
      const raw = JSON.parse(currentStored || "{}");
      const focus = raw.focus && typeof raw.focus === "object" ? raw.focus : {};
      const today = localDateKey();
      return {
        history: cleanHistory(raw.history),
        exams: cleanExams(raw.exams),
        scenarios: cleanScenarios(raw.scenarios),
        gradeScale: normaliseScale(raw.gradeScale),
        currentPreset: String(raw.currentPreset || "four"),
        focus: {
          goal: Math.min(600, Math.max(10, Number(focus.goal) || 120)),
          today:
            focus.date === today
              ? Math.max(0, Number(focus.todaySeconds) || 0)
              : 0,
          date: today,
          totalSeconds: Math.max(0, Number(focus.totalSeconds) || 0),
          streakDays: Array.isArray(focus.streakDays)
            ? focus.streakDays
                .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)))
                .slice(-366)
            : [],
        },
      };
    } catch (error) {
      return {
        history: [],
        exams: [],
        scenarios: [],
        gradeScale: [],
        currentPreset: "four",
        focus: {
          goal: 120,
          today: 0,
          date: localDateKey(),
          totalSeconds: 0,
          streakDays: [],
        },
      };
    }
  }

  let data = loadWorkspace();
  let gradeScale =
    data.gradeScale.length >= 2 ? data.gradeScale : clone(PRESETS.four);
  let currentPreset = PRESETS[data.currentPreset]
    ? data.currentPreset
    : "custom";
  let focus = {
    duration: 25 * 60,
    remaining: 25 * 60,
    active: false,
    endAt: 0,
    previousRemaining: 25 * 60,
    lastTickAt: 0,
  };
  let geoCoordinates = null;
  let solarModeActive = false;
  let waterFrame = 0;
  let pointerRipples = [];

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          history: data.history,
          exams: data.exams,
          scenarios: data.scenarios,
          gradeScale,
          currentPreset,
          focus: {
            goal: data.focus.goal,
            date: data.focus.date,
            todaySeconds: data.focus.today,
            totalSeconds: data.focus.totalSeconds,
            streakDays: data.focus.streakDays,
          },
        }),
      );
      return true;
    } catch (error) {
      console.warn("Semestora could not save local data.", error);
      return false;
    }
  }

  function maxGradePoint() {
    return Math.max(0, ...gradeScale.map((g) => Number(g.value) || 0));
  }

  // -------------------------------------------------------
  // Navigation
  // -------------------------------------------------------
  const viewTitles = {
    home: [
      "Make progress feel effortless.",
      "One calm place to understand your grades, prepare for what’s next, and keep moving forward.",
    ],
    calculator: [
      "Every credit counts.",
      "Build a semester from your courses, credits and grade points.",
    ],
    lab: [
      "Explore the possibilities.",
      "Build grade scenarios before results arrive. See how each course changes the outcome.",
    ],
    planner: [
      "Give your goal a route.",
      "Work backwards from the CGPA you want to reach.",
    ],
    exams: [
      "Time is yours.",
      "Keep up to 15 exams in view. Edit your schedule as it changes.",
    ],
    insights: [
      "See your trajectory.",
      "Turn saved semesters into a clearer view of your progress.",
    ],
  };

  function go(view) {
    if (!viewTitles[view]) return;
    document
      .querySelectorAll(".nav-link")
      .forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    document
      .querySelectorAll(".view")
      .forEach((section) => section.classList.remove("active"));
    const section = $(`${view}View`);
    if (section) section.classList.add("active");
    const heading = document.querySelector(`#${view}View h1`);
    // Keep each section's authored title; the home heading is intentionally editorial.
    if (view === "home") {
      const homeHeading = $("homeHeading");
      if (homeHeading)
        homeHeading.innerHTML = "Make progress<br><em>feel effortless.</em>";
    }
    if (view === "history") renderHistory();
    if (view === "insights") renderInsights();
    if (view === "exams") renderExams();
    if (view === "planner") calculatePlans();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document
    .querySelectorAll("[data-view]")
    .forEach((button) =>
      button.addEventListener("click", () => go(button.dataset.view)),
    );
  document
    .querySelectorAll("[data-go]")
    .forEach((button) =>
      button.addEventListener("click", () => go(button.dataset.go)),
    );
  document.querySelectorAll("[data-nav]").forEach((button) =>
    button.addEventListener("click", (event) => {
      event.preventDefault();
      go("home");
    }),
  );

  // -------------------------------------------------------
  // Theme: local clock by default; optional local sunrise/sunset.
  // Coordinates are never written to storage or sent over the network.
  // -------------------------------------------------------
  let preferences = {};
  try {
    preferences = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
  } catch {
    preferences = {};
  }
  let legacyTheme = null;
  try {
    legacyTheme = localStorage.getItem("semestora_theme_v1");
  } catch {}
  if (!preferences.themeMode && legacyTheme === "light")
    preferences.themeMode = "day";
  if (!preferences.themeMode && legacyTheme === "dark")
    preferences.themeMode = "night";
  let themeMode = ["auto", "day", "night"].includes(preferences.themeMode)
    ? preferences.themeMode
    : "auto";

  function solarEvent(date, latitude, longitude, isSunrise) {
    const start = new Date(Date.UTC(date.getFullYear(), 0, 0));
    const current = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
    );
    const day = Math.floor((current - start) / 86400000);
    const lngHour = longitude / 15;
    const t = day + ((isSunrise ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L =
      M +
      1.916 * Math.sin((M * Math.PI) / 180) +
      0.02 * Math.sin((2 * M * Math.PI) / 180) +
      282.634;
    L = ((L % 360) + 360) % 360;
    let RA =
      (Math.atan(0.91764 * Math.tan((L * Math.PI) / 180)) * 180) / Math.PI;
    RA = ((RA % 360) + 360) % 360;
    const Lquadrant = Math.floor(L / 90) * 90;
    const RAquadrant = Math.floor(RA / 90) * 90;
    RA = (RA + (Lquadrant - RAquadrant)) / 15;
    const sinDec = 0.39782 * Math.sin((L * Math.PI) / 180);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH =
      (Math.cos((90.833 * Math.PI) / 180) -
        sinDec * Math.sin((latitude * Math.PI) / 180)) /
      (cosDec * Math.cos((latitude * Math.PI) / 180));
    if (cosH > 1 || cosH < -1) return null;
    const H =
      (isSunrise
        ? 360 - (Math.acos(cosH) * 180) / Math.PI
        : (Math.acos(cosH) * 180) / Math.PI) / 15;
    const T = H + RA - 0.06571 * t - 6.622;
    const UT = (((T - lngHour) % 24) + 24) % 24;
    const localHours = (((UT - date.getTimezoneOffset() / 60) % 24) + 24) % 24;
    return localHours * 60;
  }

  function themeFromClock() {
    const hour = new Date().getHours();
    return hour >= 7 && hour < 19 ? "day" : "night";
  }

  function themeFromSun() {
    if (!geoCoordinates) return themeFromClock();
    const now = new Date();
    const sunrise = solarEvent(
      now,
      geoCoordinates.latitude,
      geoCoordinates.longitude,
      true,
    );
    const sunset = solarEvent(
      now,
      geoCoordinates.latitude,
      geoCoordinates.longitude,
      false,
    );
    if (sunrise === null || sunset === null) return themeFromClock();
    const localMinutes = now.getHours() * 60 + now.getMinutes();
    return localMinutes >= sunrise && localMinutes < sunset ? "day" : "night";
  }

  function applyTheme() {
    const theme =
      themeMode === "auto"
        ? solarModeActive && geoCoordinates
          ? themeFromSun()
          : themeFromClock()
        : themeMode;
    document.body.dataset.theme = theme;
    const themeSelect = $("themeMode");
    const settingsSelect = $("settingsThemeMode");
    if (themeSelect) themeSelect.value = themeMode;
    if (settingsSelect) settingsSelect.value = themeMode;
    const themeColor = theme === "day" ? "#e9f1ef" : "#081317";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", themeColor);
  }

  function savePreferences() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          themeMode,
          sunriseOptIn: solarModeActive,
          focusGoal: data.focus.goal,
        }),
      );
    } catch {}
  }

  function setThemeMode(mode) {
    themeMode = ["auto", "day", "night"].includes(mode) ? mode : "auto";
    if (themeMode !== "auto") solarModeActive = false;
    applyTheme();
    savePreferences();
  }

  function requestSunriseMode() {
    const button = $("enableSunrise");
    const status = $("sunriseStatus");
    if (solarModeActive) {
      solarModeActive = false;
      geoCoordinates = null;
      button.textContent = "Enable";
      status.textContent =
        "Sunrise/sunset mode disabled. Automatic theme follows local clock time.";
      applyTheme();
      savePreferences();
      return;
    }
    if (!navigator.geolocation) {
      status.textContent =
        "Location is unavailable in this browser. Automatic theme will use local clock time.";
      return;
    }
    button.disabled = true;
    button.textContent = "Checking…";
    status.textContent =
      "Waiting for permission. Your coordinates are used only in this page.";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        geoCoordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        solarModeActive = true;
        themeMode = "auto";
        button.disabled = false;
        button.textContent = "Disable";
        status.textContent =
          "Sunrise and sunset mode is active. Coordinates stay in memory and are not saved or transmitted.";
        applyTheme();
        savePreferences();
      },
      () => {
        button.disabled = false;
        button.textContent = "Enable";
        status.textContent =
          "Permission was not granted. Automatic theme continues to follow local clock time.";
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 3600000 },
    );
  }

  // -------------------------------------------------------
  // Canvas water surface and pointer ripples
  // -------------------------------------------------------
  function initWater() {
    const canvas = $("waterCanvas");
    if (
      !canvas ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    let width = 0,
      height = 0,
      dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.7);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener(
      "pointerdown",
      (event) => {
        pointerRipples.push({
          x: event.clientX,
          y: event.clientY,
          radius: 2,
          alpha: 0.28,
        });
        if (pointerRipples.length > 7) pointerRipples.shift();
      },
      { passive: true },
    );
    let last = 0;
    const draw = (time) => {
      waterFrame = requestAnimationFrame(draw);
      if (time - last < 32) return;
      last = time;
      ctx.clearRect(0, 0, width, height);
      const day = document.body.dataset.theme === "day";
      const stroke = day ? "rgba(46,112,105," : "rgba(170,231,219,";
      const base = height * 0.63;
      for (let line = 0; line < 5; line++) {
        const amplitude = 8 + line * 4;
        const yBase = base + line * 48;
        ctx.beginPath();
        for (let x = 0; x <= width + 6; x += 6) {
          const y =
            yBase +
            Math.sin(
              x * (0.0035 + line * 0.00015) +
                time * 0.00035 * (line % 2 ? 1 : -1) +
                line,
            ) *
              amplitude +
            Math.sin(x * 0.0018 - time * 0.00022 + line * 2) * amplitude * 0.55;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `${stroke}${0.055 - line * 0.007})`;
        ctx.lineWidth = line === 0 ? 1.25 : 0.8;
        ctx.stroke();
      }
      pointerRipples = pointerRipples.filter((r) => r.alpha > 0.012);
      for (const ripple of pointerRipples) {
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `${stroke}${ripple.alpha})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ripple.radius += 1.1;
        ripple.alpha *= 0.976;
      }
    };
    waterFrame = requestAnimationFrame(draw);
  }

  // -------------------------------------------------------
  // Course rows and GPA calculations
  // -------------------------------------------------------
  function gradeOptions(selected = "") {
    return (
      `<option value="" disabled ${selected ? "" : "selected"}>Grade</option>` +
      gradeScale
        .map(
          (g) =>
            `<option value="${escapeHTML(g.label)}" ${g.label === selected ? "selected" : ""}>${escapeHTML(g.label)} · ${fmt(g.value)}</option>`,
        )
        .join("")
    );
  }

  function addCourseRow(course = {}) {
    const body = $("courseRows");
    if (body.children.length >= MAX_COURSES) {
      message(
        "calculatorMessage",
        `A maximum of ${MAX_COURSES} courses is supported.`,
        true,
      );
      return;
    }
    const row = document.createElement("tr");
    row.innerHTML = `<td><input class="text-input course-input" maxlength="70" placeholder="Course name" aria-label="Course name" value="${escapeHTML(course.name || "")}"></td><td><input class="text-input credit-input" type="number" min="0" max="100" step=".25" placeholder="3.0" aria-label="Credits" value="${escapeHTML(course.credits ?? "")}"></td><td><select class="select-control grade-select" aria-label="Grade">${gradeOptions(course.grade || "")}</select></td><td class="point-cell">—</td><td><button class="remove-row" type="button" aria-label="Remove course">×</button></td>`;
    body.appendChild(row);
    row.querySelectorAll("input,select").forEach((el) => {
      el.addEventListener("input", calculate);
      el.addEventListener("change", calculate);
    });
    row.querySelector(".remove-row").addEventListener("click", () => {
      row.remove();
      if (!body.children.length) addCourseRow();
      calculate();
    });
    updateCoursePoint(row);
    calculate();
  }

  function updateCoursePoint(row) {
    const credit = row.querySelector(".credit-input").value;
    const grade = gradeScale.find(
      (g) => g.label === row.querySelector(".grade-select").value,
    );
    const cell = row.querySelector(".point-cell");
    cell.textContent =
      credit !== "" &&
      Number(credit) > 0 &&
      Number.isFinite(Number(credit)) &&
      grade
        ? fmt(Number(credit) * grade.value)
        : "—";
  }

  function readCourseRows(containerId) {
    const rows = [...$(containerId).querySelectorAll("tr")];
    const courses = [];
    let invalid = 0;
    rows.forEach((row, index) => {
      const name = row.querySelector(".course-input").value.trim();
      const creditText = row.querySelector(".credit-input").value;
      const credits = Number(creditText);
      const gradeLabel = row.querySelector(".grade-select").value;
      const grade = gradeScale.find((g) => g.label === gradeLabel);
      if (!name && creditText === "" && !gradeLabel) return;
      if (
        creditText === "" ||
        !Number.isFinite(credits) ||
        credits <= 0 ||
        credits > 100 ||
        !grade
      ) {
        invalid++;
        return;
      }
      courses.push({
        name: name || `Course ${index + 1}`,
        credits,
        grade: grade.label,
        gradePoint: grade.value,
        qualityPoints: credits * grade.value,
      });
    });
    return { courses, invalid };
  }

  function calculate() {
    const { courses, invalid } = readCourseRows("courseRows");
    const credits = courses.reduce((s, c) => s + c.credits, 0);
    const points = courses.reduce((s, c) => s + c.qualityPoints, 0);
    const sgpa = credits > 0 ? points / credits : null;
    const maximum = maxGradePoint();
    const include = $("includePrevious").checked;
    let cgpa = null,
      cumulativeCredits = null,
      error = "";
    if (include && sgpa !== null) {
      const prevText = $("previousCgpa").value,
        doneText = $("completedCredits").value;
      const prev = Number(prevText),
        done = Number(doneText);
      if (
        prevText === "" ||
        doneText === "" ||
        !Number.isFinite(prev) ||
        !Number.isFinite(done) ||
        prev < 0 ||
        prev > maximum ||
        done < 0 ||
        done > 10000
      )
        error = "Enter a valid previous CGPA and completed-credit total.";
      else {
        cumulativeCredits = done + credits;
        cgpa = (prev * done + points) / cumulativeCredits;
      }
    }
    $("sgpaValue").textContent = sgpa === null ? "—" : fmt(sgpa);
    $("totalCredits").textContent = fmt(credits);
    $("qualityPoints").textContent = fmt(points);
    $("ringScale").textContent = `OUT OF ${fmt(maximum)}`;
    const progress =
      sgpa === null || maximum <= 0
        ? 0
        : Math.min(1, Math.max(0, sgpa / maximum)) * 360;
    $("gpaRing").style.setProperty("--progress", `${progress}deg`);
    const validCumulative = include && cgpa !== null && !error;
    $("cumulativeResult").hidden = !validCumulative;
    if (validCumulative) {
      $("cgpaValue").textContent = fmt(cgpa);
      $("cumulativeCaption").textContent =
        `${fmt(cumulativeCredits)} total credits`;
    }
    $("resultNote").textContent =
      sgpa === null
        ? "Your result will appear here when you add courses."
        : error ||
          (invalid
            ? `${invalid} unfinished course row(s) need attention.`
            : "Calculated with credit-weighted grade points.");
    [...$("courseRows").querySelectorAll("tr")].forEach(updateCoursePoint);
    return {
      courses,
      invalid,
      credits,
      points,
      sgpa,
      cgpa,
      cumulativeCredits,
      include,
      error,
      maximum,
    };
  }

  function renderGradeEditor() {
    const editor = $("gradeScaleEditor");
    editor.innerHTML = "";
    gradeScale.forEach((grade, index) => {
      const item = document.createElement("div");
      item.className = "grade-editor-item";
      item.innerHTML = `<label>GRADE LABEL</label><input class="text-input grade-name" maxlength="8" value="${escapeHTML(grade.label)}"><label>GRADE POINT</label><input class="text-input grade-value" type="number" min="0" max="10" step=".01" value="${fmt(grade.value)}"><button type="button" aria-label="Remove grade">×</button>`;
      const nameInput = item.querySelector(".grade-name"),
        valueInput = item.querySelector(".grade-value");
      nameInput.addEventListener("change", () => {
        const next = nameInput.value.trim();
        if (
          !next ||
          gradeScale.some(
            (g, i) =>
              i !== index && g.label.toLowerCase() === next.toLowerCase(),
          )
        ) {
          nameInput.value = gradeScale[index].label;
          return;
        }
        const old = gradeScale[index].label;
        gradeScale[index].label = next;
        document.querySelectorAll(".grade-select").forEach((select) => {
          const selected = select.value === old ? next : select.value;
          select.innerHTML = gradeOptions(selected);
          select.value = selected;
          updateCoursePoint(select.closest("tr"));
        });
        currentPreset = "custom";
        $("scalePreset").value = "custom";
        calculate();
        calculateLab();
        persist();
      });
      valueInput.addEventListener("change", () => {
        const next = Number(valueInput.value);
        if (
          valueInput.value === "" ||
          !Number.isFinite(next) ||
          next < 0 ||
          next > 10
        ) {
          valueInput.value = fmt(gradeScale[index].value);
          return;
        }
        gradeScale[index].value = next;
        currentPreset = "custom";
        $("scalePreset").value = "custom";
        refreshGradeSelects();
        persist();
      });
      item.querySelector("button").addEventListener("click", () => {
        if (gradeScale.length <= 2) {
          alert("Keep at least two grade levels.");
          return;
        }
        gradeScale.splice(index, 1);
        currentPreset = "custom";
        $("scalePreset").value = "custom";
        renderGradeEditor();
        refreshGradeSelects();
        persist();
      });
      editor.appendChild(item);
    });
  }

  function refreshGradeSelects() {
    document.querySelectorAll(".grade-select").forEach((select) => {
      const selected = select.value;
      select.innerHTML = gradeOptions(selected);
      if (!gradeScale.some((g) => g.label === selected)) select.value = "";
      updateCoursePoint(select.closest("tr"));
    });
    calculate();
    calculateLab();
  }

  function applyPreset(key) {
    if (PRESETS[key]) {
      gradeScale = clone(PRESETS[key]);
      currentPreset = key;
    } else currentPreset = "custom";
    $("scalePreset").value = currentPreset;
    renderGradeEditor();
    refreshGradeSelects();
    persist();
  }

  // -------------------------------------------------------
  // Save semester and academic history
  // -------------------------------------------------------
  function saveSemester() {
    const r = calculate();
    if (r.sgpa === null || r.credits <= 0) {
      message(
        "calculatorMessage",
        "Add at least one valid course before saving.",
        true,
      );
      return;
    }
    if (r.invalid) {
      message(
        "calculatorMessage",
        "Complete or remove all unfinished course rows first.",
        true,
      );
      return;
    }
    if (r.error) {
      message("calculatorMessage", r.error, true);
      return;
    }
    const record = {
      id: uid(),
      name:
        $("semesterName").value.trim() || `Semester ${data.history.length + 1}`,
      date: new Date().toISOString(),
      courses: r.courses,
      credits: r.credits,
      qualityPoints: r.points,
      sgpa: r.sgpa,
      cgpa: r.include ? r.cgpa : null,
      cumulativeCredits: r.include ? r.cumulativeCredits : null,
      scaleMax: r.maximum,
    };
    data.history.push(record);
    if (!persist()) {
      data.history.pop();
      message(
        "calculatorMessage",
        "Browser storage is full or unavailable. Export a backup before continuing.",
        true,
      );
      return;
    }
    message(
      "calculatorMessage",
      `Saved “${record.name}” to your academic record.`,
    );
    renderHome();
    renderHistory();
    renderInsights();
  }

  function sortedHistory() {
    return [...data.history].sort(
      (a, b) => new Date(a.date) - new Date(b.date),
    );
  }

  function chartMarkup(records) {
    if (!records.length)
      return `<div class="chart-empty">Save a semester to create your progress chart.</div>`;
    const w = 760,
      h = 205,
      left = 38,
      right = 18,
      top = 16,
      bottom = 34,
      plotW = w - left - right,
      plotH = h - top - bottom;
    const max = Math.max(4, ...records.map((r) => Number(r.scaleMax) || 4));
    const pts = records.map((r, i) => ({
      x:
        records.length === 1
          ? left + plotW / 2
          : left + (i / (records.length - 1)) * plotW,
      y:
        top +
        plotH -
        (Math.max(0, Math.min(max, Number(r.sgpa))) / max) * plotH,
      value: Number(r.sgpa),
      name: r.name,
    }));
    const grid = [0, 1, 2, 3, 4]
      .map((n) => {
        const y = top + plotH - (n / 4) * plotH;
        return `<line x1="${left}" y1="${y}" x2="${w - right}" y2="${y}" stroke="currentColor" opacity=".13" stroke-dasharray="3 5"/><text x="3" y="${y + 3}" font-size="9" fill="currentColor" opacity=".65">${((max * n) / 4).toFixed(1)}</text>`;
      })
      .join("");
    const d = pts.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
    const area = `${d} L ${pts[pts.length - 1].x} ${top + plotH} L ${pts[0].x} ${top + plotH} Z`;
    const dots = pts
      .map(
        (p) =>
          `<circle cx="${p.x}" cy="${p.y}" r="4" fill="var(--accent)" stroke="var(--surface-solid)" stroke-width="2"><title>${escapeHTML(p.name)}: ${fmt(p.value)}</title></circle>`,
      )
      .join("");
    const labels = pts
      .map(
        (p, i) =>
          `<text x="${p.x}" y="${h - 10}" font-size="9" text-anchor="middle" fill="currentColor" opacity=".7">${i + 1}</text>`,
      )
      .join("");
    return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Semester GPA trend"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity=".25"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${area}" fill="url(#chartFill)"/><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${dots}${labels}</svg>`;
  }

  function renderHistory() {
    const records = [...data.history].sort(
      (a, b) => new Date(b.date) - new Date(a.date),
    );
    const container = $("historyContent");
    if (!container) return;
    if (!records.length) {
      container.innerHTML = `<div class="empty-state"><span>＋</span><strong>No saved semesters yet.</strong><p>Save a semester to build your academic record.</p></div>`;
      return;
    }
    container.innerHTML = `<div class="history-table-wrap"><table class="history-table"><thead><tr><th>SEMESTER</th><th>DATE</th><th>CREDITS</th><th>SGPA</th><th>CGPA</th><th>ACTIONS</th></tr></thead><tbody>${records.map((r) => `<tr><td><strong>${escapeHTML(r.name)}</strong><div class="history-course-count">${r.courses.length} courses</div></td><td>${Number.isFinite(new Date(r.date).getTime()) ? new Date(r.date).toLocaleDateString() : "—"}</td><td>${fmt(r.credits)}</td><td><strong>${fmt(r.sgpa)}</strong></td><td>${finite(r.cgpa) ? `<strong>${fmt(r.cgpa)}</strong>` : "—"}</td><td><div class="history-row-actions"><button type="button" data-detail="${escapeHTML(r.id)}">Courses</button><button type="button" data-remove-history="${escapeHTML(r.id)}">Remove</button></div></td></tr>`).join("")}</tbody></table></div>`;
    container.querySelectorAll("[data-remove-history]").forEach((button) =>
      button.addEventListener("click", () => {
        if (!confirm("Remove this semester from your history?")) return;
        const old = data.history;
        data.history = data.history.filter(
          (r) => r.id !== button.dataset.removeHistory,
        );
        if (!persist()) {
          data.history = old;
          alert("Could not save that change.");
          return;
        }
        renderHome();
        renderHistory();
        renderInsights();
      }),
    );
    container.querySelectorAll("[data-detail]").forEach((button) =>
      button.addEventListener("click", () => {
        const existing = container.querySelector(
          `[data-details-row="${CSS.escape(button.dataset.detail)}"]`,
        );
        if (existing) {
          existing.remove();
          button.textContent = "Courses";
          return;
        }
        const r = records.find((item) => item.id === button.dataset.detail);
        if (!r) return;
        const row = document.createElement("tr");
        row.dataset.detailsRow = r.id;
        row.innerHTML = `<td class="history-details-cell" colspan="6"><div class="history-course-head"><span>COURSE</span><span>CREDITS</span><span>GRADE</span><span>POINTS</span></div>${r.courses.map((c) => `<div class="history-course-item"><span>${escapeHTML(c.name)}</span><span>${fmt(c.credits)}</span><span>${escapeHTML(c.grade)}</span><strong>${fmt(c.gradePoint)}</strong></div>`).join("")}</td>`;
        button.textContent = "Hide";
        button.closest("tr").insertAdjacentElement("afterend", row);
      }),
    );
  }

  function renderInsights() {
    const records = sortedHistory();
    const sgpas = records.map((r) => r.sgpa);
    $("insightSemesters").textContent = String(records.length);
    $("insightBest").textContent = sgpas.length ? fmt(Math.max(...sgpas)) : "—";
    $("insightAverage").textContent = sgpas.length
      ? fmt(sgpas.reduce((a, b) => a + b, 0) / sgpas.length)
      : "—";
    $("insightExams").textContent = String(
      data.exams.filter((e) => examTimestamp(e) > Date.now()).length,
    );
    $("gpaChart").innerHTML = chartMarkup(records);
  }

  // -------------------------------------------------------
  // Home metrics
  // -------------------------------------------------------
  function renderHome() {
    const records = [...data.history].sort(
      (a, b) => new Date(b.date) - new Date(a.date),
    );
    const latestCgpa = records.find((r) => finite(r.cgpa));
    const latest = records[0];
    const totalCredits = records.reduce((sum, r) => sum + r.credits, 0);
    const upcoming = sortedExams().filter((e) => examTimestamp(e) > Date.now());
    $("homeCgpa").textContent = latestCgpa ? fmt(latestCgpa.cgpa) : "—";
    $("homeCgpaFoot").textContent = latestCgpa
      ? "Latest saved cumulative result"
      : "Save a cumulative result to see it here";
    $("homeSgpa").textContent = latest ? fmt(latest.sgpa) : "—";
    $("homeSgpaFoot").textContent = latest
      ? latest.name
      : "No saved semester yet";
    $("homeCredits").textContent = fmt(totalCredits, totalCredits % 1 ? 2 : 0);
    $("homeExams").textContent = String(upcoming.length);
    $("homeExamFoot").textContent = upcoming.length
      ? `${upcoming.length} scheduled ahead`
      : "No upcoming exams";
    const next = upcoming[0];
    const nextBox = $("homeNextExam");
    if (!next)
      nextBox.innerHTML = `<span class="empty-orbit">◷</span><div><strong>Your schedule is open.</strong><p>Add an exam to start a live countdown.</p></div>`;
    else
      nextBox.innerHTML = `<div><strong>${escapeHTML(next.name)}</strong><span class="home-next-date">${escapeHTML(new Date(examTimestamp(next)).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span></div><span class="home-next-count" id="homeNextCountdown">${getCountdown(examTimestamp(next)).text}</span>`;
  }

  // -------------------------------------------------------
  // Exam manager (maximum 15)
  // -------------------------------------------------------
  function examTimestamp(exam) {
    if (!validLocalDateTime(exam.date, exam.time)) return NaN;
    const [y, m, d] = exam.date.split("-").map(Number);
    const [h, min] = exam.time.split(":").map(Number);
    return new Date(y, m - 1, d, h, min, 0, 0).getTime();
  }

  function sortedExams() {
    const now = Date.now();
    return [...data.exams].sort((a, b) => {
      const at = examTimestamp(a),
        bt = examTimestamp(b);
      const ap = at <= now ? 1 : 0,
        bp = bt <= now ? 1 : 0;
      return ap - bp || at - bt;
    });
  }

  function getCountdown(timestamp) {
    const ms = timestamp - Date.now();
    if (ms <= 0)
      return {
        passed: true,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        text: "Time reached",
      };
    const total = Math.floor(ms / 1000);
    const days = Math.floor(total / 86400),
      hours = Math.floor((total % 86400) / 3600),
      minutes = Math.floor((total % 3600) / 60),
      seconds = total % 60;
    return {
      passed: false,
      days,
      hours,
      minutes,
      seconds,
      text: `${days}d ${hours}h ${minutes}m ${seconds}s`,
    };
  }

  const pad2 = (n) => String(n).padStart(2, "0");

  function countdownMarkup(ts) {
    const c = getCountdown(ts);
    return `<div><strong>${pad2(c.days)}</strong><span>DAYS</span></div><b>:</b><div><strong>${pad2(c.hours)}</strong><span>HOURS</span></div><b>:</b><div><strong>${pad2(c.minutes)}</strong><span>MINUTES</span></div><b>:</b><div><strong>${pad2(c.seconds)}</strong><span>SECONDS</span></div>`;
  }

  function examDateLabel(exam) {
    const ts = examTimestamp(exam);
    return Number.isFinite(ts)
      ? new Date(ts).toLocaleString(undefined, {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Invalid date";
  }

  function renderExams() {
    const exams = sortedExams();
    const now = Date.now();
    const upcoming = exams.filter((e) => examTimestamp(e) > now);
    const next = upcoming[0] || null;
    $("examCount").textContent = `${exams.length} / ${MAX_EXAMS}`;
    $("navExamCount").textContent = String(upcoming.length);
    $("examCapacityNumber").textContent = String(MAX_EXAMS - exams.length);
    $("examRemaining").textContent = `${MAX_EXAMS - exams.length} slots left`;
    $("examCapacityText").textContent = `${exams.length} of ${MAX_EXAMS} used`;
    $("examCapacityBar").style.width = `${(exams.length / MAX_EXAMS) * 100}%`;
    $("examListStatus").textContent =
      `${upcoming.length} upcoming · ${exams.length - upcoming.length} passed`;
    $("exportCalendar").disabled = exams.length === 0;
    $("examSubmit").disabled =
      exams.length >= MAX_EXAMS && !$("examEditId").value;
    if (!$("examEditId").value)
      $("examSubmit").textContent =
        exams.length >= MAX_EXAMS ? "Limit reached" : "＋ Add exam";
    if (!next) {
      $("nextExamTitle").textContent = exams.length
        ? "You made it through the schedule."
        : "Your next challenge awaits.";
      $("nextExamMeta").textContent = exams.length
        ? "No upcoming examinations remain."
        : "Add an exam to begin a countdown.";
      $("nextExamCountdown").innerHTML = countdownMarkup(Date.now());
    } else {
      $("nextExamTitle").textContent = next.name;
      $("nextExamMeta").textContent =
        `${examDateLabel(next)}${next.location ? ` · ${next.location}` : ""}`;
      $("nextExamCountdown").innerHTML = countdownMarkup(examTimestamp(next));
    }
    const list = $("examList");
    if (!exams.length) {
      list.innerHTML = `<div class="empty-state"><span>◷</span><strong>Your schedule starts here.</strong><p>Add your first exam above. You can keep up to 15.</p></div>`;
      renderHome();
      renderInsights();
      return;
    }
    list.innerHTML = exams
      .map((e) => {
        const ts = examTimestamp(e),
          c = getCountdown(ts),
          passed = c.passed;
        return `<article class="exam-card ${passed ? "passed" : ""}"><div class="exam-card-top"><span class="exam-status">${passed ? "TIME REACHED" : "UPCOMING EXAM"}</span><span class="exam-date">${escapeHTML(e.date)}</span></div><h3>${escapeHTML(e.name)}</h3><div class="exam-card-meta">${escapeHTML(examDateLabel(e))}${e.location ? `<br>Venue: ${escapeHTML(e.location)}` : ""}</div><div class="exam-card-countdown"><strong>${passed ? "Scheduled time reached" : c.text}</strong><span>${passed ? "PASSED" : "REMAINING"}</span></div>${e.notes ? `<div class="exam-note">${escapeHTML(e.notes)}</div>` : ""}<div class="exam-card-actions"><button type="button" data-edit-exam="${escapeHTML(e.id)}">Edit</button><button type="button" data-delete-exam="${escapeHTML(e.id)}">Remove</button></div></article>`;
      })
      .join("");
    renderHome();
    renderInsights();
  }

  function resetExamForm() {
    $("examForm").reset();
    $("examEditId").value = "";
    $("examFormTitle").textContent = "Add an examination";
    $("examSubmit").textContent =
      data.exams.length >= MAX_EXAMS ? "Limit reached" : "＋ Add exam";
    $("cancelExamEdit").hidden = true;
    $("examTime").value = "09:00";
    message("examMessage", "");
    $("examSubmit").disabled = data.exams.length >= MAX_EXAMS;
  }

  function editExam(id) {
    const e = data.exams.find((x) => x.id === id);
    if (!e) return;
    $("examEditId").value = e.id;
    $("examName").value = e.name;
    $("examDate").value = e.date;
    $("examTime").value = e.time;
    $("examLocation").value = e.location;
    $("examNotes").value = e.notes;
    $("examFormTitle").textContent = "Edit examination";
    $("examSubmit").textContent = "Save changes";
    $("examSubmit").disabled = false;
    $("cancelExamEdit").hidden = false;
    $("examForm").scrollIntoView({ behavior: "smooth", block: "center" });
    $("examName").focus();
  }

  function saveExam(event) {
    event.preventDefault();
    const id = $("examEditId").value,
      name = $("examName").value.trim(),
      date = $("examDate").value,
      time = $("examTime").value;
    if (!name) {
      message("examMessage", "Enter an exam or subject name.", true);
      return;
    }
    if (!validLocalDateTime(date, time)) {
      message("examMessage", "Please enter a valid date and start time.", true);
      return;
    }
    if (!id && data.exams.length >= MAX_EXAMS) {
      message("examMessage", "The schedule limit is 15 exams.", true);
      return;
    }
    const old = data.exams;
    const previous = id ? data.exams.find((e) => e.id === id) : null;
    const record = {
      id: id || uid(),
      name: name.slice(0, 70),
      date,
      time,
      location: $("examLocation").value.trim().slice(0, 70),
      notes: $("examNotes").value.trim().slice(0, 180),
      createdAt: previous?.createdAt || new Date().toISOString(),
    };
    data.exams = id
      ? data.exams.map((e) => (e.id === id ? record : e))
      : [...data.exams, record];
    if (!persist()) {
      data.exams = old;
      message(
        "examMessage",
        "Could not save. Browser storage may be full.",
        true,
      );
      return;
    }
    resetExamForm();
    renderExams();
    message(
      "examMessage",
      id ? "Exam details updated." : "Exam added to your schedule.",
    );
  }

  function removeExam(id) {
    const e = data.exams.find((x) => x.id === id);
    if (!e || !confirm(`Remove “${e.name}” from your schedule?`)) return;
    const old = data.exams;
    data.exams = data.exams.filter((x) => x.id !== id);
    if (!persist()) {
      data.exams = old;
      alert("Could not save the change.");
      return;
    }
    if ($("examEditId").value === id) resetExamForm();
    renderExams();
    message("examMessage", "Exam removed.");
  }

  // -------------------------------------------------------
  // Grade scenario lab
  // -------------------------------------------------------
  function addLabRow(course = {}) {
    const body = $("labRows");
    if (body.children.length >= MAX_COURSES) {
      message("labMessage", `Maximum ${MAX_COURSES} courses.`, true);
      return;
    }
    const row = document.createElement("tr");
    row.innerHTML = `<td><input class="text-input course-input" maxlength="70" placeholder="Course name" value="${escapeHTML(course.name || "")}"></td><td><input class="text-input credit-input" type="number" min="0" max="100" step=".25" placeholder="3.0" value="${escapeHTML(course.credits ?? "")}"></td><td><select class="select-control grade-select">${gradeOptions(course.grade || "")}</select></td><td class="point-cell">—</td><td><button type="button" class="remove-row" aria-label="Remove course">×</button></td>`;
    body.appendChild(row);
    row.querySelectorAll("input,select").forEach((el) => {
      el.addEventListener("input", calculateLab);
      el.addEventListener("change", calculateLab);
    });
    row.querySelector(".remove-row").addEventListener("click", () => {
      row.remove();
      if (!body.children.length) addLabRow();
      calculateLab();
    });
    updateCoursePoint(row);
    calculateLab();
  }

  function calculateLab() {
    const { courses, invalid } = readCourseRows("labRows");
    const credits = courses.reduce((s, c) => s + c.credits, 0),
      points = courses.reduce((s, c) => s + c.qualityPoints, 0);
    const gpa = credits ? points / credits : null;
    $("labGpa").textContent = gpa === null ? "—" : fmt(gpa);
    $("labCredits").textContent = fmt(credits);
    $("labPoints").textContent = fmt(points);
    const prevText = $("labCurrentCgpa").value,
      prevCreditsText = $("labCompletedCredits").value;
    const validProjection =
      prevText !== "" &&
      prevCreditsText !== "" &&
      Number.isFinite(Number(prevText)) &&
      Number.isFinite(Number(prevCreditsText)) &&
      Number(prevText) >= 0 &&
      Number(prevText) <= maxGradePoint() &&
      Number(prevCreditsText) >= 0 &&
      gpa !== null;
    $("labProjection").hidden = !validProjection;
    if (validProjection)
      $("labCgpa").textContent = fmt(
        (Number(prevText) * Number(prevCreditsText) + points) /
          (Number(prevText) * 0 + Number(prevCreditsText) + credits),
      );
    [...$("labRows").querySelectorAll("tr")].forEach(updateCoursePoint);
    if (invalid)
      message(
        "labMessage",
        `${invalid} incomplete row(s) are excluded from the estimate.`,
        true,
      );
    else message("labMessage", "");
    return { courses, credits, points, gpa, invalid };
  }

  function renderScenarios() {
    const list = $("scenarioList");
    $("scenarioCount").textContent = String(data.scenarios.length);
    if (!data.scenarios.length) {
      list.innerHTML = `<p class="empty-inline">Saved scenarios will appear here.</p>`;
      return;
    }
    list.innerHTML = data.scenarios
      .map((s) => {
        const credits = s.courses.reduce((sum, c) => sum + c.credits, 0),
          points = s.courses.reduce(
            (sum, c) => sum + c.credits * c.gradePoint,
            0,
          ),
          gpa = credits ? points / credits : null;
        return `<div class="scenario-item"><div><strong>${escapeHTML(s.name)}</strong><small>${s.courses.length} courses · GPA ${fmt(gpa)}</small></div><div class="scenario-actions"><button type="button" data-load-scenario="${escapeHTML(s.id)}">Load</button><button type="button" data-delete-scenario="${escapeHTML(s.id)}">×</button></div></div>`;
      })
      .join("");
  }

  function saveScenario() {
    const r = calculateLab();
    if (!r.courses.length || r.credits <= 0 || r.invalid) {
      message(
        "labMessage",
        "Add complete course rows before saving a scenario.",
        true,
      );
      return;
    }
    if (data.scenarios.length >= MAX_SCENARIOS) {
      message(
        "labMessage",
        `You can save up to ${MAX_SCENARIOS} scenarios. Remove one to add another.`,
        true,
      );
      return;
    }
    const scenario = {
      id: uid(),
      name:
        $("labName").value.trim() || `Scenario ${data.scenarios.length + 1}`,
      createdAt: new Date().toISOString(),
      courses: r.courses.map((c) => ({
        name: c.name,
        credits: c.credits,
        grade: c.grade,
        gradePoint: c.gradePoint,
      })),
    };
    data.scenarios.push(scenario);
    if (!persist()) {
      data.scenarios.pop();
      message(
        "labMessage",
        "Could not save scenario. Storage may be full.",
        true,
      );
      return;
    }
    renderScenarios();
    message("labMessage", "Scenario saved on this device.");
  }

  function loadScenario(id) {
    const s = data.scenarios.find((x) => x.id === id);
    if (!s) return;
    $("labRows").innerHTML = "";
    s.courses.forEach((c) => addLabRow(c));
    if (!s.courses.length) addLabRow();
    $("labName").value = s.name;
    calculateLab();
  }

  // -------------------------------------------------------
  // CGPA target planner
  // -------------------------------------------------------
  function renderPlan(id, required, remaining, maximum) {
    const box = $(id);
    box.classList.remove("impossible");
    const strong = box.querySelector("strong"),
      text = box.querySelector("p");
    if (!Number.isFinite(required)) {
      strong.textContent = "—";
      text.textContent =
        "Enter valid details. Remaining credits must be greater than zero.";
      return;
    }
    if (required > maximum + 1e-9) {
      box.classList.add("impossible");
      strong.textContent = `${fmt(required)} / ${fmt(maximum)}`;
      text.textContent = `This target is not reachable within ${fmt(remaining)} remaining credits on the selected scale.`;
      return;
    }
    if (required <= 0) {
      strong.textContent = "Already on track";
      text.textContent =
        "Your current result is already enough to meet or exceed this target.";
      return;
    }
    strong.textContent = fmt(required);
    text.textContent = `You need an average GPA of ${fmt(required)} over ${fmt(remaining)} credits.`;
  }

  function calculatePlans() {
    const max = maxGradePoint();
    const current = Number($("planCurrentCgpa").value),
      done = Number($("planCompletedCredits").value),
      total = Number($("planTotalCredits").value),
      target = Number($("planTargetCgpa").value);
    const ids = [
      "planCurrentCgpa",
      "planCompletedCredits",
      "planTotalCredits",
      "planTargetCgpa",
    ];
    const valid =
      ids.every((id) => $(id).value !== "") &&
      [current, done, total, target].every(Number.isFinite) &&
      current >= 0 &&
      current <= max &&
      target >= 0 &&
      target <= max &&
      done >= 0 &&
      total > done;
    const remaining = total - done;
    renderPlan(
      "degreePlanOutput",
      valid ? (target * total - current * done) / remaining : NaN,
      remaining,
      max,
    );
    const nc = Number($("nextCurrentCgpa").value),
      nd = Number($("nextCompletedCredits").value),
      credits = Number($("nextSemesterCredits").value),
      nt = Number($("nextTargetCgpa").value);
    const nextIds = [
      "nextCurrentCgpa",
      "nextCompletedCredits",
      "nextSemesterCredits",
      "nextTargetCgpa",
    ];
    const nextValid =
      nextIds.every((id) => $(id).value !== "") &&
      [nc, nd, credits, nt].every(Number.isFinite) &&
      nc >= 0 &&
      nc <= max &&
      nt >= 0 &&
      nt <= max &&
      nd >= 0 &&
      credits > 0;
    renderPlan(
      "nextPlanOutput",
      nextValid ? (nt * (nd + credits) - nc * nd) / credits : NaN,
      credits,
      max,
    );
  }

  // -------------------------------------------------------
  // Focus timer and today's focused time
  // -------------------------------------------------------
  function syncFocusDay() {
    const today = localDateKey();
    if (data.focus.date !== today) {
      data.focus.date = today;
      data.focus.today = 0;
      persist();
      renderFocus();
    }
  }

  function streakLength() {
    const days = new Set(data.focus.streakDays || []);
    let cursor = new Date();
    if (!days.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (days.has(localDateKey(cursor)) && count < 366) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function recordFocusGoalDay() {
    if (data.focus.today < data.focus.goal * 60) return;
    const today = localDateKey();
    if (!data.focus.streakDays.includes(today)) {
      data.focus.streakDays.push(today);
      data.focus.streakDays = data.focus.streakDays.slice(-366);
      persist();
    }
  }

  function renderFocus() {
    const mins = Math.floor(data.focus.today / 60),
      goal = data.focus.goal || 120;
    $("focusToday").textContent = `${mins} min`;
    $("focusStreak").textContent = `${streakLength()} day streak`;
    $("focusTargetLabel").textContent = `${mins} of ${goal} min daily goal`;
    $("focusTargetFill").style.width =
      `${Math.min(100, (data.focus.today / (goal * 60)) * 100)}%`;
    const pct = Math.max(0, Math.min(1, 1 - focus.remaining / focus.duration));
    $("focusRing").style.background =
      `conic-gradient(var(--accent) ${pct * 360}deg, rgba(255,255,255,.1) 0)`;
    $("focusDisplay").textContent =
      `${pad2(Math.floor(focus.remaining / 60))}:${pad2(focus.remaining % 60)}`;
    $("focusStatus").textContent = focus.active
      ? "IN SESSION"
      : focus.remaining === 0
        ? "COMPLETE"
        : "READY";
    $("focusStart").textContent = focus.active
      ? "Pause session"
      : focus.remaining === 0
        ? "Start again"
        : "Start session";
  }

  function tickFocus() {
    if (!focus.active) return;
    syncFocusDay();
    const now = Date.now();
    const newRemaining = Math.max(0, Math.ceil((focus.endAt - now) / 1000));
    const elapsed = Math.max(0, focus.previousRemaining - newRemaining);
    if (elapsed > 0) {
      data.focus.today += elapsed;
      data.focus.totalSeconds += elapsed;
      focus.previousRemaining = newRemaining;
      recordFocusGoalDay();
    }
    focus.remaining = newRemaining;
    if (focus.remaining <= 0) {
      focus.active = false;
      focus.remaining = 0;
      $("focusStatus").textContent = "COMPLETE";
    }
    renderFocus();
    if (elapsed >= 10 || !focus.active) persist();
  }

  function startPauseFocus() {
    syncFocusDay();
    if (focus.active) {
      tickFocus();
      focus.active = false;
      persist();
      renderFocus();
      return;
    }
    if (focus.remaining <= 0) focus.remaining = focus.duration;
    focus.active = true;
    focus.endAt = Date.now() + focus.remaining * 1000;
    focus.previousRemaining = focus.remaining;
    renderFocus();
  }

  function resetFocus() {
    focus.active = false;
    focus.remaining = focus.duration;
    focus.previousRemaining = focus.remaining;
    renderFocus();
    persist();
  }

  function setFocusDuration(value) {
    const mins = Math.min(180, Math.max(5, Number(value) || 25));
    focus.active = false;
    focus.duration = mins * 60;
    focus.remaining = focus.duration;
    focus.previousRemaining = focus.remaining;
    renderFocus();
  }

  // -------------------------------------------------------
  // Calendar export (.ics)
  // -------------------------------------------------------
  function icsEscape(value) {
    return String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function exportExamCalendar() {
    const exams = sortedExams();
    if (!exams.length) {
      alert("Add an exam before exporting your calendar.");
      return;
    }
    const stamp = (date) => {
      const [y, m, d] = date.toISOString().slice(0, 10).split("-");
      const time = date.toISOString().slice(11, 19).replace(/:/g, "");
      return `${y}${m}${d}T${time}Z`;
    };
    const events = exams.map((exam) => {
      const [y, m, d] = exam.date.split("-");
      const [hh, mm] = exam.time.split(":");
      const start = `${y}${m}${d}T${hh}${mm}00`;
      const description = icsEscape(exam.notes || "");
      return [
        "BEGIN:VEVENT",
        `UID:${icsEscape(exam.id)}@semestora`,
        `DTSTAMP:${stamp(new Date())}`,
        `DTSTART:${start}`,
        `SUMMARY:${icsEscape(exam.name)}`,
        ...(exam.location ? [`LOCATION:${icsEscape(exam.location)}`] : []),
        ...(description ? [`DESCRIPTION:${description}`] : []),
        "END:VEVENT",
      ].join("\r\n");
    });
    const calendar =
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Semestora//Exam Schedule//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        ...events,
        "END:VCALENDAR",
      ].join("\r\n") + "\r\n";
    downloadFile(
      "semestora-exam-schedule.ics",
      calendar,
      "text/calendar;charset=utf-8",
    );
  }

  // -------------------------------------------------------
  // Backup, restore, CSV
  // -------------------------------------------------------
  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function backupData() {
    const backup = {
      app: "Semestora",
      version: 3,
      exportedAt: new Date().toISOString(),
      history: data.history,
      exams: data.exams,
      scenarios: data.scenarios,
      gradeScale,
      currentPreset,
      focus: data.focus,
    };
    downloadFile(
      "semestora-backup.json",
      JSON.stringify(backup, null, 2),
      "application/json",
    );
  }

  function exportCSV() {
    if (!data.history.length) {
      alert("There are no saved semesters to export yet.");
      return;
    }
    const rows = [
      [
        "Semester",
        "Date",
        "Course",
        "Credits",
        "Grade",
        "Grade point",
        "Course quality points",
        "Semester credits",
        "Semester quality points",
        "SGPA",
        "CGPA",
        "Cumulative credits",
      ],
    ];
    data.history.forEach((r) =>
      (r.courses.length ? r.courses : [{}]).forEach((c) =>
        rows.push([
          r.name,
          r.date,
          c.name || "",
          c.credits ?? "",
          c.grade || "",
          c.gradePoint ?? "",
          c.qualityPoints ?? "",
          r.credits,
          r.qualityPoints,
          r.sgpa,
          r.cgpa ?? "",
          r.cumulativeCredits ?? "",
        ]),
      ),
    );
    const csv = rows
      .map((row) =>
        row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    downloadFile(
      "semestora-academic-record.csv",
      "\uFEFF" + csv,
      "text/csv;charset=utf-8",
    );
  }

  function restoreBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const b = JSON.parse(reader.result);
        if (
          !b ||
          b.app !== "Semestora" ||
          !Array.isArray(b.history) ||
          !Array.isArray(b.gradeScale)
        )
          throw new Error("That file is not a valid Semestora backup.");
        const safe = {
          history: cleanHistory(b.history),
          exams: cleanExams(b.exams),
          scenarios: cleanScenarios(b.scenarios),
          scale: normaliseScale(b.gradeScale),
        };
        if (safe.scale.length < 2)
          throw new Error("The backup does not contain a usable grade scale.");
        if (
          !confirm(
            `Restore ${safe.history.length} semester(s), ${safe.exams.length} exam(s) and ${safe.scenarios.length} scenario(s)? Current records will be replaced.`,
          )
        )
          return;
        const previous = {
          history: data.history,
          exams: data.exams,
          scenarios: data.scenarios,
          gradeScale,
          currentPreset,
          focus: {
            ...data.focus,
            streakDays: [...(data.focus.streakDays || [])],
          },
        };
        data.history = safe.history;
        data.exams = safe.exams;
        data.scenarios = safe.scenarios;
        gradeScale = safe.scale;
        currentPreset = "custom";
        if (b.focus && typeof b.focus === "object") {
          data.focus.goal = Math.min(
            600,
            Math.max(10, Number(b.focus.goal) || data.focus.goal),
          );
          data.focus.today =
            b.focus.date === localDateKey()
              ? Math.max(0, Number(b.focus.todaySeconds ?? b.focus.today) || 0)
              : 0;
          data.focus.date = localDateKey();
          data.focus.totalSeconds = Math.max(
            0,
            Number(b.focus.totalSeconds) || 0,
          );
          data.focus.streakDays = Array.isArray(b.focus.streakDays)
            ? b.focus.streakDays
                .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)))
                .slice(-366)
            : [];
        }
        if (!persist()) {
          Object.assign(data, {
            history: previous.history,
            exams: previous.exams,
            scenarios: previous.scenarios,
            focus: previous.focus,
          });
          gradeScale = previous.gradeScale;
          currentPreset = previous.currentPreset;
          throw new Error("Browser storage could not accept this backup.");
        }
        $("scalePreset").value = "custom";
        renderGradeEditor();
        refreshGradeSelects();
        renderAll();
        alert("Semestora backup restored.");
      } catch (error) {
        alert(error.message || "Unable to restore that file.");
      }
      $("restoreFile").value = "";
    };
    reader.onerror = () => {
      alert("Could not read this backup file.");
      $("restoreFile").value = "";
    };
    reader.readAsText(file);
  }

  // -------------------------------------------------------
  // Settings
  // -------------------------------------------------------
  function openSettings() {
    $("settingsThemeMode").value = themeMode;
    $("focusGoalInput").value = data.focus.goal;
    $("enableSunrise").textContent = solarModeActive ? "Disable" : "Enable";
    $("sunriseStatus").textContent = solarModeActive
      ? "Sunrise/sunset mode is active. Coordinates remain in memory only."
      : "Automatic theme currently follows local clock time.";
    if (typeof $("settingsDialog").showModal === "function")
      $("settingsDialog").showModal();
    else $("settingsDialog").setAttribute("open", "");
  }

  function closeSettings() {
    if (typeof $("settingsDialog").close === "function")
      $("settingsDialog").close();
    else $("settingsDialog").removeAttribute("open");
  }

  // -------------------------------------------------------
  // Event listeners
  // -------------------------------------------------------
  $("scalePreset").addEventListener("change", (e) =>
    applyPreset(e.target.value),
  );
  $("addCourse").addEventListener("click", () => addCourseRow());
  $("includePrevious").addEventListener("change", () => {
    $("previousFields").hidden = !$("includePrevious").checked;
    calculate();
  });
  ["previousCgpa", "completedCredits"].forEach((id) =>
    $(id).addEventListener("input", calculate),
  );
  $("saveSemester").addEventListener("click", saveSemester);
  $("clearCourses").addEventListener("click", () => {
    if (!confirm("Clear this current course calculation?")) return;
    $("courseRows").innerHTML = "";
    $("semesterName").value = "";
    $("includePrevious").checked = false;
    $("previousFields").hidden = true;
    $("previousCgpa").value = "";
    $("completedCredits").value = "";
    addCourseRow();
    message("calculatorMessage", "Current calculation cleared.");
  });
  $("printResult").addEventListener("click", () => window.print());
  $("addGrade").addEventListener("click", () => {
    const label = `G${gradeScale.length + 1}`;
    if (gradeScale.some((g) => g.label.toLowerCase() === label.toLowerCase())) {
      alert("Rename an existing grade first, then add another.");
      return;
    }
    gradeScale.push({ label, value: 0 });
    currentPreset = "custom";
    $("scalePreset").value = "custom";
    renderGradeEditor();
    refreshGradeSelects();
    persist();
  });

  $("labAddCourse").addEventListener("click", () => addLabRow());
  ["labCurrentCgpa", "labCompletedCredits"].forEach((id) =>
    $(id).addEventListener("input", calculateLab),
  );
  $("labSave").addEventListener("click", saveScenario);
  $("labReset").addEventListener("click", () => {
    $("labRows").innerHTML = "";
    $("labName").value = "";
    $("labCurrentCgpa").value = "";
    $("labCompletedCredits").value = "";
    addLabRow();
    calculateLab();
  });
  $("scenarioList").addEventListener("click", (event) => {
    const load = event.target.closest("[data-load-scenario]"),
      del = event.target.closest("[data-delete-scenario]");
    if (load) loadScenario(load.dataset.loadScenario);
    if (del) {
      data.scenarios = data.scenarios.filter(
        (s) => s.id !== del.dataset.deleteScenario,
      );
      persist();
      renderScenarios();
    }
  });

  $("examForm").addEventListener("submit", saveExam);
  $("exportCalendar").addEventListener("click", exportExamCalendar);
  $("cancelExamEdit").addEventListener("click", resetExamForm);
  $("examList").addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit-exam]"),
      del = event.target.closest("[data-delete-exam]");
    if (edit) editExam(edit.dataset.editExam);
    if (del) removeExam(del.dataset.deleteExam);
  });

  document
    .querySelectorAll(".planner-input")
    .forEach((input) => input.addEventListener("input", calculatePlans));
  $("focusStart").addEventListener("click", startPauseFocus);
  $("focusReset").addEventListener("click", resetFocus);
  $("focusDuration").addEventListener("change", (e) =>
    setFocusDuration(e.target.value),
  );
  $("focusGoalInput").addEventListener("change", () => {
    const goal = Number($("focusGoalInput").value);
    if (!Number.isFinite(goal) || goal < 10 || goal > 600) {
      $("focusGoalInput").value = data.focus.goal;
      return;
    }
    data.focus.goal = goal;
    recordFocusGoalDay();
    persist();
    renderFocus();
  });

  $("themeMode").addEventListener("change", (e) =>
    setThemeMode(e.target.value),
  );
  $("settingsThemeMode").addEventListener("change", (e) =>
    setThemeMode(e.target.value),
  );
  $("settingsButton").addEventListener("click", openSettings);
  $("closeSettings").addEventListener("click", closeSettings);
  $("closeSettingsDone").addEventListener("click", closeSettings);
  $("enableSunrise").addEventListener("click", requestSunriseMode);
  $("dialogBackup").addEventListener("click", backupData);
  $("backupData").addEventListener("click", backupData);
  $("exportCsv").addEventListener("click", exportCSV);
  $("restoreData").addEventListener("click", () => $("restoreFile").click());
  $("restoreFile").addEventListener("change", (e) => {
    if (e.target.files?.[0]) restoreBackup(e.target.files[0]);
  });
  $("clearHistory").addEventListener("click", () => {
    if (
      !data.history.length ||
      !confirm(
        "Clear all saved semester records? This cannot be undone without a backup.",
      )
    )
      return;
    const old = data.history;
    data.history = [];
    if (!persist()) {
      data.history = old;
      alert("Could not clear history.");
      return;
    }
    renderAll();
  });

  // -------------------------------------------------------
  // Installable app and offline shell
  // -------------------------------------------------------
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    $("installAppButton").hidden = false;
  });
  $("installAppButton").addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch {}
    installPrompt = null;
    $("installAppButton").hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    $("installAppButton").hidden = true;
  });
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1")
  ) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .catch((error) =>
          console.warn("Offline support could not be registered.", error),
        );
    });
  }

  // -------------------------------------------------------
  // Render everything and initialise timers
  // -------------------------------------------------------
  function renderAll() {
    renderHome();
    renderHistory();
    renderInsights();
    renderExams();
    renderScenarios();
    renderFocus();
    calculate();
    calculateLab();
    calculatePlans();
  }

  function initialise() {
    // Restore preference without storing or requesting coordinates unless explicitly opted in.
    const goalPref = Number(preferences.focusGoal);
    if (
      Number.isFinite(goalPref) &&
      goalPref >= 10 &&
      goalPref <= 600 &&
      !data.focus.goal
    )
      data.focus.goal = goalPref;
    if (
      preferences.sunriseOptIn === true &&
      themeMode === "auto" &&
      navigator.geolocation
    ) {
      // Reuse an earlier opt-in. Coordinates remain in memory for this page only.
      navigator.geolocation.getCurrentPosition(
        (position) => {
          geoCoordinates = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          solarModeActive = true;
          applyTheme();
        },
        () => {
          solarModeActive = false;
          geoCoordinates = null;
          applyTheme();
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 3600000 },
      );
    }
    applyTheme();
    $("scalePreset").value = currentPreset;
    renderGradeEditor();
    addCourseRow();
    addLabRow();
    renderScenarios();
    renderAll();
    setFocusDuration($("focusDuration").value);
    window.setInterval(() => {
      if (focus.active) tickFocus();
      renderExams();
      applyTheme();
      syncFocusDay();
    }, 1000);
    // Save focus data after closing/reloading the tab, without a server.
    window.addEventListener("pagehide", () => {
      if (focus.active) tickFocus();
      persist();
    });
    initWater();
  }

  initialise();
})();
