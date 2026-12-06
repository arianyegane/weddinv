const design = document.documentElement.dataset.design;
if (design === "classic") {
  for (const template of document.querySelectorAll('template[data-design="classic"]')) {
    template.replaceWith(template.content);
  }
  for (const element of document.querySelectorAll("[data-classic-text]")) {
    element.textContent = element.dataset.classicText;
  }
}

const shell = document.querySelector(".invitation");
const main = shell.querySelector("main");
const sections = [...document.querySelectorAll(".screen")];
const tabs = document.querySelector(".tabs");
const tabLinks = [...tabs.querySelectorAll("a")];
const dialog = document.querySelector("#bale-dialog");
const installDialog = document.querySelector("#install-dialog");
const preparedMessage = dialog.querySelector("#prepared-message");
const copyStatus = dialog.querySelector("#copy-status");
const baleName = invitation.baleUsername.trim().replace(/^(?:@|https:\/\/ble\.ir\/)/i, "").replace(/\/$/, "");
const baleUrl = /^[a-z\d_]+$/i.test(baleName) ? `https://ble.ir/${baleName}` : "";
const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

for (const element of document.querySelectorAll("[data-field]")) {
  const value = invitation[element.dataset.field];
  if (value) element.textContent = value;
}

for (const element of document.querySelectorAll('[data-field="date"], [data-field="address"], [data-field="time"]')) {
  const text = element.textContent;
  const content = document.createDocumentFragment();
  let cursor = 0;

  for (const match of text.matchAll(/[0-9۰-۹٠-٩]+(?:[/:.٫][0-9۰-۹٠-٩]+)*/gu)) {
    content.append(text.slice(cursor, match.index));
    const digits = document.createElement("bdi");
    digits.className = "clear-digits";
    digits.dir = "ltr";
    digits.textContent = match[0];
    content.append(digits);
    cursor = match.index + match[0].length;
  }
  content.append(text.slice(cursor));
  element.replaceChildren(content);
}

const coupleNames = `${invitation.bride} و ${invitation.groom}`;
document.title = `دعوت‌نامهٔ عروسی ${coupleNames}`;

const startsAt = Date.parse(invitation.startsAt);
if (Number.isFinite(startsAt)) {
  const countdown = document.querySelector(".countdown");
  const units = [...countdown.querySelectorAll("[data-countdown-unit]")].map(element => ({
    element,
    seconds: Number(element.dataset.countdownUnit),
  }));
  const numbers = new Intl.NumberFormat("fa-IR", { useGrouping: false });

  function updateCountdown() {
    let remaining = Math.ceil((startsAt - Date.now()) / 1000);
    if (remaining <= 0) {
      countdown.querySelector(".countdown-units").hidden = true;
      countdown.querySelector(".countdown-started").hidden = false;
      window.clearInterval(countdownInterval);
      return;
    }

    for (const { element, seconds } of units) {
      const value = numbers.format(Math.floor(remaining / seconds));
      if (element.textContent !== value) element.textContent = value;
      remaining %= seconds;
    }
  }

  const countdownInterval = window.setInterval(updateCountdown, 1000);
  updateCountdown();
  countdown.hidden = false;
}

const { latitude, longitude } = invitation;
const coordinates = Number.isFinite(latitude) && Math.abs(latitude) <= 90
  && Number.isFinite(longitude) && Math.abs(longitude) <= 180 ? `${latitude},${longitude}` : "";
const googleMapsUrl = invitation.googleMapsUrl || (coordinates
  ? `https://www.google.com/maps/dir/?api=1&destination=${coordinates}`
  : "");

