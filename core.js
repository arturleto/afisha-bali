// Афиша Бали · ядро: данные, даты по времени Бали, фильтры, тексты, обложки.
// Данные берутся из events.json (его пересобирает scripts/update_site.sh раз в 50 минут).
(() => {
  const DAY = 86400000;
  const WD_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const WD_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MON_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const baliNow = () => new Date(Date.now() + (8 * 60 + new Date().getTimezoneOffset()) * 60000);
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; if (a > 10 && a < 20) return many; if (b > 1 && b < 5) return few; if (b === 1) return one; return many; };

  const CATS = ['Вечеринки и клубы', 'Бизнес и нетворкинг', 'Поездки по острову', 'Настольные игры', 'Просто собраться', 'Волонтёрство и экология', 'Йога и практики', 'Мастер-классы и квартирники', 'Арт, лекции, кино', 'Еда и маркеты', 'Спорт', 'Для детей'];
  const OLD = { 'Нетворкинги и бизнес': 'Бизнес и нетворкинг', 'Йога, велнес, ретриты': 'Йога и практики', 'Покатушки': 'Поездки по острову', 'Семейное и дети': 'Для детей' };
  const CATS_EN = { 'Вечеринки и клубы': 'Parties & clubs', 'Бизнес и нетворкинг': 'Business & networking', 'Поездки по острову': 'Island trips', 'Настольные игры': 'Board games', 'Просто собраться': 'Hang out', 'Волонтёрство и экология': 'Volunteering & eco', 'Йога и практики': 'Yoga & practices', 'Мастер-классы и квартирники': 'Workshops & house gigs', 'Арт, лекции, кино': 'Art, talks, cinema', 'Еда и маркеты': 'Food & markets', 'Спорт': 'Sport', 'Для детей': 'For kids' };
  const AREAS = ['Чангу', 'Убуд', 'Семиньяк', 'Улувату', 'Букит', 'Санур', 'Денпасар'];
  const AREAS_EN = { 'Чангу': 'Canggu', 'Убуд': 'Ubud', 'Семиньяк': 'Seminyak', 'Улувату': 'Uluwatu', 'Букит': 'Bukit', 'Санур': 'Sanur', 'Денпасар': 'Denpasar' };
  const COVER = {
    'Вечеринки и клубы': ['#ff3d8b', '#5b2bff', 'ВЕЧЕРИНКА'], 'Бизнес и нетворкинг': ['#00c2a8', '#2f5bff', 'БИЗНЕС'],
    'Поездки по острову': ['#21c8f6', '#0050d8', 'ПОЕЗДКА'], 'Настольные игры': ['#ffb000', '#ff4d6d', 'ИГРЫ'],
    'Просто собраться': ['#ff9a3c', '#ff3d8b', 'ВСТРЕЧА'], 'Волонтёрство и экология': ['#2fe07a', '#0a7d5a', 'ЭКОЛОГИЯ'],
    'Йога и практики': ['#ff9a3c', '#c13dff', 'ПРАКТИКИ'], 'Мастер-классы и квартирники': ['#ff5a5f', '#ffb347', 'МАСТЕР-КЛАСС'],
    'Арт, лекции, кино': ['#5a3df5', '#21c8f6', 'АРТ И КИНО'], 'Еда и маркеты': ['#9be22d', '#11a36a', 'МАРКЕТ'],
    'Спорт': ['#c8ff3d', '#00a3a3', 'СПОРТ'], 'Для детей': ['#ff8fb1', '#ffb36b', 'ДЕТЯМ'],
  };

  const state = { when: 'week', area: 'all', cat: 'all', free: false, lang: 'ru' };
  try { const s = JSON.parse(localStorage.getItem('afisha-state') || '{}'); /* 31.12.2026 Артур: сайт только на русском */ } catch (e) {}
  const T = (ru, en) => (state.lang === 'en' ? en : ru);

  let today = parse(ymd(baliNow()));
  let events = [], meta = {};

  // \b в JS не видит русские буквы (\bвт\b не находит «вт и чт»), поэтому границу слова пишем руками
  const wd = (long, short) => new RegExp(`${long}|(^|[^а-яё])${short}([^а-яё]|$)`, 'i');
  const WD_MATCH = [wd('воскрес', 'вс'), wd('понедел', 'пн'), wd('вторник', 'вт'), wd('сред', 'ср'), wd('четверг', 'чт'), wd('пятниц', 'пт'), wd('суббот', 'сб')];
  // 23.12.2026: даты списком («каждый 17 и 24 декабря», «3 и 10 декабря») раньше не читались,
  // сеанс 24.12 пропадал с сайта. Берём ближайшую из названных дат не раньше base, прошли все: null.
  const MON_KEYS = ['январ', 'феврал', 'март', 'апрел', 'ма', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
  function listedDate(rec, base) {
    const m = /((?:\d{1,2}\s*(?:,|и|&)\s*)+\d{1,2})\s+(январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)/i.exec(rec);
    if (!m || /кроме|except/i.test(rec)) return undefined;
    const mi = MON_KEYS.findIndex((k) => m[2].toLowerCase().startsWith(k));
    const list = m[1].split(/\s*(?:,|и|&)\s*/).map(Number).filter((n) => n >= 1 && n <= 31)
      // 02.01.2027: после Нового года «17 и 24 декабря» читались как декабрь 2027 и висели в афише на год вперёд. Берём ближайший год
      .map((n) => { let x = new Date(base.getFullYear(), mi, n); if (base - x > 180 * DAY) x = new Date(base.getFullYear() + 1, mi, n); else if (x - base > 180 * DAY) x = new Date(base.getFullYear() - 1, mi, n); return x; })
      .filter((x) => x >= base).sort((a, b) => a - b);
    return list.length ? list[0] : null;
  }
  function nextRecurring(rec, from) {
    const base = from || today;
    const ld = listedDate(rec, base);
    if (ld !== undefined) return ld;
    if (/ежеднев|кажд[а-яё]*\s*день|каждодн|\bdaily\b/i.test(rec)) return base;
    let days = WD_MATCH.map((re, i) => (re.test(rec) ? i : -1)).filter((i) => i >= 0);
    if (!days.length && /выходн|\bweekend/i.test(rec)) days = [0, 6];
    if (!days.length && /будн|рабоч[а-яё]*\s*дн|\bweekday/i.test(rec)) days = [1, 2, 3, 4, 5];
    if (!days.length) return null;
    for (let k = 0; k < 7; k++) { const d = new Date(base.getTime() + k * DAY); if (days.includes(d.getDay())) return d; }
    return null;
  }

  // время начала в мс (по Бали); прошедшее сегодня больше 3 часов назад скрываем
  function startMs(e) {
    if (!e.time) return null;
    const [h, m] = e.time.split(':').map(Number);
    return Date.UTC(e._d.getFullYear(), e._d.getMonth(), e._d.getDate(), h - 8, m || 0);
  }

  function load(raw, m) {
    today = parse(ymd(baliNow()));
    meta = m || {};
    const out = [];
    (raw || []).forEach((src, i) => {
      const e = Object.assign({}, src);
      e.category = OLD[e.category] || e.category;
      e.audience = e.audience || [];
      let d = e.date ? parse(e.date) : null;
      const end = e.date_end ? parse(e.date_end) : null;
      // регулярное с датой старта в будущем считаем от неё, а не от сегодня: курс с 1 декабря не показываем в ноябре
      if (e.recurring) { const n = nextRecurring(e.recurring, d && d > today ? d : null); if (n) d = n; }
      // конец курса: date_end дальше недели от старта. После него занятий нет (короткий date_end это один выезд, не конец)
      const until = e.recurring && end && e.date && end - parse(e.date) >= 7 * DAY ? end : null;
      if (until && d > until) return;
      if (!d) return;
      if (end && end >= today && d < today) d = today;
      if (d < today) return;
      e._i = i; e._d = d; e._key = ymd(d);
      const st = startMs(e);
      // 31.12.2026: с временем конца прячем после конца, а не через 3 часа после начала (NAYA 16:00-02:00 пропадала в 19:00)
      const t1 = /^(\d{1,2}):(\d{2})$/.exec(String(e.time_end || '').trim());
      let fin = st && t1 && +t1[1] < 24 ? Date.UTC(e._d.getFullYear(), e._d.getMonth(), e._d.getDate(), +t1[1] - 8, +t1[2]) : null;
      if (fin && fin <= st) fin += DAY;
      if (e._key === ymd(today) && st && (!e.date_end || e.recurring) && Date.now() > (fin || st + 3 * 3600000)) {
        // регулярное сегодня уже прошло: показываем следующий раз, а не прячем совсем
        const nx = e.recurring ? nextRecurring(e.recurring, new Date(today.getTime() + DAY)) : null;
        if (!nx || (until && nx > until)) return;
        e._d = nx; e._key = ymd(nx);
      }
      out.push(e);
    });
    out.sort((a, b) => a._d - b._d || String(a.time || '99').localeCompare(String(b.time || '99')));
    events = out;
  }

  const diffDays = (e) => Math.round((e._d - today) / DAY);
  function inWindow(e, when) {
    const diff = diffDays(e);
    if (when === 'today') return diff === 0;
    if (when === 'tomorrow') return diff === 1;
    if (when === 'weekend') { const wd = today.getDay(); const toSat = wd === 0 ? -1 : 6 - wd; return diff >= Math.max(0, toSat) && diff <= toSat + 1; }
    if (when === 'week') return diff < 7;
    return true;
  }
  const isFree = (e) => e.price_type === 'free' || e.price_type === 'donation';
  function matchCat(e, cat) {
    if (cat === 'all') return true;
    if (cat === 'women') return e.audience.includes('женщинам');
    if (cat === 'kids') return e.category === 'Для детей' || e.audience.includes('детям');
    return e.category === cat;
  }
  function filtered(over = {}) {
    const s = Object.assign({}, state, over);
    return events.filter((e) => inWindow(e, s.when) && (s.area === 'all' || e.area === s.area) && matchCat(e, s.cat) && (!s.free || isFree(e)));
  }
  function groupByDay(list) {
    const m = new Map();
    list.forEach((e) => { if (!m.has(e._key)) m.set(e._key, []); m.get(e._key).push(e); });
    return [...m.entries()].map(([k, items]) => ({ key: k, date: parse(k), items }));
  }

  function dayLabel(d) {
    const diff = Math.round((d - today) / DAY);
    if (diff === 0) return T('Сегодня', 'Today');
    if (diff === 1) return T('Завтра', 'Tomorrow');
    return T(`${WD_FULL[d.getDay()]}, ${d.getDate()} ${MON_RU[d.getMonth()]}`, `${WD_EN[d.getDay()]}, ${d.getDate()} ${MON_EN[d.getMonth()]}`);
  }
  // Экстрактор иногда отдаёт текст с маленькой буквы («кундалини йога»): поднимаем первую.
  const cap1 = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
  const title = (e) => cap1((state.lang === 'en' ? e.title_en : e.title_ru) || e.title_ru || e.title_en || '');
  const summary = (e) => cap1((state.lang === 'en' ? e.summary_en : e.summary_ru) || e.summary_ru || '');
  const catName = (c) => (state.lang === 'en' ? CATS_EN[c] || c : c);
  const areaName = (a) => (state.lang === 'en' ? AREAS_EN[a] || a : a);
  function price(e) {
    if (e.price_type === 'free') return { cls: 'is-free', text: T('БЕСПЛАТНО', 'FREE') };
    if (e.price_type === 'donation') return { cls: 'is-don', text: T('ДОНЕЙШН', 'DONATION') };
    if (e.price_type === 'paid') return { cls: 'is-paid', text: e.price || T('Платно', 'Paid') };
    return { cls: 'is-unknown', text: T('цена не указана', 'price on request') };
  }
  function timeText(e) {
    let t = e.time || '';
    if (t && e.time_end) t += '-' + e.time_end;
    if (e.recurring) t = (t ? t + ' · ' : '') + e.recurring;
    if (e.date_end && e.date_end !== e.date) { const de = parse(e.date_end); t = (t ? t + ' · ' : '') + T('до ', 'until ') + de.getDate() + ' ' + (state.lang === 'en' ? MON_EN : MON_SHORT)[de.getMonth()]; }
    return t;
  }
  // 30.11.2026: «другое» служебное значение экстрактора, людям не показываем (было «Мундук · другое»).
  // Район на языке сайта: в английской версии было «The Stage Bali · Чангу».
  // Место и район совпали («Чангу») сравниваем до перевода, иначе выходит «Чангу · Canggu».
  const placeText = (e) => {
    const ar = e.area && e.area !== 'другое' && String(e.place || '').trim().toLowerCase() !== e.area.toLowerCase() ? areaName(e.area) : '';
    return [e.place, ar].filter(Boolean).join(' · ');
  };
  const nEvents = (n) => T(`${n} ${plural(n, 'событие', 'события', 'событий')}`, `${n} event${n === 1 ? '' : 's'}`);

  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const coverCache = {};
  function cover(e) {
    const key = e.source_tg_message_url + (e.title_ru || '');
    if (coverCache[key]) return coverCache[key];
    const [c1, c2, word] = COVER[e.category] || ['#5b2bff', '#ff3d8b', 'БАЛИ'];
    const h = hash(key), ang = h % 360, x1 = 15 + (h % 50), y1 = 10 + ((h >> 3) % 40), x2 = 55 + ((h >> 5) % 40), y2 = 50 + ((h >> 7) % 40);
    const fs = Math.round(Math.min(96, 400 / (word.length * 0.74)));
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 600'><defs><linearGradient id='g' gradientTransform='rotate(${ang} .5 .5)'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient><filter id='b'><feGaussianBlur stdDeviation='50'/></filter></defs><rect width='600' height='600' fill='#0b0814'/><rect width='600' height='600' fill='url(#g)' opacity='.92'/><g filter='url(#b)'><circle cx='${x1 * 6}' cy='${y1 * 6}' r='170' fill='#fff' opacity='.3'/><circle cx='${x2 * 6}' cy='${y2 * 6}' r='190' fill='#000' opacity='.35'/></g><text x='300' y='${300 + fs * 0.36}' text-anchor='middle' font-family='Arial Black,Helvetica,Arial,sans-serif' font-weight='900' font-size='${fs}' letter-spacing='-2' fill='#fff'>${word}</text><text x='300' y='${300 - fs * 0.72}' text-anchor='middle' font-family='Helvetica,Arial,sans-serif' font-weight='700' font-size='17' letter-spacing='6' fill='#fff' opacity='.75'>АФИША БАЛИ</text></svg>`;
    return (coverCache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  const img = (e) => e.poster || cover(e);

  const ICON_TG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M21.4 4.1 2.9 11.3c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.5-1.5Zm-3.1 3.3-8.6 7.8-.3 3.5-1.6-5.2 10-6.3c.4-.3.8 0 .5.2Z"/></svg>';
  // 10.12.2026: контакт бывает телефоном («+62 823 3912 1197»), а кнопка вела на t.me/+62, битую ссылку.
  // Ник Telegram ведёт в t.me, телефон в WhatsApp (на Бали пишут туда), остальное без кнопки.
  function hostLink(raw) {
    const s = String(raw || '').trim();
    const u = /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(s.split(/[\s,;]/)[0]);
    if (u) return { href: 'https://t.me/' + u[1] };
    let d = s.replace(/[^\d+]/g, '');
    if (/^08\d{7,12}$/.test(d)) d = '62' + d.slice(1);
    d = d.replace(/^\+/, '');
    return /^\d{9,15}$/.test(d) ? { href: 'https://wa.me/' + d, wa: true } : null;
  }
  // 11.12.2026: ссылка на билеты бывает без схемы («mtix.me/milashicon»), кнопка вела в 404 на github.io.
  // Домен без схемы получает https://, http(s) как есть, остальное без кнопки билета.
  function ticketLink(raw) {
    const s = String(raw || '').trim();
    if (/^https?:\/\/\S+$/i.test(s)) return s;
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s)) return 'https://' + s;
    return '';
  }
  function buttons(e, opts = {}) {
    // 31.12.2026: автор удалил сообщение, ссылка открывала «сообщение не найдено». Флаг ставит check_links.py
    const hasChat = /^https?:/.test(e.source_tg_chat_url || '');
    let h = e.source_gone || !/^https?:/.test(e.source_tg_message_url || '') ? '' : `<a class="btn-src" href="${esc(e.source_tg_message_url)}" target="_blank" rel="noopener">${ICON_TG}<span>${T('Открыть источник', 'Open source')}</span></a>`;
    if (hasChat && (!opts.compact || !h)) h += `<a class="${h ? 'btn-chat' : 'btn-src'}" href="${esc(e.source_tg_chat_url)}" target="_blank" rel="noopener">${h ? T('Чат целиком', 'Whole chat') : ICON_TG + '<span>' + T('Чат в Telegram', 'Telegram chat') + '</span>'}</a>`;
    const tk = ticketLink(e.ticket_url);
    if (tk) h += `<a class="btn-ticket" href="${esc(tk)}" target="_blank" rel="noopener">${T('Купить билет', 'Tickets')}</a>`;
    else if (e.contact && !opts.compact) { const c = hostLink(e.contact); if (c) h += `<a class="btn-chat" href="${esc(c.href)}" target="_blank" rel="noopener">${c.wa ? T('Написать в WhatsApp', 'WhatsApp host') : T('Написать организатору', 'Message host')}</a>`; }
    const q = mapQuery(e);
    if (q && opts.map) h += `<a class="btn-chat" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}" target="_blank" rel="noopener">${T('На карте', 'On the map')}</a>`;
    return h;
  }
  // запрос для карты: только если место названо конкретно, а не «кафе» или район
  const GENERIC_PLACE = ['кафе', 'ресторан', 'бар', 'вилла', 'студия', 'пляж', 'онлайн', 'online'];
  function mapQuery(e) {
    const pl = String(e.place || '').trim(), ar = String(e.area || '').trim();
    if (pl.length < 3 || GENERIC_PLACE.includes(pl.toLowerCase())) return '';
    if (ar && pl.toLowerCase() === ar.toLowerCase()) return '';
    if (/(^|[\s,])(центр|атмосферн|уютн|кафе|студи|вилл|ресторан)/i.test(pl) || /secret place/i.test(pl)) return '';
    const withArea = ar && ar !== 'другое' && !pl.toLowerCase().includes(ar.toLowerCase().slice(0, 4));
    return pl + (withArea ? ', ' + ar : '') + (/bali|бали/i.test(pl) ? '' : ', Bali');
  }

  // файл календаря .ics для события. Время не указано: событие на весь день, а не выдуманные 10:00.
  // 09.12.2026: название и описание с большой буквы, как на сайте (было «гест лист JADE» в календаре телефона).
  // UID считаем по сырому title_ru: иначе у уже сохранённых событий сменится UID и выйдет дубль.
  // Есть время конца: берём его; конец раньше начала значит после полуночи.
  function ics(e) {
    const p = (n) => String(n).padStart(2, '0');
    const hm = (s) => { const r = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); return r && +r[1] < 24 && +r[2] < 60 ? [+r[1], +r[2]] : null; };
    const d = e._d, t0 = hm(e.time), t1 = hm(e.time_end);
    const f = (x) => `${x.getUTCFullYear()}${p(x.getUTCMonth() + 1)}${p(x.getUTCDate())}T${p(x.getUTCHours())}${p(x.getUTCMinutes())}00Z`;
    const fd = (x) => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}`;
    let when;
    if (t0) {
      const st = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), t0[0] - 8, t0[1]));
      let en = t1 ? new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), t1[0] - 8, t1[1])) : new Date(st.getTime() + 2 * 3600000);
      if (en <= st) en = new Date(en.getTime() + DAY);
      when = [`DTSTART:${f(st)}`, `DTEND:${f(en)}`];
      // 25.12.2026: многодневное с временем начала и конца (лагерь 21-31.12 с 10 до 16) ложилось одним первым днём.
      // Теперь повтор каждый день до date_end включительно. Без времени конца и регулярные не трогаем.
      const de = !e.recurring && t1 && e.date_end ? parse(e.date_end) : null;
      if (de && de > d) when.push(`RRULE:FREQ=DAILY;UNTIL=${f(new Date(Date.UTC(de.getFullYear(), de.getMonth(), de.getDate(), t0[0] - 8, t0[1])))}`);
    } else {
      // 24.12.2026: многодневное без времени (випассана 22-25.12) было одним днём. Теперь весь день до date_end включительно.
      // Регулярные не трогаем: у них date_end это конец курса, а не одно событие.
      const de = !e.recurring && e.date_end ? parse(e.date_end) : null;
      const last = de && de > d ? de : d;
      when = [`DTSTART;VALUE=DATE:${fd(d)}`, `DTEND;VALUE=DATE:${fd(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1))}`];
    }
    const txt = (s) => String(s || '').replace(/[,;\\]/g, (c) => '\\' + c).replace(/\n/g, ' ');
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//afisha-bali//RU', 'BEGIN:VEVENT', `UID:${hash(e.source_tg_message_url + e.title_ru + (e.date || ''))}@afisha-bali`, `DTSTAMP:${f(new Date())}`, ...when, `SUMMARY:${txt(cap1(e.title_ru))}`, `LOCATION:${txt(placeText(e))}`, `DESCRIPTION:${txt([cap1(e.summary_ru), e.source_tg_message_url].filter(Boolean).join(' '))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body);
  }

  function stats() {
    const week = events.filter((e) => diffDays(e) < 7);
    return { week: week.length, today: events.filter((e) => diffDays(e) === 0).length, free: week.filter(isFree).length, chats: meta.chats_read || 0 };
  }

  // Полоса браузера на телефоне в цвет темы (цвета = --bg из style.css)
  function paintBar(t) {
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'light' ? '#f7f1e8' : '#0a0707');
  }
  function initTheme() {
    let t = 'dark';
    try { t = localStorage.getItem('afisha-theme') || 'dark'; } catch (e) {}
    const q = /[?&]theme=(light|dark)/.exec(location.search || ''); if (q) t = q[1];
    document.documentElement.dataset.theme = t;
    paintBar(t);
    document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => {
      const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = n;
      paintBar(n);
      try { localStorage.setItem('afisha-theme', n); } catch (e) {}
    }));
  }
  function setLang(l) {
    state.lang = l;
    try { localStorage.setItem('afisha-state', JSON.stringify({ lang: l })); } catch (e) {}
    document.documentElement.lang = l;
    document.title = l === 'en' ? 'Where to go in Bali today · Афиша Бали' : 'Афиша Бали: куда пойти сегодня';
    document.querySelectorAll('[data-ru]').forEach((el) => { el.textContent = l === 'en' ? el.dataset.en : el.dataset.ru; });
    document.querySelectorAll('[data-aria-en]').forEach((el) => { el.setAttribute('aria-label', l === 'en' ? el.dataset.ariaEn : el.dataset.ariaRu); });
    document.querySelectorAll('[data-lang-btn]').forEach((b) => { b.classList.toggle('is-on', b.dataset.langBtn === l); b.setAttribute('aria-pressed', String(b.dataset.langBtn === l)); });
  }

  window.Afisha = {
    state, T, load, filtered, groupByDay, dayLabel, title, summary, catName, areaName, price, timeText, placeText, nEvents, plural,
    img, cover, buttons, ics, stats, initTheme, setLang, esc, ymd, parse, CATS, AREAS, MON_RU, WD_SHORT, WD_EN, DAY, isFree, startMs,
    get events() { return events; }, get meta() { return meta; }, get today() { return today; },
  };
})();
