/* Wine Log web updates — Dec 27, 2026
 * New Wine Log logo in the header, year-round header string of lights, and the latest Wine Log features:
 * Cellar Window, Scan Wine List, Share Wine List (recent scanned wine lists), Your Taste DNA with Try Next and
 * ZIP-code lowest-price links, and curved / dim-light label reading.
 * Everything runs on this device; wines stay in this browser's storage.
 */
(function () {
  "use strict";

  var BOTTLES_KEY = "winelog.bottles.v1";
  var WINDOWS_KEY = "winelog.drinkWindows.v1";
  var REMINDERS_KEY = "winelog.readyReminders.v1";
  var NOTIFIED_KEY = "winelog.readyNotified.v1";
  var OCR_BASE = "./ocr/";

  // ---------------------------------------------------------------- storage
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function bottles() {
    var list = readJSON(BOTTLES_KEY, []);
    return Array.isArray(list) ? list.filter(function (b) { return b && typeof b === "object"; }) : [];
  }
  function windows() {
    var w = readJSON(WINDOWS_KEY, {});
    return w && typeof w === "object" && !Array.isArray(w) ? w : {};
  }
  function windowFor(id) {
    var w = windows()[id];
    return w && typeof w === "object" ? w : {};
  }
  function setWindow(id, from, by) {
    var all = windows();
    if (from == null && by == null) delete all[id];
    else all[id] = { from: from == null ? null : from, by: by == null ? null : by };
    writeJSON(WINDOWS_KEY, all);
  }
  function reminderIDs() {
    var ids = readJSON(REMINDERS_KEY, []);
    return Array.isArray(ids) ? ids : [];
  }
  function reminderOn(id) { return reminderIDs().indexOf(id) >= 0; }
  function setReminder(id, on) {
    var ids = reminderIDs().filter(function (x) { return x !== id; });
    if (on) ids.push(id);
    writeJSON(REMINDERS_KEY, ids);
  }

  // ---------------------------------------------------------------- helpers
  function fold(text) {
    return String(text == null ? "" : text)
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }
  function isLetter(ch) { return !!ch && /\p{L}/u.test(ch); }
  function tokens(text) {
    return fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }
  function containsKeyword(haystack, keyword) {
    var search = 0, idx;
    while ((idx = haystack.indexOf(keyword, search)) >= 0) {
      var beforeOK = idx === 0 || !isLetter(haystack[idx - 1]);
      var end = idx + keyword.length;
      var afterOK = end >= haystack.length || !isLetter(haystack[end]);
      if (beforeOK && afterOK) return true;
      search = idx + 1;
    }
    return false;
  }
  function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function currentYear() { return new Date().getFullYear(); }
  function validYear(y) {
    var n = typeof y === "string" ? parseInt(y, 10) : y;
    return Number.isInteger(n) && n >= 1950 && n <= 2100 ? n : null;
  }
  function editDistance(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }

  // ---------------------------------------------------------------- aging guide (same rules as the iPhone app)
  var RULES = [
    { basis: "Barolo or Barbaresco", keywords: ["barolo", "barbaresco", "nebbiolo"], from: 5, by: 20 },
    { basis: "Brunello", keywords: ["brunello"], from: 5, by: 20 },
    { basis: "Vintage Port", keywords: ["vintage port", "port"], from: 5, by: 30 },
    { basis: "Bordeaux or Cabernet", keywords: ["bordeaux", "cabernet", "cab sauv", "medoc", "pauillac", "margaux", "saint-emilion", "st-emilion", "super tuscan"], from: 4, by: 15 },
    { basis: "Syrah, Malbec, or Tempranillo", keywords: ["syrah", "shiraz", "malbec", "tempranillo", "rioja", "petite sirah", "mourvedre"], from: 3, by: 12 },
    { basis: "Pinot Noir", keywords: ["pinot noir", "bourgogne rouge", "red burgundy"], from: 2, by: 8 },
    { basis: "Merlot, Sangiovese, or Zinfandel", keywords: ["merlot", "sangiovese", "chianti", "zinfandel", "grenache", "garnacha"], from: 2, by: 8 },
    { basis: "Prosecco", keywords: ["prosecco"], from: 0, by: 2 },
    { basis: "Champagne or Sparkling", keywords: ["champagne", "sparkling", "cava", "cremant", "franciacorta", "sekt", "brut"], from: 1, by: 8 },
    { basis: "Rosé", keywords: ["rose", "rosado", "rosato"], from: 0, by: 2 },
    { basis: "Riesling", keywords: ["riesling"], from: 1, by: 10 },
    { basis: "Chardonnay", keywords: ["chardonnay", "white burgundy", "chablis", "meursault"], from: 1, by: 6 },
    { basis: "Dessert wine", keywords: ["sauternes", "dessert", "ice wine", "icewine", "tokaji", "late harvest"], from: 2, by: 20 },
    { basis: "Crisp white", keywords: ["sauvignon blanc", "pinot grigio", "pinot gris", "albarino", "gruner", "vermentino", "muscadet"], from: 0, by: 3 }
  ];
  function styleFallback(style) {
    switch (style) {
      case "White": return { basis: "White wine", from: 0, by: 4 };
      case "Rosé": return { basis: "Rosé", from: 0, by: 2 };
      case "Sparkling": return { basis: "Sparkling wine", from: 1, by: 6 };
      case "Dessert": return { basis: "Dessert wine", from: 2, by: 20 };
      default: return { basis: "Red wine", from: 2, by: 8 };
    }
  }
  function vintageYear(text) {
    var s = String(text == null ? "" : text);
    for (var i = 0; i + 4 <= s.length; i++) {
      var slice = s.slice(i, i + 4);
      if (/^\d{4}$/.test(slice)) {
        var y = validYear(parseInt(slice, 10));
        if (y) return y;
      }
    }
    return null;
  }
  function suggest(b) {
    var year = vintageYear(b.vintage);
    if (!year) return null;
    var text = fold([b.grape, b.name, b.region].map(function (x) { return x || ""; }).join(" "));
    var basis, fromOff, byOff, found = null;
    for (var i = 0; i < RULES.length && !found; i++) {
      for (var k = 0; k < RULES[i].keywords.length; k++) {
        if (containsKeyword(text, RULES[i].keywords[k])) { found = RULES[i]; break; }
      }
    }
    if (found) { basis = found.basis; fromOff = found.from; byOff = found.by; }
    else { var f = styleFallback(b.style); basis = f.basis; fromOff = f.from; byOff = f.by; }
    if (b.style === "Rosé") { basis = "Rosé"; fromOff = 0; byOff = 2; }
    var from = Math.min(Math.max(year + fromOff, 1950), 2100);
    var by = Math.min(Math.max(year + byOff, from), 2100);
    return { from: from, by: by, basis: basis };
  }
  function isNonVintage(vintage) {
    var f = fold(vintage).replace(/\./g, "").replace(/-/g, " ");
    var words = f.split(/[^\p{L}]+/u).filter(Boolean);
    return words.indexOf("nv") >= 0 || f.indexOf("non vintage") >= 0;
  }
  var LABELS = { drinkNow: "In Window", holdCellar: "Hold / Cellar", pastPeak: "Past Peak" };
  var ICONS = { drinkNow: "🍷", holdCellar: "⏳", pastPeak: "↺" };
  function classify(from, by, year) {
    if (from != null && year < from) return "holdCellar";
    if (by != null && year > by) return "pastPeak";
    return "drinkNow";
  }
  function windowSummary(from, by) {
    if (from != null && by != null) return "Best " + from + " – " + by;
    if (from != null) return "Drink from " + from;
    if (by != null) return "Drink by " + by;
    return "No drinking window yet";
  }
  function assess(b, year) {
    year = year || currentYear();
    var w = windowFor(b.id);
    var from = validYear(w.from), by = validYear(w.by);
    var a;
    if (from != null || by != null) {
      a = { readiness: classify(from, by, year), from: from, by: by, estimated: false, basis: "Your drinking window" };
    } else {
      var s = suggest(b);
      if (s) a = { readiness: classify(s.from, s.by, year), from: s.from, by: s.by, estimated: true, basis: s.basis };
      else if (isNonVintage(b.vintage) && (b.style === "Sparkling" || b.style === "Rosé" || b.style === "White")) {
        a = { readiness: "drinkNow", from: null, by: null, estimated: true, basis: "Non-vintage " + String(b.style).toLowerCase() };
      } else return null;
    }
    if (a.from == null && a.by == null) a.detail = a.estimated ? "Estimated · " + a.basis : a.basis;
    else {
      var ws = windowSummary(a.from, a.by);
      a.detail = a.estimated
        ? "Estimated " + ws.charAt(0).toLowerCase() + ws.slice(1) + " · typical for " + a.basis
        : ws + " · your drinking window";
    }
    a.label = LABELS[a.readiness];
    return a;
  }
  function badgeHTML(readiness, extraClass) {
    return '<span class="wl-badge ' + readiness + (extraClass ? " " + extraClass : "") + '" aria-label="Drinking window: ' + LABELS[readiness] + '"><span aria-hidden="true">' + ICONS[readiness] + "</span> " + LABELS[readiness] + "</span>";
  }

  // ---------------------------------------------------------------- Your Taste DNA
  function grapesIn(blend) {
    return String(blend || "")
      .replace(/ and /gi, ",")
      .split(/[,\/&+;\n]/)
      .map(function (part) { return part.replace(/[\d%.]/g, "").replace(/\s+/g, " ").trim(); })
      .filter(function (g) { return g && g.length > 2 && g.toLowerCase() !== "blend"; });
  }
  function isFavorite(b) {
    if (b.verdict === "Fan") return true;
    if (b.verdict === "Not a Fan") return false;
    var r = Math.round(Number(b.rating) || 0);
    return r >= 4;
  }
  function traits(names, total) {
    var counts = {}, order = [];
    names.forEach(function (raw) {
      var name = String(raw || "").trim();
      if (!name) return;
      var key = fold(name).trim();
      if (counts[key]) counts[key].count++;
      else { counts[key] = { name: name, count: 1 }; order.push(key); }
    });
    var denom = Math.max(total, 1);
    return order.map(function (k) { return counts[k]; })
      .sort(function (x, y) {
        if (x.count !== y.count) return y.count - x.count;
        return x.name.localeCompare(y.name, undefined, { sensitivity: "base" });
      })
      .slice(0, 4)
      .map(function (t) { var share = Math.min(1, t.count / denom); return { name: t.name, count: t.count, share: share, percent: Math.round(share * 100) }; });
  }
  function tasteProfile(list) {
    var favs = list.filter(isFavorite);
    if (!favs.length) {
      return { favoriteCount: 0, regions: [], grapes: [], styles: [], isEmpty: true,
        summary: "Mark a few wines as Fan, or rate them 4–5 stars, and Your Taste DNA will appear here." };
    }
    var regions = traits(favs.map(function (b) { return String(b.region || "").trim(); }), favs.length);
    var grapeNames = [];
    favs.forEach(function (b) {
      var seen = {};
      grapesIn(b.grape).forEach(function (g) {
        var key = fold(g).trim();
        if (!seen[key]) { seen[key] = true; grapeNames.push(g); }
      });
    });
    var grapes = traits(grapeNames, favs.length);
    var styles = traits(favs.map(function (b) { return b.style || ""; }), favs.length);
    var wines = favs.length === 1 ? "1 favorite wine" : favs.length + " favorite wines";
    var loves = [];
    if (styles[0]) loves.push(styles[0].name === "Rosé" ? "rosé" : styles[0].name.toLowerCase() + " wines");
    if (grapes[0]) loves.push(grapes[0].name);
    if (regions[0]) loves.push("wines from " + regions[0].name);
    var summary;
    if (!loves.length) summary = "Based on your " + wines + ". Add the region and grape to your favorites to sharpen Your Taste DNA.";
    else {
      var joined = loves.length === 1 ? loves[0] : loves.length === 2 ? loves[0] + " and " + loves[1] : loves[0] + ", " + loves[1] + " and " + loves[2];
      summary = "Based on your " + wines + ", your palate leans toward " + joined + ".";
    }
    return { favoriteCount: favs.length, regions: regions, grapes: grapes, styles: styles, isEmpty: false, summary: summary };
  }
  function styleWords(label) {
    switch (label) {
      case "Red": return ["red", "rouge", "rosso", "tinto"];
      case "White": return ["white", "blanc", "bianco", "blanco"];
      case "Rosé": return ["rose", "rosado", "rosato"];
      case "Sparkling": return ["sparkling", "champagne", "prosecco", "cava", "brut", "cremant"];
      case "Dessert": return ["dessert", "sauternes", "port", "late harvest", "ice wine"];
      default: return [fold(label)];
    }
  }
  function palateMatch(text, profile) {
    if (!profile || profile.isEmpty) return { score: 0, reasons: [] };
    var hay = fold(text), score = 0, reasons = [];
    function hit(list, weight, label) {
      for (var i = 0; i < list.length; i++) {
        var needle = fold(list[i].name).trim();
        if (needle.length < 3 || !containsKeyword(hay, needle)) continue;
        score += weight * (0.5 + 0.5 * list[i].share);
        reasons.push(label + ": " + list[i].name);
        return true;
      }
      return false;
    }
    hit(profile.grapes, 45, "Grape you love");
    hit(profile.regions, 35, "Region you love");
    for (var i = 0; i < profile.styles.length; i++) {
      var t = profile.styles[i];
      if (styleWords(t.name).some(function (w) { return containsKeyword(hay, w); })) {
        score += 20 * (0.5 + 0.5 * t.share);
        reasons.push("Style you love: " + t.name);
        break;
      }
    }
    return { score: Math.min(100, Math.round(score)), reasons: reasons };
  }

  // ---------------------------------------------------------------- Scan Wine List
  var HEADINGS = ["wine list", "wines", "wine", "red", "reds", "red wine", "red wines", "white", "whites", "white wine", "white wines", "rose", "roses", "sparkling", "champagne", "dessert", "by the glass", "by the bottle", "glass", "bottle", "half bottle", "cocktails", "beer"];
  var WEAK = ["wine", "wines", "red", "white", "rose", "the", "de", "di", "du", "la", "le", "les", "del", "estate", "reserve", "reserva", "vineyard", "vineyards", "winery", "cellars", "domaine", "chateau", "valley", "glass", "bottle", "brut", "dry", "cuvee", "grand", "cru", "doc", "docg", "igt"];
  function isWineLine(line) {
    var words = tokens(line);
    if (!words.some(function (w) { return /\p{L}/u.test(w); })) return false;
    var letters = words.join("").replace(/[^\p{L}]/gu, "");
    if (letters.length < 4) return false;
    var heading = words.filter(function (w) { return /\p{L}/u.test(w); }).join(" ");
    return HEADINGS.indexOf(heading) < 0;
  }
  function matchScore(line, wine) {
    var lt = tokens(line);
    if (!lt.length) return 0;
    var set = {};
    lt.forEach(function (t) { set[t] = true; });
    var joined = lt.join("");
    function coverage(text) {
      var words = tokens(text).filter(function (w) { return w.length >= 3 && !/^\d+$/.test(w); });
      var strong = words.filter(function (w) { return WEAK.indexOf(w) < 0; });
      var hit = 0;
      strong.forEach(function (w) {
        if (set[w]) hit++;
        else if (w.length >= 6 && lt.some(function (t) { return t.length >= 6 && editDistance(t, w) <= 1; })) hit++;
      });
      return { hit: hit, strong: strong.length, total: words.length };
    }
    var name = coverage(wine.name), producer = coverage(wine.producer);
    var nameLetters = tokens(wine.name).join("");
    var fullName = nameLetters.length >= 5 && joined.indexOf(nameLetters) >= 0;
    var score = 0;
    if (fullName) score += 3;
    else if (name.strong > 0) {
      var ratio = name.hit / name.strong;
      var firstStrong = tokens(wine.name).filter(function (w) { return WEAK.indexOf(w) < 0; })[0] || "";
      if (name.hit >= 2 || (name.hit === 1 && name.strong === 1 && firstStrong.length >= 5)) score += 2 * ratio;
      else if (name.hit === 1 && producer.hit >= 1) score += 1.5;
    }
    if (producer.hit >= 1 && score > 0) score += 0.5;
    else if (producer.strong > 0 && producer.hit === producer.strong && producer.hit >= 2 && name.strong === 0) score += 1.5;
    var vy = vintageYear(wine.vintage);
    if (score > 0 && vy && lt.indexOf(String(vy)) >= 0) score += 0.25;
    return score;
  }
  var KIND_BADGE = { fan: "♥ Fan", notForMe: "− Not for me", logged: "In your log", palateMatch: "✦ Palate match" };
  function matchWineList(lines, list, profile) {
    var results = [];
    lines.forEach(function (raw) {
      var line = String(raw || "").split(/\s+/).filter(Boolean).join(" ");
      if (!isWineLine(line)) return;
      var best = null;
      list.forEach(function (wine) {
        var score = matchScore(line, wine);
        if (score < 1.5) return;
        if (!best || score > best.score + 0.0001) best = { wine: wine, score: score };
        else if (Math.abs(score - best.score) <= 0.0001 && wine.verdict === "Fan" && best.wine.verdict !== "Fan") best = { wine: wine, score: score };
      });
      var palate = palateMatch(line + " " + (best ? (best.wine.grape || "") + " " + (best.wine.region || "") : ""), profile);
      var kind = "none";
      if (best) kind = best.wine.verdict === "Fan" ? "fan" : best.wine.verdict === "Not a Fan" ? "notForMe" : "logged";
      else if (palate.score >= 40) kind = "palateMatch";
      results.push({ line: line, kind: kind, wine: best ? best.wine : null, palateScore: palate.score, reasons: palate.reasons, position: results.length });
    });
    return results;
  }
  function rankKind(k) { return { fan: 0, palateMatch: 1, logged: 2, none: 3, notForMe: 4 }[k]; }
  function sortedForDisplay(matches) {
    return matches.slice().sort(function (a, b) {
      if (rankKind(a.kind) !== rankKind(b.kind)) return rankKind(a.kind) - rankKind(b.kind);
      if (a.palateScore !== b.palateScore) return b.palateScore - a.palateScore;
      return a.position - b.position;
    });
  }
  function topPalatePicks(matches, limit) {
    return matches.filter(function (m) { return m.kind !== "notForMe" && m.palateScore >= 40; })
      .sort(function (a, b) { return a.palateScore !== b.palateScore ? b.palateScore - a.palateScore : a.position - b.position; })
      .slice(0, limit || 3);
  }

  // ---------------------------------------------------------------- photo preprocessing (curved & dim-light)
  function loadBitmap(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return createImageBitmap(file); });
    }
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could not read that photo.")); };
      img.src = url;
    });
  }
  function drawScaled(src, maxSide) {
    var w = src.width, h = src.height;
    var scale = Math.min(1, maxSide / Math.max(w, h));
    // Upscale small photos a little so small lettering is easier to read.
    if (Math.max(w, h) < 1000) scale = Math.min(2, 1000 / Math.max(w, h));
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function lightingStats(canvas) {
    var s = document.createElement("canvas");
    var scale = Math.min(1, 160 / Math.max(canvas.width, canvas.height));
    s.width = Math.max(1, Math.round(canvas.width * scale));
    s.height = Math.max(1, Math.round(canvas.height * scale));
    var ctx = s.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, s.width, s.height);
    var d = ctx.getImageData(0, 0, s.width, s.height).data;
    var n = d.length / 4, sum = 0, sumSq = 0, dark = 0;
    for (var i = 0; i < d.length; i += 4) {
      var l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      sum += l; sumSq += l * l;
      if (l < 0.35) dark++;
    }
    var mean = sum / n;
    var sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
    return { mean: mean, sd: sd, darkShare: dark / n, dim: mean < 0.42 || dark / n > 0.55 || sd < 0.12 };
  }
  // Brightens a dim or flat photo: exposure lift, shadow recovery, gentle contrast, then unsharp mask.
  function brighten(canvas) {
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height), d = img.data;
    // Stretch using luminance percentiles so the darkest text and lightest label set the range.
    var hist = new Array(256).fill(0), n = d.length / 4;
    for (var i = 0; i < d.length; i += 4) hist[Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])]++;
    var lo = 0, hi = 255, acc = 0;
    for (var v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.02) { lo = v; break; } }
    acc = 0;
    for (var v2 = 255; v2 >= 0; v2--) { acc += hist[v2]; if (acc >= n * 0.02) { hi = v2; break; } }
    if (hi - lo < 30) { lo = Math.max(0, lo - 15); hi = Math.min(255, lo + 30); }
    var lut = new Float32Array(256);
    for (var k = 0; k < 256; k++) {
      var x = Math.min(1, Math.max(0, (k - lo) / (hi - lo)));
      x = Math.pow(x, 0.8); // lift mid-tones
      x = 0.5 + (x - 0.5) * 1.18; // gentle contrast
      lut[k] = Math.min(255, Math.max(0, x * 255));
    }
    for (var p = 0; p < d.length; p += 4) {
      d[p] = lut[d[p]]; d[p + 1] = lut[d[p + 1]]; d[p + 2] = lut[d[p + 2]]; d[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    unsharp(canvas, 0.6);
    return canvas;
  }
  function grayscaleContrast(canvas) {
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height), d = img.data;
    for (var p = 0; p < d.length; p += 4) {
      var l = 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
      l = Math.min(255, Math.max(0, 128 + (l - 128) * 1.35));
      d[p] = d[p + 1] = d[p + 2] = l; d[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }
  function unsharp(canvas, amount) {
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var w = canvas.width, h = canvas.height;
    var src = ctx.getImageData(0, 0, w, h), d = src.data;
    var out = ctx.createImageData(w, h), o = out.data;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        for (var c = 0; c < 3; c++) {
          var sum = 0, cnt = 0;
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
            var xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            sum += d[(yy * w + xx) * 4 + c]; cnt++;
          }
          var blur = sum / cnt;
          o[i + c] = Math.min(255, Math.max(0, d[i + c] + amount * (d[i + c] - blur)));
        }
        o[i + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  }
  function cropBand(canvas, left, width) {
    var x = Math.round(canvas.width * left), w = Math.max(1, Math.round(canvas.width * width));
    var c = document.createElement("canvas");
    c.width = w; c.height = canvas.height;
    c.getContext("2d", { willReadFrequently: true }).drawImage(canvas, x, 0, w, canvas.height, 0, 0, w, canvas.height);
    return c;
  }
  function cloneCanvas(canvas) {
    var c = document.createElement("canvas");
    c.width = canvas.width; c.height = canvas.height;
    c.getContext("2d", { willReadFrequently: true }).drawImage(canvas, 0, 0);
    return c;
  }

  // ---------------------------------------------------------------- OCR (Tesseract, loaded on first use, runs on this device)
  var ocrWorker = null, ocrLoading = null;
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error("Could not load the text reader.")); };
      document.head.appendChild(s);
    });
  }
  function getWorker(onProgress) {
    if (ocrWorker) return Promise.resolve(ocrWorker);
    if (ocrLoading) return ocrLoading;
    ocrLoading = (window.Tesseract ? Promise.resolve() : loadScript(OCR_BASE + "tesseract.min.js"))
      .then(function () {
        return window.Tesseract.createWorker("eng", 1, {
          workerPath: OCR_BASE + "worker.min.js",
          corePath: OCR_BASE + "core",
          langPath: OCR_BASE + "lang",
          gzip: true,
          logger: function (m) {
            if (onProgress && m && typeof m.progress === "number") onProgress(m);
          }
        });
      })
      .then(function (w) {
        ocrWorker = w;
        return w;
      })
      .catch(function (e) { ocrLoading = null; throw e; });
    return ocrLoading;
  }
  function recognizeLines(worker, canvas, psm) {
    return worker.setParameters({ tessedit_pageseg_mode: psm || "3" })
      .then(function () { return worker.recognize(canvas, {}, { text: true, blocks: true }); })
      .then(function (res) {
        var lines = [];
        var blocks = (res && res.data && res.data.blocks) || [];
        blocks.forEach(function (b) {
          (b.paragraphs || []).forEach(function (p) {
            (p.lines || []).forEach(function (l) {
              var text = String(l.text || "").replace(/\s+/g, " ").trim();
              if (text) lines.push({ text: text, confidence: l.confidence || 0, x: l.bbox ? l.bbox.x0 : 0, y: l.bbox ? (l.bbox.y0 + l.bbox.y1) / 2 : 0, h: l.bbox ? l.bbox.y1 - l.bbox.y0 : 10 });
            });
          });
        });
        if (!lines.length && res && res.data && res.data.text) {
          String(res.data.text).split(/\n/).forEach(function (t) {
            t = t.replace(/\s+/g, " ").trim();
            if (t) lines.push({ text: t, confidence: res.data.confidence || 0, x: 0, y: lines.length * 10, h: 10 });
          });
        }
        return lines;
      });
  }
  function normLine(t) { return fold(t).replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
  // Merge readings from several passes. Lines that are the same, or differ by one letter in a word
  // (curved edges can turn "BENEDICTUS" into "DENEDICTUS"), vote; the spelling with the most support wins.
  function mergePasses(passes) {
    var groups = [];
    passes.forEach(function (pass, pi) {
      pass.forEach(function (l, li) {
        var key = normLine(l.text);
        if (!key || (key.replace(/[^\p{L}]/gu, "").length < 2 && !/\b(19[5-9]\d|20\d\d)\b/.test(key))) return;
        var g = null;
        for (var i = 0; i < groups.length && !g; i++) {
          var gk = groups[i].key;
          if (gk === key) { g = groups[i]; continue; }
          var a = gk.split(" "), b = key.split(" ");
          if (a.length === b.length && key.length >= 6) {
            var diffs = 0, ok = true;
            for (var w = 0; w < a.length; w++) {
              if (a[w] === b[w]) continue;
              if (a[w].length === b[w].length && a[w].length >= 5 && editDistance(a[w], b[w]) === 1) diffs++;
              else { ok = false; break; }
            }
            if (ok && diffs === 1) g = groups[i];
          }
        }
        if (!g) { g = { key: key, votes: {}, order: pi * 1000 + li }; groups.push(g); }
        var vk = l.text;
        if (!g.votes[vk]) g.votes[vk] = { text: vk, support: 0, passes: {} };
        g.votes[vk].support += (l.confidence || 0) / 100;
        g.votes[vk].passes[pi] = true;
      });
    });
    return groups.sort(function (a, b) { return a.order - b.order; }).map(function (g) {
      var best = null;
      Object.keys(g.votes).forEach(function (k) {
        var v = g.votes[k];
        var score = v.support + 0.15 * Object.keys(v.passes).length;
        if (!best || score > best.score) best = { text: v.text, score: score };
      });
      return best.text;
    });
  }
  // Reads a photo. mode "label": full photo + center/left/right bands for curved bottles + dim-light pass.
  // mode "list": full photo (+ dim-light pass when dark), keeping wine names and prices on one line.
  function readPhoto(file, mode, onStatus) {
    var status = onStatus || function () {};
    status("Preparing photo…", 0.05);
    var info = {};
    return loadBitmap(file).then(function (bmp) {
      var base = drawScaled(bmp, 1800);
      if (bmp.close) bmp.close();
      var stats = lightingStats(base);
      info.dim = stats.dim;
      var work = base;
      if (stats.dim) {
        status("Dim photo: brightening and adding contrast…", 0.12);
        work = brighten(cloneCanvas(base));
      }
      var gray = grayscaleContrast(cloneCanvas(work));
      return getWorker(function (m) {
        if (m.status === "recognizing text") status("Reading text…", 0.2 + 0.75 * m.progress);
        else status("Loading the on-device text reader…", 0.15);
      }).then(function (worker) {
        var passes = [];
        return recognizeLines(worker, gray, mode === "list" ? "6" : "3").then(function (lines) {
          passes.push(lines);
          if (mode !== "label") return null;
          status("Reading the curved edges of the label…", 0.6);
          // Center 70% (flattest part), plus left and right bands overlapping the center.
          var bands = [[0.15, 0.7], [0, 0.45], [0.55, 0.45]];
          return bands.reduce(function (chain, band) {
            return chain.then(function () {
              return recognizeLines(worker, cropBand(gray, band[0], band[1]), "6").then(function (l) { passes.push(l); });
            });
          }, Promise.resolve());
        }).then(function () {
          if (stats.dim && mode === "label") {
            return recognizeLines(worker, grayscaleContrast(cloneCanvas(base)), "3").then(function (l) { passes.push(l); });
          }
        }).then(function () {
          info.passes = passes.length;
          return { lines: mergePasses(passes), info: info };
        });
      });
    });
  }

  // Label text -> bottle fields (only fills fields that are empty).
  var GRAPE_WORDS = ["cabernet sauvignon", "cabernet franc", "sauvignon blanc", "pinot noir", "pinot grigio", "pinot gris", "pinot blanc", "chardonnay", "merlot", "syrah", "shiraz", "malbec", "tempranillo", "sangiovese", "nebbiolo", "zinfandel", "riesling", "grenache", "garnacha", "mourvedre", "petite sirah", "carmenere", "viognier", "gewurztraminer", "chenin blanc", "semillon", "muscat", "moscato", "albarino", "gruner veltliner", "vermentino", "primitivo", "barbera", "dolcetto", "gamay", "petit verdot", "tannat", "verdejo", "torrontes", "glera", "prosecco", "champagne"];
  var REGION_WORDS = ["napa valley", "sonoma", "paso robles", "russian river", "willamette", "columbia valley", "walla walla", "bordeaux", "burgundy", "bourgogne", "champagne", "rhone", "loire", "provence", "alsace", "chablis", "rioja", "ribera del duero", "priorat", "tuscany", "toscana", "piedmont", "piemonte", "chianti", "barolo", "brunello", "sicily", "veneto", "mendoza", "marlborough", "central otago", "barossa", "stellenbosch", "douro", "mosel", "puglia", "sicilia", "california", "oregon", "washington", "france", "italy", "italia", "spain", "espana", "argentina", "chile", "australia", "new zealand", "portugal", "germany", "south africa"];
  function titleCase(s) { return s.replace(/\b\p{L}/gu, function (c) { return c.toUpperCase(); }); }
  function parseLabel(lines) {
    var text = fold(lines.join(" "));
    var out = {};
    var vy = null;
    lines.forEach(function (l) { if (!vy) { var m = String(l).match(/\b(19[5-9]\d|20\d\d)\b/); if (m) vy = m[1]; } });
    if (vy) out.vintage = vy;
    var grapes = GRAPE_WORDS.filter(function (g) { return containsKeyword(text, g); });
    if (grapes.length) out.grape = grapes.map(titleCase).join(", ");
    var regions = REGION_WORDS.filter(function (r) { return containsKeyword(text, r); });
    if (regions.length) out.region = regions.slice(0, 2).map(titleCase).join(", ");
    if (/\b(rose|rosado|rosato)\b/.test(text)) out.style = "Rosé";
    else if (/\b(champagne|sparkling|prosecco|cava|brut|cremant|spumante)\b/.test(text)) out.style = "Sparkling";
    else if (grapes.length) {
      var whites = ["sauvignon blanc", "pinot grigio", "pinot gris", "pinot blanc", "chardonnay", "riesling", "viognier", "gewurztraminer", "chenin blanc", "semillon", "muscat", "moscato", "albarino", "gruner veltliner", "vermentino", "verdejo", "torrontes"];
      out.style = whites.indexOf(grapes[0]) >= 0 ? "White" : "Red";
    }
    var alc = text.match(/\b(\d{1,2}(?:[.,]\d)?)\s*%/);
    if (alc) out.alcohol = alc[1].replace(",", ".") + "%";
    var candidates = lines.filter(function (l) {
      var t = normLine(l);
      if (t.replace(/[^\p{L}]/gu, "").length < 3) return false;
      if (/^(19|20)\d\d$/.test(t)) return false;
      if (/\b(alc|vol|ml|750|product of|produced|bottled|contains|sulfites|imported)\b/.test(t)) return false;
      return true;
    });
    if (candidates.length) out.name = candidates[0];
    var producer = candidates.filter(function (l) { return /\b(chateau|château|domaine|bodega|bodegas|tenuta|cantina|estate|vineyards?|winery|cellars|weingut|quinta|castello)\b/i.test(l); })[0];
    if (producer) out.producer = producer;
    else if (candidates.length > 1) out.producer = candidates[1];
    return out;
  }

  // ---------------------------------------------------------------- DOM helpers
  function h1Text() {
    var h = document.querySelector(".app-header h1");
    return h ? h.textContent.trim() : "";
  }
  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function findBottleForRow(row, list) {
    var name = (row.querySelector("h3") || {}).textContent || "";
    var muted = (row.querySelector(".muted") || {}).textContent || "";
    name = name.trim();
    var matches = list.filter(function (b) { return String(b.name || "").trim() === name; });
    if (matches.length > 1) {
      var better = matches.filter(function (b) { return muted.indexOf(String(b.producer || "")) === 0; });
      if (better.length) matches = better;
    }
    return matches[0] || null;
  }
  function openBottleFromSheet() {
    var sheet = document.querySelector(".sheet-backdrop .sheet");
    if (!sheet) return null;
    var list = bottles();
    var title = sheet.querySelector(".sheet-bar h2");
    if (title && title.textContent.trim() === "Edit Wine") {
      var inputs = sheet.querySelectorAll(".field input");
      var producer = inputs[0] ? inputs[0].value.trim() : "";
      var name = inputs[1] ? inputs[1].value.trim() : "";
      return list.filter(function (b) { return String(b.name || "").trim() === name && String(b.producer || "").trim() === producer; })[0] || null;
    }
    var h2 = sheet.querySelector(":scope > h2");
    if (!h2) return null;
    var nm = h2.textContent.trim();
    var region = (sheet.querySelector(":scope > p.muted") || {}).textContent || "";
    var found = list.filter(function (b) { return String(b.name || "").trim() === nm; });
    if (found.length > 1) {
      var r = found.filter(function (b) { return String(b.region || "").trim() === region.trim(); });
      if (r.length) found = r;
    }
    return found[0] || null;
  }
  function thumbHTML(b) {
    if (b && b.photo) return '<div class="wl-thumb"><img src="' + esc(b.photo) + '" alt=""></div>';
    var color = b && b.style === "Red" ? "#6e2430" : b && b.style === "Rosé" ? "#e7a3a8" : "#e8d48a";
    return '<div class="wl-thumb" aria-hidden="true"><svg viewBox="0 0 40 80" width="26" height="56"><rect x="16" y="2" width="8" height="22" rx="2" fill="#4a2e1e"/><path d="M12 26c0-4 16-4 16 0v46c0 4-16 4-16 0z" fill="' + color + '" stroke="#4a2e1e" stroke-width="1.5"/><rect x="14" y="40" width="12" height="16" fill="#fbf5ec" opacity=".9"/></svg></div>';
  }

  // ---------------------------------------------------------------- header: logo + year-round string of lights
  function decorateHeader() {
    var header = document.querySelector(".app-header");
    if (!header) return;
    if (!header.querySelector(".wl-lights")) {
      var lights = document.createElement("div");
      lights.className = "wl-lights";
      lights.setAttribute("aria-hidden", "true");
      var colors = ["#f6c453", "#e8564f", "#6fbf73", "#5aa9e6", "#f29ac0"];
      var html = '<span class="wl-wire"></span>';
      var width = header.clientWidth || 430;
      var count = Math.max(8, Math.round(width / 26));
      for (var i = 0; i < count; i++) {
        var left = ((i + 0.5) / count) * 100;
        html += '<span class="wl-bulb" style="left:calc(' + left.toFixed(2) + '% - 3.5px);background:' + colors[i % colors.length] + ";color:" + colors[i % colors.length] + '88"></span>';
      }
      lights.innerHTML = html;
      header.appendChild(lights);
    }
    var side = header.querySelector(".header-side:not(.right)");
    if (side && !side.querySelector(".wl-header-logo")) {
      var img = document.createElement("img");
      img.className = "wl-header-logo";
      img.src = "./icons/logo-192.png";
      img.alt = "Wine Log logo";
      img.width = 34; img.height = 34;
      side.insertBefore(img, side.firstChild);
    }
  }

  // ---------------------------------------------------------------- cellar enhancements
  var cellarReadinessFilter = null;
  function decorateCellar() {
    if (h1Text() !== "Cellar") return;
    var section = document.querySelector("main.app-main > section");
    if (!section) return;
    var list = bottles();
    if (!section.querySelector(".wl-tools")) {
      var tools = el('<div class="wl-tools" role="group" aria-label="Wine Log features">' +
        '<button type="button" class="wl-tool" data-wl-open="drink"><span class="wl-tool-icon" aria-hidden="true">🍷</span><strong>Cellar Window</strong><span class="wl-tool-sub" data-wl-drink-sub></span></button>' +
        '<button type="button" class="wl-tool" data-wl-open="list"><span class="wl-tool-icon" aria-hidden="true">📋</span><strong>Scan Wine List</strong><span class="wl-tool-sub">Restaurant lists</span></button>' +
        '<button type="button" class="wl-tool" data-wl-open="share"><span class="wl-tool-icon" aria-hidden="true">↗</span><strong>Share Wine List</strong><span class="wl-tool-sub">Share with friends</span></button>' +
        '<button type="button" class="wl-tool" data-wl-open="shareApp"><span class="wl-tool-icon" aria-hidden="true">🎁</span><strong>Share with Friends</strong><span class="wl-tool-sub wl-tool-sub-burgundy">Friends get $5 off</span></button>' +
        '<button type="button" class="wl-tool" data-wl-open="pro"><span class="wl-tool-icon" aria-hidden="true">🍷</span><strong>Pro Membership</strong><span class="wl-tool-sub">$39.99 · $29.99/yr</span></button>' +
        '<button type="button" class="wl-tool" data-wl-open="dna"><span class="wl-tool-icon" aria-hidden="true">✦</span><strong>Your Taste DNA</strong><span class="wl-tool-sub" data-wl-dna-sub></span></button>' +
        "</div>");
      section.insertBefore(tools, section.firstChild);
    }
    var now = 0;
    list.forEach(function (b) { var a = assess(b); if (a && a.readiness === "drinkNow") now++; });
    var sub = section.querySelector("[data-wl-drink-sub]");
    if (sub && sub.textContent !== now + " In Window") sub.textContent = now + " In Window";
    var dnaSub = section.querySelector("[data-wl-dna-sub]");
    var favCount = list.filter(isFavorite).length;
    var dnaText = favCount ? favCount + (favCount === 1 ? " favorite" : " favorites") : "Your palate";
    if (dnaSub && dnaSub.textContent !== dnaText) dnaSub.textContent = dnaText;

    // readiness filter pills
    var pills = section.querySelector(".pills");
    if (pills && !pills.querySelector("[data-wl-ready]")) {
      ["drinkNow", "holdCellar", "pastPeak"].forEach(function (r) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pill";
        btn.setAttribute("data-wl-ready", r);
        btn.textContent = LABELS[r];
        btn.addEventListener("click", function () {
          cellarReadinessFilter = cellarReadinessFilter === r ? null : r;
          schedule();
        });
        pills.appendChild(btn);
      });
    }
    if (pills) {
      pills.querySelectorAll("[data-wl-ready]").forEach(function (btn) {
        var active = cellarReadinessFilter === btn.getAttribute("data-wl-ready");
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (cellarReadinessFilter && !pills.__wlHooked) {
        pills.__wlHooked = true;
        pills.addEventListener("click", function (e) {
          var t = e.target.closest("button.pill");
          if (t && !t.hasAttribute("data-wl-ready")) { cellarReadinessFilter = null; schedule(); }
        });
      }
    }

    section.querySelectorAll(".bottle-row").forEach(function (row) {
      var b = findBottleForRow(row, list);
      var a = b ? assess(b) : null;
      var badge = row.querySelector(".wl-row-badge");
      if (a) {
        if (!badge) {
          badge = el(badgeHTML(a.readiness, "wl-row-badge"));
          row.appendChild(badge);
        } else if (badge.getAttribute("data-r") !== a.readiness) {
          var fresh = el(badgeHTML(a.readiness, "wl-row-badge"));
          badge.replaceWith(fresh);
          badge = fresh;
        }
        badge.setAttribute("data-r", a.readiness);
      } else if (badge) badge.remove();
      var hide = !!cellarReadinessFilter && (!a || a.readiness !== cellarReadinessFilter);
      row.classList.toggle("wl-row-hidden", hide);
    });
  }

  // ---------------------------------------------------------------- bottle card: Cellar Window detail
  function decorateDetail() {
    var sheet = document.querySelector(".sheet-backdrop .sheet");
    if (!sheet) return;
    var b = openBottleFromSheet();
    var existing = sheet.querySelector(".wl-detail");
    if (!b) { if (existing) existing.remove(); return; }
    var editing = (sheet.querySelector(".sheet-bar h2") || {}).textContent === "Edit Wine";
    var a = assess(b);
    var w = windowFor(b.id);
    var sig = JSON.stringify([b.id, editing, a, w, reminderOn(b.id)]);
    if (existing && existing.getAttribute("data-sig") === sig) return;
    var from = validYear(w.from), by = validYear(w.by);
    var headline = "";
    if (a) {
      headline = a.readiness === "drinkNow" ? "Inside estimated cellar window"
        : a.readiness === "holdCellar" ? (a.from != null ? "Hold until " + a.from : "Hold / Cellar")
        : (a.by != null ? "Best enjoyed by " + a.by : "Past Peak");
    }
    var html = '<div class="wl-card wl-detail" data-sig="' + esc(sig) + '" data-id="' + esc(b.id) + '">' +
      '<div class="wl-detail-head"><span class="wl-kicker">Cellar Window</span>' + (a ? badgeHTML(a.readiness) : "") + "</div>" +
      (a ? "<h3>" + esc(headline) + '</h3><p class="wl-small">' + esc(a.detail) + "</p>"
         : '<p class="wl-small">Add the vintage or a cellar window to see where this bottle sits in its estimated cellar window.</p>') +
      '<div class="wl-window-grid"><div><label for="wl-from">Drink From (year)</label><input id="wl-from" inputmode="numeric" maxlength="4" placeholder="e.g. 2028" value="' + (from || "") + '"></div>' +
      '<div><label for="wl-by">Drink By (year)</label><input id="wl-by" inputmode="numeric" maxlength="4" placeholder="e.g. 2036" value="' + (by || "") + '"></div></div>' +
      '<p class="wl-small">Your own years are always used first. Leave both blank to use Wine Log\'s estimate from the vintage, grape, region and style.</p>';
    if (a && a.readiness === "holdCellar") {
      var on = reminderOn(b.id);
      html += '<div class="wl-remind"><div><strong>Cellar window reminder</strong><span class="wl-small">' +
        (a.from != null ? "A gentle reminder in January " + a.from + ", shown when you open Wine Log." : "") +
        '</span></div><label class="wl-switch"><input type="checkbox" data-wl-remind aria-label="Cellar window reminder"' + (on ? " checked" : "") + '><span aria-hidden="true"></span></label></div>';
    }
    html += "</div>";
    var node = el(html);
    if (existing) existing.replaceWith(node);
    else {
      var anchor = editing ? sheet.querySelector(".danger-btn") : sheet.querySelector(".meta-grid");
      if (editing && anchor) sheet.insertBefore(node, anchor);
      else if (anchor) anchor.insertAdjacentElement("afterend", node);
      else sheet.appendChild(node);
    }
    function saveYears() {
      var f = validYear(node.querySelector("#wl-from").value.trim());
      var y = validYear(node.querySelector("#wl-by").value.trim());
      setWindow(b.id, f, y);
      schedule();
    }
    node.querySelector("#wl-from").addEventListener("change", saveYears);
    node.querySelector("#wl-by").addEventListener("change", saveYears);
    var rem = node.querySelector("[data-wl-remind]");
    if (rem) rem.addEventListener("change", function () {
      setReminder(b.id, rem.checked);
      if (rem.checked && "Notification" in window && Notification.permission === "default") {
        try { Notification.requestPermission().catch(function () {}); } catch (e) {}
      }
      schedule();
    });
  }

  // ---------------------------------------------------------------- Add / Scan: label reading
  function setNativeValue(input, value) {
    var proto = input.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  }
  function decorateAdd() {
    if (h1Text() !== "Add / Scan") return;
    var section = document.querySelector("main.app-main > section.card");
    if (!section || section.querySelector(".wl-label-read")) return;
    var box = el('<div class="wl-label-read">' +
      '<h3>Read the label</h3>' +
      '<p class="wl-small">Curved and dim-light label reading: Wine Log brightens dim photos and reads the flat center and both curved edges of the label, then fills in empty fields for you to check. Runs on this device.</p>' +
      '<div class="wl-actions"><button type="button" class="secondary-btn full" data-wl-read-label>Read label from photo</button></div>' +
      '<div class="wl-progress" hidden><i></i></div><p class="wl-status" role="status"></p><ul class="wl-read-lines" hidden></ul>' +
      "</div>");
    var actions = section.querySelector(".photo-actions");
    if (actions) actions.insertAdjacentElement("afterend", box); else section.appendChild(box);
    var scanCard = el('<section class="card wl-scan-card"><h2>Scan Wine List</h2><p class="muted">Snap a restaurant wine list to see wines you logged as Fan or Not for me, and the best matches for Your Taste DNA.</p><div class="wl-actions"><button type="button" class="primary-btn full" data-wl-open="list">Scan a Wine List</button></div></section>');
    section.insertAdjacentElement("afterend", scanCard);

    box.querySelector("[data-wl-read-label]").addEventListener("click", function () {
      var status = box.querySelector(".wl-status");
      var prog = box.querySelector(".wl-progress");
      var img = section.querySelector(".photo-frame img");
      if (!img || !img.src) { status.textContent = "Take a photo or choose one from the gallery first."; return; }
      prog.hidden = false;
      fetch(img.src).then(function (r) { return r.blob(); }).then(function (blob) {
        return readPhoto(blob, "label", function (msg, p) {
          status.textContent = msg;
          prog.firstElementChild.style.width = Math.round((p || 0) * 100) + "%";
        });
      }).then(function (res) {
        prog.hidden = true;
        var lines = res.lines;
        if (!lines.length) { status.textContent = "No label text could be read. Try a closer, steadier photo."; return; }
        var parsed = parseLabel(lines);
        var fields = section.querySelectorAll(".field");
        var map = {};
        fields.forEach(function (f) {
          var label = (f.querySelector("label") || {}).textContent || "";
          var input = f.querySelector("input, select");
          if (input) map[label.trim()] = input;
        });
        var filled = [];
        [["Producer", "producer"], ["Name", "name"], ["Vintage", "vintage"], ["Grape / Blend", "grape"], ["Region", "region"], ["Style", "style"], ["Alcohol", "alcohol"]].forEach(function (pair) {
          var input = map[pair[0]];
          var value = parsed[pair[1]];
          if (!input || !value) return;
          if (pair[1] === "style") {
            var ok = Array.prototype.some.call(input.options, function (o) { return o.value === value; });
            if (ok && input.value !== value) { setNativeValue(input, value); filled.push(pair[0]); }
            return;
          }
          if (!String(input.value || "").trim()) { setNativeValue(input, value); filled.push(pair[0]); }
        });
        status.textContent = (filled.length ? "Filled in: " + filled.join(", ") + ". Please check each field." : "Label read. Your fields already have values, so nothing was changed.") + (res.info.dim ? " (Dim photo brightened.)" : "");
        var ul = box.querySelector(".wl-read-lines");
        ul.hidden = false;
        ul.innerHTML = lines.slice(0, 12).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("");
      }).catch(function (e) {
        prog.hidden = true;
        status.textContent = "Could not read the label: " + (e && e.message ? e.message : "please try again") + ".";
      });
    });
  }

  // ---------------------------------------------------------------- panels
  var overlay = null;
  function closePanel() {
    if (overlay) { overlay.remove(); overlay = null; }
  }
  function openPanel(kind) {
    closePanel();
    overlay = el('<div class="wl-overlay" role="dialog" aria-modal="true"><div class="wl-panel"></div></div>');
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closePanel(); });
    document.body.appendChild(overlay);
    var panel = overlay.querySelector(".wl-panel");
    if (kind === "drink") renderDrink(panel);
    else if (kind === "dna") renderDNA(panel);
    else if (kind === "share") renderShare(panel);
    else if (kind === "shareApp") renderShareApp(panel);
    else if (kind === "pro") renderPro(panel);
    else if (kind === "inviteDetected") renderFriendInviteDetected(panel);
    else renderList(panel);
    var close = panel.querySelector(".wl-close");
    if (close) close.focus();
  }

  function generateInviteToken() {
    var bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    var bin = "";
    for (var j = 0; j < bytes.length; j++) bin += String.fromCharCode(bytes[j]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function renderShareApp(panel) {
    var prefix = "Wine Log: log every wine you try in one place. Here's my Wine Log invite. You get $5 off your first year of Pro Annual ($24.99 for your first year, then $29.99/year). Your first 12 wine logs are free. Tap my invite to get it:";
    panel.innerHTML = barHTML() +
      '<div class="wl-pro-card" style="margin-top:8px">' +
        '<div style="font-size:1.5rem;color:#b89242;margin-bottom:6px" aria-hidden="true">↗</div>' +
        '<h2 class="wl-pro-hero" style="font-size:1.45rem">Share Wine Log</h2>' +
        '<p class="wl-pro-sub" style="margin-bottom:10px">Share Wine Log with your friends. Each friend gets $5 off their first year of Pro Annual. Share with as many friends as you like.</p>' +
        '<div class="wl-preview-box">' +
          '<p class="wl-preview-label">MESSAGE PREVIEW</p>' +
          '<p class="wl-preview-copy">' + esc(prefix) + '</p>' +
          '<div class="wl-link-card">' +
            '<img src="./icons/logo-192.png" alt="Wine Log logo">' +
            '<div class="wl-link-card-text"><strong>Wine Log</strong><span>Share Wine Log with your friend</span></div>' +
            '<span style="color:#8b7561;font-weight:700" aria-hidden="true">&rsaquo;</span>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="wl-espresso-btn" data-wl-share-app-btn>↗ Share Wine Log</button>' +
        '<p class="wl-note" data-wl-share-app-status style="margin-top:10px"></p>' +
        '<p class="wl-note" style="margin-top:10px">Each friend gets their own invite link. The $5 off is for Pro Annual only. Lifetime Pro Membership stays $39.99.</p>' +
      '</div>' +
      '<p class="wl-footer">Wine Log is for adults 21 and older. &copy; 2026 Umbrella App Studio</p>';
    wireClose(panel);
    var btn = panel.querySelector("[data-wl-share-app-btn]");
    var status = panel.querySelector("[data-wl-share-app-status]");
    btn.addEventListener("click", function () {
      var token = generateInviteToken();
      var inviteUrl = "https://sofiajedi.github.io/wine-log-privacy/invite.html?i=" + encodeURIComponent(token);
      var fullText = prefix + " " + inviteUrl;
      var fallback = function () {
        copyText(fullText).then(function () {
          status.textContent = "Invite link copied. Paste it to share with your friend.";
        }).catch(function () {
          status.textContent = "Could not copy automatically. Share this invite link with your friend.";
        });
      };
      if (navigator.share) {
        navigator.share({ title: "Wine Log — Share Wine Log with your friend", text: prefix, url: inviteUrl })
          .then(function () { status.textContent = "Invite shared."; })
          .catch(function (err) { if (err && err.name !== "AbortError") fallback(); });
      } else {
        fallback();
      }
    });
  }

  function renderPro(panel) {
    panel.innerHTML = barHTML() +
      '<div class="wl-pro-card" style="margin-top:8px">' +
        '<div class="wl-ribbon">BEST VALUE</div>' +
        '<div class="wl-seal" aria-hidden="true">🍷</div>' +
        '<p class="wl-pro-eyebrow">WINE LOG &bull; THE FOUNDING 1,000 CLUB</p>' +
        '<h2 class="wl-pro-hero">Fine Wine.<br>Timeless Memories.</h2>' +
        '<p class="wl-pro-sub">Your wine journey. Yours forever.</p>' +
        '<div class="wl-pro-price-row"><span class="wl-pro-price">$39.99</span><span class="wl-pro-price-tag">Lifetime &middot; one-time</span></div>' +
        '<p style="font-weight:700;color:#2b1c14;margin:4px 0 2px">Pay once. Enjoy Pro for life.</p>' +
        '<p class="wl-note" style="margin:0">No recurring subscription</p>' +
        '<ul class="wl-pro-checks">' +
          '<li><span class="wl-pro-check-dot" aria-hidden="true">&#10003;</span><span>Unlimited wine logging</span></li>' +
          '<li><span class="wl-pro-check-dot" aria-hidden="true">&#10003;</span><span>Export your wine collection anytime</span></li>' +
          '<li><span class="wl-pro-check-dot" aria-hidden="true">&#10003;</span><span>Lifetime Pro Membership</span></li>' +
        '</ul>' +
        '<button type="button" class="wl-btn-disabled" disabled aria-disabled="true"><strong>Claim My Lifetime Membership</strong><span>Coming soon on Android</span></button>' +
        '<p class="wl-note" style="margin-top:10px">Available to the first 1,000 founding members.</p>' +
      '</div>' +
      '<div class="wl-pro-card">' +
        '<div class="wl-annual-head">' +
          '<h3 class="wl-annual-title">Prefer an annual<br>membership?</h3>' +
          '<div class="wl-annual-price">$29.99<small>/year</small></div>' +
        '</div>' +
        '<p class="wl-annual-renew">Per year &middot; Automatically renews. Cancel anytime.</p>' +
        '<button type="button" class="wl-btn-disabled" disabled aria-disabled="true"><strong>Join Pro Membership</strong><span>$29.99/year &middot; Coming soon on Android</span></button>' +
      '</div>' +
      '<p class="wl-note" style="text-align:center;margin:10px 6px 8px">$29.99 per year. Pro checkout on Android is coming soon; no purchase is available on web yet. Lifetime Pro Membership is $39.99 one-time.</p>' +
      '<p class="wl-footer"><a href="https://sofiajedi.github.io/wine-log-privacy/terms.html" target="_blank" rel="noopener">Terms of Use</a> &middot; <a href="./privacy.html">Privacy Policy</a></p>';
    wireClose(panel);
  }

  function renderFriendInviteDetected(panel) {
    panel.innerHTML = barHTML() +
      '<div class="wl-pro-card" style="margin-top:8px">' +
        '<div class="wl-detected-circle" aria-hidden="true">&#10003;</div>' +
        '<h2 class="wl-pro-hero" style="font-size:1.5rem">Invite from a<br>friend detected</h2>' +
        '<div class="wl-detected-pill">Invite from a friend detected &middot; $5 off</div>' +
        '<p class="wl-pro-sub" style="margin-bottom:10px">Your friend&#8217;s invite was detected automatically. Nothing to type.</p>' +
        '<p style="font-size:.94rem;color:#2b1c14;margin:0 0 14px">You get <strong>$5 off your first year</strong> of Pro Annual: $24.99 for your first year, then $29.99/year.</p>' +
        '<p class="wl-note" style="margin:0 0 16px"><strong>Pro on Android is coming soon.</strong> No checkout is available on web yet. On iPhone or iPad, open this invite link in the Wine Log app to redeem $5 off Pro Annual.</p>' +
        '<button type="button" class="wl-espresso-btn" data-wl-see-pro>See Pro Membership</button>' +
        '<p class="wl-note" style="margin-top:12px">For new Pro Annual members, once per account. Lifetime Pro Membership stays $39.99.</p>' +
      '</div>' +
      '<p class="wl-footer">Wine Log is for adults 21 and older. &copy; 2026 Umbrella App Studio</p>';
    wireClose(panel);
    var seePro = panel.querySelector("[data-wl-see-pro]");
    if (seePro) seePro.addEventListener("click", function () { openPanel("pro"); });
  }

  function barHTML() { return '<div class="wl-panel-bar"><span></span><button type="button" class="wl-close">Done</button></div>'; }
  function wireClose(panel) {
    var c = panel.querySelector(".wl-close");
    if (c) c.addEventListener("click", closePanel);
  }
  function openBottleCard(b) {
    closePanel();
    var rows = document.querySelectorAll(".bottle-row");
    for (var i = 0; i < rows.length; i++) {
      var rb = findBottleForRow(rows[i], bottles());
      if (rb && rb.id === b.id) { rows[i].classList.remove("wl-row-hidden"); rows[i].click(); return; }
    }
    // Not visible (filtered): clear filters by clicking "All", then retry.
    var all = document.querySelector("main.app-main .pills .pill");
    if (all) all.click();
    cellarReadinessFilter = null;
    setTimeout(function () {
      var rows2 = document.querySelectorAll(".bottle-row");
      for (var j = 0; j < rows2.length; j++) {
        var rb2 = findBottleForRow(rows2[j], bottles());
        if (rb2 && rb2.id === b.id) { rows2[j].click(); return; }
      }
    }, 60);
  }

  var drinkSelection = "drinkNow";
  function renderDrink(panel) {
    var list = bottles();
    var groups = { drinkNow: [], holdCellar: [], pastPeak: [] }, unknown = 0;
    list.forEach(function (b) {
      var a = assess(b);
      if (!a) unknown++; else groups[a.readiness].push({ b: b, a: a });
    });
    var html = barHTML() + '<h2 class="wl-title">Cellar Window</h2>' +
      '<p class="wl-lead">Where each bottle in your Private Wine Log Cellar sits in its estimated cellar window, based on vintage, grape and style, or the cellar window you set.</p>' +
      '<div class="wl-segs">' + ["drinkNow", "holdCellar", "pastPeak"].map(function (r) {
        return '<button type="button" class="wl-seg' + (drinkSelection === r ? " active" : "") + '" data-r="' + r + '" aria-pressed="' + (drinkSelection === r) + '"><strong>' + groups[r].length + "</strong><span>" + LABELS[r] + "</span></button>";
      }).join("") + "</div>";
    var shown = groups[drinkSelection];
    if (!shown.length) {
      html += '<div class="wl-card wl-empty">' + (drinkSelection === "drinkNow" ? "No bottles are in their drinking window right now." : drinkSelection === "holdCellar" ? "No bottles are waiting to come into their window." : "No bottles are past their peak.") + "</div>";
    }
    shown.forEach(function (g) {
      html += '<button type="button" class="wl-card wl-item" data-id="' + esc(g.b.id) + '">' + thumbHTML(g.b) +
        "<div><h3>" + esc(g.b.name) + '</h3><p class="wl-small">' + esc([g.b.grape, g.b.vintage].filter(Boolean).join(" · ")) + "</p>" +
        '<div style="margin-top:4px">' + badgeHTML(g.a.readiness) + (reminderOn(g.b.id) && g.a.readiness === "holdCellar" ? ' <span class="wl-small">🔔 Reminder on</span>' : "") + "</div>" +
        '<p class="wl-small">' + esc(g.a.detail) + "</p></div></button>";
    });
    if (unknown > 0) html += '<p class="wl-note">' + (unknown === 1 ? "1 wine has no vintage or drinking window yet, so it isn't sorted." : unknown + " wines have no vintage or drinking window yet, so they aren't sorted.") + "</p>";
    html += '<p class="wl-note">General guidance only. Storage and the producer can change when a wine is at its best.</p><p class="wl-note wl-disclaimer">Cellar window estimates and palate suggestions are for general informational and personal-logging purposes only, not guarantees of wine quality, condition, or safety. Adults 21+.</p><p class="wl-footer">© 2026 Umbrella App Studio</p>';
    panel.innerHTML = html;
    wireClose(panel);
    panel.querySelectorAll(".wl-seg").forEach(function (s) {
      s.addEventListener("click", function () { drinkSelection = s.getAttribute("data-r"); renderDrink(panel); });
    });
    panel.querySelectorAll(".wl-item").forEach(function (item) {
      item.addEventListener("click", function () {
        var b = list.filter(function (x) { return x.id === item.getAttribute("data-id"); })[0];
        if (b) openBottleCard(b);
      });
    });
  }

  function traitListHTML(list, unit) {
    if (!list.length) return '<p class="wl-small">Not enough details yet.</p>';
    return list.map(function (t) {
      return '<div class="wl-trait"><div class="wl-trait-top"><span>' + esc(t.name) + "</span><span>" + t.count + " " + (t.count === 1 ? "wine" : "wines") + "</span></div>" +
        '<div class="wl-bar" role="img" aria-label="' + esc(t.name) + ", " + t.percent + '%"><i style="width:' + Math.max(6, t.percent) + '%"></i></div></div>';
    }).join("");
  }
  function renderDNA(panel) {
    var p = tasteProfile(bottles());
    var html = barHTML() + '<h2 class="wl-title">Your Taste DNA</h2>' +
      '<p class="wl-lead">Your favorite regions, grapes and styles, learned from the wines you marked Fan or rated 4–5 stars.</p>' +
      '<div class="wl-card"><span class="wl-kicker">✦ Based on ' + (p.isEmpty ? "favorites" : "8 favorites").replace("8", String(p.favoriteCount)) + '</span><p class="wl-dna-summary">' + esc(p.summary) + "</p></div>";
    if (!p.isEmpty) {
      html += '<div class="wl-card"><h3 class="wl-card-title">Favorite Regions</h3>' + traitListHTML(p.regions) + "</div>" +
        '<div class="wl-card"><h3 class="wl-card-title">Favorite Grapes</h3>' + traitListHTML(p.grapes) + "</div>" +
        '<div class="wl-card"><h3 class="wl-card-title">Favorite Styles</h3><div class="wl-chips">' + p.styles.map(function (t) { return '<span class="wl-chip">' + esc(t.name) + " · " + t.percent + "%</span>"; }).join("") + "</div></div>";
    }
    html += tryNextCardHTML(bottles());
    html += '<div class="wl-actions"><button type="button" class="primary-btn full" data-wl-open="list">Scan a Wine List</button></div>' +
      '<p class="wl-note" style="text-align:center">See which wines on a restaurant wine list fit your palate.</p><p class="wl-footer">© 2026 Umbrella App Studio</p>';
    panel.innerHTML = html;
    wireClose(panel);
    wireTryNext(panel);
  }

  var listState = { lines: [], preview: "", text: "", savedId: null, photo: null, fresh: false };
  function renderList(panel) {
    var html = barHTML() + '<h2 class="wl-title">Scan Wine List</h2>' +
      '<p class="wl-lead">Snap a restaurant wine list to see wines you logged as Fan or Not for me, and the best matches for Your Taste DNA.</p>' +
      '<div class="wl-card">' + (listState.preview ? '<div class="wl-preview"><img src="' + esc(listState.preview) + '" alt="Wine list photo"></div>' : '<div class="wl-empty" style="padding:14px"><span class="wl-kicker">Wine list</span><p class="wl-small">Take a photo, choose one from your gallery, or paste the list below.</p></div>') +
      '<div class="wl-actions">' +
      '<label class="primary-btn file-btn">' + (listState.preview ? "Retake Photo" : "Take Photo") + '<input type="file" accept="image/*" capture="environment" data-wl-list-photo></label>' +
      '<label class="secondary-btn file-btn">Choose from Photo Library<input type="file" accept="image/*" data-wl-list-photo></label>' +
      "</div>" +
      '<div class="wl-progress" hidden><i></i></div><p class="wl-status" role="status"></p>' +
      '<label class="wl-small" for="wl-list-text">Or paste / edit the wine list text</label>' +
      '<textarea id="wl-list-text" class="wl-textarea" placeholder="One wine per line">' + esc(listState.text) + "</textarea>" +
      '<div class="wl-actions"><button type="button" class="secondary-btn full" data-wl-match>Match this wine list</button></div>' +
      "</div>" +
      '<div data-wl-results></div>' +
      '<p class="wl-note">Scanned wine lists are read and saved privately on this device, so you can share them with friends anytime.</p><p class="wl-footer">© 2026 Umbrella App Studio</p>';
    panel.innerHTML = html;
    wireClose(panel);
    var status = panel.querySelector(".wl-status");
    var prog = panel.querySelector(".wl-progress");
    panel.querySelectorAll("[data-wl-list-photo]").forEach(function (input) {
      input.addEventListener("change", function () {
        var file = input.files && input.files[0];
        if (!file) return;
        if (listState.preview) URL.revokeObjectURL(listState.preview);
        listState.preview = URL.createObjectURL(file);
        var prev = panel.querySelector(".wl-card");
        var holder = prev.querySelector(".wl-preview");
        if (holder) holder.innerHTML = '<img src="' + esc(listState.preview) + '" alt="Wine list photo">';
        else prev.insertBefore(el('<div class="wl-preview"><img src="' + esc(listState.preview) + '" alt="Wine list photo"></div>'), prev.firstChild);
        var empty = prev.querySelector(".wl-empty");
        if (empty) empty.remove();
        prog.hidden = false;
        readPhoto(file, "list", function (msg, p) {
          status.textContent = msg;
          prog.firstElementChild.style.width = Math.round((p || 0) * 100) + "%";
        }).then(function (res) {
          prog.hidden = true;
          listState.lines = res.lines;
          listState.text = res.lines.join("\n");
          listState.savedId = null;
          listState.fresh = true;
          compressPhoto(file).then(function (data) {
            listState.photo = data;
            if (data && listState.savedId && !listState.fresh) {
              updateScannedList(listState.savedId, { photo: data });
              showListResults(panel);
            }
          });
          panel.querySelector("#wl-list-text").value = listState.text;
          status.textContent = res.lines.length ? "Read " + res.lines.length + " lines" + (res.info.dim ? " (dim photo brightened)" : "") + "." : "No text could be read. Try a closer photo, or paste the list.";
          showListResults(panel);
        }).catch(function (e) {
          prog.hidden = true;
          status.textContent = "Could not read the photo: " + (e && e.message ? e.message : "please try again") + ". You can paste the wine list text instead.";
        });
      });
    });
    panel.querySelector("[data-wl-match]").addEventListener("click", function () {
      listState.text = panel.querySelector("#wl-list-text").value;
      listState.lines = listState.text.split(/\n/);
      if (!listState.fresh && !listState.savedId) { listState.photo = null; }
      listState.fresh = true;
      showListResults(panel);
    });
    if (listState.lines.length) showListResults(panel);
  }
  function showListResults(panel) {
    var out = panel.querySelector("[data-wl-results]");
    var list = bottles();
    var profile = tasteProfile(list);
    var matches = matchWineList(listState.lines, list, profile);
    if (!matches.length) { out.innerHTML = '<div class="wl-card wl-empty">No wine lines found yet.</div>'; return; }
    if (listState.fresh) {
      var saved = saveScannedList(matches, listState.photo);
      listState.savedId = saved.id;
      listState.fresh = false;
    } else if (listState.savedId && !scannedListById(listState.savedId)) {
      listState.savedId = null;
    }
    var picks = topPalatePicks(matches, 3);
    var html = "";
    if (picks.length) {
      html += '<div class="wl-card"><h3 class="wl-card-title">\u2726 Top picks for your palate</h3>' + picks.map(function (m) {
        return '<div class="wl-pick"><strong>' + esc(m.line) + '</strong><p class="wl-small">' + esc(m.reasons.join(" \u00B7 ") || "Fits Your Taste DNA") + "</p></div>";
      }).join("") + "</div>";
    } else if (profile.isEmpty) {
      html += '<div class="wl-card"><h3 class="wl-card-title">\u2726 Top picks for your palate</h3><p class="wl-small">Mark a few wines as Fan, or rate them 4\u20135 stars, and Your Taste DNA will suggest picks here.</p></div>';
    }
    var record = listState.savedId ? scannedListById(listState.savedId) : null;
    if (record) {
      html += '<div class="wl-card wl-saved-scan"><div><strong>Scanned wine list</strong><p class="wl-small">' + record.lines.length + " " + (record.lines.length === 1 ? "wine" : "wines") + ' read on this device</p></div><span class="wl-badge logged">\u2713 Saved</span></div>';
      html += '<div class="wl-card">' + scannedEditorHTML(record, "On this wine list", "Share Wine List", "Shares the wines you checked, plus your note and restaurant.") + "</div>";
      out.innerHTML = html;
      wireScannedEditor(out, record, "On this wine list");
      return;
    }
    html += '<p class="wl-kicker" style="margin:12px 2px 6px">On this wine list</p>';
    sortedForDisplay(matches).forEach(function (m) {
      html += '<div class="wl-card wl-line"><div><div class="wl-line-text">' + esc(m.line) + "</div>" +
        (m.wine ? '<p class="wl-small">Matches your log: ' + esc(m.wine.name) + "</p>" : m.reasons.length ? '<p class="wl-small">' + esc(m.reasons.join(" \u00B7 ")) + "</p>" : "") +
        "</div>" + (KIND_BADGE[m.kind] ? '<span class="wl-badge ' + m.kind + '">' + KIND_BADGE[m.kind] + "</span>" : "") + "</div>";
    });
    out.innerHTML = html;
  }


  // ---------------------------------------------------------------- Recent Scanned Wine Lists (saved privately in this browser)
  var SCANNED_KEY = "winelog.scannedWineLists.v1";
  var MAX_SCANNED = 40;
  var BADGE_TEXT = { fan: "Fan", notForMe: "Not for me", logged: "In your log", palateMatch: "Palate match" };
  function scannedLists() {
    var list = readJSON(SCANNED_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (s) { return s && typeof s === "object" && Array.isArray(s.lines); })
      .sort(function (a, b) { return (b.scannedAt || 0) - (a.scannedAt || 0); });
  }
  function writeScannedLists(list) {
    var trimmed = list.slice().sort(function (a, b) { return (b.scannedAt || 0) - (a.scannedAt || 0); }).slice(0, MAX_SCANNED);
    try {
      localStorage.setItem(SCANNED_KEY, JSON.stringify(trimmed));
      return true;
    } catch (e) {
      // Storage full: drop the saved photos of older scans, then the oldest scans, and try again.
      for (var i = 1; i < trimmed.length; i++) trimmed[i].photo = null;
      for (var n = 0; n < 6; n++) {
        try { localStorage.setItem(SCANNED_KEY, JSON.stringify(trimmed)); return true; } catch (e2) { trimmed.pop(); }
      }
      return false;
    }
  }
  function scannedListById(id) {
    return scannedLists().filter(function (s) { return s.id === id; })[0] || null;
  }
  function saveScannedList(matches, photo) {
    var record = {
      id: "scan-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      scannedAt: Date.now(),
      restaurant: "",
      note: "",
      photo: photo || null,
      lines: matches.map(function (m, i) {
        return {
          line: m.line,
          kind: m.kind || "none",
          matchedWineName: m.wine ? String(m.wine.name || "") : "",
          reasons: Array.isArray(m.reasons) ? m.reasons : [],
          palateScore: m.palateScore || 0,
          position: typeof m.position === "number" ? m.position : i
        };
      })
    };
    var all = scannedLists();
    all.unshift(record);
    if (!writeScannedLists(all) && record.photo) {
      record.photo = null;
      writeScannedLists(all);
    }
    return record;
  }
  function updateScannedList(id, fields) {
    var all = scannedLists();
    all.forEach(function (s) {
      if (s.id !== id) return;
      Object.keys(fields).forEach(function (k) { s[k] = fields[k]; });
    });
    writeScannedLists(all);
  }
  function deleteScannedList(id) {
    writeScannedLists(scannedLists().filter(function (s) { return s.id !== id; }));
  }
  function compressPhoto(file) {
    return loadBitmap(file).then(function (bmp) {
      var w = bmp.width, h = bmp.height;
      var scale = Math.min(1, 1200 / Math.max(w, h));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      if (bmp.close) bmp.close();
      return c.toDataURL("image/jpeg", 0.62);
    }).catch(function () { return null; });
  }
  function dataURLToFile(dataURL, name) {
    try {
      var parts = dataURL.split(",");
      var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || "image/jpeg";
      var bin = atob(parts[1]);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new File([bytes], name, { type: mime });
    } catch (e) { return null; }
  }
  function scannedTitle(s) {
    var r = String(s.restaurant || "").trim();
    return r || "Scanned Wine List";
  }
  function scannedDateLabel(ts) {
    var d = new Date(ts || Date.now()), now = new Date();
    var time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    var day = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var diff = Math.round((day(now) - day(d)) / 86400000);
    if (diff === 0) return "Today, " + time;
    if (diff === 1) return "Yesterday, " + time;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function scannedSummary(s) {
    var n = s.lines.length;
    var picks = s.lines.filter(function (l) { return l.kind === "palateMatch" || l.kind === "fan"; }).length;
    var text = n + " " + (n === 1 ? "wine" : "wines");
    if (picks) text += " \u00B7 " + picks + " palate " + (picks === 1 ? "pick" : "picks");
    return text;
  }
  function scannedDisplayOrder(lines) {
    return lines.slice().sort(function (a, b) {
      var ra = rankKind(a.kind), rb = rankKind(b.kind);
      if (ra !== rb) return ra - rb;
      if ((a.palateScore || 0) !== (b.palateScore || 0)) return (b.palateScore || 0) - (a.palateScore || 0);
      return a.position - b.position;
    });
  }
  function formatScannedShare(record, selected, restaurant, note) {
    var chosen = record.lines.filter(function (l) { return selected[l.position]; })
      .sort(function (a, b) { return a.position - b.position; });
    var r = String(restaurant == null ? record.restaurant || "" : restaurant).trim();
    var n = String(note == null ? record.note || "" : note).trim();
    var out = ["Share Wine List", r ? "Wine list from " + r : "A wine list I scanned", ""];
    chosen.forEach(function (l, i) {
      out.push((i + 1) + ". " + l.line + (BADGE_TEXT[l.kind] ? " (" + BADGE_TEXT[l.kind] + ")" : ""));
    });
    if (n) { out.push(""); out.push("Note: " + n); }
    out.push("");
    out.push("Get Wine Log on iPhone: https://apps.apple.com/app/id6841693023");
    out.push("Android / web: https://sofiajedi.github.io/wine-log-web/");
    return out.join("\n");
  }

  // Selection editor for one saved scanned wine list: checkboxes, Select All / Clear, restaurant, note, photo toggle, share.
  function scannedEditorHTML(record, heading, buttonLabel, caption) {
    var selectedCount = record.lines.length;
    var html = '<div class="wl-scan-editor" data-wl-editor="' + esc(record.id) + '">' +
      '<label class="wl-share-note-label" for="wl-scan-restaurant-' + esc(record.id) + '">Restaurant (optional)</label>' +
      '<input id="wl-scan-restaurant-' + esc(record.id) + '" class="wl-input wl-scan-restaurant" type="text" placeholder="Restaurant name" value="' + esc(record.restaurant || "") + '" data-wl-scan-restaurant>' +
      '<div class="wl-share-toolbar" style="margin-top:12px"><span class="wl-kicker" data-wl-scan-count>' + esc(heading) + ' \u00B7 ' + selectedCount + ' of ' + record.lines.length + ' selected</span>' +
      '<span><button type="button" class="wl-text-btn" data-wl-scan-all>Select All</button> \u00B7 <button type="button" class="wl-text-btn" data-wl-scan-clear>Clear</button></span></div>';
    scannedDisplayOrder(record.lines).forEach(function (l) {
      var sub = l.matchedWineName && l.kind !== "none" ? "Matches your log: " + l.matchedWineName : (l.kind === "palateMatch" && l.reasons && l.reasons.length ? l.reasons.join(" \u00B7 ") : "");
      html += '<label class="wl-share-row wl-scan-line selected" data-kind="' + esc(l.kind) + '">' +
        '<input type="checkbox" checked data-wl-scan-pos="' + l.position + '">' +
        '<span class="wl-share-check" aria-hidden="true"></span>' +
        '<span class="wl-share-meta"><strong' + (l.kind === "notForMe" ? ' style="text-decoration:line-through;color:#8a6a55"' : "") + '>' + esc(l.line) + "</strong>" +
        (sub ? '<span class="wl-small">' + esc(sub) + "</span>" : "") + "</span>" +
        (KIND_BADGE[l.kind] ? '<span class="wl-badge ' + esc(l.kind) + '">' + KIND_BADGE[l.kind] + "</span>" : "") +
        "</label>";
    });
    html += '<label class="wl-share-note-label" for="wl-scan-note-' + esc(record.id) + '" style="margin-top:12px">Add a quick note (optional)</label>' +
      '<textarea id="wl-scan-note-' + esc(record.id) + '" class="wl-textarea wl-share-note" rows="2" placeholder="Add a quick note (optional)..." data-wl-scan-note>' + esc(record.note || "") + "</textarea>";
    if (record.photo) {
      html += '<label class="wl-scan-photo-toggle"><input type="checkbox" checked data-wl-scan-photo> <span>Include scanned photo</span></label>' +
        '<div class="wl-preview wl-scan-photo-preview"><img src="' + esc(record.photo) + '" alt="Scanned wine list photo"></div>';
    }
    html += '<div class="wl-actions">' +
      '<button type="button" class="primary-btn full" data-wl-scan-share>\u2197 ' + esc(buttonLabel) + "</button>" +
      '<button type="button" class="secondary-btn full" data-wl-scan-copy>Copy wine list</button>' +
      "</div>" +
      '<p class="wl-note" style="text-align:center" data-wl-scan-caption>' + esc(caption) + "</p>" +
      '<p class="wl-status" data-wl-scan-status role="status"></p></div>';
    return html;
  }
  function wireScannedEditor(panel, record, heading) {
    var editor = panel.querySelector('[data-wl-editor="' + record.id + '"]');
    if (!editor) return;
    var selected = {};
    record.lines.forEach(function (l) { selected[l.position] = true; });
    function count() { return record.lines.filter(function (l) { return selected[l.position]; }).length; }
    function refresh() {
      var c = count();
      editor.querySelector("[data-wl-scan-count]").textContent = heading + " \u00B7 " + c + " of " + record.lines.length + " selected";
      editor.querySelectorAll("[data-wl-scan-pos]").forEach(function (box) {
        box.checked = !!selected[box.getAttribute("data-wl-scan-pos")];
        box.closest(".wl-share-row").classList.toggle("selected", box.checked);
      });
      editor.querySelector("[data-wl-scan-share]").disabled = c === 0;
      editor.querySelector("[data-wl-scan-copy]").disabled = c === 0;
      captionEl.textContent = c === 0 ? "Check at least one wine to share." : captionEl.getAttribute("data-default") || "";
    }
    var captionEl = editor.querySelector("[data-wl-scan-caption]");
    captionEl.setAttribute("data-default", captionEl.textContent);
    function setStatus(msg) { editor.querySelector("[data-wl-scan-status]").textContent = msg; }
    editor.addEventListener("change", function (e) {
      var box = e.target.closest("[data-wl-scan-pos]");
      if (!box) return;
      var pos = box.getAttribute("data-wl-scan-pos");
      if (box.checked) selected[pos] = true; else delete selected[pos];
      refresh();
    });
    editor.querySelector("[data-wl-scan-all]").addEventListener("click", function () {
      record.lines.forEach(function (l) { selected[l.position] = true; });
      refresh();
    });
    editor.querySelector("[data-wl-scan-clear]").addEventListener("click", function () {
      selected = {};
      refresh();
    });
    var restaurantInput = editor.querySelector("[data-wl-scan-restaurant]");
    var noteInput = editor.querySelector("[data-wl-scan-note]");
    restaurantInput.addEventListener("input", function () { updateScannedList(record.id, { restaurant: restaurantInput.value }); });
    noteInput.addEventListener("input", function () { updateScannedList(record.id, { note: noteInput.value }); });
    function currentText() { return formatScannedShare(record, selected, restaurantInput.value, noteInput.value); }
    function wantsPhoto() {
      var t = editor.querySelector("[data-wl-scan-photo]");
      return !!(t && t.checked && record.photo);
    }
    editor.querySelector("[data-wl-scan-copy]").addEventListener("click", function () {
      if (!count()) { setStatus("Check at least one wine first."); return; }
      copyText(currentText()).then(function () { setStatus("Wine list copied. Paste it to share with friends."); })
        .catch(function () { setStatus("Could not copy the wine list. Please try again."); });
    });
    editor.querySelector("[data-wl-scan-share]").addEventListener("click", function () {
      if (!count()) { setStatus("Check at least one wine first."); return; }
      var text = currentText();
      var fallbackCopy = function () {
        copyText(text).then(function () { setStatus("Sharing is not available here, so the wine list was copied instead."); })
          .catch(function () { setStatus("Could not share the wine list. Try Copy wine list."); });
      };
      if (!navigator.share) { fallbackCopy(); return; }
      var payload = { title: "Share Wine List", text: text };
      if (wantsPhoto()) {
        var file = dataURLToFile(record.photo, "scanned-wine-list.jpg");
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) payload.files = [file];
      }
      navigator.share(payload).then(function () { setStatus("Wine list shared."); }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        fallbackCopy();
      });
    });
    refresh();
  }

  // ---------------------------------------------------------------- Share Wine List
  var shareSelected = {};
  function shareBottles() {
    var list = bottles();
    if (list.length) return list;
    var rows = document.querySelectorAll(".bottle-row");
    var out = [];
    rows.forEach(function (row, i) {
      var name = ((row.querySelector("h3") || {}).textContent || "").trim();
      var muted = ((row.querySelector(".muted") || {}).textContent || "").trim();
      var parts = muted.split(" · ");
      if (!name) return;
      out.push({
        id: "row-" + i + "-" + name,
        name: name,
        producer: (parts[0] || "").trim(),
        region: parts.slice(1).join(" · ").trim()
      });
    });
    return out;
  }
  function bottleLine(b, index) {
    var title = [b.producer, b.name].filter(function (x) { return String(x || "").trim(); }).join(" — ");
    if (b.vintage) title += " (" + String(b.vintage).trim() + ")";
    var bits = [];
    if (b.region) bits.push(String(b.region).trim());
    if (b.grape) bits.push(String(b.grape).trim());
    if (b.style) bits.push(String(b.style).trim());
    if (b.verdict) bits.push(String(b.verdict).trim());
    if (b.rating) bits.push(String(b.rating) + "/5");
    var line = (index + 1) + ". " + (title || "Wine");
    if (bits.length) line += "\n   " + bits.join(" · ");
    return line;
  }
  function formatShareList(list, note) {
    var lines = ["Share Wine List", "From my Private Wine Log Cellar", ""];
    list.forEach(function (b, i) { lines.push(bottleLine(b, i)); });
    var n = String(note || "").trim();
    if (n) { lines.push(""); lines.push("Note: " + n); }
    lines.push("");
    lines.push("Get Wine Log on iPhone: https://apps.apple.com/app/id6841693023");
    lines.push("Android / web: https://sofiajedi.github.io/wine-log-web/");
    return lines.join("\n");
  }
  function selectedShareBottles(list) {
    return list.filter(function (b) { return shareSelected[String(b.id)]; });
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        if (document.execCommand("copy")) resolve();
        else reject(new Error("copy failed"));
      } catch (e) { reject(e); }
      ta.remove();
    });
  }
  var shareScanSelectedId = null;
  var shareScanEditing = false;
  function renderShare(panel) {
    var scans = scannedLists();
    if (shareScanSelectedId && !scans.some(function (x) { return x.id === shareScanSelectedId; })) shareScanSelectedId = null;
    if (!shareScanSelectedId && scans.length) shareScanSelectedId = scans[0].id;
    var html = barHTML() +
      '<h2 class="wl-title">Share Wine List</h2>' +
      '<div class="wl-actions"><button type="button" class="primary-btn full" data-wl-scan-new>\u25A3 Scan a New Wine List</button></div>' +
      '<p class="wl-note" style="text-align:center">Every wine list you scan is saved here automatically, so you can share it with friends anytime.</p>' +
      '<div class="wl-share-toolbar" style="margin-top:12px"><span class="wl-kicker">Recent Scanned Wine Lists</span>' +
      (scans.length ? '<button type="button" class="wl-text-btn" data-wl-scan-edit>' + (shareScanEditing ? "Done" : "Edit") + "</button>" : "") + "</div>";
    if (!scans.length) {
      html += '<div class="wl-card wl-empty"><strong>No scanned wine lists yet</strong><p class="wl-small">Tap Scan a New Wine List. Each wine list you scan is saved privately on this device.</p></div>';
    } else {
      html += '<div class="wl-card wl-scan-recent">';
      scans.forEach(function (x) {
        var sel = x.id === shareScanSelectedId;
        html += '<div class="wl-scan-recent-row' + (sel ? " selected" : "") + '">' +
          '<button type="button" class="wl-scan-recent-btn" data-wl-scan-pick="' + esc(x.id) + '" aria-pressed="' + (sel ? "true" : "false") + '">' +
          '<span class="wl-scan-recent-icon" aria-hidden="true">\u2630</span>' +
          '<span class="wl-share-meta"><strong>' + esc(scannedTitle(x)) + '</strong><span class="wl-small">' + esc(scannedDateLabel(x.scannedAt) + " \u00B7 " + scannedSummary(x)) + "</span></span>" +
          (shareScanEditing ? "" : '<span class="wl-scan-recent-mark" aria-hidden="true">' + (sel ? "\u2713" : "\u203A") + "</span>") +
          "</button>" +
          (shareScanEditing ? '<button type="button" class="wl-text-btn" data-wl-scan-delete="' + esc(x.id) + '" aria-label="Delete ' + esc(scannedTitle(x)) + '">Delete</button>' : "") +
          "</div>";
      });
      html += "</div>";
      var record = scans.filter(function (x) { return x.id === shareScanSelectedId; })[0];
      if (record) {
        html += scannedEditorHTML(record, scannedTitle(record), "Share with Friends", "Opens the share sheet: Messages, Mail, WhatsApp, and more.");
      }
    }
    html += '<p class="wl-note" style="text-align:center">Scanned wine lists are saved privately on this device.</p><p class="wl-footer">\u00A9 2026 Umbrella App Studio</p>';
    panel.innerHTML = html;
    wireClose(panel);
    panel.querySelector("[data-wl-scan-new]").addEventListener("click", function () {
      listState = { lines: [], preview: "", text: "", savedId: null, photo: null, fresh: false };
      openPanel("list");
    });
    var editBtn = panel.querySelector("[data-wl-scan-edit]");
    if (editBtn) editBtn.addEventListener("click", function () { shareScanEditing = !shareScanEditing; renderShare(panel); });
    panel.querySelectorAll("[data-wl-scan-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () { shareScanSelectedId = btn.getAttribute("data-wl-scan-pick"); renderShare(panel); });
    });
    panel.querySelectorAll("[data-wl-scan-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () { deleteScannedList(btn.getAttribute("data-wl-scan-delete")); renderShare(panel); });
    });
    var record2 = scans.filter(function (x) { return x.id === shareScanSelectedId; })[0];
    if (record2) wireScannedEditor(panel, record2, scannedTitle(record2));
  }

  // ---------------------------------------------------------------- cellar window reminders (checked when Wine Log opens)
  function checkReminders() {
    var ids = reminderIDs();
    if (!ids.length) return;
    var list = bottles(), year = currentYear(), today = new Date();
    var due = [];
    ids.forEach(function (id) {
      var b = list.filter(function (x) { return x.id === id; })[0];
      if (!b) return;
      var a = assess(b);
      if (!a || a.from == null) return;
      var when = new Date(a.from, 0, 15, 10, 0, 0);
      if (today >= when && a.readiness !== "pastPeak") due.push({ b: b, from: a.from });
    });
    if (!due.length || document.querySelector(".wl-banner")) return;
    var notified = readJSON(NOTIFIED_KEY, []);
    var fresh = due.filter(function (d) { return notified.indexOf(d.b.id + ":" + d.from) < 0; });
    if (!fresh.length) return;
    var names = fresh.map(function (d) { return d.b.name; });
    var text = names.length === 1 ? "Your cellar window estimate for " + names[0] + " begins this year." : "Your cellar window estimates for " + names.join(", ") + " begin this year.";
    var banner = el('<div class="wl-banner" role="status"><p>🍷 ' + esc(text) + '</p><button type="button" class="wl-close" aria-label="Dismiss reminder">✕</button></div>');
    banner.querySelector("button").addEventListener("click", function () {
      fresh.forEach(function (d) { notified.push(d.b.id + ":" + d.from); });
      writeJSON(NOTIFIED_KEY, notified);
      banner.remove();
    });
    document.body.appendChild(banner);
    if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) {
      navigator.serviceWorker.ready.then(function (reg) {
        reg.showNotification("Cellar window reminder", { body: text, icon: "./icons/icon-192.png", badge: "./icons/favicon-32.png" });
      }).catch(function () {});
    }
  }

  // ---------------------------------------------------------------- main loop
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      try {
        decorateHeader();
        decorateCellar();
        decorateDetail();
        decorateAdd();
      } catch (e) {
        if (window.console) console.warn("Wine Log updates:", e);
      }
    });
  }
  document.addEventListener("click", function (e) {
    var opener = e.target.closest && e.target.closest("[data-wl-open]");
    if (opener) { e.preventDefault(); openPanel(opener.getAttribute("data-wl-open")); return; }
    schedule();
  }, true);
  document.addEventListener("input", schedule, true);
  document.addEventListener("change", schedule, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });
  window.addEventListener("storage", schedule);

  function start() {
    new MutationObserver(schedule).observe(document.getElementById("root") || document.body, { childList: true, subtree: true, characterData: true });
    schedule();
    setTimeout(checkReminders, 1200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  // ---------------------------------------------------------------- Try Next: ZIP-code lowest-price links (Sofia approved Dec 27, 2026)
  // Same catalog and taste math as the iPhone app's "Try next" card on Your taste profile.
  var TRY_NEXT_CATALOG = [["Caymus Cabernet Sauvignon","Caymus","Napa Valley","United States","Cabernet Sauvignon","red","Rich dark fruit, cocoa, and sweet oak with a bold, plush finish."],["Meiomi Pinot Noir","Meiomi","California","United States","Pinot Noir","red","Ripe cherry, mocha, and vanilla with a soft, medium body."],["Oyster Bay Sauvignon Blanc","Oyster Bay","Marlborough","New Zealand","Sauvignon Blanc","white","Passionfruit, citrus, and a zesty, crisp finish."],["Josh Cellars Cabernet Sauvignon","Josh Cellars","California","United States","Cabernet Sauvignon","red","Blackberry, vanilla, and a smooth, easy finish."],["La Marca Prosecco","La Marca","Veneto","Italy","Glera","sparkling","Green apple, peach, and fine, lively bubbles."],["Whispering Angel","Château d'Esclans","Côtes de Provence","France","Grenache","rose","Strawberry, citrus, and a dry, pale-pink finish."],["Rombauer Chardonnay","Rombauer","Carneros","United States","Chardonnay","white","Baked apple, butter, and vanilla oak."],["Bread & Butter Chardonnay","Bread & Butter","California","United States","Chardonnay","white","Ripe apple, toast, and a creamy finish."],["Kim Crawford Sauvignon Blanc","Kim Crawford","Marlborough","New Zealand","Sauvignon Blanc","white","Passionfruit, lime, and cut grass."],["Duckhorn Merlot","Duckhorn","Napa Valley","United States","Merlot","red","Plum, cocoa, and velvety tannins."],["Silver Oak Cabernet Sauvignon","Silver Oak","Alexander Valley","United States","Cabernet Sauvignon","red","Black currant, dill, and American oak spice."],["Château Margaux","Château Margaux","Margaux","France","Cabernet Sauvignon","red","Violet, cassis, and a long, silky finish."],["Kendall-Jackson Vintner's Reserve Chardonnay","Kendall-Jackson","California","United States","Chardonnay","white","Tropical fruit, vanilla, and a creamy texture."],["Bogle Cabernet Sauvignon","Bogle","California","United States","Cabernet Sauvignon","red","Blackberry, mocha, and a juicy finish."],["J. Lohr Seven Oaks Cabernet Sauvignon","J. Lohr","Paso Robles","United States","Cabernet Sauvignon","red","Dark cherry, cocoa, and a ripe, rounded finish."],["The Prisoner Red Blend","The Prisoner","Napa Valley","United States","Red Blend","red","Dark fruit, baking spice, and a rich, jammy finish."],["Austin Hope Cabernet Sauvignon","Austin Hope","Paso Robles","United States","Cabernet Sauvignon","red","Blackberry pie, espresso, and a bold finish."],["Daou Cabernet Sauvignon","Daou","Paso Robles","United States","Cabernet Sauvignon","red","Blueberry, cocoa, and polished tannins."],["Stag's Leap Cabernet Sauvignon","Stag's Leap Wine Cellars","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cedar, and a refined, dusty tannin."],["Cloudy Bay Sauvignon Blanc","Cloudy Bay","Marlborough","New Zealand","Sauvignon Blanc","white","Passionfruit, lime zest, and a crisp, mineral finish."],["Antinori Chianti Classico","Antinori","Chianti","Italy","Sangiovese","red","Sour cherry, herbs, and a dry finish."],["Ruffino Chianti","Ruffino","Chianti","Italy","Sangiovese","red","Cherry, violet, and a bright, food-friendly finish."],["Yellow Tail Shiraz","Yellow Tail","South Eastern Australia","Australia","Syrah","red","Ripe plum, vanilla, and a soft, fruity finish."],["Barefoot Cabernet Sauvignon","Barefoot","California","United States","Cabernet Sauvignon","red","Cherry, mocha, and an easy, juicy finish."],["Cupcake Cabernet Sauvignon","Cupcake","California","United States","Cabernet Sauvignon","red","Blackberry, chocolate, and a smooth finish."],["Ménage à Trois Red Blend","Ménage à Trois","California","United States","Red Blend","red","Red cherry, mocha, and a soft, sweet-fruited finish."],["Mark West Pinot Noir","Mark West","California","United States","Pinot Noir","red","Cherry, cola, and a silky texture."],["Justin Cabernet Sauvignon","Justin","Paso Robles","United States","Cabernet Sauvignon","red","Black currant, espresso, and a dense finish."],["Cakebread Cabernet Sauvignon","Cakebread","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cocoa, and a polished finish."],["Far Niente Cabernet Sauvignon","Far Niente","Napa Valley","United States","Cabernet Sauvignon","red","Dark fruit, cedar, and a long, layered finish."],["Jordan Cabernet Sauvignon","Jordan","Alexander Valley","United States","Cabernet Sauvignon","red","Red currant, herbs, and a graceful, Bordeaux-like finish."],["Shafer Cabernet Sauvignon","Shafer","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, espresso, and a powerful finish."],["Kosta Browne Pinot Noir","Kosta Browne","Russian River Valley","United States","Pinot Noir","red","Dark cherry, baking spice, and a lush texture."],["Dom Pérignon","Dom Pérignon","Champagne","France","Chardonnay","sparkling","Citrus, brioche, and a fine, persistent mousse."],["Miraval Rosé","Miraval","Provence","France","Grenache","rose","Strawberry, peach, and a dry finish."],["Bonanza Cabernet Sauvignon","Caymus","California","United States","Cabernet Sauvignon","red","Dark berry, vanilla, and a bold, ripe finish."],["Quilt Cabernet Sauvignon","Quilt","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, mocha, and a plush finish."],["Belle Glos Pinot Noir","Belle Glos","Santa Maria Valley","United States","Pinot Noir","red","Black cherry, sassafras, and a rich texture."],["Beringer Knights Valley Cabernet Sauvignon","Beringer","Knights Valley","United States","Cabernet Sauvignon","red","Black cherry, cocoa, and a ripe finish."],["Coppola Diamond Collection Cabernet","Francis Coppola","California","United States","Cabernet Sauvignon","red","Blackberry, spice, and a smooth finish."],["Chateau Ste. Michelle Riesling","Chateau Ste. Michelle","Columbia Valley","United States","Riesling","white","Peach, lime, and a lightly sweet, refreshing finish."],["Veuve Clicquot Brut","Veuve Clicquot","Champagne","France","Pinot Noir","sparkling","Apple, brioche, and a toasty, lively mousse."],["Moët & Chandon Impérial","Moët & Chandon","Champagne","France","Pinot Noir","sparkling","Green apple, citrus, and a bright, elegant sparkle."],["Santa Margherita Pinot Grigio","Santa Margherita","Alto Adige","Italy","Pinot Grigio","white","Pear, citrus, and a crisp, clean finish."],["Apothic Red","Apothic","California","United States","Red Blend","red","Dark fruit, vanilla, and a softly sweet finish."],["19 Crimes Red Blend","19 Crimes","South Eastern Australia","Australia","Red Blend","red","Red berry, vanilla, and a smooth, ripe finish."],["Decoy Cabernet Sauvignon","Duckhorn","Sonoma County","United States","Cabernet Sauvignon","red","Cherry, cocoa, and a supple finish."],["Yellow Tail Shiraz","Yellow Tail","South Eastern Australia","Australia","Syrah","red","Plum jam and a soft, fruity finish."],["La Crema Pinot Noir","La Crema","Russian River Valley","United States","Pinot Noir","red","Cherry, cola, and a silky texture."],["Sonoma-Cutrer Chardonnay","Sonoma-Cutrer","Russian River Valley","United States","Chardonnay","white","Apple, citrus, and a restrained oak note."],["Chateau Montelena Cabernet Sauvignon","Chateau Montelena","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cedar, and a firm, classic finish."],["Grgich Hills Chardonnay","Grgich Hills","Napa Valley","United States","Chardonnay","white","Lemon, green apple, and a clean, mineral finish."],["Frog's Leap Cabernet Sauvignon","Frog's Leap","Napa Valley","United States","Cabernet Sauvignon","red","Red currant, herbs, and a fresh, balanced finish."],["Heitz Cabernet Sauvignon","Heitz","Napa Valley","United States","Cabernet Sauvignon","red","Mint, cassis, and a savory finish."],["Spottswoode Cabernet Sauvignon","Spottswoode","Napa Valley","United States","Cabernet Sauvignon","red","Violet, cassis, and a precise, elegant finish."],["Joseph Phelps Insignia","Joseph Phelps","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, espresso, and a grand, layered finish."],["Quintessa","Quintessa","Napa Valley","United States","Cabernet Sauvignon","red","Dark fruit, graphite, and a seamless texture."],["Nickel & Nickel Cabernet Sauvignon","Nickel & Nickel","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cocoa, and a single-vineyard focus."],["Frank Family Cabernet Sauvignon","Frank Family","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, mocha, and a generous finish."],["Chimney Rock Cabernet Sauvignon","Chimney Rock","Napa Valley","United States","Cabernet Sauvignon","red","Black cherry, cocoa, and polished tannins."],["Clos du Val Cabernet Sauvignon","Clos du Val","Napa Valley","United States","Cabernet Sauvignon","red","Red currant, herbs, and an elegant finish."],["Beaulieu Vineyard Cabernet Sauvignon","Beaulieu Vineyard","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cedar, and a classic Rutherford frame."],["Sterling Cabernet Sauvignon","Sterling","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, vanilla, and a ripe finish."],["Charles Krug Cabernet Sauvignon","Charles Krug","Napa Valley","United States","Cabernet Sauvignon","red","Dark cherry, cocoa, and a balanced finish."],["Louis Martini Cabernet Sauvignon","Louis M. Martini","Sonoma County","United States","Cabernet Sauvignon","red","Cherry, spice, and a smooth finish."],["Sequoia Grove Cabernet Sauvignon","Sequoia Grove","Napa Valley","United States","Cabernet Sauvignon","red","Black fruit, mocha, and a plush finish."],["Turnbull Cabernet Sauvignon","Turnbull","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, licorice, and a bold finish."],["Hall Cabernet Sauvignon","Hall","Napa Valley","United States","Cabernet Sauvignon","red","Dark fruit, cocoa, and a lush finish."],["Faust Cabernet Sauvignon","Faust","Napa Valley","United States","Cabernet Sauvignon","red","Black cherry, graphite, and a sleek finish."],["Freemark Abbey Cabernet Sauvignon","Freemark Abbey","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cedar, and a classic finish."],["Domaine Carneros Brut","Domaine Carneros","Carneros","United States","Chardonnay, Pinot Noir","sparkling","Green apple, brioche, and a fine, creamy sparkle."],["Domaine Ste. Michelle Brut","Domaine Ste. Michelle","Columbia Valley","United States","Chardonnay, Pinot Noir","sparkling","Pear, citrus, and a lively, crisp sparkle."],["Domaine Drouhin Oregon Pinot Noir","Domaine Drouhin Oregon","Willamette Valley","United States","Pinot Noir","red","Red cherry, spice, and a silky, earthy finish."],["Domaine Chandon Brut","Domaine Chandon","California","United States","Pinot Noir","sparkling","Apple, citrus, and a creamy sparkle."],["Domaine Chandon Brut","Domaine Chandon","California","United States","Pinot Noir","sparkling","Apple, citrus, and a creamy sparkle."],["Schramsberg Blanc de Blancs","Schramsberg","Napa Valley","United States","Chardonnay","sparkling","Lemon, green apple, and a fine mousse."],["Roederer Estate Brut","Roederer Estate","Anderson Valley","United States","Chardonnay","sparkling","Citrus, brioche, and a refined sparkle."],["Willamette Valley Vineyards Pinot Noir","Willamette Valley Vineyards","Willamette Valley","United States","Pinot Noir","red","Cherry, earth, and a bright finish."],["Domaine Serene Pinot Noir","Domaine Serene","Willamette Valley","United States","Pinot Noir","red","Red cherry, spice, and a silky texture."],["Bergström Pinot Noir","Bergström","Willamette Valley","United States","Pinot Noir","red","Cherry, forest floor, and fine tannins."],["Beaux Frères Pinot Noir","Beaux Frères","Willamette Valley","United States","Pinot Noir","red","Raspberry, spice, and a detailed finish."],["Penner-Ash Pinot Noir","Penner-Ash","Willamette Valley","United States","Pinot Noir","red","Dark cherry and a plush, spicy finish."],["Elk Cove Pinot Noir","Elk Cove","Willamette Valley","United States","Pinot Noir","red","Cherry, tea, and a graceful finish."],["Argyle Brut","Argyle","Willamette Valley","United States","Pinot Noir","sparkling","Red apple, citrus, and a lively sparkle."],["Sokol Blosser Pinot Noir","Sokol Blosser","Willamette Valley","United States","Pinot Noir","red","Cherry, herbs, and a bright finish."],["Adelsheim Pinot Noir","Adelsheim","Willamette Valley","United States","Pinot Noir","red","Red fruit, earth, and a savory finish."],["Chateau Ste. Michelle Cabernet Sauvignon","Chateau Ste. Michelle","Columbia Valley","United States","Cabernet Sauvignon","red","Dark cherry, cocoa, and a smooth finish."],["Columbia Crest Cabernet Sauvignon","Columbia Crest","Columbia Valley","United States","Cabernet Sauvignon","red","Blackberry and a ripe, easy finish."],["Leonetti Cabernet Sauvignon","Leonetti","Walla Walla Valley","United States","Cabernet Sauvignon","red","Blackberry, cocoa, and a powerful finish."],["Quilceda Creek Cabernet Sauvignon","Quilceda Creek","Columbia Valley","United States","Cabernet Sauvignon","red","Cassis, graphite, and a long, precise finish."],["Woodward Canyon Cabernet Sauvignon","Woodward Canyon","Walla Walla Valley","United States","Cabernet Sauvignon","red","Black fruit and a savory, firm finish."],["Kung Fu Girl Riesling","Charles Smith","Columbia Valley","United States","Riesling","white","Peach, lime, and a bright, off-dry finish."],["Château Latour","Château Latour","Pauillac","France","Cabernet Sauvignon","red","Cassis, cedar, and a monumental, long finish."],["Château Lafite Rothschild","Château Lafite Rothschild","Pauillac","France","Cabernet Sauvignon","red","Graphite, cassis, and an elegant, restrained finish."],["Château Mouton Rothschild","Château Mouton Rothschild","Pauillac","France","Cabernet Sauvignon","red","Black currant, cedar, and a powerful finish."],["Château Haut-Brion","Château Haut-Brion","Pessac-Léognan","France","Cabernet Sauvignon","red","Smoke, cassis, and a refined, earthy finish."],["Petit Mouton","Château Mouton Rothschild","Pauillac","France","Cabernet Sauvignon","red","Cassis and a firm, youthful finish."],["Château Lynch-Bages","Château Lynch-Bages","Pauillac","France","Cabernet Sauvignon","red","Cassis, cedar, and a generous finish."],["Château Pontet-Canet","Château Pontet-Canet","Pauillac","France","Cabernet Sauvignon","red","Black fruit and a precise, mineral finish."],["Château Palmer","Château Palmer","Margaux","France","Merlot","red","Violet, plum, and a silky finish."],["Château Cheval Blanc","Château Cheval Blanc","Saint-Émilion","France","Cabernet Franc","red","Red fruit, flowers, and a long, elegant finish."],["Château Angélus","Château Angélus","Saint-Émilion","France","Merlot","red","Plum, spice, and a rich finish."],["Château Pavie","Château Pavie","Saint-Émilion","France","Merlot","red","Dark fruit and a powerful, modern finish."],["Le Pin","Le Pin","Pomerol","France","Merlot","red","Plum, truffle, and an opulent texture."],["Pétrus","Pétrus","Pomerol","France","Merlot","red","Plum, truffle, and a profound, silky finish."],["Château Lafleur","Château Lafleur","Pomerol","France","Merlot","red","Red fruit, spice, and a vivid finish."],["Vieux Château Certan","Vieux Château Certan","Pomerol","France","Merlot","red","Plum, pencil lead, and a refined finish."],["Château Ducru-Beaucaillou","Château Ducru-Beaucaillou","Saint-Julien","France","Cabernet Sauvignon","red","Cassis, cedar, and a classic finish."],["Château Léoville Las Cases","Château Léoville Las Cases","Saint-Julien","France","Cabernet Sauvignon","red","Black currant and a firm, aristocratic finish."],["Château Talbot","Château Talbot","Saint-Julien","France","Cabernet Sauvignon","red","Red fruit, cedar, and a balanced finish."],["Pichon Lalande","Château Pichon Longueville Comtesse de Lalande","Pauillac","France","Cabernet Sauvignon","red","Cassis, violets, and a silky finish."],["Pichon Baron","Château Pichon Baron","Pauillac","France","Cabernet Sauvignon","red","Dark fruit and a powerful finish."],["Screaming Eagle Cabernet Sauvignon","Screaming Eagle","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, violet, and an incredibly long finish."],["Harlan Estate","Harlan Estate","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, graphite, and a grand, layered finish."],["Bond","Bond","Napa Valley","United States","Cabernet Sauvignon","red","Black fruit and a precise, mineral finish."],["Colgin Cabernet Sauvignon","Colgin","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, espresso, and a powerful finish."],["Dalla Valle Cabernet Sauvignon","Dalla Valle","Napa Valley","United States","Cabernet Sauvignon","red","Dark cherry, cocoa, and a lush finish."],["Realm Cabernet Sauvignon","Realm","Napa Valley","United States","Cabernet Sauvignon","red","Black fruit and a polished, dense finish."],["Schrader Cabernet Sauvignon","Schrader","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, espresso, and a very ripe finish."],["Hundred Acre Cabernet Sauvignon","Hundred Acre","Napa Valley","United States","Cabernet Sauvignon","red","Dark fruit, mocha, and an opulent finish."],["Promontory","Promontory","Napa Valley","United States","Cabernet Sauvignon","red","Black fruit, earth, and a long, quiet power."],["Ridge Geyserville","Ridge","Alexander Valley","United States","Zinfandel","red","Briar, pepper, and a lively red-fruit finish."],["Turley Zinfandel","Turley","California","United States","Zinfandel","red","Blackberry jam, pepper, and a bold finish."],["Ravenswood Zinfandel","Ravenswood","Sonoma County","United States","Zinfandel","red","Jammy berry and a spicy finish."],["Cline Zinfandel","Cline","Contra Costa County","United States","Zinfandel","red","Ripe berry and a soft, spicy finish."],["Seghesio Zinfandel","Seghesio","Sonoma County","United States","Zinfandel","red","Blackberry, pepper, and a generous finish."],["Lucien Crochet Sancerre","Domaine Lucien Crochet","Sancerre","France","Sauvignon Blanc","white","Citrus, flint, and a crisp finish."],["Silex","Didier Dagueneau","Pouilly-Fumé","France","Sauvignon Blanc","white","Smoke, citrus, and a mineral, intense finish."],["Louis Jadot Beaune","Louis Jadot","Burgundy","France","Pinot Noir","red","Cherry, earth, and a classic Burgundian finish."],["Joseph Drouhin Bourgogne","Joseph Drouhin","Burgundy","France","Pinot Noir","red","Red cherry and a light, earthy finish."],["Faiveley Mercurey","Faiveley","Burgundy","France","Pinot Noir","red","Cherry, spice, and a firm finish."],["William Fèvre Chablis","William Fèvre","Chablis","France","Chardonnay","white","Lemon, oyster shell, and a steely finish."],["Louis Latour Pouilly-Fuissé","Louis Latour","Burgundy","France","Chardonnay","white","Apple, hazelnut, and a soft finish."],["Domaine Leflaive Puligny-Montrachet","Domaine Leflaive","Puligny-Montrachet","France","Chardonnay","white","Citrus, hazelnut, and a long, mineral finish."],["Romanée-Conti","Domaine de la Romanée-Conti","Burgundy","France","Pinot Noir","red","Red fruit, spice, and an ethereal, endless finish."],["Robert Chevillon Nuits-Saint-Georges","Robert Chevillon","Nuits-Saint-Georges","France","Pinot Noir","red","Dark cherry and a firm, savory finish."],["Drouhin Chablis","Joseph Drouhin","Chablis","France","Chardonnay","white","Citrus and a clean, mineral finish."],["Krug Grande Cuvée","Krug","Champagne","France","Chardonnay","sparkling","Brioche, citrus, and a deep, complex sparkle."],["Bollinger Special Cuvée","Bollinger","Champagne","France","Pinot Noir","sparkling","Apple, walnut, and a toasty mousse."],["Taittinger Brut","Taittinger","Champagne","France","Chardonnay","sparkling","Pear, citrus, and a fine, elegant sparkle."],["Perrier-Jouët Belle Epoque","Perrier-Jouët","Champagne","France","Chardonnay","sparkling","White flowers, pear, and a delicate mousse."],["Laurent-Perrier La Cuvée","Laurent-Perrier","Champagne","France","Chardonnay","sparkling","Citrus and a fresh, floral sparkle."],["Ruinart Blanc de Blancs","Ruinart","Champagne","France","Chardonnay","sparkling","Citrus, chalk, and a fine mousse."],["Pol Roger Brut","Pol Roger","Champagne","France","Pinot Noir","sparkling","Apple, brioche, and a lively finish."],["Guigal Côtes du Rhône","E. Guigal","Côtes du Rhône","France","Syrah","red","Blackberry, pepper, and a ripe finish."],["Guigal Côte-Rôtie","E. Guigal","Côte-Rôtie","France","Syrah","red","Bacon, violet, and a dark, savory finish."],["Jaboulet Hermitage La Chapelle","Paul Jaboulet Aîné","Hermitage","France","Syrah","red","Blackberry, smoke, and a long finish."],["Beaucastel Châteauneuf-du-Pape","Château de Beaucastel","Châteauneuf-du-Pape","France","Grenache","red","Garrigue, red fruit, and a powerful finish."],["Clos des Papes","Clos des Papes","Châteauneuf-du-Pape","France","Grenache","red","Kirsche, spice, and a rich finish."],["Ceretto Barolo","Ceretto","Barolo","Italy","Nebbiolo","red","Rose, tar, and a firm, classic finish."],["Gaja Barbaresco","Gaja","Barbaresco","Italy","Nebbiolo","red","Cherry, rose, and a refined, powerful finish."],["Produttori del Barbaresco","Produttori del Barbaresco","Barbaresco","Italy","Nebbiolo","red","Red cherry, tar, and a traditional finish."],["Monfortino","Giacomo Conterno","Barolo","Italy","Nebbiolo","red","Tar, rose, and an immense, long-lived finish."],["Bartolo Mascarello Barolo","Bartolo Mascarello","Barolo","Italy","Nebbiolo","red","Rose, tar, and a traditional, gripping finish."],["Paolo Scavino Barolo","Paolo Scavino","Barolo","Italy","Nebbiolo","red","Cherry, rose, and a polished finish."],["Sandrone Barolo","Luciano Sandrone","Barolo","Italy","Nebbiolo","red","Cherry, spice, and a modern, plush finish."],["Sassicaia","Tenuta San Guido","Bolgheri","Italy","Cabernet Sauvignon","red","Cassis, cedar, and a Bordeaux-like Tuscan finish."],["Ornellaia","Ornellaia","Bolgheri","Italy","Cabernet Sauvignon","red","Dark fruit, graphite, and a polished finish."],["Solaia","Antinori","Tuscany","Italy","Cabernet Sauvignon","red","Black currant, tobacco, and a powerful finish."],["Masseto","Ornellaia","Tuscany","Italy","Merlot","red","Plum, cocoa, and an opulent finish."],["Biondi-Santi Brunello","Biondi-Santi","Montalcino","Italy","Sangiovese","red","Sour cherry, herbs, and a very long finish."],["Allegrini Amarone","Allegrini","Amarone della Valpolicella","Italy","Corvina","red","Dried cherry, chocolate, and a rich, ripe finish."],["Zenato Amarone","Zenato","Amarone della Valpolicella","Italy","Corvina","red","Raisin, cocoa, and a full, warming finish."],["Masi Costasera Amarone","Masi","Amarone della Valpolicella","Italy","Corvina","red","Dried fruit, spice, and a plush finish."],["Santa Margherita Prosecco","Santa Margherita","Veneto","Italy","Glera","sparkling","Pear, apple, and a soft sparkle."],["Nino Franco Prosecco","Nino Franco","Valdobbiadene","Italy","Glera","sparkling","Pear, white flowers, and a crisp sparkle."],["Bisol Prosecco","Bisol","Valdobbiadene","Italy","Glera","sparkling","Green apple and a fine, dry sparkle."],["Marqués de Riscal Rioja Reserva","Marqués de Riscal","Rioja","Spain","Tempranillo","red","Strawberry, vanilla, and a traditional finish."],["Viña Tondonia","López de Heredia","Rioja","Spain","Tempranillo","red","Sour cherry, leather, and an oxidative, haunting finish."],["La Rioja Alta 904","La Rioja Alta","Rioja","Spain","Tempranillo","red","Red fruit, vanilla, and a graceful finish."],["Muga Reserva","Muga","Rioja","Spain","Tempranillo","red","Cherry, spice, and a balanced oak note."],["CVNE Imperial Reserva","CVNE","Rioja","Spain","Tempranillo","red","Red fruit, cedar, and a classic finish."],["Pingus","Dominio de Pingus","Ribera del Duero","Spain","Tempranillo","red","Dark fruit, cocoa, and a powerful finish."],["Unico","Vega Sicilia","Ribera del Duero","Spain","Tempranillo","red","Blackberry, spice, and an immense, long finish."],["Pesquera","Bodegas Pesquera","Ribera del Duero","Spain","Tempranillo","red","Blackberry and a ripe, rustic finish."],["L'Ermita","Álvaro Palacios","Priorat","Spain","Grenache","red","Blackberry, mineral, and a profound finish."],["Greywacke Sauvignon Blanc","Greywacke","Marlborough","New Zealand","Sauvignon Blanc","white","Passionfruit, grapefruit, and a pungent, crisp finish."],["Dog Point Sauvignon Blanc","Dog Point","Marlborough","New Zealand","Sauvignon Blanc","white","Citrus, herbs, and a textured, dry finish."],["Villa Maria Sauvignon Blanc","Villa Maria","Marlborough","New Zealand","Sauvignon Blanc","white","Passionfruit, lime, and a zesty finish."],["Brancott Sauvignon Blanc","Brancott","Marlborough","New Zealand","Sauvignon Blanc","white","Tropical fruit and a crisp finish."],["Felton Road Pinot Noir","Felton Road","Central Otago","New Zealand","Pinot Noir","red","Cherry, thyme, and a bright, detailed finish."],["","Schroeder Estate","Neuquén, Patagonia","Argentina","","red","Red cherry, plum, and spice with a fresh, cool-climate finish."],["Catena Zapata Malbec","Catena Zapata","Mendoza","Argentina","Malbec","red","Violet, blackberry, and a lifted finish."],["Luigi Bosca Malbec","Luigi Bosca","Mendoza","Argentina","Malbec","red","Plum, violet, and a ripe finish."],["Alamos Malbec","Alamos","Mendoza","Argentina","Malbec","red","Blackberry and a soft, juicy finish."],["Norton Malbec","Bodega Norton","Mendoza","Argentina","Malbec","red","Plum and a ripe, easy finish."],["Achával-Ferrer Malbec","Achával-Ferrer","Mendoza","Argentina","Malbec","red","Violet, blackberry, and a pure finish."],["Zuccardi Malbec","Zuccardi","Uco Valley","Argentina","Malbec","red","Blue fruit, mineral, and a fresh finish."],["Penfolds Grange","Penfolds","South Australia","Australia","Syrah","red","Blackberry, American oak, and a monumental finish."],["Hill of Grace","Henschke","Eden Valley","Australia","Syrah","red","Blackberry, spice, and a profound finish."],["Torbreck The Factor","Torbreck","Barossa Valley","Australia","Syrah","red","Blackberry, licorice, and a rich finish."],["Two Hands Shiraz","Two Hands","Barossa Valley","Australia","Syrah","red","Ripe blackberry and a bold, chocolaty finish."],["Mollydooker Shiraz","Mollydooker","McLaren Vale","Australia","Syrah","red","Blueberry pie and a very ripe finish."],["d'Arenberg The Footbolt Shiraz","d'Arenberg","McLaren Vale","Australia","Syrah","red","Blackberry, pepper, and a juicy finish."],["Yalumba Shiraz","Yalumba","Barossa Valley","Australia","Syrah","red","Plum, spice, and a ripe finish."],["Leeuwin Estate Art Series Chardonnay","Leeuwin Estate","Margaret River","Australia","Chardonnay","white","Citrus, struck match, and a long, fine finish."],["Vasse Felix Cabernet Sauvignon","Vasse Felix","Margaret River","Australia","Cabernet Sauvignon","red","Cassis, herbs, and a refined finish."],["Cullen Diana Madeline","Cullen","Margaret River","Australia","Cabernet Sauvignon","red","Cassis, violets, and a graceful finish."],["Don Melchor","Concha y Toro","Maipo","Chile","Cabernet Sauvignon","red","Cassis, cedar, and a polished Chilean Cabernet finish."],["Clos Apalta","Casa Lapostolle","Colchagua Valley","Chile","Carménère","red","Dark fruit, spice, and a rich finish."],["Montes Alpha Cabernet Sauvignon","Montes","Colchagua Valley","Chile","Cabernet Sauvignon","red","Black currant and a ripe, oak-spiced finish."],["Santa Rita 120 Cabernet Sauvignon","Santa Rita","Valle Central","Chile","Cabernet Sauvignon","red","Red berry and a soft, easy finish."],["Cono Sur Bicicleta Pinot Noir","Cono Sur","Valle Central","Chile","Pinot Noir","red","Cherry and a bright, juicy finish."],["Casillero del Diablo Cabernet Sauvignon","Concha y Toro","Valle Central","Chile","Cabernet Sauvignon","red","Black cherry and a ripe, everyday finish."],["Errázuriz Max Reserva Cabernet Sauvignon","Errázuriz","Aconcagua Valley","Chile","Cabernet Sauvignon","red","Cassis and a balanced, ripe finish."],["Dr. Loosen Riesling","Dr. Loosen","Mosel","Germany","Riesling","white","Peach, slate, and a lively, off-dry finish."],["J.J. Prüm Riesling","Joh. Jos. Prüm","Mosel","Germany","Riesling","white","Green apple, slate, and a delicate sweetness."],["Egon Müller Scharzhofberger","Egon Müller","Mosel","Germany","Riesling","white","Peach, honey, and an electric, mineral finish."],["Dönnhoff Riesling","Dönnhoff","Nahe","Germany","Riesling","white","Citrus, peach, and a precise finish."],["Keller Riesling","Keller","Rheinhessen","Germany","Riesling","white","Lemon, herbs, and a dry, concentrated finish."],["Trimbach Riesling","Trimbach","Alsace","France","Riesling","white","Citrus, petrol, and a bone-dry finish."],["Hugel Riesling","Hugel","Alsace","France","Riesling","white","Apple, citrus, and a clean finish."],["Weinbach Riesling","Domaine Weinbach","Alsace","France","Riesling","white","Peach, flowers, and a refined finish."],["Kistler Chardonnay","Kistler","Sonoma County","United States","Chardonnay","white","Citrus, hazelnut, and a Burgundian finish."],["Peter Michael Chardonnay","Peter Michael","Knights Valley","United States","Chardonnay","white","White peach, oak spice, and a rich finish."],["Marcassin Chardonnay","Marcassin","Sonoma Coast","United States","Chardonnay","white","Lemon curd, hazelnut, and a powerful finish."],["Au Bon Climat Pinot Noir","Au Bon Climat","Santa Barbara County","United States","Pinot Noir","red","Cherry, herbs, and a savory finish."],["Sea Smoke Pinot Noir","Sea Smoke","Santa Rita Hills","United States","Pinot Noir","red","Dark cherry, spice, and a dense texture."],["Brewer-Clifton Chardonnay","Brewer-Clifton","Sta. Rita Hills","United States","Chardonnay","white","Citrus, chalk, and a taut finish."],["Flowers Pinot Noir","Flowers","Sonoma Coast","United States","Pinot Noir","red","Cherry, coastal herbs, and a bright finish."],["Williams Selyem Pinot Noir","Williams Selyem","Russian River Valley","United States","Pinot Noir","red","Cherry, cola, and a silky, spicy finish."],["Littorai Pinot Noir","Littorai","Sonoma Coast","United States","Pinot Noir","red","Red fruit, earth, and a quiet, detailed finish."],["Rivers-Marie Cabernet Sauvignon","Rivers-Marie","Napa Valley","United States","Cabernet Sauvignon","red","Black fruit and a plush, modern finish."],["Myriad Cabernet Sauvignon","Myriad","Napa Valley","United States","Cabernet Sauvignon","red","Dark berry, cocoa, and a polished finish."],["Paul Hobbs Cabernet Sauvignon","Paul Hobbs","Napa Valley","United States","Cabernet Sauvignon","red","Cassis, cocoa, and a layered finish."],["PlumpJack Cabernet Sauvignon","PlumpJack","Napa Valley","United States","Cabernet Sauvignon","red","Blackberry, mocha, and a ripe finish."],["Orin Swift Abstract","Orin Swift","California","United States","Red Blend","red","Dark fruit, vanilla, and a rich, ripe finish."],["Orin Swift Papillon","Orin Swift","Napa Valley","United States","Cabernet Sauvignon","red","Black currant, cocoa, and a Bordeaux-style finish."],["Caymus Special Selection","Caymus","Napa Valley","United States","Cabernet Sauvignon","red","Dark fruit, mocha, and an especially opulent finish."],["","","Chablis","France","Chardonnay","white","Citrus, oyster shell, and a steely, mineral finish."],["","","Chianti","Italy","Sangiovese","red","Sour cherry, herbs, and a dry, savory finish."],["","","Chianti","Italy","Sangiovese","red","Cherry, violet, and a bright, food-friendly finish."],["","","Veneto","Italy","Glera","sparkling","Pear, green apple, and a lively sparkle."],["","","Barolo","Italy","Nebbiolo","red","Rose, tar, and a firm, classic finish."],["","","Barbaresco","Italy","Nebbiolo","red","Cherry, rose, and a refined finish."],["","","Amarone della Valpolicella","Italy","Corvina","red","Dried cherry, cocoa, and a rich finish."],["","","Sancerre","France","Sauvignon Blanc","white","Citrus, flint, and a crisp finish."],["","","Pouilly-Fumé","France","Sauvignon Blanc","white","Smoke, citrus, and a mineral finish."],["","","Châteauneuf-du-Pape","France","Grenache","red","Red fruit, garrigue, and a ripe finish."],["","","Côte-Rôtie","France","Syrah","red","Violet, bacon, and a dark, savory finish."],["","","Hermitage","France","Syrah","red","Blackberry, smoke, and a long finish."],["","","Margaux","France","Cabernet Sauvignon","red","Violet, cassis, and a silky finish."],["","","Pomerol","France","Merlot","red","Plum, truffle, and a plush finish."],["","","Saint-Émilion","France","Merlot","red","Plum, spice, and a ripe finish."],["","","Burgundy","France","Pinot Noir","red","Cherry, earth, and a graceful finish."],["","","Bordeaux","France","Cabernet Sauvignon","red","Cassis, cedar, and a classic finish."],["","","Champagne","France","Chardonnay","sparkling","Citrus, brioche, and a fine mousse."],["","","Rioja","Spain","Tempranillo","red","Strawberry, vanilla, and a dry finish."],["","","Priorat","Spain","Grenache","red","Dark fruit, mineral, and a powerful finish."],["","","Marlborough","New Zealand","Sauvignon Blanc","white","Passionfruit, lime, and a zesty finish."],["","","Mendoza","Argentina","Malbec","red","Violet, blackberry, and a ripe finish."],["","","Russian River Valley","United States","Pinot Noir","red","Cherry, cola, and a silky finish."],["","","Willamette Valley","United States","Pinot Noir","red","Cherry, earth, and a bright finish."],["","","Paso Robles","United States","Cabernet Sauvignon","red","Blackberry, cocoa, and a bold finish."],["","","Sonoma County","United States","Pinot Noir","red","Cherry and a bright, coastal finish."],["","","Mosel","Germany","Riesling","white","Peach, slate, and a lively finish."],["","","Tuscany","Italy","Sangiovese","red","Cherry, herbs, and a dry finish."],["","","Piedmont","Italy","Nebbiolo","red","Rose, tar, and a firm finish."],["","","Côtes du Rhône","France","Syrah","red","Blackberry, pepper, and a ripe finish."]];
  var PRICE_ZIP_KEY = "tryNext.priceZip";
  var EVENTS_PLACE_KEY = "wineEvents.city";
  var LIVE_PRICE_NOTE = "Live prices are shown directly on each retailer\u2019s site. Wine Log never sells wine.";

  function tnStyle(label) {
    switch (String(label || "")) {
      case "White": return "white";
      case "Ros\u00E9": case "Rose": return "rose";
      case "Sparkling": return "sparkling";
      case "Dessert": return "dessert";
      default: return "red";
    }
  }
  function tnBaseline(blend, style) {
    var text = String(blend || "").toLowerCase();
    var grapes = [
      ["cabernet", [0.85, 0.85, 0.5, 0.1, 0.65, 0.6]], ["nebbiolo", [0.75, 0.9, 0.75, 0.1, 0.5, 0.45]],
      ["syrah", [0.85, 0.7, 0.45, 0.15, 0.7, 0.5]], ["shiraz", [0.85, 0.7, 0.45, 0.15, 0.75, 0.5]],
      ["malbec", [0.8, 0.65, 0.45, 0.15, 0.75, 0.5]], ["tempranillo", [0.7, 0.65, 0.55, 0.1, 0.6, 0.65]],
      ["sangiovese", [0.6, 0.65, 0.75, 0.1, 0.6, 0.35]], ["merlot", [0.7, 0.55, 0.45, 0.15, 0.7, 0.45]],
      ["pinot noir", [0.45, 0.35, 0.7, 0.1, 0.7, 0.35]], ["grenache", [0.6, 0.4, 0.5, 0.2, 0.75, 0.3]],
      ["chardonnay", [0.6, 0.05, 0.55, 0.15, 0.6, 0.55]], ["sauvignon blanc", [0.35, 0.05, 0.85, 0.1, 0.7, 0.1]],
      ["riesling", [0.35, 0.05, 0.85, 0.45, 0.75, 0.05]], ["pinot grigio", [0.3, 0.05, 0.7, 0.1, 0.5, 0.05]],
      ["glera", [0.3, 0.05, 0.7, 0.3, 0.65, 0.05]]
    ];
    for (var i = 0; i < grapes.length; i++) if (text.indexOf(grapes[i][0]) >= 0) return grapes[i][1].slice();
    switch (style) {
      case "red": return [0.7, 0.65, 0.55, 0.1, 0.65, 0.45];
      case "white": return [0.45, 0.05, 0.7, 0.2, 0.6, 0.25];
      case "rose": return [0.35, 0.1, 0.65, 0.2, 0.7, 0.05];
      case "sparkling": return [0.35, 0.05, 0.8, 0.2, 0.55, 0.15];
      default: return [0.75, 0.15, 0.5, 0.95, 0.75, 0.35];
    }
  }
  var TN_CUES = [
    [["full", "bold", "rich", "big", "plush", "powerful", "dense", "jammy"], 0, 0.15],
    [["light", "delicate", "lean", "thin"], 0, -0.15],
    [["tannin", "grippy", "firm", "structured", "dusty", "chewy"], 1, 0.15],
    [["soft tannin", "light tannin", "silky", "smooth", "velvety"], 1, -0.12],
    [["crisp", "bright", "zesty", "acid", "fresh", "mineral", "lime", "citrus", "tart", "lively"], 2, 0.12],
    [["flabby", "flat", "soft finish"], 2, -0.12],
    [["sweet", "honey", "off-dry", "dessert", "candied", "syrup"], 3, 0.2],
    [["dry", "brut", "bone-dry"], 3, -0.12],
    [["cherry", "berry", "plum", "fruit", "peach", "apple", "passionfruit", "cassis", "blackberry", "strawberry", "currant", "pear"], 4, 0.1],
    [["earthy", "savory", "herbal", "leather"], 4, -0.08],
    [["oak", "vanilla", "toast", "cedar", "smoke", "butter", "spice", "mocha", "cocoa", "tobacco"], 5, 0.12],
    [["unoaked", "steel", "stainless"], 5, -0.15]
  ];
  function tnVector(blend, style, notes) {
    var v = tnBaseline(blend, style);
    var text = " " + String(notes || "").toLowerCase() + " ";
    TN_CUES.forEach(function (cue) {
      if (cue[0].some(function (w) { return text.indexOf(w) >= 0; })) v[cue[1]] += cue[2];
    });
    return v.map(function (x) { return Math.min(1, Math.max(0.05, x)); });
  }
  function tnDistance(a, b) {
    var s = 0;
    for (var i = 0; i < 6; i++) s += (a[i] - b[i]) * (a[i] - b[i]);
    return Math.sqrt(s);
  }
  function tnClean(s) { return String(s == null ? "" : s).trim(); }
  /// Taste profile vector from the wines in this browser: tasted or noted wines, "Not a Fan" left out, Fans count double.
  function tryNextProfile(list) {
    var rated = list.filter(function (b) {
      var verdict = tnClean(b.verdict);
      if (verdict === "Not a Fan") return false;
      var noted = tnClean(b.notes) !== "" || tnClean(b.personalNote) !== "";
      var tasted = b.tried === true || !!b.dateTried || verdict !== "" || (Number(b.rating) || 0) > 0;
      return tasted || noted;
    });
    if (!rated.length) return null;
    var sums = [0, 0, 0, 0, 0, 0], weight = 0;
    rated.forEach(function (b) {
      var w = tnClean(b.verdict) === "Fan" ? 2 : 1;
      var v = tnVector(b.grape || b.blend || "", tnStyle(b.style), [b.personalNote || "", b.notes || ""].join(" "));
      for (var i = 0; i < 6; i++) sums[i] += v[i] * w;
      weight += w;
    });
    return { vector: sums.map(function (s) { return s / weight; }), basedOn: rated.length };
  }
  /// The catalog bottle closest to the profile that is not already logged, with a match percent.
  function tryNextPick(list) {
    var profile = tryNextProfile(list);
    if (!profile) return null;
    var owned = {};
    list.forEach(function (b) { owned[tnClean(b.name).toLowerCase()] = true; });
    var best = null, bestD = Infinity;
    TRY_NEXT_CATALOG.forEach(function (c) {
      if (owned[c[0].toLowerCase()]) return;
      var d = tnDistance(tnVector(c[4], c[5], c[6]), profile.vector);
      if (d < bestD) { bestD = d; best = c; }
    });
    if (!best) return null;
    var match = Math.round(100 * (1 - bestD / Math.sqrt(6)));
    return { name: best[0], producer: best[1], region: best[2], country: best[3], blend: best[4], notes: best[6],
      match: Math.min(99, Math.max(1, match)), basedOn: profile.basedOn };
  }

  function priceQuery(name, producer, year) {
    var wineName = tnClean(name), maker = tnClean(producer), vintage = tnClean(year);
    var parts = [];
    if (maker && fold(wineName).indexOf(fold(maker)) < 0) parts.push(maker);
    if (wineName) parts.push(wineName);
    if (/^(19|20)\d{2}$/.test(vintage)) parts.push(vintage);
    return parts.join(" ");
  }
  function normalizeZip(raw) {
    var t = tnClean(raw);
    return /^\d{5}$/.test(t) ? t : null;
  }
  function zipInText(text) {
    var m = String(text || "").match(/(^|\D)(\d{5})(\D|$)/);
    return m ? m[2] : null;
  }
  function savedPriceZip() {
    try {
      var own = normalizeZip(localStorage.getItem(PRICE_ZIP_KEY) || "");
      if (own) return own;
      return zipInText(localStorage.getItem(EVENTS_PLACE_KEY) || "");
    } catch (e) { return null; }
  }
  function savePriceZip(raw) {
    var zip = normalizeZip(raw);
    if (!zip) return null;
    try {
      localStorage.setItem(PRICE_ZIP_KEY, zip);
      var place = tnClean(localStorage.getItem(EVENTS_PLACE_KEY) || "");
      if (!place || normalizeZip(place)) localStorage.setItem(EVENTS_PLACE_KEY, zip);
    } catch (e) {}
    return zip;
  }
  function lowestPriceURL(name, producer, year, zip) {
    var text = priceQuery(name, producer, year);
    if (!text) return "";
    var path = encodeURIComponent(text).replace(/%20/g, "+");
    return normalizeZip(zip)
      ? "https://www.wine-searcher.com/find/" + path + "/1/usa?Xsort_order=p"
      : "https://www.wine-searcher.com/find/" + path + "?Xsort_order=p";
  }
  function retailerLinks(name, producer, year) {
    var text = priceQuery(name, producer, year);
    if (!text) return [];
    var enc = encodeURIComponent(text);
    return [
      { name: "Total Wine", detail: "Store search", url: "https://www.totalwine.com/search/all?text=" + enc },
      { name: "Wine.com", detail: "US shop search", url: "https://www.wine.com/search/" + enc + "/0" },
      { name: "Vivino", detail: "Shop and availability", url: "https://www.vivino.com/search/wines?q=" + enc },
      { name: "Google Shopping", detail: "Lowest price first", url: "https://www.google.com/search?tbm=shop&tbs=p_ord:p&q=" + enc }
    ];
  }
  var zipEditorOpen = false;
  function tryNextCardHTML(list) {
    var pick = tryNextPick(list);
    if (!pick) return "";
    var zip = savedPriceZip();
    var meta = [pick.blend, pick.region, pick.country].filter(function (x) { return tnClean(x) !== ""; }).join(" \u00B7 ");
    var lowest = lowestPriceURL(pick.name, pick.producer, "", zip);
    var html = '<div class="wl-card wl-trynext" data-wl-trynext="' + esc(pick.name) + '">' +
      '<div class="wl-tn-head"><span class="wl-kicker">Try next</span><span class="wl-tn-match">' + pick.match + '% match</span></div>' +
      '<h3 class="wl-tn-name">' + esc(pick.name) + '</h3>' +
      '<p class="wl-tn-meta">' + esc(meta) + '</p>' +
      '<p class="wl-tn-notes">' + esc(pick.notes) + '</p>' +
      '<div class="wl-tn-divider" aria-hidden="true"></div>' +
      '<div class="wl-zip-row"><button type="button" class="wl-zip-chip" data-wl-zip-toggle aria-expanded="' + (zipEditorOpen ? "true" : "false") + '">' +
      '<span aria-hidden="true">\uD83D\uDCCD</span> <span>' + (zip ? "ZIP " + esc(zip) : "Add ZIP code") + '</span> <span class="wl-zip-dot">\u00B7</span> <u>' + (zip ? "Change" : "Set") + '</u></button>' +
      (zip ? '<span class="wl-zip-saved">Saved in this browser</span>' : "") + '</div>';
    if (zipEditorOpen) {
      html += '<div class="wl-zip-editor"><div class="wl-zip-fields"><input type="text" inputmode="numeric" maxlength="5" pattern="[0-9]*" autocomplete="postal-code" placeholder="5-digit ZIP" aria-label="ZIP code, 5 digits" data-wl-zip-input value="' + esc(zip || "") + '">' +
        '<button type="button" class="wl-zip-save" data-wl-zip-save' + (zip ? "" : " disabled") + '>Save</button>' +
        '<button type="button" class="wl-zip-cancel" data-wl-zip-cancel>Cancel</button></div>' +
        '<p class="wl-small">Enter your 5-digit ZIP code. It stays in this browser.</p></div>';
    }
    html += '<p class="wl-tn-label">' + (zip ? "Find cheapest near " + esc(zip) : "Find cheapest") + '</p>' +
      '<a class="wl-lowest-btn" href="' + esc(lowest) + '" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">\u2315</span> ' +
      (zip ? "Compare Lowest Prices Near " + esc(zip) : "Compare Lowest Prices") + '</a>' +
      '<p class="wl-tn-caption">Opens Wine-Searcher for this wine, lowest price first</p>' +
      '<div class="wl-retailers">' + retailerLinks(pick.name, pick.producer, "").map(function (r) {
        return '<a class="wl-retailer" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer"><span><strong>' + esc(r.name) + '</strong><small>' + esc(r.detail) + '</small></span><span class="wl-retailer-arrow" aria-hidden="true">\u2197</span></a>';
      }).join("") + '</div>' +
      '<p class="wl-tn-note">' + esc(LIVE_PRICE_NOTE) + '</p></div>';
    return html;
  }
  function wireTryNext(panel) {
    var card = panel.querySelector("[data-wl-trynext]");
    if (!card) return;
    function rerender(focusInput) {
      var holder = card.parentNode;
      var fresh = el(tryNextCardHTML(bottles()));
      holder.replaceChild(fresh, card);
      wireTryNext(panel);
      if (focusInput) {
        var input = panel.querySelector("[data-wl-zip-input]");
        if (input) input.focus();
      }
    }
    card.querySelector("[data-wl-zip-toggle]").addEventListener("click", function () {
      zipEditorOpen = !zipEditorOpen;
      rerender(zipEditorOpen);
    });
    var input = card.querySelector("[data-wl-zip-input]");
    if (input) {
      var save = card.querySelector("[data-wl-zip-save]");
      input.addEventListener("input", function () {
        input.value = input.value.replace(/\D/g, "").slice(0, 5);
        save.disabled = !normalizeZip(input.value);
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); save.click(); }
      });
      save.addEventListener("click", function () {
        if (!savePriceZip(input.value)) return;
        zipEditorOpen = false;
        rerender(false);
      });
      card.querySelector("[data-wl-zip-cancel]").addEventListener("click", function () {
        zipEditorOpen = false;
        rerender(false);
      });
    }
  }

  // Exposed for testing.
  window.WineLogUpdates = {
    assess: assess, tasteProfile: tasteProfile, matchWineList: matchWineList, topPalatePicks: topPalatePicks,
    sortedForDisplay: sortedForDisplay, parseLabel: parseLabel, mergePasses: mergePasses, lightingStats: lightingStats,
    brighten: brighten, bottles: bottles, readPhoto: readPhoto,
    scannedLists: scannedLists, formatScannedShare: formatScannedShare, saveScannedList: saveScannedList, tryNextPick: tryNextPick, savedPriceZip: savedPriceZip, savePriceZip: savePriceZip,
    lowestPriceURL: lowestPriceURL, retailerLinks: retailerLinks
  };

  // Auto-detect friend invite link (?i=<token>) on Samsung/Android web app (Dec 28, 2026)
  (function () {
    try {
      var p = new URLSearchParams(window.location.search);
      var tok = (p.get("i") || "").trim();
      if (/^[A-Za-z0-9_-]{12,64}$/.test(tok)) {
        setTimeout(function () { openPanel("inviteDetected"); }, 350);
      }
    } catch (e) {}
  })();
})();

