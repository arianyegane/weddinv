import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const publicFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/invitation.js", ["invitation.js", "text/javascript; charset=utf-8"]],
  ["/invitation.webmanifest", ["invitation.webmanifest", "application/manifest+json"]],
  ["/assets/invitation-192.png", ["assets/invitation-192.png", "image/png"]],
  ["/assets/invitation-512.png", ["assets/invitation-512.png", "image/png"]],
  ["/assets/merlot-silk.webp", ["assets/merlot-silk.webp", "image/webp"]],
  ["/assets/rose-paper.webp", ["assets/rose-paper.webp", "image/webp"]],
  ["/assets/cover.webp", ["assets/cover.webp", "image/webp"]],
  ["/assets/floral-frame.webp", ["assets/floral-frame.webp", "image/webp"]],
  ["/assets/wedding.webp", ["assets/wedding.webp", "image/webp"]],
  ["/assets/venue-map.png", ["original/assets/venue-map.png", "image/png"]],
  ["/assets/music.mp3", ["assets/music.mp3", "audio/mpeg"]],
  ["/assets/persian-regular.woff2", ["assets/persian-regular.woff2", "font/woff2"]],
  ["/assets/persian-display.woff2", ["assets/persian-display.woff2", "font/woff2"]],
  ["/assets/persian-elegant.woff2", ["original/assets/persian-elegant.woff2", "font/woff2"]],
  ["/assets/persian-elegant-bold.woff2", ["original/assets/persian-elegant-bold.woff2", "font/woff2"]],
  ["/assets/gulzar-regular.ttf", ["original/assets/gulzar-regular.ttf", "font/ttf"]],
  ["/assets/font-license.txt", ["assets/font-license.txt", "text/plain; charset=utf-8"]],
]);

const declinedAttendance = "متأسفانه نمی‌توانم بیایم";
const attendanceOptions = new Set(["با افتخار می‌آیم", declinedAttendance]);
const coverImages = new Set([
  "wedding-cover-reyhaneh-hamid.png",
  "wedding-cover-hamid-reyhaneh.png",
]);
const maxBodyBytes = 8192;

function respond(response, status) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify({ ok: status === 200 }));
}

function formatMessage(payload) {
  if (!payload || typeof payload.name !== "string" || typeof payload.text !== "string") return "";
  const name = payload.name.trim().replace(/\s+/gu, " ");
  const text = payload.text.trim();
  if (!name || name.length > 80 || !text || text.length > 1000) return "";

  if (payload.type === "guestbook") return `نام مهمان: ${name}\n#دفتر_یادبود\n${text}`;
  if (payload.type !== "rsvp" || !attendanceOptions.has(text)) return "";

  const attendanceTag = text === declinedAttendance ? "#عدم_حضور" : "#حضور_در_جشن";
  const message = `نام مهمان: ${name}\n${attendanceTag}\n${text}\n#پاسخ_دعوت`;
  if (text !== declinedAttendance) return message;

  const { notes = "" } = payload;
  if (typeof notes !== "string" || notes.length > 1000) return "";
  const explanation = notes.trim();
  return explanation ? `${message}\nتوضیحات: ${explanation}` : message;
}

export function createInvitationServer({
  design = "mobile",
  token = process.env.BALE_BOT_TOKEN,
  chatId = process.env.BALE_CHAT_ID,
  fetchBale = globalThis.fetch,
} = {}) {
  const files = new Map(publicFiles);
  const coverImage = process.env.COVER_IMAGE || "wedding-cover-reyhaneh-hamid.png";
  if (!coverImages.has(coverImage)) throw new Error("COVER_IMAGE must name a supported wedding cover image");
  if (design === "original") {
    const originalPage = ["original/index.html", "text/html; charset=utf-8"];
    files.set("/", originalPage);
    files.set("/index.html", originalPage);
    for (const [path, file] of [
      ["/styles.css", ["original/styles.css", "text/css; charset=utf-8"]],
      ["/app.js", ["original/app.js", "text/javascript; charset=utf-8"]],
      ["/invitation.js", ["original/invitation.js", "text/javascript; charset=utf-8"]],
      ["/assets/cover.webp", ["original/assets/cover.webp", "image/webp"]],
      ["/assets/floral-frame.webp", ["original/assets/floral-frame.webp", "image/webp"]],
      ["/assets/wedding.webp", ["original/assets/wedding.webp", "image/webp"]],
      ["/assets/music.mp3", ["original/assets/music.mp3", "audio/mpeg"]],
    ]) files.set(path, file);
  } else {
    files.set("/layout.css", [design === "classic" ? "classic.css" : "layout.css", "text/css; charset=utf-8"]);
    files.set("/assets/wedding-cover-content.png", [`assets/${coverImage}`, "image/png"]);
  }
  const requestsByIp = new Map();
  let minute = 0;

  return createServer({ requestTimeout: 15_000 }, async (request, response) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    const path = request.url.split("?", 1)[0];

    if (path !== "/api/messages") {
      const file = files.get(path);
      if (!file || !["GET", "HEAD"].includes(request.method)) return respond(response, 404);
      const [filename, contentType] = file;
      try {
        let content = await readFile(new URL(filename, import.meta.url));
        if (design === "classic" && filename === "index.html") {
          content = Buffer.from(content.toString().replace('data-design="mobile"', 'data-design="classic"'));
        }
        response.writeHead(200, {
          "Content-Type": contentType,
          "Content-Length": content.length,
          "Cache-Control": "no-cache",
        });
        response.end(request.method === "HEAD" ? undefined : content);
      } catch {
        respond(response, 500);
      }
      return;
    }

    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      return respond(response, 405);
    }
    if (request.headers["content-type"]?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
      return respond(response, 415);
    }
    if (!token || !chatId) return respond(response, 503);
    if (Number(request.headers["content-length"]) > maxBodyBytes) return respond(response, 413);

    const chunks = [];
    let bytes = 0;
    let message;
    try {
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > maxBodyBytes) {
          request.resume();
          return respond(response, 413);
        }
        chunks.push(chunk);
      }
      message = formatMessage(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    } catch {
      return respond(response, 400);
    }
    if (!message) return respond(response, 400);

    const currentMinute = Math.floor(Date.now() / 60_000);
    if (currentMinute !== minute) {
      requestsByIp.clear();
      minute = currentMinute;
    }
    const ip = request.socket.remoteAddress;
    const count = requestsByIp.get(ip) ?? 0;
    if (count >= 20) return respond(response, 429);
    requestsByIp.set(ip, count + 1);

    try {
      const result = await fetchBale(`https://tapi.bale.ai/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: message }),
        redirect: "error",
        signal: AbortSignal.timeout(8_000),
      });
      const delivered = result.ok && (await result.json()).ok === true;
      return respond(response, delivered ? 200 : 502);
    } catch {
      return respond(response, 502);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 8765);
  function serveDesign(design, listenPort) {
    createInvitationServer({ design }).listen(listenPort, host, () => {
      console.log(`${design} invitation available at http://${host}:${listenPort}/`);
    });
  }

  const all = process.argv.includes("--all");
  const originalOnly = process.argv.includes("--original");
  if (!originalOnly) {
    serveDesign("mobile", port);
    if (all || process.argv.includes("--both")) {
      serveDesign("classic", Number(process.env.CLASSIC_PORT || port + 1));
    }
  }
  if (all || originalOnly) {
    serveDesign("original", Number(process.env.ORIGINAL_PORT || port + 2));
  }
}
