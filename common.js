var WORDS = { '1': 'น้อยที่สุด', '2': 'น้อย', '3': 'ปานกลาง', '4': 'มาก', '5': 'มากที่สุด' };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

/* เรียก Apps Script (ใช้ text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง preflight) */
function callApi(payload) {
  if (typeof API_URL !== 'string' || API_URL.indexOf('https://') !== 0) return Promise.reject(new Error('ยังไม่ได้ตั้งค่า API_URL ใน config.js'));
  return fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
    .then(function (r) { return r.json(); })
    .catch(function () { throw new Error('เชื่อมต่อระบบไม่ได้'); })
    .then(function (res) { if (!res.ok) throw new Error(res.error); return res; });
}

function optionsOf(q) {
  var base = q.groups ? q.groups.reduce(function (a, g) { return a.concat(g.options); }, []) : q.options;
  return q.other ? base.concat(OTHER) : base;
}
function scaleOf(q) { return q.na === false ? SCALE.slice(0, 5) : SCALE; }
function isSkipped(section, d) { return !!section.skipIf && d[section.skipIf.q] === section.skipIf.value; }

/* แบบประเมินฉบับพิมพ์ 1 ชุด */
function sheetHtml(S, d, ref, when) {
  var mark = function (on) { return on ? '☒' : '☐'; };
  var answer = function (v) { return '<div class="ans">' + (String(v || '').trim() ? esc(v) : '–') + '</div>'; };
  var scale = function (key, list) {
    return '<div class="opts-line">' + list.map(function (s) {
      var on = String(d[key] || '') === s;
      return '<span class="' + (on ? 'on' : '') + '">' + mark(on) + ' ' + (WORDS[s] ? s + ' ' + WORDS[s] : s) + '</span>';
    }).join('') + '</div>';
  };
  var body = S.sections.map(function (sec, i) {
    var head = '<h3>' + esc(sec.part || 'ส่วนที่ ' + (i + 1)) + ' ' + esc(sec.title) + '</h3>';
    if (isSkipped(sec, d)) return head + '<p>(ข้ามส่วนนี้ตามคำตอบข้อก่อนหน้า)</p>';
    return head + sec.questions.map(function (q) {
      var out = '';
      if (q.type === 'text' || q.type === 'long') out = answer(d[q.id]);
      if (q.type === 'scale') out = scale(q.id, scaleOf(q));
      if (q.type === 'group') out = q.fields.map(function (f) { return '<div class="sub">' + esc(f.label) + '</div>' + answer(d[f.id]); }).join('');
      if (q.type === 'matrix') out = '<table><thead><tr><th>ประเด็นประเมิน</th>' + scaleOf(q).map(function (s) { return '<th>' + (WORDS[s] ? s : 'ประเมินไม่ได้') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        q.rows.map(function (r, n) {
          return '<tr><td>' + esc(r) + '</td>' + scaleOf(q).map(function (s) { return '<td class="c">' + (String(d[q.id + '_' + n] || '') === s ? '●' : '') + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>';
      if (q.type === 'check' || q.type === 'radio' || q.type === 'rank') {
        var picked = [].concat(d[q.id] || []);
        out = '<ul>' + optionsOf(q).map(function (o) {
          var n = picked.indexOf(o), on = n >= 0;
          var box = q.type === 'rank' ? (on ? '[' + (n + 1) + ']' : '[  ]') : mark(on);
          return '<li class="' + (on ? 'on' : '') + '">' + box + ' ' + esc(o) + (o === OTHER && on ? ': ' + esc(d[q.id + '_other']) : '') + '</li>';
        }).join('') + '</ul>';
      }
      return '<div class="item"><div class="qt">ข้อ ' + q.no + '. ' + esc(q.label) + '</div>' + out + '</div>';
    }).join('');
  }).join('');
  return '<article class="sheet"><h2>' + esc(S.title) + '<br>' + esc(S.org) + '</h2>' +
    '<p class="center-t">' + esc(S.subtitle) + '</p>' +
    '<p class="meta">เลขที่อ้างอิง: <b>' + esc(ref) + '</b> · วันที่ส่ง: ' + esc(new Date(when).toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Bangkok' })) + ' น.</p>' + body + '</article>';
}

function printHtml(html, title) {
  var area = document.getElementById('printArea');
  area.innerHTML = html;
  var old = document.title;
  document.title = title; // ใช้เป็นชื่อไฟล์ PDF
  window.onafterprint = function () { document.title = old; };
  window.print();
}