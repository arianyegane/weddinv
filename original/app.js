const shell = document.querySelector(".invitation");
const sections = [...document.querySelectorAll(".screen")];
const tabs = document.querySelector(".tabs");
const dialog = document.querySelector("#bale-dialog");
const preparedMessage = dialog.querySelector("#prepared-message");
const copyStatus = dialog.querySelector("#copy-status");
const baleName = invitation.baleUsername.trim().replace(/^(?:@|https:\/\/ble\.ir\/)/i, "").replace(/\/$/, "");
const baleUrl = /^[a-z\d_]+$/i.test(baleName) ? `https://ble.ir/${baleName}` : "";

for (const element of document.querySelectorAll("[data-field]")) {
  const value = invitation[element.dataset.field];
  if (value) element.textContent = value;
}

for (const element of document.querySelectorAll('[data-field="date"], [data-field="address"], [data-field="time"]')) {
  const text = element.textContent;
  const digitRuns = /[0-9۰-۹٠-٩]+(?:[/:.٫][0-9۰-۹٠-٩]+)*/gu;
  const content = document.createDocumentFragment();
  let cursor = 0;

  for (const match of text.matchAll(digitRuns)) {
    content.append(document.createTextNode(text.slice(cursor, match.index)));
    const digits = document.createElement("span");
    digits.className = "clear-digits";
    digits.dir = "ltr";
    digits.textContent = match[0];
    content.append(digits);
    cursor = match.index + match[0].length;
  }

  content.append(document.createTextNode(text.slice(cursor)));
  element.replaceChildren(content);
}

const coupleNames = `${invitation.bride} و ${invitation.groom}`;
document.title = `دعوت‌نامهٔ عروسی ${coupleNames}`;

const locationQuery = `${invitation.latitude},${invitation.longitude}`;

const venueMapImage = document.querySelector(".venue-map img");
const venueMapLink = document.querySelector(".venue-map .map-link");
if (venueMapLink && invitation.neshanUrl) venueMapLink.href = invitation.neshanUrl;
let mapZoom = 1;
document.querySelectorAll("[data-map-zoom]").forEach(button => {
  button.addEventListener("click", () => {
    mapZoom = Math.min(2.5, Math.max(1, mapZoom + (button.dataset.mapZoom === "in" ? 0.25 : -0.25)));
    venueMapImage.style.transform = `scale(${mapZoom})`;
  });
});

