/* =========================================================
   result.js — Xem, sửa tay và xuất kết quả thời khóa biểu
   ========================================================= */

let viewMode = 'class';   // 'class' | 'teacher'
let viewId   = '';        // id lớp hoặc id giáo viên đang xem
let pickA    = null;      // ô đang chọn để hoán đổi thủ công

function renderResult() {
  const c = $('#content');
  c.innerHTML = '';
  pickA = null;

  c.appendChild(pageHead('Kết quả thời khóa biểu', [
    { label: '🖨 In / Lưu PDF', class: 'btn-ghost', onClick: () => window.print() },
    { label: '⭳ Xuất Excel (CSV)', class: 'btn-ghost', onClick: exportCSV },
    { label: '⭳ Xuất trang HTML', class: 'btn-ghost', onClick: exportHTML }
  ]));

  if (!Object.keys(DB.timetable).length) {
    c.appendChild(el('div', { class: 'hint' },
      'Chưa có kết quả. Bấm <b>⚙ Xếp thời khóa biểu</b> ở cột trái.'));
    return;
  }

  /* Thanh chọn chế độ xem */
  const bar = el('div', { class: 'page-head' });
  const modeSel = el('select');
  [['class', 'Xem theo lớp'], ['teacher', 'Xem theo giáo viên']].forEach(m => {
    const o = el('option', { value: m[0] }, m[1]);
    if (viewMode === m[0]) o.selected = true;
    modeSel.appendChild(o);
  });
  modeSel.style.maxWidth = '200px';
  modeSel.addEventListener('change', () => { viewMode = modeSel.value; viewId = ''; renderResult(); });

  const list = viewMode === 'class' ? DB.classes : DB.teachers;
  if (!viewId && list.length) viewId = list[0].id;
  const whoSel = el('select');
  list.forEach(o => {
    const op = el('option', { value: o.id }, o.name);
    if (viewId === o.id) op.selected = true;
    whoSel.appendChild(op);
  });
  whoSel.style.maxWidth = '260px';
  whoSel.addEventListener('change', () => { viewId = whoSel.value; renderResult(); });

  const wrap = el('div', { class: 'topbar-actions' });
  wrap.appendChild(modeSel); wrap.appendChild(whoSel);
  bar.appendChild(wrap);
  c.appendChild(bar);

  /* Báo cáo vi phạm */
  const problems = findConflicts();
  if (problems.length) {
    c.appendChild(el('div', { class: 'hint' },
      '<b>Còn ' + problems.length + ' vi phạm:</b><br>' + problems.slice(0, 12).join('<br>') +
      (problems.length > 12 ? '<br>...' : '')));
  } else {
    c.appendChild(el('div', { class: 'hint' },
      '✅ Không có vi phạm. Bấm vào 2 ô trong cùng một lớp để hoán đổi tiết thủ công.'));
  }

  c.appendChild(viewMode === 'class' ? classGrid(viewId) : teacherGrid(viewId));
}

/* ---------- Lưới thời khóa biểu của một lớp ---------- */
function classGrid(classId) {
  const days = DB.meta.days, periods = DB.meta.periods;
  const t = el('table', { class: 'tt' });
  const thead = el('thead'); const trh = el('tr');
  trh.appendChild(el('th', {}, 'Tiết'));
  for (let d = 0; d < days; d++) trh.appendChild(el('th', {}, dayLabel(d)));
  thead.appendChild(trh); t.appendChild(thead);

  const tb = el('tbody');
  for (let p = 0; p < periods; p++) {
    const tr = el('tr');
    tr.appendChild(el('th', {}, 'Tiết ' + (p + 1)));
    for (let d = 0; d < days; d++) {
      const cell = DB.timetable[slotKey(classId, d, p)];
      const td = el('td', { class: cell ? '' : 'free' });
      if (cell) {
        td.innerHTML = '<span class="cell-sub">' + (shortOf(DB.subjects, cell.subjectId) || '?') + '</span>' +
                       '<span class="cell-tea">' + (shortOf(DB.teachers, cell.teacherId) || '') + '</span>';
        if (teacherClashAt(cell.teacherId, d, p)) td.classList.add('clash');
      }
      td.addEventListener('click', () => onCellClick(classId, d, p, td));
      tr.appendChild(td);
    }
    tb.appendChild(tr);
  }
  t.appendChild(tb);
  return t;
}

/* ---------- Lưới của một giáo viên (chỉ xem) ---------- */
function teacherGrid(teacherId) {
  const days = DB.meta.days, periods = DB.meta.periods;
  const t = el('table', { class: 'tt' });
  const thead = el('thead'); const trh = el('tr');
  trh.appendChild(el('th', {}, 'Tiết'));
  for (let d = 0; d < days; d++) trh.appendChild(el('th', {}, dayLabel(d)));
  thead.appendChild(trh); t.appendChild(thead);

  const tb = el('tbody');
  for (let p = 0; p < periods; p++) {
    const tr = el('tr');
    tr.appendChild(el('th', {}, 'Tiết ' + (p + 1)));
    for (let d = 0; d < days; d++) {
      const found = [];
      DB.classes.forEach(cls => {
        const cell = DB.timetable[slotKey(cls.id, d, p)];
        if (cell && cell.teacherId === teacherId) found.push({ cls: cls, cell: cell });
      });
      const td = el('td', { class: found.length ? (found.length > 1 ? 'clash' : '') : 'free' });
      td.innerHTML = found.map(f =>
        '<span class="cell-sub">' + f.cls.name + '</span>' +
        '<span class="cell-tea">' + (shortOf(DB.subjects, f.cell.subjectId) || '') + '</span>').join('');
      tr.appendChild(td);
    }
    tb.appendChild(tr);
  }
  t.appendChild(tb);
  return t;
}

