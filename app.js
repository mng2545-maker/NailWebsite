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
const SERVICES = [
  { cat: "Manicures", items: [
    { id: "gel-mani", name: "Gel manicure", desc: "No chip", price: "$45", mins: 45 },
    { id: "french-mani", name: "French manicure", price: "From $15", mins: 30 },
    { id: "russian-mani", name: "Russian manicure", price: "$10", mins: 30 },
    { id: "cut-file", name: "Nail cut & filing", price: "$25", mins: 20 },
  ]},
  { cat: "Pedicures", items: [
    { id: "pedi", name: "Pedicure", desc: "Regular pedi, no chip", price: "$50", mins: 45 },
    { id: "pedi-deluxe", name: "Deluxe pedicure", desc: "Deluxe pedi, no chip", price: "$55", mins: 60 },
  ]},
  { cat: "Enhancements", items: [
    { id: "gel-x", name: "Gel X", price: "$70", mins: 75 },
    { id: "overlay", name: "Overlay", desc: "Hard gel", price: "$70", mins: 60 },
  ]},
  { cat: "Add-ons & more", items: [
    { id: "chrome", name: "Chrome", price: "$20", mins: 15 },
    { id: "designs", name: "Nail designs", desc: "Per nail", price: "From $5", mins: 15 },
    { id: "soak-off", name: "Soak off", desc: "No chip $5 / Gel X or hard gel $10 with service. $15 / $20 soak off only.", price: "From $5", mins: 15 },
    { id: "waxing", name: "Waxing", desc: "Price varies", price: "Varies", mins: 15 },
  ]},
];

// Drop photos into /images and list them here.
const GALLERY = [
  "images/work-1.jpg", "images/work-2.jpg", "images/work-3.jpg", "images/work-4.jpg",
  "images/work-5.jpg", "images/work-6.jpg", "images/work-7.jpg", "images/work-8.jpg",
];

/* ========================================================= */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const allServices = SERVICES.flatMap((g) => g.items);
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const fmtTime = (mins) => {
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const fmtDate = (d) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Page content ---------- */
function renderPage() {
  $("#service-list").innerHTML = SERVICES.map((g) => `
    <div class="service-group">
      <h3>${g.cat}</h3>
      ${g.items.map((s) => `
        <button class="service-row" data-book-service="${s.id}">
          <span><span class="service-name">${s.name}</span>${s.desc ? `<span class="service-desc">${s.desc}</span>` : ""}</span>
          <span class="service-price">${s.price}</span>
        </button>`).join("")}
    </div>`).join("");

  $("#gallery-grid").innerHTML = GALLERY.map((src) =>
    `<div class="photo" data-photo="${src}" role="img" aria-label="Nail work by Jenny Nail Salon"></div>`).join("");

  // Load real photos if they exist; otherwise keep the soft gradient placeholder.
  $$("[data-photo]").forEach((el) => {
    const img = new Image();
    img.onload = () => { el.style.backgroundImage = `url("${el.dataset.photo}")`; };
    img.src = el.dataset.photo;
  });

  const today = new Date().getDay();
  $("#hours-list").innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = SALON.hours[d];
    return `<li class="${d === today ? "today" : ""}"><span>${DAY_NAMES[d]}</span><span>${h ? `${fmtTime(toMin(h[0]))} – ${fmtTime(toMin(h[1]))}` : "Closed"}</span></li>`;
  }).join("");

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

/* ---------- Booking ---------- */
const state = { step: 1, services: new Set(), day: null, time: null };
const totalMins = () => [...state.services].reduce((t, id) => t + allServices.find((s) => s.id === id).mins, 0);

function openBooking(preselect) {
  if (preselect) state.services.add(preselect);
  if (state.step === 4) resetBooking(preselect);
  renderPicks();
  goTo(state.step);
  $("#booking").classList.add("open");
  $("#booking").setAttribute("aria-hidden", "false");
  document.body.classList.add("no-scroll");
  setTimeout(() => $("#booking-next").focus({ preventScroll: true }), 50);
}
function closeBooking() {
  $("#booking").classList.remove("open");
  $("#booking").setAttribute("aria-hidden", "true");
  document.body.classList.remove("no-scroll");
  if (state.step === 4) resetBooking();
}
function resetBooking(preselect) {
  state.step = 1; state.services = new Set(preselect ? [preselect] : []); state.day = null; state.time = null;
  $("#details-form").reset();
}

