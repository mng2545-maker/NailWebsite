/* =========================================================
   SALON SETTINGS: edit these to update the site.
   ========================================================= */
const SALON = {
  name: "Jenny Nail Salon",
  address: "6309 N Canfield Ave, Chicago, IL", // TODO: confirm with Jenny
  phone: "", // TODO: e.g. "(773) 555-1234"
  email: "", // TODO: where booking requests should go if no endpoint is set
  // Paste a form endpoint (Formspree, Google Apps Script, etc.) to receive bookings automatically.
  bookingEndpoint: "",
  // Opening hours, 24h "HH:MM". null = closed. 0 = Sunday. TODO: confirm real hours.
  hours: {
    0: ["10:00", "18:00"],
    1: ["09:30", "19:30"],
    2: ["09:30", "19:30"],
    3: ["09:30", "19:30"],
    4: ["09:30", "19:30"],
    5: ["09:30", "19:30"],
    6: ["09:30", "19:00"],
  },
  slotMinutes: 30,
  daysAhead: 21,
};

// Prices from the salon's Google listing. `mins` is the time blocked on the calendar.
// `popular: true` puts a service in the "Most booked" quick picks.
const SERVICES = [
  { cat: "Manicures", items: [
    { id: "gel-mani", name: "Gel manicure", desc: "No chip", price: "$45", mins: 45, popular: true },
    { id: "french-mani", name: "French manicure", price: "From $15", mins: 30 },
    { id: "russian-mani", name: "Russian manicure", price: "$10", mins: 30 },
    { id: "cut-file", name: "Nail cut & filing", price: "$25", mins: 20 },
  ]},
  { cat: "Pedicures", items: [
    { id: "pedi", name: "Pedicure", desc: "Regular pedi, no chip", price: "$50", mins: 45, popular: true },
    { id: "pedi-deluxe", name: "Deluxe pedicure", desc: "Deluxe pedi, no chip", price: "$55", mins: 60 },
  ]},
  { cat: "Enhancements", items: [
    { id: "gel-x", name: "Gel X", desc: "Soft gel extensions", price: "$70", mins: 75, popular: true },
    { id: "overlay", name: "Overlay", desc: "Hard gel", price: "$70", mins: 60 },
  ]},
  { cat: "Add-ons & more", items: [
    { id: "chrome", name: "Chrome", price: "$20", mins: 15 },
    { id: "designs", name: "Nail designs", desc: "Per nail", price: "From $5", mins: 15 },
    { id: "soak-off", name: "Soak off", desc: "No chip $5, Gel X or hard gel $10 with a service. $15 / $20 on its own.", price: "From $5", mins: 15 },
    { id: "waxing", name: "Waxing", desc: "Price varies", price: "Varies", mins: 15 },
  ]},
];

// Gallery: set `photo` to a file in /images once you have it, e.g. "images/work-1.jpg".
const GALLERY = [
  { label: "Cherry gel", c: "#efd9d2", n: "#9e1530", photo: "images/work-1.jpg" },
  { label: "Chrome", c: "#2f2a2d", n: "", cls: "chrome", photo: "images/work-2.jpg" },
  { label: "Milky French", c: "#d9c2b8", n: "", cls: "french", photo: "images/work-3.jpg" },
  { label: "Rose nude", c: "#5a2a35", n: "#e7b2a8", photo: "images/work-4.jpg" },
  { label: "Gel X almond", c: "#f1e3dc", n: "#c8243f", photo: "images/work-5.jpg" },
  { label: "Mocha", c: "#e9d3c7", n: "#6b3b2e", photo: "images/work-6.jpg" },
  { label: "Lilac", c: "#3a2029", n: "#c7a6d6", photo: "images/work-7.jpg" },
];

const HERO_NAILS = [
  { c: "#e7b2a8" }, { c: "#9e1530" }, { cls: "chrome" }, { c: "#c8243f" }, { cls: "french" }, { c: "#6b3b2e" }, { c: "#c7a6d6" },
];

/* ========================================================= */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const allServices = SERVICES.flatMap((g) => g.items);
const byId = (id) => allServices.find((s) => s.id === id);
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const fmtTime = (mins) => {
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const fmtDate = (d) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const fmtShort = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const priceNum = (p) => { const m = p.match(/\d+/); return m ? Number(m[0]) : 0; };
const isExact = (p) => /^\$\d+/.test(p);
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };

