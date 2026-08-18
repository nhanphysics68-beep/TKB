/* =========================================================
   steps.js — Nội dung từng bước nhập liệu
   ========================================================= */

const STEPS = [
  { id: 'cfg',      label: 'Bước 1: Cấu hình chung',            group: 'Cài đặt' },
  { id: 'subjects', label: 'Bước 2: Danh sách môn học' },
  { id: 'depts',    label: 'Bước 3: Danh sách tổ chuyên môn',   group: 'Tổ chuyên môn / Giáo viên' },
  { id: 'teachers', label: 'Bước 4: Danh sách giáo viên' },
  { id: 'busy',     label: 'Bước 4.1: Tiết bận của giáo viên',  sub: true },
  { id: 'grades',   label: 'Bước 5: Danh sách khối (nhóm lớp)', group: 'Khối / Lớp' },
  { id: 'classes',  label: 'Bước 6: Danh sách lớp học' },
  { id: 'assigns',  label: 'Bước 7: Phân công giảng dạy' }
];

/* ---------------- Bước 1: Cấu hình chung ---------------- */
function renderCfg(c) {
  c.appendChild(pageHead('Cấu hình chung'));

  const g = el('div', { class: 'grid3' });
  const add = (label, node, warn) => {
    const f = el('div', { class: 'field' });
    f.appendChild(el('label', { class: warn ? 'warn-label' : '' }, label));
    f.appendChild(node);
    g.appendChild(f);
  };

  add('Tên thời khóa biểu', bindInput(DB.meta, 'name'));
  add('Tên trường học',     bindInput(DB.meta, 'school', { placeholder: 'Nhập tên trường' }));
  add('Năm học',            bindInput(DB.meta, 'year',   { placeholder: 'VD: 2025-2026' }));
  add('Số ngày trong tuần', bindInput(DB.meta, 'days',    { type: 'number' }), true);
  add('Số tiết trong buổi', bindInput(DB.meta, 'periods', { type: 'number' }), true);
  c.appendChild(g);

  c.appendChild(el('div', { class: 'hint' },
    'Sửa <b>số ngày</b> hoặc <b>số tiết</b> sẽ thay đổi kích thước lưới thời khóa biểu. ' +
    'Nếu đã xếp rồi thì nên xếp lại sau khi sửa.'));

  c.appendChild(el('h3', {}, 'Giao diện lưới'));
  c.appendChild(emptyGridPreview());
}

function emptyGridPreview() {
  const days = DB.meta.days, periods = DB.meta.periods;
  const t = el('table', { class: 'tt' });
  const thead = el('thead');
  const trh = el('tr');
  trh.appendChild(el('th', {}, ''));
  for (let d = 0; d < days; d++) trh.appendChild(el('th', {}, dayLabel(d)));
  thead.appendChild(trh);
  t.appendChild(thead);

  const tb = el('tbody');
  for (let p = 0; p < periods; p++) {
    const tr = el('tr');
    tr.appendChild(el('th', {}, 'Tiết ' + (p + 1)));
    for (let d = 0; d < days; d++) tr.appendChild(el('td', { class: 'free' }, ''));
    tb.appendChild(tr);
  }
  t.appendChild(tb);
  return t;
}