/* Tab touch effect on the bottom tabs (Dec 29, 2026), matching the iOS app.
 * Gold (#C9A24E) stardust dots with a few lighter champagne ones burst out from the tapped
 * icon, a faint gold glow appears behind it, and a thin burgundy (#7A2233) line sits on the
 * top edge of the tab bar above the selected tab. With reduced motion: no particles or glow. */
(function () {
  "use strict";
  var DURATION = 550;
  var COUNT = 18;
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function particles() {
    var list = [];
    for (var i = 0; i < COUNT; i++) {
      var jitter = ((i * 37) % 11 - 5) * 0.018;
      var travel = 20 + ((i * 53) % 10) / 9 * 7;
      list.push({
        angle: (i / COUNT) * 2 * Math.PI + jitter,
        travel: Math.min(travel, 27),
        size: 3.2 + ((i * 17) % 5) * 0.3,
        champagne: i % 4 === 1
      });
    }
    return list;
  }

  function burst(item) {
    if (reduce && reduce.matches) return;
    var old = item.querySelectorAll(".wl-tab-burst, .wl-tab-glow");
    for (var k = 0; k < old.length; k++) old[k].remove();
    var svg = item.querySelector("svg");
    var top = svg ? svg.offsetTop + svg.offsetHeight / 2 : 15;
    var glow = document.createElement("span");
    glow.className = "wl-tab-glow";
    glow.style.top = top + "px";
    glow.setAttribute("aria-hidden", "true");
    var holder = document.createElement("span");
    holder.className = "wl-tab-burst";
    holder.style.top = top + "px";
    holder.setAttribute("aria-hidden", "true");
    var dots = particles().map(function (p) {
      var d = document.createElement("i");
      d.style.width = d.style.height = p.size + "px";
      d.style.marginLeft = d.style.marginTop = -p.size / 2 + "px";
      d.style.background = p.champagne ? "#E7C97E" : "#C9A24E";
      holder.appendChild(d);
      return { el: d, p: p };
    });
    item.appendChild(glow);
    item.appendChild(holder);
    var start = null;
    function frame(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / DURATION);
      var eased = 1 - Math.pow(1 - t, 2.2);
      var opacity = t >= 1 ? 0 : t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7;
      dots.forEach(function (o) {
        var dist = 11 + (o.p.travel - 11) * eased;
        var s = 1 - 0.25 * t;
        o.el.style.transform = "translate(" + (Math.cos(o.p.angle) * dist).toFixed(2) + "px," + (Math.sin(o.p.angle) * dist).toFixed(2) + "px) scale(" + s.toFixed(3) + ")";
        o.el.style.opacity = opacity.toFixed(3);
      });
      glow.style.opacity = (1 - t).toFixed(3);
      if (t < 1) requestAnimationFrame(frame);
      else { holder.remove(); glow.remove(); }
    }
    requestAnimationFrame(frame);
  }

  function placeIndicator(nav) {
    var line = nav.querySelector(".wl-tab-indicator");
    if (!line) {
      line = document.createElement("span");
      line.className = "wl-tab-indicator";
      line.setAttribute("aria-hidden", "true");
      nav.appendChild(line);
    }
    var items = nav.querySelectorAll(".nav-item");
    var active = nav.querySelector(".nav-item.active") || items[0];
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle("wl-tab-accent", items[i] === active);
    }
    if (!active) return;
    var w = active.offsetWidth * 0.56;
    line.style.width = w + "px";
    line.style.left = active.offsetLeft + active.offsetWidth / 2 - w / 2 + "px";
  }

  function setup() {
    var nav = document.querySelector(".bottom-nav");
    if (!nav) return;
    if (!nav.dataset.wlTouch) {
      nav.dataset.wlTouch = "1";
      nav.addEventListener("pointerdown", function (e) {
        var item = e.target.closest && e.target.closest(".nav-item");
        if (item && nav.contains(item)) burst(item);
      }, true);
      window.addEventListener("resize", function () { placeIndicator(nav); });
    }
    placeIndicator(nav);
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; setup(); });
  }
  function start() {
    setup();
    new MutationObserver(schedule).observe(document.getElementById("root") || document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["class"]
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.WineLogTabTouch = { particles: particles, duration: DURATION };
})();