function slotsFor(date, need) {
  const h = SALON.hours[date.getDay()];
  if (!h) return [];
  const open = toMin(h[0]), close = toMin(h[1]);
  const earliest = dateKey(date) === dateKey(new Date()) ? nowMin() + 30 : 0;
  const out = [];
  for (let t = open; t + need <= close; t += SALON.slotMinutes) if (t >= earliest) out.push(t);
  return out;
}

function nextOpening() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  for (let i = 0; i < 14; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const s = slotsFor(d, 45);
    if (s.length) return { d, t: s[0], i };
  }
  return null;
}

/* ---------- Page ---------- */
function renderPage() {
  // Hero polish fan
  const n = HERO_NAILS.length;
  $("#hero-nails").innerHTML = HERO_NAILS.map((x, k) => {
    const r = (k - (n - 1) / 2) * 16;
    return `<div class="nail ${x.cls || ""}" style="--r:${r}deg;--k:${k};--c:${x.c || "#ccc"}"><div class="nail-shape"></div></div>`;
  }).join("");

  // Marquee (doubled for a seamless loop)
  const words = ["Gel manicures", "Gel X", "Pedicures", "Chrome", "Nail art", "Russian manicures", "Hard gel overlays", "Waxing"];
  const half = words.map((w) => `<span>${w}</span>`).join("");
  $("#marquee").innerHTML = half + half;

  // Services
  $("#service-list").innerHTML = SERVICES.map((g, gi) => `
    <div class="service-group" data-reveal style="--d:${(gi % 2) * 0.1}s">
      <h3>${g.cat}</h3>
      ${g.items.map((s) => `
        <button class="service-row" data-book-service="${s.id}">
          <span class="svc-name">${s.name}${s.popular ? '<span class="tag">Popular</span>' : ""}</span>
          ${s.desc ? `<span class="svc-desc">${s.desc}</span>` : ""}
          <span class="svc-price"><span class="svc-book">Book</span>${s.price}</span>
        </button>`).join("")}
    </div>`).join("");

  // Gallery
  $("#work-track").innerHTML = GALLERY.map((g, k) => `
    <figure class="work-card ${g.cls || ""}" style="--c:${g.c};--n:${g.n};--k:${k}">
      <div class="bg"></div><div class="big-nail"></div>
      <figcaption>${g.label}</figcaption>
    </figure>`).join("");
  GALLERY.forEach((g, k) => {
    if (!g.photo) return;
    const img = new Image();
    img.onload = () => {
      const card = $$(".work-card")[k];
      card.classList.add("has-photo");
      $(".bg", card).style.backgroundImage = `url("${g.photo}")`;
      $(".work-note").hidden = true;
    };
    img.src = g.photo;
  });
  const heroImg = new Image();
  heroImg.onload = () => {
    const el = $(".hero-photo");
    el.style.backgroundImage = `url("${heroImg.src}")`;
    el.classList.add("has"); $(".hero-art").classList.add("photo-ready");
  };
  heroImg.src = "images/hero.jpg";

  // Hours + live status
  const today = new Date().getDay();
  $("#hours-list").innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = SALON.hours[d];
    return `<li class="${d === today ? "today" : ""}"><span>${DAY_NAMES[d]}</span><span>${h ? `${fmtTime(toMin(h[0]))} – ${fmtTime(toMin(h[1]))}` : "Closed"}</span></li>`;
  }).join("");
  const h = SALON.hours[today];
  const openNow = h && nowMin() >= toMin(h[0]) && nowMin() < toMin(h[1]);
  $("#open-status").innerHTML = openNow
    ? `<span class="pulse"></span>Open now until ${fmtTime(toMin(h[1]))}`
    : `<span class="pulse closed"></span>Closed right now`;

  // Next opening (hero)
  const nx = nextOpening();
  $("#next-open-text").textContent = nx
    ? `Next opening: ${nx.i === 0 ? "today" : nx.i === 1 ? "tomorrow" : DAY_NAMES[nx.d.getDay()]} at ${fmtTime(nx.t)}`
    : "Call to book";
  if (!nx) $("#next-open .pulse").classList.add("closed");

  // Contact
  $$('[data-salon="address"]').forEach((el) => (el.textContent = SALON.address));
  $$('[data-salon="phone-link"]').forEach((el) => {
    el.textContent = SALON.phone || "the salon";
    if (SALON.phone) el.href = `tel:${SALON.phone.replace(/[^\d+]/g, "")}`;
  });
  const q = encodeURIComponent(`${SALON.name}, ${SALON.address}`);
  $('[data-salon="maps-link"]').href = `https://www.google.com/maps/search/?api=1&query=${q}`;
  $("#map").src = `https://www.google.com/maps?q=${q}&output=embed`;
  $("#year").textContent = new Date().getFullYear();
}

