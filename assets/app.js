// Velocodex site - small progressive enhancements, no dependencies.
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  // ---- theme: system default, explicit choice persisted ----
  var stored = null;
  try { stored = localStorage.getItem("velo-theme"); } catch (e) { /* private mode */ }
  // ?theme=light|dark forces a theme without persisting it (docs screenshots,
  // embedded previews).
  var forced = null;
  try { forced = new URLSearchParams(location.search).get("theme"); } catch (e) { forced = null; }
  var theme = forced === "light" || forced === "dark" ? forced
    : stored || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);

  function setTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    if (forced !== "light" && forced !== "dark") {
      try { localStorage.setItem("velo-theme", next); } catch (e) { /* ignore */ }
    }
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-label", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
    });
  }

  // ---- mobile navigation ----
  function initNav() {
    var links = document.querySelector(".nav-links");
    var menu = document.querySelector(".menu-btn");
    if (menu && links) {
      menu.addEventListener("click", function () {
        var open = links.classList.toggle("open");
        menu.setAttribute("aria-expanded", open ? "true" : "false");
      });
      links.addEventListener("click", function (e) {
        if (e.target.tagName === "A") { links.classList.remove("open"); }
      });
    }
    // Mark the current page in the header and the docs sidebar. Links with an
    // anchor are section shortcuts, not the current page.
    var here = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-links a, .docs-side a").forEach(function (a) {
      var raw = a.getAttribute("href") || "";
      if (raw.indexOf("#") >= 0) { return; }
      var href = raw.split("/").pop();
      if (href === here) { a.classList.add("active"); }
    });
  }

  // ---- copy buttons on code cards and package commands ----
  function initCopy() {
    document.querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var scope = btn.closest(".code-card, .pkg-cmd");
        var code = scope ? scope.querySelector("pre, code") : null;
        if (!code) { return; }
        var text = code.innerText;
        var done = function () {
          if (btn.classList.contains("pkg-copy")) {
            btn.classList.add("copied");
            btn.setAttribute("data-tip", "Copied!");
            setTimeout(function () {
              btn.classList.remove("copied");
              btn.setAttribute("data-tip", "Copy command");
            }, 1400);
            return;
          }
          var old = btn.textContent;
          btn.textContent = "Copied";
          setTimeout(function () { btn.textContent = old; }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {});
        } else {
          var ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
          document.body.removeChild(ta);
        }
      });
    });
  }

  // ---- reveal on scroll ----
  function initReveal() {
    var els = document.querySelectorAll(".reveal");
    if (!els.length) { return; }
    var showAll = function () { els.forEach(function (el) { el.classList.add("in"); }); };
    if (!("IntersectionObserver" in window)) { showAll(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
    // Never leave content hidden, even if the observer does not fire.
    setTimeout(function () { showAll(); io.disconnect(); }, 2500);
  }

  // ---- tiny Velocodex highlighter for <pre data-lang="velo"> ----
  var KEYWORDS = /^(dfn|let|var|const|struct|enum|match|case|if|else|elif|while|for|in|return|break|continue|import|as|region|cleanup|discard|extern|pub|true|false|not|and|or)$/;

  function esc(c) {
    if (c === "&") { return "&amp;"; }
    if (c === "<") { return "&lt;"; }
    if (c === ">") { return "&gt;"; }
    return c;
  }

  function span(cls, text) {
    return '<span class="' + cls + '">' + text.replace(/[&<>]/g, esc) + "</span>";
  }

  function isWord(c) { return /[A-Za-z0-9_]/.test(c); }

  function highlightVelo(src) {
    var out = "";
    var i = 0;
    while (i < src.length) {
      var c = src[i];
      if (c === "/" && src[i + 1] === "/") {
        var e = src.indexOf("\n", i);
        if (e < 0) { e = src.length; }
        out += span("tok-com", src.slice(i, e));
        i = e;
        continue;
      }
      if (c === '"') {
        var j = i + 1;
        while (j < src.length) {
          if (src[j] === "\\") { j += 2; continue; }
          if (src[j] === '"') { j += 1; break; }
          j += 1;
        }
        out += span("tok-str", src.slice(i, j));
        i = j;
        continue;
      }
      if (c === "@" && /[A-Za-z_]/.test(src[i + 1] || "")) {
        var k = i + 2;
        while (k < src.length && isWord(src[k])) { k += 1; }
        out += span("tok-fn", src.slice(i, k));
        i = k;
        continue;
      }
      if (/[0-9]/.test(c) && !isWord(src[i - 1] || " ")) {
        var m = i;
        while (m < src.length && /[0-9a-fA-FxXbBoO_.]/.test(src[m])) { m += 1; }
        out += span("tok-num", src.slice(i, m));
        i = m;
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = i;
        while (w < src.length && isWord(src[w])) { w += 1; }
        var word = src.slice(i, w);
        if (KEYWORDS.test(word)) {
          out += span("tok-kw", word);
        } else if (/^(Int|Float|Bool|Str|Unit|Ptr|Layout|Array|Json)$/.test(word)) {
          out += span("tok-type", word);
        } else if (/^(println|print|len|push|pop|make_array|str|int|float|bool|assert)$/.test(word)) {
          out += span("tok-fn", word);
        } else {
          out += word;
        }
        i = w;
        continue;
      }
      out += esc(c);
      i += 1;
    }
    return out;
  }

  function highlightSh(src) {
    return esc(src).replace(/("(?:\\.|[^"\\])*")|(#[^\n]*)|(\bvelocodex\b)|(--?[A-Za-z0-9][A-Za-z0-9_-]*)/g,
      function (m, str, com, cmd, flag) {
        if (str) { return span("tok-str", str); }
        if (com) { return span("tok-com", com); }
        if (cmd) { return span("tok-kw", cmd); }
        if (flag) { return span("tok-type", flag); }
        return m;
      });
  }

  function highlightToml(src) {
    return esc(src).replace(/("(?:\\.|[^"\\])*")|(#[^\n]*)|(^\[[^\]\n]+\])|(\b[A-Za-z_][A-Za-z0-9_-]*(?=\s*=))|(\b\d+(?:\.\d+)?\b)/gm,
      function (m, str, com, section, key, num) {
        if (str) { return span("tok-str", str); }
        if (com) { return span("tok-com", com); }
        if (section) { return span("tok-kw", section); }
        if (key) { return span("tok-type", key); }
        if (num) { return span("tok-num", num); }
        return m;
      });
  }

  function highlightJson(src) {
    return esc(src).replace(/("(?:\\.|[^"\\])*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|(\btrue\b|\bfalse\b|\bnull\b)/g,
      function (m, str, colon, num, lit) {
        if (str) {
          var cls = colon ? "tok-type" : "tok-str";
          return span(cls, str) + (colon || "");
        }
        if (num) { return span("tok-num", num); }
        if (lit) { return span("tok-kw", lit); }
        return m;
      });
  }

  function highlightRust(src) {
    var out = "";
    var i = 0;
    var kw = /^(pub|extern|fn|let|mut|use|struct|enum|impl|if|else|return|true|false|unsafe|match|for|in|while)$/;
    var ty = /^(i64|u64|usize|u8|bool|str|i32|u32|f64)$/;
    while (i < src.length) {
      var c = src[i];
      if (c === "/" && src[i + 1] === "/") {
        var e = src.indexOf("\n", i);
        if (e < 0) { e = src.length; }
        out += span("tok-com", src.slice(i, e));
        i = e;
        continue;
      }
      if (c === '"') {
        var j = i + 1;
        while (j < src.length) {
          if (src[j] === "\\") { j += 2; continue; }
          if (src[j] === '"') { j += 1; break; }
          j += 1;
        }
        out += span("tok-str", src.slice(i, j));
        i = j;
        continue;
      }
      if (/[0-9]/.test(c) && !isWord(src[i - 1] || " ")) {
        var m = i;
        while (m < src.length && /[0-9a-fA-FxX_]/.test(src[m])) { m += 1; }
        out += span("tok-num", src.slice(i, m));
        i = m;
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = i;
        while (w < src.length && isWord(src[w])) { w += 1; }
        var word = src.slice(i, w);
        if (kw.test(word)) { out += span("tok-kw", word); }
        else if (ty.test(word)) { out += span("tok-type", word); }
        else { out += word; }
        i = w;
        continue;
      }
      out += esc(c);
      i += 1;
    }
    return out;
  }

  function initHighlight() {
    document.querySelectorAll("pre[data-lang]").forEach(function (pre) {
      var lang = pre.getAttribute("data-lang");
      if (lang === "velo") {
        pre.innerHTML = highlightVelo(pre.textContent);
      } else if (lang === "sh" || lang === "shell" || lang === "bash") {
        pre.innerHTML = highlightSh(pre.textContent);
      } else if (lang === "toml") {
        pre.innerHTML = highlightToml(pre.textContent);
      } else if (lang === "json") {
        pre.innerHTML = highlightJson(pre.textContent);
      } else if (lang === "rust") {
        pre.innerHTML = highlightRust(pre.textContent);
      }
    });
  }

    function initInstallUi() {
    var ipop = document.getElementById("install-pop");
    var ibtn = document.getElementById("install-btn");
    var dmenu = document.getElementById("download-menu");
    var dbtn = document.getElementById("download-btn");
    if (ibtn && ipop) {
      ibtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = ipop.hidden;
        ipop.hidden = !open;
        ibtn.setAttribute("aria-expanded", open ? "true" : "false");
        if (dmenu) { dmenu.hidden = true; if (dbtn) dbtn.setAttribute("aria-expanded", "false"); }
      });
    }
    if (dbtn && dmenu) {
      dbtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = dmenu.hidden;
        dmenu.hidden = !open;
        dbtn.setAttribute("aria-expanded", open ? "true" : "false");
        if (ipop) { ipop.hidden = true; if (ibtn) ibtn.setAttribute("aria-expanded", "false"); }
      });
    }
    document.addEventListener("click", function () {
      if (ipop) ipop.hidden = true;
      if (dmenu) dmenu.hidden = true;
      if (ibtn) ibtn.setAttribute("aria-expanded", "false");
      if (dbtn) dbtn.setAttribute("aria-expanded", "false");
    });
    document.querySelectorAll(".cmd-copy").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var text = btn.getAttribute("data-copy-text") || "";
        var done = function () { var old = btn.textContent; btn.textContent = "Copied"; setTimeout(function () { btn.textContent = old; }, 1400); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {});
        } else {
          var ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); done(); } catch (err) {}
          document.body.removeChild(ta);
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initHighlight();
    initInstallUi();
    initNav();
    initCopy();
    initReveal();
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        setTheme(next);
      });
    });
    setTheme(document.documentElement.getAttribute("data-theme") || "light");
  });
})();