for (const [id, value] of [
  ["google-maps", invitation.googleMapsUrl || `https://www.google.com/maps/dir/?api=1&destination=${locationQuery}`],
  ["neshan", invitation.neshanUrl],
]) {
  if (!/^https:\/\//i.test(value)) continue;
  const link = document.getElementById(id);
  link.href = value;
  link.hidden = false;
  document.querySelector("#directions").hidden = false;
}

function showScreen(moveFocus = false) {
  const screen = sections.find(section => `#${section.id}` === location.hash) ?? sections[0];
  const isCover = screen.id === "cover";

  for (const section of sections) section.hidden = section !== screen;
  shell.toggleAttribute("data-cover", isCover);
  tabs.hidden = isCover;

  for (const link of tabs.querySelectorAll("a")) {
    if (link.hash === location.hash) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (dialog.open) dialog.close();
  if (moveFocus) {
    window.scrollTo(0, 0);
    screen.tabIndex = -1;
    screen.focus({ preventScroll: true });
  }
}

showScreen();
window.addEventListener("hashchange", () => showScreen(true));

const openBale = dialog.querySelector("#open-bale");
if (baleUrl) {
  openBale.href = baleUrl;
  openBale.hidden = false;
}
dialog.querySelector("#bale-instructions").textContent = baleUrl
  ? "متن را کپی کنید، گفت‌وگو را در بله باز کنید و پیام را همان‌جا بفرستید."
  : "شناسهٔ میزبان در بله هنوز تنظیم نشده است. می‌توانید متن را کپی کنید.";

function readGuestMessage(form) {
  const fields = new FormData(form);
  const type = form.dataset.message;
  const name = String(fields.get("guestName") ?? "").trim();
  const text = String(fields.get(type === "rsvp" ? "attendance" : "note") ?? "").trim();
  const blankField = !name ? form.elements.guestName : !text && form.elements.note;

  if (blankField) {
    blankField.setCustomValidity("لطفاً این قسمت را کامل کنید.");
    blankField.reportValidity();
    return null;
  }
  const notes = fields.get("notes")?.trim();
  return { type, name, text, notes };
}

for (const form of document.querySelectorAll(".guest-form")) {
  const status = form.querySelector(".form-status");
  const submitButton = form.querySelector('[type="submit"]');
  const manualButton = form.querySelector(".manual-send");
  const controls = form.querySelectorAll("input, textarea, button");
  const declineNote = form.querySelector(".decline-note");

  function syncDeclineNote() {
    if (!declineNote) return;
    const declined = Boolean(form.querySelector("input[data-decline]:checked"));
    declineNote.hidden = !declined;
    form.elements.notes.disabled = !declined;
  }

  syncDeclineNote();

  form.addEventListener("input", event => {
    event.target.setCustomValidity("");
    if (event.target.name === "attendance") syncDeclineNote();
    status.textContent = "";
    manualButton.hidden = true;
  });

  manualButton.addEventListener("click", () => {
    if (!form.reportValidity()) return;
    const message = readGuestMessage(form);
    if (!message) return;
    const title = message.type === "rsvp" ? "تأیید حضور در جشن" : "پیام دفتر یادبود";
    const lines = [`${title} ${coupleNames}`, `نام مهمان: ${message.name}`, message.text];
    if (message.notes) lines.push(`توضیحات: ${message.notes}`);
    preparedMessage.value = lines.join("\n");
    copyStatus.textContent = "";
    dialog.showModal();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const message = readGuestMessage(form);
    if (!message) return;

    manualButton.hidden = true;
    status.textContent = "در حال ارسال به بله…";
    for (const control of controls) control.disabled = true;

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(message),
      });
      if (response.status === 429) {
        status.textContent = "لطفاً کمی صبر کنید و دوباره تلاش کنید.";
        return;
      }
      if (!response.ok || (await response.json()).ok !== true) {
        status.textContent = "ارسال خودکار تأیید نشد.";
        manualButton.hidden = false;
        return;
      }
      form.reset();
      status.textContent = message.type === "rsvp" ? "پاسختان در بله ارسال شد." : "پیامتان در بله ارسال شد.";
    } catch {
      status.textContent = "ارسال خودکار تأیید نشد.";
      manualButton.hidden = false;
    } finally {
      for (const control of controls) control.disabled = false;
      syncDeclineNote();
    }
  });
}

dialog.querySelector("#copy-message").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(preparedMessage.value);
    copyStatus.textContent = "متن کپی شد.";
  } catch {
    preparedMessage.focus();
    preparedMessage.select();
    copyStatus.textContent = "متن انتخاب شد. برای کپی از گزینهٔ کپی دستگاه استفاده کنید.";
  }
});

const music = document.querySelector("#music");
const musicButton = document.querySelector(".music-control");
function updateMusicButton() {
  const label = music.paused ? "پخش موسیقی" : "توقف موسیقی";
  musicButton.setAttribute("aria-pressed", String(!music.paused));
  musicButton.setAttribute("aria-label", label);
  musicButton.title = label;
}
music.addEventListener("play", updateMusicButton);
music.addEventListener("pause", updateMusicButton);
musicButton.addEventListener("click", async () => {
  if (!music.paused) {
    music.pause();
    return;
  }
  try {
    music.volume = 0.42;
    await music.play();
  } catch {
    musicButton.title = "موسیقی در دسترس نیست";
  }
});

const swipeScreens = sections.filter(section => section.id !== "cover");
let swipeStart = null;

document.addEventListener("touchstart", event => {
  const target = event.target instanceof Element ? event.target : null;
  if (event.touches.length !== 1 || target?.closest("a, button, input, textarea, select, label, dialog, .tabs, .venue-map")) {
    swipeStart = null;
    return;
  }
  const touch = event.touches[0];
  swipeStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });

document.addEventListener("touchend", event => {
  if (!swipeStart || !location.hash || location.hash === "#cover") return;
  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - swipeStart.x;
  const deltaY = touch.clientY - swipeStart.y;
  swipeStart = null;

  if (Math.abs(deltaX) < 70 || Math.abs(deltaX) < Math.abs(deltaY) * 1.3) return;
  const currentIndex = swipeScreens.findIndex(section => `#${section.id}` === location.hash);
  const nextIndex = Math.max(0, Math.min(swipeScreens.length - 1, currentIndex + (deltaX < 0 ? 1 : -1)));
  if (nextIndex !== currentIndex) location.hash = swipeScreens[nextIndex].id;
}, { passive: true });