/* ---------- Motion: intro, header, reveals ---------- */
function startMotion() {
  const go = () => document.body.classList.add("loaded");
  if (reduceMotion) go();
  else if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(() => setTimeout(go, 350));
  else setTimeout(go, 500);
  setTimeout(() => $(".curtain")?.remove(), 2600);

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
  $$("[data-reveal], #work-track").forEach((el) => io.observe(el));

  const header = $("#header"), floatBtn = $("#float-book"), hero = $(".hero");
  let lastY = scrollY, ticking = false;
  const onScroll = () => {
    const y = scrollY;
    header.classList.toggle("scrolled", y > 20);
    header.classList.toggle("hide", y > lastY && y > 300 && !$("#booking").classList.contains("open"));
    floatBtn.classList.toggle("show", y > hero.offsetHeight * 0.6);
    lastY = y; ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
  onScroll();

  // Gallery arrows
  const track = $("#work-track");
  const step = () => (track.querySelector(".work-card")?.offsetWidth || 300) + 19;
  $("#work-prev").addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
  $("#work-next").addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") track.scrollBy({ left: step(), behavior: "smooth" });
    if (e.key === "ArrowLeft") track.scrollBy({ left: -step(), behavior: "smooth" });
  });
}

/* ---------- Booking ---------- */
const state = { step: 1, services: new Set(), day: null, time: null, days: [] };
const totalMins = () => [...state.services].reduce((t, id) => t + byId(id).mins, 0);
const steps = { 1: 0.18, 2: 0.55, 3: 0.85, 4: 1 };

function openBooking(preselect) {
  if (state.step === 4) resetBooking();
  if (preselect) state.services.add(preselect);
  renderPicks();
  goTo(state.step, 0);
  const b = $("#booking");
  b.classList.add("open"); b.setAttribute("aria-hidden", "false");
  document.body.classList.add("no-scroll");
  $("#header").classList.remove("hide");
  setTimeout(() => $("#booking-close").focus({ preventScroll: true }), 80);
}
function closeBooking() {
  const b = $("#booking");
  b.classList.remove("open"); b.setAttribute("aria-hidden", "true");
  document.body.classList.remove("no-scroll");
  if (state.step === 4) setTimeout(resetBooking, 700);
}
function resetBooking() {
  state.step = 1; state.services = new Set(); state.day = null; state.time = null;
  $("#details-form").reset();
  $("#form-error").hidden = true;
}

function renderPicks() {
  $("#quick").innerHTML = allServices.filter((s) => s.popular).map((s) => `
    <button class="quick-card" data-id="${s.id}" aria-pressed="${state.services.has(s.id)}">
      <strong>${s.name}</strong><span>${s.price}</span>
    </button>`).join("");
  $("#pick-list").innerHTML = SERVICES.map((g) => `
    <p class="pick-cat">${g.cat}</p>
    ${g.items.map((s) => `
      <button class="pick" data-id="${s.id}" aria-pressed="${state.services.has(s.id)}">
        <span class="pick-box"></span>
        <span class="pick-main">${s.name}${s.desc ? `<small>${s.desc}</small>` : ""}</span>
        <span class="pick-price">${s.price}</span>
      </button>`).join("")}`).join("");
}

function toggleService(id) {
  state.services.has(id) ? state.services.delete(id) : state.services.add(id);
  $$(`[data-id="${id}"]`).forEach((b) => b.setAttribute("aria-pressed", state.services.has(id)));
  updateFoot(true);
}

function renderDays() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  state.days = Array.from({ length: SALON.daysAhead }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const need = Math.max(totalMins(), SALON.slotMinutes);
  if (!state.day || !slotsFor(state.day, need).length) state.day = state.days.find((d) => slotsFor(d, need).length) || state.days[0];
  $("#days").innerHTML = state.days.map((d, i) => {
    const closed = !slotsFor(d, need).length;
    const label = i === 0 ? "Today" : i === 1 ? "Tmrw" : d.toLocaleDateString("en-US", { weekday: "short" });
    return `<button class="day ${closed ? "closed" : ""}" role="option" data-i="${i}" aria-selected="${dateKey(d) === dateKey(state.day)}">
      <small>${label}</small><strong>${d.getDate()}</strong><small>${d.toLocaleDateString("en-US", { month: "short" })}</small></button>`;
  }).join("");
  renderTimes();
  const sel = $('.day[aria-selected="true"]');
  if (sel) $("#days").scrollLeft = Math.max(0, sel.offsetLeft - 8);
}

