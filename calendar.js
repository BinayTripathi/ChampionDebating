/*
 * Draws the term calendar on the Programs page. Each week has a Sunday, a Wednesday and a Thursday class.
 * To change the dates, edit TERMS (firstSunday and weeks), the dates in programs.html, and run tools/build-zh.mjs.
 */
(function () {
  const container = document.querySelector('[data-calendar]');
  if (!container) return;

  const YEAR = 2027;
  const LAST_MONTH = 6;
  const TERMS = [
    { term: 1, firstSunday: '2027-01-31', weeks: 8 },
    { term: 2, firstSunday: '2027-04-11', weeks: 10 },
  ];
  const ANZAC_DAY = '2027-04-25';
  const DAYS = [['sun', 0], ['wed', 3], ['thu', 4]];

  const isZh = document.documentElement.lang.startsWith('zh');
  const locale = isZh ? 'zh-CN' : 'en-AU';
  const TEXT = isZh
    ? { term: (term) => `第${term}学期`, week: '周次', classLabel: (term, week) => `第${term}学期第${week}周` }
    : { term: (term) => `Term ${term}`, week: 'Week', classLabel: (term, week) => `Term ${term}, week ${week}` };
  // Dates are built and shown in UTC, so a visitor's own time zone can't move a class to another day.
  const formatter = (options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  const monthName = formatter({ month: 'long', year: 'numeric' });
  const dayName = formatter({ weekday: 'short' });
  const shortDate = formatter({ day: 'numeric', month: 'short' });
  const toKey = (date) => date.toISOString().slice(0, 10);

  const classes = new Map();
  const termTables = TERMS.map(({ term, firstSunday, weeks }) => {
    const rows = Array.from({ length: weeks }, (_, index) => {
      const cells = DAYS.map(([day, offset]) => {
        const date = new Date(firstSunday);
        date.setUTCDate(date.getUTCDate() + index * 7 + offset);
        const key = toKey(date);
        const mark = key === firstSunday ? ' is-first' : key === ANZAC_DAY ? ' is-anzac' : '';
        classes.set(key, { term, week: index + 1, className: `is-${day}${mark}` });
        return `<td class="${mark.trim()}">${shortDate.format(date)}</td>`;
      });
      return `<tr><th scope="row">${index + 1}</th>${cells.join('')}</tr>`;
    });
    const head = DAYS.map(([, offset]) => `<th scope="col">${getDayName(offset)}</th>`).join('');
    return `<table class="term-dates"><caption>${TEXT.term(term)}</caption>
      <thead><tr><th scope="col">${TEXT.week}</th>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  });

  const months = Array.from({ length: LAST_MONTH }, (_, month) => createMonth(month));
  container.innerHTML = `<div class="calendar__months">${months.join('')}</div><div class="calendar__terms">${termTables.join('')}</div>`;

  function createMonth(month) {
    const first = new Date(Date.UTC(YEAR, month, 1));
    const dayCount = new Date(Date.UTC(YEAR, month + 1, 0)).getUTCDate();
    const cells = Array(first.getUTCDay()).fill('<td></td>');
    for (let day = 1; day <= dayCount; day += 1) {
      const lesson = classes.get(toKey(new Date(Date.UTC(YEAR, month, day))));
      cells.push(lesson
        ? `<td class="${lesson.className}">${day}<small aria-hidden="true">T${lesson.term}-${lesson.week}</small><span class="sr-only"> ${TEXT.classLabel(lesson.term, lesson.week)}</span></td>`
        : `<td>${day}</td>`);
    }
    const rows = [];
    while (cells.length) rows.push(`<tr>${cells.splice(0, 7).join('')}</tr>`);
    const head = [0, 1, 2, 3, 4, 5, 6].map((day) => `<th scope="col">${getDayName(day)}</th>`).join('');
    return `<table class="month"><caption>${monthName.format(first)}</caption><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  // 3 January 2027 is a Sunday.
  function getDayName(day) {
    return dayName.format(new Date(Date.UTC(YEAR, 0, 3 + day)));
  }
})();
