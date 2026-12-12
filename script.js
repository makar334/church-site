/* =========================================================
   ЛОГИКА САЙТА
   Данные лежат в schedule.json и news.json — их можно
   редактировать через админку Pages CMS (app.pagescms.org).
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Константы ---------- */
  var DOW = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня",
                "июля", "августа", "сентября", "октября", "ноября", "декабря"];

  var state = {
    schedule: null,
    news: null
  };

  /* ---------- Утилиты для дат ---------- */
  function parseDate(str) {
    if (!str) return null;
    var s = String(str).trim();
    if (s.indexOf("T") > -1) s = s.split("T")[0];
    var parts = s.split("-");
    if (parts.length < 3) return null;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function startOfDay(date) {
    var d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() &&
           a.getDate() === b.getDate();
  }

  function dateLabel(d) {
    return d.getDate() + " " + MONTHS[d.getMonth()];
  }

  function calendarLines(entry) {
    var raw = entry.calendar || [];
    return raw.map(function (c) {
      if (typeof c === "string") return c;
      if (c && typeof c.line === "string") return c.line;
      return "";
    }).filter(Boolean);
  }

  function sortedEntries() {
    var entries = (state.schedule && state.schedule.entries) || [];
    return entries.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });
  }

  function sortedServices(entry) {
    return (entry.services || []).slice().sort(function (a, b) {
      return String(a.time || "").localeCompare(String(b.time || ""));
    });
  }

  function serviceRow(s) {
    var note = s.note ? '<span class="svc-note">' + s.note + "</span>" : "";
    return "<li><time>" + (s.time || "") + "</time><div><strong>" + (s.title || "") + "</strong>" + note + "</div></li>";
  }

  /* ---------- Загрузка данных ---------- */
  function loadJSON(path) {
    return fetch(path, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(path + ": HTTP " + r.status);
      return r.json();
    });
  }

  function showError(containerId, message) {
    var el = document.getElementById(containerId);
    if (el) el.innerHTML = '<p class="day-empty">' + message + "</p>";
  }

  /* ---------- Рендер расписания ---------- */
  var scheduleList = document.getElementById("schedule-list");

  function renderSchedule() {
    if (!scheduleList) return;

    var today = startOfDay(new Date());
    var entries = sortedEntries();

    var html = entries.map(function (entry) {
      var d = parseDate(entry.date);
      if (!d) return "";

      var isToday = isSameDay(d, today);
      var isPast = d < today;

      var classes = "day" +
        (isToday ? " is-today" : "") +
        (isPast ? " is-past" : "") +
        (entry.feast ? " is-feast" : "");

      var badges = "";
      if (isToday) badges += '<span class="badge-today">Сегодня</span>';
      if (entry.feast) {
        badges += '<span class="badge-feast">' + (entry.feastLabel || "Праздник") + "</span>";
      }
      var badgesHtml = badges ? '<div class="day-badges">' + badges + "</div>" : "";

      var services = sortedServices(entry);
      var servicesHtml = services.length
        ? '<ul class="services">' + services.map(serviceRow).join("") + "</ul>"
        : '<p class="day-empty">Богослужений нет</p>';

      var lines = calendarLines(entry);
      var calendarHtml = lines.length
        ? '<div class="calendar-note">' +
            '<span class="calendar-label">Месяцеслов</span>' +
            lines.map(function (line) { return "<p>" + line + "</p>"; }).join("") +
          "</div>"
        : "";

      return (
        '<article class="' + classes + '">' +
          '<div class="day-date">' +
            '<span class="day-dow">' + DOW[d.getDay()] + "</span>" +
            '<span class="day-num">' + d.getDate() + "</span>" +
            '<span class="day-mon">' + MONTHS[d.getMonth()] + "</span>" +
          "</div>" +
          '<div class="day-body">' +
            badgesHtml +
            servicesHtml +
            calendarHtml +
          "</div>" +
        "</article>"
      );
    }).join("");

    scheduleList.innerHTML = html ||
      '<p class="day-empty">Расписание на этот месяц пока не опубликовано.</p>';

    var monthEl = document.getElementById("schedule-month");
    if (monthEl && state.schedule && state.schedule.title) {
      monthEl.textContent = state.schedule.title;
    }
  }

  /* ---------- Ближайшее богослужение ---------- */
  function findNextService() {
    var now = new Date();
    var entries = sortedEntries();

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      var d = parseDate(entry.date);
      if (!d) continue;

      var services = sortedServices(entry);
      for (var j = 0; j < services.length; j++) {
        var s = services[j];
        var parts = String(s.time || "00:00").split(":");
        var dt = new Date(d);
        dt.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);

        if (dt > now) return { date: d, service: s };
      }
    }
    return null;
  }

  function relativeDayLabel(date) {
    var today = startOfDay(new Date());
    var diff = Math.round((date - today) / 86400000);

    if (diff === 0) return "Сегодня, " + dateLabel(date);
    if (diff === 1) return "Завтра, " + dateLabel(date);
    return DOW[date.getDay()] + ", " + dateLabel(date);
  }

  function updateNextService() {
    var box = document.getElementById("next-service");
    var meta = document.getElementById("next-meta");
    if (!box || !state.schedule) return;

    var next = findNextService();

    if (!next) {
      box.innerHTML =
        '<span class="next-time">—</span>' +
        "<div><strong>Расписание на следующий месяц скоро появится</strong></div>";
      if (meta) meta.textContent = "Следите за объявлениями на сайте.";
      return;
    }

    box.innerHTML =
      '<span class="next-time">' + next.service.time + "</span>" +
      "<div><strong>" + next.service.title + "</strong>" +
      '<span class="next-sub">' + relativeDayLabel(next.date) + "</span></div>";

    if (meta) {
      meta.textContent = next.service.note || "Приходите за 15 минут до начала богослужения.";
    }
  }

  /* ---------- Печать ---------- */
  var printBtn = document.getElementById("print-schedule");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

  /* ---------- Мобильное меню ---------- */
  var nav = document.getElementById("nav");
  var navToggle = document.getElementById("nav-toggle");

  if (nav && navToggle) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    });

    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Подсветка активного раздела в меню ---------- */
  if ("IntersectionObserver" in window) {
    var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav a"));
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove("is-active"); });
        var link = byId[entry.target.id];
        if (link) link.classList.add("is-active");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });

    Object.keys(byId).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  /* ---------- Новости ---------- */
  function renderNews() {
    var list = document.getElementById("news-list");
    if (!list) return;

    var items = (state.news && state.news.items) || [];

    list.innerHTML = items.map(function (n) {
      var d = parseDate(n.date);
      var dateText = d ? dateLabel(d) + " " + d.getFullYear() : n.date || "";

      return (
        '<article class="news-card">' +
          '<div class="news-top">' +
            '<span class="news-tag">' + (n.tag || "") + "</span>" +
            '<time class="news-date" datetime="' + (n.date || "") + '">' + dateText + "</time>" +
          "</div>" +
          "<h3>" + (n.title || "") + "</h3>" +
          "<p>" + (n.text || "") + "</p>" +
          '<a class="news-more" href="#news">Читать далее →</a>' +
        "</article>"
      );
    }).join("");
  }

  /* ---------- Форма заявки ---------- */
  var form = document.getElementById("request-form");
  var success = document.getElementById("form-success");
  var again = document.getElementById("form-again");

  if (form && success) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      form.hidden = true;
      success.hidden = false;
    });
  }

  if (again && form && success) {
    again.addEventListener("click", function () {
      form.reset();
      success.hidden = true;
      form.hidden = false;
      var first = document.getElementById("req-name");
      if (first) first.focus();
    });
  }

  /* ---------- Копирование реквизитов ---------- */
  var copyBtn = document.getElementById("copy-req");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var text = copyBtn.getAttribute("data-copy");
      var done = function () {
        var original = copyBtn.textContent;
        copyBtn.textContent = "Скопировано ✓";
        setTimeout(function () { copyBtn.textContent = original; }, 2000);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (err) {}
        document.body.removeChild(ta);
      }
    });
  }

  /* ---------- Год в подвале ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Старт ---------- */
  function init() {
    if (window.location.protocol === "file:") {
      showError("schedule-list",
        "Откройте сайт через локальный сервер: в папке проекта выполните <code>python3 -m http.server 8000</code> и зайдите на http://localhost:8000");
      showError("news-list", "Новости недоступны при открытии файла напрямую.");
      return;
    }

    Promise.all([loadJSON("schedule.json"), loadJSON("news.json")])
      .then(function (res) {
        state.schedule = res[0];
        state.news = res[1];
        renderSchedule();
        updateNextService();
        renderNews();
        setInterval(updateNextService, 60000);
      })
      .catch(function (err) {
        showError("schedule-list", "Не удалось загрузить расписание. Проверьте, что файл schedule.json доступен.");
        showError("news-list", "Не удалось загрузить новости.");
        if (window.console) console.error(err);
      });
  }

  init();
})();