/* ---------- Hoán đổi tay: bấm ô A rồi bấm ô B ---------- */
function onCellClick(classId, d, p, td) {
  if (viewMode !== 'class') return;
  if (!pickA) {
    pickA = { classId: classId, d: d, p: p };
    td.classList.add('sel');
    toast('Đã chọn ô đầu. Bấm ô thứ hai để hoán đổi.');
    return;
  }
  const kA = slotKey(pickA.classId, pickA.d, pickA.p);
  const kB = slotKey(classId, d, p);
  const a = DB.timetable[kA], b = DB.timetable[kB];
  if (b) DB.timetable[kA] = b; else delete DB.timetable[kA];
  if (a) DB.timetable[kB] = a; else delete DB.timetable[kB];
  saveDB();
  pickA = null;
  renderResult();
  toast('Đã hoán đổi 2 tiết.');
}

/* ---------- Phát hiện vi phạm trên kết quả hiện tại ---------- */
function teacherClashAt(teacherId, d, p) {
  if (!teacherId) return false;
  let n = 0;
  DB.classes.forEach(cls => {
    const cell = DB.timetable[slotKey(cls.id, d, p)];
    if (cell && cell.teacherId === teacherId) n++;
  });
  return n > 1;
}

function findConflicts() {
  const out = [];
  const days = DB.meta.days, periods = DB.meta.periods;

  for (let d = 0; d < days; d++) for (let p = 0; p < periods; p++) {
    const seen = {};
    DB.classes.forEach(cls => {
      const cell = DB.timetable[slotKey(cls.id, d, p)];
      if (!cell || !cell.teacherId) return;
      (seen[cell.teacherId] = seen[cell.teacherId] || []).push(cls.name);
    });
    for (const tid in seen) {
      if (seen[tid].length > 1) {
        out.push('• ' + teacherName(tid) + ' trùng tiết ' + (p + 1) + ' ' + dayLabel(d) +
                 ' tại các lớp: ' + seen[tid].join(', '));
      }
    }
  }

  DB.teachers.forEach(t => {
    (t.busy || []).forEach(k => {
      const parts = k.split('-'), d = Number(parts[0]), p = Number(parts[1]);
      DB.classes.forEach(cls => {
        const cell = DB.timetable[slotKey(cls.id, d, p)];
        if (cell && cell.teacherId === t.id) {
          out.push('• ' + t.name + ' bị xếp vào tiết bận: ' + dayLabel(d) + ' tiết ' + (p + 1) + ' (' + cls.name + ')');
        }
      });
    });
  });

  return out;
}

/* ---------- Xuất file ---------- */
function exportCSV() {
  const days = DB.meta.days, periods = DB.meta.periods;
  const rows = [];
  DB.classes.forEach(cls => {
    rows.push([cls.name]);
    rows.push(['Tiết'].concat(Array.from({ length: days }, (_, d) => dayLabel(d))));
    for (let p = 0; p < periods; p++) {
      const r = ['Tiết ' + (p + 1)];
      for (let d = 0; d < days; d++) {
        const cell = DB.timetable[slotKey(cls.id, d, p)];
        r.push(cell ? subjectName(cell.subjectId) + ' (' + shortOf(DB.teachers, cell.teacherId) + ')' : '');
      }
      rows.push(r);
    }
    rows.push([]);
  });
  const csv = '﻿' + rows.map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(',')).join('\n');
  downloadFile(csv, 'thoi-khoa-bieu.csv', 'text/csv;charset=utf-8');
}

function exportHTML() {
  const days = DB.meta.days, periods = DB.meta.periods;
  let body = '<h1>' + esc(DB.meta.name) + '</h1>';
  if (DB.meta.school) body += '<p><b>' + esc(DB.meta.school) + '</b> — Năm học ' + esc(DB.meta.year) + '</p>';

  DB.classes.forEach(cls => {
    body += '<h2>Lớp ' + esc(cls.name) + '</h2><table><tr><th>Tiết</th>';
    for (let d = 0; d < days; d++) body += '<th>' + dayLabel(d) + '</th>';
    body += '</tr>';
    for (let p = 0; p < periods; p++) {
      body += '<tr><th>Tiết ' + (p + 1) + '</th>';
      for (let d = 0; d < days; d++) {
        const cell = DB.timetable[slotKey(cls.id, d, p)];
        body += '<td>' + (cell
          ? '<b>' + esc(subjectName(cell.subjectId)) + '</b><br><small>' + esc(teacherName(cell.teacherId)) + '</small>'
          : '') + '</td>';
      }
      body += '</tr>';
    }
    body += '</table>';
  });

  const html = '<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8">' +
    '<title>' + esc(DB.meta.name) + '</title><style>' +
    'body{font-family:Segoe UI,Arial,sans-serif;padding:24px;color:#1f2937}' +
    'table{border-collapse:collapse;width:100%;margin-bottom:28px}' +
    'th,td{border:1px solid #cbd5e1;padding:8px;text-align:center;font-size:13px}' +
    'th{background:#f1f5f9}h2{margin-top:28px}' +
    '@media print{h2{page-break-before:always}}' +
    '</style></head><body>' + body + '</body></html>';

  downloadFile(html, 'thoi-khoa-bieu.html', 'text/html;charset=utf-8');
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type: type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Đã tải xuống ' + filename);
}
