// Script injected into the MAIN world (same JS context as the Patreon page).
// Principle: HLS-based video players (hls.js, video.js + hls.js, etc.)
// fetch a "master playlist" .m3u8 file that lists every available
// resolution, then automatically pick a track (ABR). We intercept this
// file at the network level (fetch + XMLHttpRequest) and rewrite it to
// keep only the requested resolution, so the player has no other choice.
(function () {
  const CHANNEL = "PVQ";
  let desiredQuality = "auto"; // "auto" | "1080" | "720" | "480" | "360" | "240"

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.channel !== CHANNEL) return;
    if (data.type === "SET_QUALITY") {
      desiredQuality = data.quality || "auto";
      applyToExistingVideoJsPlayers();
    }
  });
  // Ask for the current value again in case this script loaded before content.js
  window.postMessage({ channel: CHANNEL, type: "REQUEST_QUALITY" }, "*");

  function isMasterPlaylist(text) {
    return text.includes("#EXT-X-STREAM-INF");
  }

  function parseHeight(streamInfLine) {
    const m = streamInfLine.match(/RESOLUTION=\d+x(\d+)/i);
    return m ? parseInt(m[1], 10) : null;
  }

  function filterMasterPlaylist(text, quality) {
    if (quality === "auto") return text;
    const targetHeight = parseInt(quality, 10);
    if (!targetHeight || !isMasterPlaylist(text)) return text;

    const lines = text.split(/\r?\n/);
    const preserved = [];
    const variants = []; // { infLine, uriLine, height, bandwidth }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith("#EXT-X-STREAM-INF")) {
        const uriLine = lines[i + 1] || "";
        const height = parseHeight(line);
        const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
        variants.push({
          infLine: line,
          uriLine,
          height,
          bandwidth: bwMatch ? parseInt(bwMatch[1], 10) : 0,
        });
        i++; // skip the URI line we already consumed
      } else {
        preserved.push(line);
      }
    }

    if (variants.length === 0) return text;

    // Pick the exact requested resolution, otherwise the closest one
    // available below it, otherwise the overall closest match.
    let chosen =
      variants.find((v) => v.height === targetHeight) ||
      variants
        .filter((v) => v.height && v.height <= targetHeight)
        .sort((a, b) => b.height - a.height)[0] ||
      variants.slice().sort((a, b) => Math.abs(a.height - targetHeight) - Math.abs(b.height - targetHeight))[0];

    if (!chosen) return text;

    const out = preserved.slice();
    out.push(chosen.infLine, chosen.uriLine);
    return out.join("\n");
  }

  // --- Intercept fetch() ---
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await originalFetch.apply(this, args);
    try {
      const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
      if (desiredQuality !== "auto" && url.includes(".m3u8")) {
        const text = await response.clone().text();
        if (isMasterPlaylist(text)) {
          const filtered = filterMasterPlaylist(text, desiredQuality);
          return new Response(filtered, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
          });
        }
      }
    } catch (e) {
      console.warn("[Patreon Video Quality] fetch intercept error:", e);
    }
    return response;
  };

  // --- Intercept XMLHttpRequest (in case the player doesn't use fetch) ---
  const OriginalXHR = window.XMLHttpRequest;
  function PatchedXHR() {
    const xhr = new OriginalXHR();
    let requestUrl = "";

    const originalOpen = xhr.open;
    xhr.open = function (method, url, ...rest) {
      requestUrl = url;
      return originalOpen.call(xhr, method, url, ...rest);
    };

    xhr.addEventListener("readystatechange", function () {
      if (xhr.readyState !== 4) return;
      if (desiredQuality === "auto") return;
      if (!requestUrl.includes(".m3u8")) return;
      try {
        const original = xhr.responseText;
        if (original && isMasterPlaylist(original)) {
          const filtered = filterMasterPlaylist(original, desiredQuality);
          if (filtered !== original) {
            Object.defineProperty(xhr, "responseText", { get: () => filtered, configurable: true });
            Object.defineProperty(xhr, "response", { get: () => filtered, configurable: true });
          }
        }
      } catch (e) {
        console.warn("[Patreon Video Quality] xhr intercept error:", e);
      }
    });

    return xhr;
  }
  PatchedXHR.prototype = OriginalXHR.prototype;
  window.XMLHttpRequest = PatchedXHR;

  // --- video.js fallback (in case Patreon uses videojs-contrib-quality-levels) ---
  function applyToExistingVideoJsPlayers() {
    if (desiredQuality === "auto" || !window.videojs || !window.videojs.getPlayers) return;
    try {
      const players = window.videojs.getPlayers();
      Object.values(players).forEach((player) => {
        if (!player || !player.qualityLevels) return;
        const levels = player.qualityLevels();
        const target = parseInt(desiredQuality, 10);
        let bestIndex = -1;
        let bestDiff = Infinity;
        for (let i = 0; i < levels.length; i++) {
          const diff = Math.abs((levels[i].height || 0) - target);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestIndex = i;
          }
        }
        for (let i = 0; i < levels.length; i++) {
          levels[i].enabled = i === bestIndex;
        }
      });
    } catch (e) {
      console.warn("[Patreon Video Quality] videojs fallback error:", e);
    }
  }

  console.log("[Patreon Video Quality] inject.js active");
})();