for (const [id, value] of [
  ["google-maps", googleMapsUrl],
  ["neshan", invitation.neshanUrl],
]) {
  if (!/^https:\/\//i.test(value)) continue;
  const link = document.getElementById(id);
  link.href = value;
  link.hidden = false;
  document.querySelector("#directions").hidden = false;
}

if (/^https:\/\//i.test(invitation.neshanUrl)) {
  const map = document.querySelector(".venue-map");
  const mapLink = map.querySelector(".map-link");
  const mapImage = map.querySelector("img");
  const zoomIn = map.querySelector('[data-map-zoom="in"]');
  const zoomOut = map.querySelector('[data-map-zoom="out"]');
  let zoom = 1;

  map.hidden = false;
  mapLink.href = invitation.neshanUrl;

  function changeZoom(amount) {
    zoom = Math.min(2.5, Math.max(1, zoom + amount));
    mapImage.style.transform = `scale(${zoom})`;
    zoomIn.disabled = zoom === 2.5;
    zoomOut.disabled = zoom === 1;
  }
  zoomIn.addEventListener("click", () => changeZoom(0.25));
  zoomOut.addEventListener("click", () => changeZoom(-0.25));

  // The HTTPS share link is an Android app link. iOS uses a separate URL scheme.
  if (isAppleMobile && coordinates) {
    mapLink.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const fallback = window.setTimeout(() => {
        document.removeEventListener("visibilitychange", cancelFallback);
        if (document.visibilityState === "visible" && location.hash === "#venue") {
          location.assign(mapLink.href);
        }
      }, 1500);
      function cancelFallback() {
        if (document.visibilityState !== "hidden") return;
        window.clearTimeout(fallback);
        document.removeEventListener("visibilitychange", cancelFallback);
      }
      document.addEventListener("visibilitychange", cancelFallback);
      location.assign(`neshan://?ll=${coordinates}`);
    });
  }
}

let activeTabIndex = -1;

function showScreen(moveFocus = false) {
  const screen = sections.find(section => `#${section.id}` === location.hash) ?? sections[0];
  const isCover = screen.id === "cover";
  const nextTabIndex = tabLinks.findIndex(link => link.hash === `#${screen.id}`);

  for (const section of sections) {
    section.hidden = section !== screen;
    delete section.dataset.slide;
  }
  if (activeTabIndex !== -1 && nextTabIndex !== -1 && activeTabIndex !== nextTabIndex) {
    screen.dataset.slide = nextTabIndex > activeTabIndex ? "next" : "previous";
  }
  activeTabIndex = nextTabIndex;
  shell.toggleAttribute("data-cover", isCover);
  tabs.hidden = isCover;
  tabs.style.setProperty("--active-tab", Math.max(0, activeTabIndex));

  for (const [index, link] of tabLinks.entries()) {
    if (index === activeTabIndex) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (dialog.open) dialog.close();
  if (!isCover && installDialog?.open) installDialog.close();
  if (moveFocus) {
    screen.scrollTop = 0;
    if (isCover) screen.querySelector(".cover-letter")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
    screen.tabIndex = -1;
    screen.focus({ preventScroll: true });
  }
}

showScreen();
window.addEventListener("hashchange", () => showScreen(true));

const installControl = document.querySelector(".install-control");
const standalone = window.matchMedia("(display-mode: standalone)");
const touchDevice = window.matchMedia("(pointer: coarse)");
const inAppMode = () => standalone.matches || navigator.standalone || Boolean(document.fullscreenElement);
if (installControl) {
  let installPrompt = null;
  if (isAppleMobile && !inAppMode()) installControl.hidden = false;
  window.addEventListener("beforeinstallprompt", event => {
    if (!touchDevice.matches || inAppMode()) return;
    event.preventDefault();
    installPrompt = event;
    installControl.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    installControl.hidden = true;
  });
  installControl.addEventListener("click", async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      installControl.hidden = true;
      await prompt.prompt().catch(() => {});
    } else if (isAppleMobile) {
      installDialog.showModal();
    }
  });
}

document.querySelector(".cover-button").addEventListener("click", event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (design === "mobile" && music.paused) playMusic();
  if (!touchDevice.matches || inAppMode() || !document.fullscreenEnabled) return;
  // Keep the link's normal navigation when the browser declines fullscreen.
  document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
});

