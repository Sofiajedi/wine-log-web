/* Wine Log web updates — Dec 27, 2026
 * New Wine Log logo in the header, year-round header string of lights, and the latest Wine Log features:
 * Cellar Window, Scan Wine List, Share Wine List (recent scanned wine lists), Your Taste DNA, and curved / dim-light label reading.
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
    else renderList(panel);
    var close = panel.querySelector(".wl-close");
    if (close) close.focus();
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
    html += '<div class="wl-actions"><button type="button" class="primary-btn full" data-wl-open="list">Scan a Wine List</button></div>' +
      '<p class="wl-note" style="text-align:center">See which wines on a restaurant wine list fit your palate.</p><p class="wl-footer">© 2026 Umbrella App Studio</p>';
    panel.innerHTML = html;
    wireClose(panel);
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

  // Exposed for testing.
  window.WineLogUpdates = {
    assess: assess, tasteProfile: tasteProfile, matchWineList: matchWineList, topPalatePicks: topPalatePicks,
    sortedForDisplay: sortedForDisplay, parseLabel: parseLabel, mergePasses: mergePasses, lightingStats: lightingStats,
    brighten: brighten, bottles: bottles, readPhoto: readPhoto,
    scannedLists: scannedLists, formatScannedShare: formatScannedShare, saveScannedList: saveScannedList
  };
})();