function renderPicks() {
  $("#pick-list").innerHTML = SERVICES.map((g) => `
    <p class="pick-cat">${g.cat}</p>
    ${g.items.map((s) => `
      <button class="pick" data-id="${s.id}" aria-pressed="${state.services.has(s.id)}">
        <span class="pick-box">✓</span>
        <span class="pick-main">${s.name}${s.desc ? `<small>${s.desc}</small>` : ""}</span>
        <span class="pick-price">${s.price}</span>
      </button>`).join("")}`).join("");
}

function availableTimes(date) {
  const h = SALON.hours[date.getDay()];
  if (!h) return [];
  const open = toMin(h[0]), close = toMin(h[1]);
  const need = Math.max(totalMins(), SALON.slotMinutes);
  const now = new Date();
  const isToday = dateKey(date) === dateKey(now);
  const earliest = isToday ? now.getHours() * 60 + now.getMinutes() + 30 : 0;
  const out = [];
  for (let t = open; t + need <= close; t += SALON.slotMinutes) if (t >= earliest) out.push(t);
  return out;
}

function renderDays() {
  const days = [];
  const start = new Date(); start.setHours(0, 0, 0, 0);
  for (let i = 0; i < SALON.daysAhead; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  if (!state.day) state.day = days.find((d) => availableTimes(d).length) || days[0];
  $("#days").innerHTML = days.map((d, i) => {
    const closed = !availableTimes(d).length;
    const label = i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" });
    return `<button class="day ${closed ? "closed" : ""}" role="option" data-key="${dateKey(d)}" aria-selected="${dateKey(d) === dateKey(state.day)}">
      <small>${label}</small><strong>${d.getDate()}</strong><small>${d.toLocaleDateString("en-US", { month: "short" })}</small></button>`;
  }).join("");
  $("#days").dataset.dates = JSON.stringify(days.map((d) => d.getTime()));
  renderTimes();
  const sel = $('.day[aria-selected="true"]');
  if (sel) sel.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function renderTimes() {
  const times = availableTimes(state.day);
  if (!times.includes(state.time)) state.time = null;
  $("#times").innerHTML = times.map((t) =>
    `<button class="time" role="option" data-t="${t}" aria-selected="${t === state.time}">${fmtTime(t)}</button>`).join("");
  $("#times-empty").hidden = times.length > 0;
  updateFoot();
}

function goTo(step) {
  state.step = step;
  $$(".step").forEach((s) => (s.hidden = Number(s.dataset.step) !== step));
  $$("#steps li").forEach((li) => {
    const n = Number(li.dataset.step);
    li.classList.toggle("active", n === step);
    li.classList.toggle("complete", n < step);
  });
  $("#booking-back").style.visibility = step > 1 && step < 4 ? "visible" : "hidden";
  $("#booking-foot").hidden = step === 4;
  $("#steps").hidden = step === 4;
  if (step === 2) renderDays();
  if (step === 3) setTimeout(() => $('#details-form [name="name"]').focus({ preventScroll: true }), 260);
  $(".booking-body").scrollTop = 0;
  updateFoot();
}

function summaryText() {
  const names = [...state.services].map((id) => allServices.find((s) => s.id === id).name);
  if (!names.length) return "No service selected";
  let txt = `<strong>${names.join(", ")}</strong>`;
  if (state.step >= 2 && state.time != null) txt += `<br>${state.day.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at ${fmtTime(state.time)}`;
  else txt += `<br>About ${totalMins()} min`;
  return txt;
}

function updateFoot() {
  $("#summary").innerHTML = summaryText();
  const next = $("#booking-next");
  if (state.step === 1) { next.textContent = "Choose a time"; next.disabled = state.services.size === 0; }
  if (state.step === 2) { next.textContent = "Continue"; next.disabled = state.time == null; }
  if (state.step === 3) { next.textContent = "Confirm booking"; next.disabled = false; }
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
    bad.forEach((n) => form.elements[n].classList.add("invalid"));
    err.textContent = bad.includes("phone") ? "Please enter your name and a valid phone number." : "Please check the highlighted fields.";
    err.hidden = false;
    form.elements[bad[0]].focus();
    return;
  }
  err.hidden = true;

  const services = [...state.services].map((id) => allServices.find((s) => s.id === id).name);
  const booking = {
    services, date: dateKey(state.day), dateLabel: fmtDate(state.day), time: fmtTime(state.time),
    durationMinutes: totalMins(), name: data.name.trim(), phone: data.phone.trim(),
    email: data.email.trim(), notes: data.notes.trim(), createdAt: new Date().toISOString(),
  };

  const next = $("#booking-next");
  next.disabled = true; next.textContent = "Booking…";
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
      err.textContent = "Something went wrong sending your booking. Please try again or call the salon.";
      err.hidden = false; updateFoot(); return;
    }
  }

  // Keep a local copy so the client can see it again on this device.
  try {
    const saved = JSON.parse(localStorage.getItem("jenny-bookings") || "[]");
    saved.push(booking); localStorage.setItem("jenny-bookings", JSON.stringify(saved));
  } catch (_) {}

  const when = `${esc(booking.dateLabel)} at ${esc(booking.time)}`;
  if (sent) {
    $("#done-text").innerHTML = `See you ${when}, ${esc(booking.name.split(" ")[0])}.<br>${esc(services.join(", "))}`;
  } else {
    // No endpoint yet: hand the request to the salon by text or email.
    const body = `New booking request\n${services.join(", ")}\n${booking.dateLabel} at ${booking.time}\n${booking.name} · ${booking.phone}${booking.email ? " · " + booking.email : ""}${booking.notes ? "\nNotes: " + booking.notes : ""}`;
    const sms = SALON.phone ? `sms:${SALON.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(body)}` : null;
    const mail = SALON.email ? `mailto:${SALON.email}?subject=${encodeURIComponent("Booking request: " + booking.dateLabel)}&body=${encodeURIComponent(body)}` : null;
    $(".done h3").textContent = "Almost done!";
    $("#done-text").innerHTML = `${esc(services.join(", "))}<br>${when}<br><br>` +
      (sms || mail
        ? `Send your request to the salon to lock it in:<br><br>${sms ? `<a class="btn btn-primary" href="${sms}">Text the salon</a> ` : ""}${mail ? `<a class="btn btn-ghost" href="${mail}">Email instead</a>` : ""}`
        : "Please call the salon to confirm your appointment.");
  }
  if (sent) $(".done h3").textContent = "You're booked!";
  goTo(4);
}