/* ---------------- Bước 2: Môn học ---------------- */
function renderSubjects(c) {
  c.appendChild(pageHead('Danh sách môn học', [
    { label: '+ Thêm môn', onClick: () => {
        DB.subjects.push({ id: uid(), name: '', short: '', maxConsecutive: 2, maxPerDay: '', pin: '' });
        saveDB(); render();
      } },
    { label: 'Nạp môn mẫu THCS', class: 'btn-ghost', onClick: seedSubjects }
  ]));

  c.appendChild(el('div', { class: 'hint' },
    '<b>Tiết liên tiếp</b>: số tiết tối đa của môn được xếp liền nhau trong một buổi.<br>' +
    '<b>Tối đa/ngày</b>: số tiết tối đa của môn trong một ngày (để trống = không giới hạn).<br>' +
    '<b>Ghim cố định</b>: buộc môn vào một ô nhất định. VD Chào cờ ghim <code>1-1</code> ' +
    '(ngày thứ 1, tiết 1), Sinh hoạt lớp ghim <code>6-5</code>.'));

  const cols = [
    { title: '#', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Tên môn',        render: r => bindInput(r, 'name', { placeholder: 'VD: Toán' }) },
    { title: 'Tên rút gọn',    render: r => bindInput(r, 'short', { placeholder: 'VD: T' }) },
    { title: 'Tiết liên tiếp', class: 't-narrow', render: r => bindInput(r, 'maxConsecutive', { type: 'number' }) },
    { title: 'Tối đa/ngày',    class: 't-narrow', render: r => bindInput(r, 'maxPerDay', { type: 'number' }) },
    { title: 'Ghim cố định',   class: 't-narrow', render: r => bindInput(r, 'pin', { placeholder: 'vd 1-1' }) },
    { title: 'Hành động', class: 't-act', render: r => delButton(DB.subjects, r.id, render) }
  ];
  c.appendChild(buildTable(cols, DB.subjects));
}

function seedSubjects() {
  const mau = [
    ['Chào cờ', 'CC', 1, 1, '1-1'], ['Sinh hoạt lớp', 'SH', 1, 1, ''],
    ['Toán', 'T', 2, 2, ''], ['Ngữ văn', 'V', 2, 2, ''], ['Tiếng Anh', 'A', 2, 2, ''],
    ['KHTN', 'KHTN', 2, 2, ''], ['Lịch sử - Địa lí', 'LS-ĐL', 2, 2, ''],
    ['GDCD', 'GDCD', 1, 1, ''], ['Tin học', 'Tin', 2, 2, ''],
    ['Công nghệ', 'CN', 2, 2, ''], ['Thể dục', 'TD', 2, 2, ''],
    ['Âm nhạc', 'AN', 1, 1, ''], ['Mĩ thuật', 'MT', 1, 1, ''],
    ['HĐTN-HN', 'HĐTN', 1, 1, '']
  ];
  let n = 0;
  mau.forEach(row => {
    if (DB.subjects.some(s => s.name === row[0])) return;
    DB.subjects.push({ id: uid(), name: row[0], short: row[1], maxConsecutive: row[2], maxPerDay: row[3], pin: row[4] });
    n++;
  });
  saveDB(); render(); toast('Đã nạp ' + n + ' môn mẫu');
}

/* ---------------- Bước 3: Tổ chuyên môn ---------------- */
function renderDepts(c) {
  c.appendChild(pageHead('Nhóm giáo viên (Tổ bộ môn)', [
    { label: '+ Thêm tổ', onClick: () => { DB.depts.push({ id: uid(), name: '' }); saveDB(); render(); } }
  ]));
  const cols = [
    { title: 'STT', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Tên tổ bộ môn', render: r => bindInput(r, 'name', { placeholder: 'VD: Toán - Tin' }) },
    { title: 'Số giáo viên', class: 't-narrow',
      render: r => String(DB.teachers.filter(t => t.deptId === r.id).length) },
    { title: 'Hành động', class: 't-act', render: r => delButton(DB.depts, r.id, render) }
  ];
  c.appendChild(buildTable(cols, DB.depts));
}

/* ---------------- Bước 4: Giáo viên ---------------- */
function renderTeachers(c) {
  c.appendChild(pageHead('Danh sách giáo viên', [
    { label: '+ Thêm giáo viên', onClick: () => {
        DB.teachers.push({ id: uid(), name: '', short: '', deptId: '', busy: [] });
        saveDB(); render();
      } },
    { label: 'Nhập nhanh nhiều GV', class: 'btn-ghost', onClick: bulkTeachers }
  ]));

  const cols = [
    { title: 'STT', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Tên giáo viên', render: r => bindInput(r, 'name', { placeholder: 'VD: Đỗ Văn Bắc' }) },
    { title: 'Tên rút gọn',   render: r => bindInput(r, 'short', { placeholder: 'VD: T.Bắc' }) },
    { title: 'Tổ bộ môn',     render: r => bindSelect(r, 'deptId', DB.depts, { empty: '-- Chọn tổ --' }) },
    { title: 'Số tiết', class: 't-narrow', render: r => String(totalPeriodsOfTeacher(r.id)) },
    { title: 'Hành động', class: 't-act', render: r => delButton(DB.teachers, r.id, render) }
  ];
  c.appendChild(buildTable(cols, DB.teachers));
}

function bulkTeachers() {
  const txt = prompt('Dán danh sách giáo viên, mỗi dòng một tên:');
  if (!txt) return;
  txt.split('\n').map(s => s.trim()).filter(Boolean).forEach(name => {
    DB.teachers.push({ id: uid(), name: name, short: '', deptId: '', busy: [] });
  });
  saveDB(); render(); toast('Đã thêm giáo viên');
}

/* ---------------- Bước 4.1: Tiết bận ---------------- */
function renderBusy(c) {
  c.appendChild(pageHead('Tiết bận của giáo viên'));
  c.appendChild(el('div', { class: 'hint' },
    'Bấm vào ô để chuyển giữa <b>Rảnh</b> và <b>Bận</b>. Ô Bận sẽ không được xếp tiết cho giáo viên đó.'));

  if (!DB.teachers.length) { c.appendChild(el('p', {}, 'Chưa có giáo viên nào.')); return; }

  const days = DB.meta.days, periods = DB.meta.periods;
  const t = el('table', { class: 'busy' });
  const thead = el('thead');
  const trh = el('tr');
  trh.appendChild(el('th', {}, 'Thứ'));
  trh.appendChild(el('th', {}, 'Tiết'));
  DB.teachers.forEach(tea => trh.appendChild(el('th', {}, shortOf(DB.teachers, tea.id) || 'GV')));
  thead.appendChild(trh);
  t.appendChild(thead);

  const tb = el('tbody');
  for (let d = 0; d < days; d++) {
    for (let p = 0; p < periods; p++) {
      const tr = el('tr');
      if (p === 0) tr.appendChild(el('th', { rowspan: periods }, dayLabel(d)));
      tr.appendChild(el('th', {}, String(p + 1)));
      DB.teachers.forEach(tea => {
        const key = d + '-' + p;
        const on = (tea.busy || []).includes(key);
        const td = el('td', { class: on ? 'busy' : 'free' }, on ? 'Bận' : 'Rảnh');
        td.addEventListener('click', () => {
          tea.busy = tea.busy || [];
          const i = tea.busy.indexOf(key);
          if (i >= 0) tea.busy.splice(i, 1); else tea.busy.push(key);
          saveDB();
          const nowBusy = tea.busy.indexOf(key) >= 0;
          td.className = nowBusy ? 'busy' : 'free';
          td.textContent = nowBusy ? 'Bận' : 'Rảnh';
        });
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    }
  }
  t.appendChild(tb);
  c.appendChild(t);
}

/* ---------------- Bước 5: Khối ---------------- */
function renderGrades(c) {
  c.appendChild(pageHead('Nhóm lớp (Khối)', [
    { label: '+ Thêm khối', onClick: () => {
        DB.grades.push({ id: uid(), name: '', program: {} }); saveDB(); render();
      } }
  ]));
  c.appendChild(el('div', { class: 'hint' },
    '<b>Khung CT</b> là số tiết mỗi môn trong một tuần của khối. Lớp thuộc khối sẽ lấy khung này làm mặc định.'));

  const cols = [
    { title: 'STT', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Tên khối', render: r => bindInput(r, 'name', { placeholder: 'VD: KHỐI 6' }) },
    { title: 'Tổng tiết/tuần', class: 't-narrow',
      render: r => String(Object.values(r.program || {}).reduce((s, v) => s + (Number(v) || 0), 0)) },
    { title: 'Khung chương trình', class: 't-act',
      render: r => el('button', { class: 'btn btn-sm', onclick: () => openProgram(r, 'khối') }, 'Khung CT') },
    { title: 'Hành động', class: 't-act', render: r => delButton(DB.grades, r.id, render) }
  ];
  c.appendChild(buildTable(cols, DB.grades));
}

/* Bảng nhập số tiết từng môn cho khối hoặc lớp */
function openProgram(owner, kind) {
  const c = $('#content');
  c.innerHTML = '';
  c.appendChild(pageHead('Khung chương trình — ' + (owner.name || '(chưa đặt tên)'), [
    { label: '← Quay lại', class: 'btn-ghost', onClick: render }
  ]));
  owner.program = owner.program || {};

  const cols = [
    { title: '#', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Môn học', render: r => r.name || '(chưa đặt tên)' },
    { title: 'Số tiết/tuần', class: 't-narrow', render: r => {
        const inp = el('input', { type: 'number', value: owner.program[r.id] != null ? owner.program[r.id] : '' });
        inp.addEventListener('input', () => {
          if (inp.value === '') delete owner.program[r.id];
          else owner.program[r.id] = Number(inp.value);
          saveDB();
        });
        return inp;
      } }
  ];
  c.appendChild(buildTable(cols, DB.subjects));
  c.appendChild(el('p', { class: 'hint' },
    'Tổng số tiết của ' + kind + ' nên bằng hoặc nhỏ hơn ' +
    capacityPerClass() + ' (= ' + DB.meta.days + ' ngày × ' + DB.meta.periods + ' tiết).'));
}

/* ---------------- Bước 6: Lớp học ---------------- */
function renderClasses(c) {
  c.appendChild(pageHead('Danh sách lớp học', [
    { label: '+ Thêm lớp', onClick: () => {
        DB.classes.push({ id: uid(), name: '', gradeId: '', program: {} }); saveDB(); render();
      } },
    { label: 'Nhập nhanh nhiều lớp', class: 'btn-ghost', onClick: bulkClasses }
  ]));

  const cap = capacityPerClass();
  const cols = [
    { title: 'STT', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Tên lớp', render: r => bindInput(r, 'name', { placeholder: 'VD: 6A1' }) },
    { title: 'Thuộc khối', render: r => bindSelect(r, 'gradeId', DB.grades, { empty: '-- Chọn khối --' }) },
    { title: 'Tiết đã phân công', class: 't-narrow', render: r => {
        const n = totalPeriodsOfClass(r.id);
        return '<span class="badge ' + (n > cap ? 'bad' : 'ok') + '">' + n + '/' + cap + '</span>';
      } },
    { title: 'Khung CT riêng', class: 't-act',
      render: r => el('button', { class: 'btn btn-sm', onclick: () => openProgram(r, 'lớp') }, 'Khung CT') },
    { title: 'Hành động', class: 't-act', render: r => delButton(DB.classes, r.id, render) }
  ];
  c.appendChild(buildTable(cols, DB.classes));
}

function bulkClasses() {
  const txt = prompt('Dán danh sách lớp, mỗi dòng một lớp (VD: 6A1):');
  if (!txt) return;
  txt.split('\n').map(s => s.trim()).filter(Boolean).forEach(name => {
    DB.classes.push({ id: uid(), name: name, gradeId: '', program: {} });
  });
  saveDB(); render(); toast('Đã thêm lớp');
}

/* Khung chương trình hiệu lực của một lớp: riêng đè lên của khối */
function programOfClass(cls) {
  const g = byId(DB.grades, cls.gradeId);
  const base = (g && g.program) ? g.program : {};
  return Object.assign({}, base, cls.program || {});
}

/* ---------------- Bước 7: Phân công giảng dạy ---------------- */
function renderAssigns(c) {
  c.appendChild(pageHead('Thiết lập phân công giảng dạy', [
    { label: '+ Thêm phân công', onClick: () => {
        DB.assigns.push({ id: uid(), teacherId: '', subjectId: '', classId: '', periods: 1 });
        saveDB(); render();
      } },
    { label: 'Tự điền số tiết theo khung CT', class: 'btn-ghost', onClick: autoFillPeriods }
  ]));

  c.appendChild(el('div', { class: 'hint' },
    'Mỗi dòng = một giáo viên dạy một môn ở một lớp, kèm số tiết/tuần. ' +
    'Nút <b>Tự điền số tiết</b> lấy số tiết từ khung chương trình của lớp.'));

  const cols = [
    { title: '#', class: 't-narrow', render: (r, i) => String(i + 1) },
    { title: 'Giáo viên', render: r => bindSelect(r, 'teacherId', DB.teachers, { empty: '-- Chọn GV --' }) },
    { title: 'Môn',       render: r => bindSelect(r, 'subjectId', DB.subjects, { empty: '-- Chọn môn --' }) },
    { title: 'Lớp',       render: r => bindSelect(r, 'classId', DB.classes,  { empty: '-- Chọn lớp --' }) },
    { title: 'Số tiết/tuần', class: 't-narrow', render: r => bindInput(r, 'periods', { type: 'number' }) },
    { title: 'Hành động', class: 't-act', render: r => delButton(DB.assigns, r.id, render) }
  ];
  c.appendChild(buildTable(cols, DB.assigns));

  c.appendChild(el('h3', {}, 'Tổng hợp theo lớp'));
  const cap = capacityPerClass();
  c.appendChild(buildTable([
    { title: 'Lớp', render: r => r.name },
    { title: 'Đã phân công', class: 't-narrow', render: r => String(totalPeriodsOfClass(r.id)) },
    { title: 'Sức chứa', class: 't-narrow', render: () => String(cap) },
    { title: 'Trạng thái', render: r => {
        const n = totalPeriodsOfClass(r.id);
        if (n > cap) return '<span class="badge bad">Vượt quá sức chứa</span>';
        if (n < cap) return '<span class="badge ok">Còn trống ' + (cap - n) + ' tiết</span>';
        return '<span class="badge ok">Vừa đủ</span>';
      } }
  ], DB.classes));
}

function autoFillPeriods() {
  let n = 0;
  DB.assigns.forEach(a => {
    const cls = byId(DB.classes, a.classId);
    if (!cls || !a.subjectId) return;
    const prog = programOfClass(cls);
    if (prog[a.subjectId] != null) { a.periods = Number(prog[a.subjectId]); n++; }
  });
  saveDB(); render();
  toast('Đã cập nhật ' + n + ' dòng phân công');
}