function renderTimes() {
  const times = slotsFor(state.day, Math.max(totalMins(), SALON.slotMinutes));
  if (!times.includes(state.time)) state.time = null;
  $("#times-label").textContent = times.length ? `${fmtDate(state.day)} · ${times.length} openings` : "";
  $("#times").innerHTML = times.map((t, k) =>
    `<button class="time" role="option" data-t="${t}" style="--k:${k}" aria-selected="${t === state.time}">${fmtTime(t)}</button>`).join("");
  $("#times-empty").hidden = times.length > 0;
  updateFoot();
}

function goTo(step, dir = 1) {
  state.step = step;
  $$(".step").forEach((s) => {
    const on = Number(s.dataset.step) === step;
    s.hidden = !on;
    s.classList.remove("enter-fwd", "enter-back");
    if (on && dir && !reduceMotion) { void s.offsetWidth; s.classList.add(dir > 0 ? "enter-fwd" : "enter-back"); }
  });
  $$("#steps li").forEach((li) => {
    const n = Number(li.dataset.step);
    li.classList.toggle("active", n === step);
    li.classList.toggle("complete", n < step);
  });
  $("#progress-bar").style.width = `${steps[step] * 100}%`;
  $("#booking-back").classList.toggle("on", step > 1 && step < 4);
  $("#booking-foot").hidden = step === 4;
  $("#steps").hidden = step === 4;
  if (step === 2) renderDays();
  if (step === 3) setTimeout(() => $("#f-name").focus({ preventScroll: true }), 400);
  $("#booking-body").scrollTop = 0;
  updateFoot();
}