/* ---------- Events ---------- */
document.addEventListener("click", (e) => {
  const t = e.target.closest("button, a");
  if (!t) return;
  if (t.matches("[data-open-booking]")) { e.preventDefault(); openBooking(); }
  else if (t.matches("[data-book-service]")) openBooking(t.dataset.bookService);
  else if (t.matches("[data-close-booking]")) closeBooking();
  else if (t.matches(".pick")) {
    const id = t.dataset.id;
    state.services.has(id) ? state.services.delete(id) : state.services.add(id);
    t.setAttribute("aria-pressed", state.services.has(id));
    updateFoot();
  } else if (t.matches(".day")) {
    const dates = JSON.parse($("#days").dataset.dates);
    state.day = new Date(dates.find((ms) => dateKey(new Date(ms)) === t.dataset.key));
    $$(".day").forEach((d) => d.setAttribute("aria-selected", d === t));
    renderTimes();
  } else if (t.matches(".time")) {
    state.time = Number(t.dataset.t);
    $$(".time").forEach((b) => b.setAttribute("aria-selected", b === t));
    updateFoot();
  } else if (t.id === "booking-next") {
    if (state.step < 3) goTo(state.step + 1); else submitBooking();
  } else if (t.id === "booking-back") goTo(state.step - 1);
});
// Close the backdrop on click (it's a div, not a button)
$(".booking-backdrop").addEventListener("click", closeBooking);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#booking").classList.contains("open")) closeBooking();
});
$("#details-form").addEventListener("submit", (e) => { e.preventDefault(); submitBooking(); });

renderPage();