let swipeStart = null;
main.addEventListener("touchstart", event => {
  swipeStart = null;
  if (activeTabIndex === -1 || event.touches.length !== 1
      || event.target.closest("a, button, input, textarea, select, label, .venue-map")) return;
  const touch = event.touches[0];
  // Leave the screen edges available for the browser's own navigation gestures.
  if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
  swipeStart = { x: touch.clientX, y: touch.clientY, id: touch.identifier, tabIndex: activeTabIndex };
}, { passive: true });

main.addEventListener("touchmove", event => {
  if (!swipeStart) return;
  const touch = event.touches[0];
  const deltaY = Math.abs(touch.clientY - swipeStart.y);
  if (deltaY > 16 && deltaY > Math.abs(touch.clientX - swipeStart.x)) swipeStart = null;
}, { passive: true });

main.addEventListener("touchend", event => {
  const start = swipeStart;
  swipeStart = null;
  if (!start || start.tabIndex !== activeTabIndex) return;
  const touch = [...event.changedTouches].find(point => point.identifier === start.id);
  if (!touch) return;
  const deltaX = touch.clientX - start.x;
  const deltaY = touch.clientY - start.y;
  if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < 1.4 * Math.abs(deltaY)) return;
  const nextTab = tabLinks[activeTabIndex + (deltaX < 0 ? 1 : -1)];
  if (nextTab) location.hash = nextTab.hash;
}, { passive: true });

main.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });

const viewport = window.visualViewport;
if (design === "mobile" && viewport) {
  function fitViewport() {
    // Safari can pan the visual viewport as well as shrink it when the keyboard opens.
    const style = document.body.style;
    const unzoomed = viewport.scale === 1;
    style.setProperty("--app-viewport-top", unzoomed ? `${viewport.offsetTop}px` : "");
    style.setProperty("--app-viewport-height", unzoomed ? `${viewport.height}px` : "");
  }

  function revealFormField() {
    const field = document.activeElement;
    if (viewport.scale !== 1 || !field?.matches(".guest-form input[type='text'], .guest-form textarea")) return;
    const screen = field.closest(".inner-screen");
    const bounds = screen.getBoundingClientRect();
    const fieldBounds = field.getBoundingClientRect();
    let bottom = fieldBounds.bottom;
    if (field.matches("textarea")) {
      const submitBottom = field.form.querySelector('[type="submit"]').getBoundingClientRect().bottom;
      if (submitBottom - fieldBounds.top <= bounds.height) bottom = submitBottom;
    }
    const spareHeight = Math.max(0, bounds.height - (bottom - fieldBounds.top));
    const inset = Math.min(parseFloat(getComputedStyle(screen).scrollPaddingTop), spareHeight / 2);
    if (fieldBounds.top < bounds.top + inset) screen.scrollTop += fieldBounds.top - bounds.top - inset;
    else if (bottom > bounds.bottom - inset) screen.scrollTop += bottom - bounds.bottom + inset;
  }

  viewport.addEventListener("scroll", fitViewport);
  viewport.addEventListener("resize", fitViewport);
  new ResizeObserver(revealFormField).observe(main);
  document.addEventListener("focusin", () => requestAnimationFrame(revealFormField));
  fitViewport();
}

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
const musicLabel = musicButton.querySelector(".music-label");
function updateMusicButton() {
  const label = music.paused ? "پخش موسیقی" : "توقف موسیقی";
  musicButton.setAttribute("aria-pressed", String(!music.paused));
  musicButton.setAttribute("aria-label", label);
  musicButton.title = label;
  if (musicLabel) musicLabel.textContent = label;
}
music.addEventListener("play", updateMusicButton);
music.addEventListener("pause", updateMusicButton);
async function playMusic() {
  try {
    music.volume = 0.42;
    await music.play();
  } catch {
    musicButton.title = "موسیقی در دسترس نیست";
  }
}
musicButton.addEventListener("click", () => {
  if (music.paused) playMusic();
  else music.pause();
});