let shownTotal = 0, tweenId = 0;
function tweenTotal(to, el, prefix) {
  const from = shownTotal, t0 = performance.now(), id = ++tweenId;
  const dur = reduceMotion ? 0 : 420;
  const tick = (t) => {
    if (id !== tweenId) return;
    const p = dur ? Math.min(1, Math.max(0, (t - t0) / dur)) : 1;
    shownTotal = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    el.textContent = `${prefix}$${shownTotal}`;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function updateFoot(bump) {
  const ids = [...state.services];
  const main = $("#summary-main"), sub = $("#summary-sub"), next = $("#booking-next");
  if (!ids.length) {
    tweenId++; shownTotal = 0;
    main.textContent = "Choose a service"; sub.textContent = "";
  } else {
    const svc = ids.map(byId);
    const total = svc.reduce((t, s) => t + priceNum(s.price), 0);
    const prefix = svc.every((s) => isExact(s.price)) ? "" : "From ";
    if (state.step === 1) {
      tweenTotal(total, main, prefix);
      sub.textContent = `${svc.length} service${svc.length > 1 ? "s" : ""} · about ${totalMins()} min`;
    } else {
      tweenId++; shownTotal = total;
      main.textContent = `${prefix}$${total}`;
      sub.textContent = state.time != null ? `${fmtShort(state.day)} at ${fmtTime(state.time)}` : svc.map((s) => s.name).join(", ");
    }
    if (bump && !reduceMotion) { main.classList.remove("bump"); void main.offsetWidth; main.classList.add("bump"); }
  }
  const label = $("span", next);
  if (state.step === 1) { label.textContent = "Pick a time"; next.disabled = !ids.length; }
  if (state.step === 2) { label.textContent = "Continue"; next.disabled = state.time == null; }
  if (state.step === 3) { label.textContent = "Confirm booking"; next.disabled = false; }
}

async function submitBooking() {
  const form = $("#details-form");
  const data = Object.fromEntries(new FormData(form));
  const err = $("#form-error");
  $$("input", form).forEach((i) => i.classList.remove("invalid"));
  const bad = [];
  if (!data.name.trim()) bad.push("name");
  if (data.phone.replace(/\D/g, "").length < 10) bad.push("phone");
  if (data.email && !/^\S+@\S+\.\S+$/.test(data.email)) bad.push("email");
  if (bad.length) {
    bad.forEach((n) => { const el = form.elements[n]; void el.offsetWidth; el.classList.add("invalid"); });
    err.textContent = bad.includes("phone") ? "Add your name and a phone number so we can confirm." : "Please check the highlighted fields.";
    err.hidden = false; form.elements[bad[0]].focus();
    return;
  }
  err.hidden = true;

  const svc = [...state.services].map(byId);
  const services = svc.map((s) => s.name);
  const total = svc.reduce((t, s) => t + priceNum(s.price), 0);
  const prefix = svc.every((s) => isExact(s.price)) ? "" : "From ";
  const booking = {
    services, date: dateKey(state.day), dateLabel: fmtDate(state.day), time: fmtTime(state.time),
    durationMinutes: totalMins(), estimate: `${prefix}$${total}`, name: data.name.trim(), phone: data.phone.trim(),
    email: data.email.trim(), notes: data.notes.trim(), createdAt: new Date().toISOString(),
  };

  const next = $("#booking-next");
  next.disabled = true; $("span", next).textContent = "Booking…";
  let sent = false;
  if (SALON.bookingEndpoint) {
    try {
      const res = await fetch(SALON.bookingEndpoint, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(booking),
      });
      sent = res.ok;
    } catch (_) { sent = false; }
    if (!sent) {
      err.textContent = "We couldn't send that. Please try again, or call the salon.";
      err.hidden = false; updateFoot(); return;
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem("jenny-bookings") || "[]");
    saved.push(booking); localStorage.setItem("jenny-bookings", JSON.stringify(saved));
  } catch (_) {}

  const card = `<div class="done-card">
      <div><span>When</span><span>${esc(booking.dateLabel)}, ${esc(booking.time)}</span></div>
      <div><span>Services</span><span>${esc(services.join(", "))}</span></div>
      <div><span>Estimate</span><span>${esc(booking.estimate)}</span></div>
      <div><span>Name</span><span>${esc(booking.name)}</span></div>
    </div>`;

  if (sent) {
    $("#done-title").textContent = `See you soon, ${booking.name.split(" ")[0]}!`;
    $("#done-text").innerHTML = card;
  } else {
    const body = `New booking request\n${services.join(", ")}\n${booking.dateLabel} at ${booking.time}\n${booking.name} · ${booking.phone}${booking.email ? " · " + booking.email : ""}${booking.notes ? "\nNotes: " + booking.notes : ""}`;
    const sms = SALON.phone ? `sms:${SALON.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(body)}` : null;
    const mail = SALON.email ? `mailto:${SALON.email}?subject=${encodeURIComponent("Booking request: " + booking.dateLabel)}&body=${encodeURIComponent(body)}` : null;
    $("#done-title").textContent = "One last tap";
    $("#done-text").innerHTML = card + (sms || mail
      ? `<p class="done-msg">Send this to the salon to lock in your spot.</p><div class="done-actions">${sms ? `<a class="btn btn-accent" href="${sms}"><span>Text the salon</span></a>` : ""}${mail ? `<a class="btn btn-line" href="${mail}"><span>Email instead</span></a>` : ""}</div>`
      : `<p class="done-msg">Please call the salon to confirm your appointment.</p>`);
  }
  goTo(4);
}

/* ---------- Events ---------- */
document.addEventListener("click", (e) => {
  const t = e.target.closest("button, a");
  if (!t) return;
  if (t.matches("[data-open-booking]")) { e.preventDefault(); openBooking(); }
  else if (t.matches("[data-book-service]")) openBooking(t.dataset.bookService);
  else if (t.matches(".pick, .quick-card")) toggleService(t.dataset.id);
  else if (t.matches(".day")) {
    state.day = state.days[Number(t.dataset.i)];
    $$(".day").forEach((d) => d.setAttribute("aria-selected", d === t));
    renderTimes();
  } else if (t.matches(".time")) {
    state.time = Number(t.dataset.t);
    $$(".time").forEach((b) => b.setAttribute("aria-selected", b === t));
    updateFoot();
  } else if (t.id === "booking-next") {
    if (state.step < 3) goTo(state.step + 1, 1); else submitBooking();
  } else if (t.id === "booking-back") goTo(state.step - 1, -1);
  else if (t.id === "booking-close" || t.id === "done-btn") closeBooking();
});
$("#booking-backdrop").addEventListener("click", closeBooking);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#booking").classList.contains("open")) closeBooking();
});
$("#details-form").addEventListener("submit", (e) => { e.preventDefault(); submitBooking(); });

renderPage();
startMotion();
