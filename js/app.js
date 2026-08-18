/* =========================================================
   app.js — Điều hướng và khởi động ứng dụng
   ========================================================= */

let currentStep = 'cfg';

/* Dựng menu các bước ở cột trái */
function renderNav() {
  const nav = $('#stepNav');
  nav.innerHTML = '';
  let lastGroup = null;

  STEPS.forEach(s => {
    if (s.group && s.group !== lastGroup) {
      lastGroup = s.group;
      nav.appendChild(el('div', { class: 'group-title nav-group' }, s.group));
    }
    const item = el('div', {
      class: 'step-item' + (s.sub ? ' sub' : '') + (currentStep === s.id ? ' active' : ''),
      onclick: () => { currentStep = s.id; render(); }
    }, s.label);
    nav.appendChild(item);
  });
}

/* Vẽ lại toàn bộ màn hình theo bước đang chọn */
function render() {
  renderNav();
  const c = $('#content');
  c.innerHTML = '';
  const map = {
    cfg: renderCfg, subjects: renderSubjects, depts: renderDepts,
    teachers: renderTeachers, busy: renderBusy, grades: renderGrades,
    classes: renderClasses, assigns: renderAssigns
  };
  (map[currentStep] || renderCfg)(c);
}

/* ---------- Gắn sự kiện cho các nút ---------- */
function bindGlobalButtons() {
  $('#btnExport').addEventListener('click', exportJSON);

  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    importJSON(f, err => {
      if (err) toast('File không hợp lệ', true);
      else { toast('Đã nhập dữ liệu'); render(); }
    });
    e.target.value = '';
  });

  $('#btnReset').addEventListener('click', () => {
    if (!confirm('Xóa toàn bộ dữ liệu đang có? Thao tác này không hoàn tác được.')) return;
    resetDB(); render(); toast('Đã xóa toàn bộ dữ liệu');
  });

  $('#btnCheck').addEventListener('click', () => {
    const r = checkData();
    const note = $('#checkNote');
    if (!r.errs.length && !r.warns.length) {
      note.innerHTML = '<span class="badge ok">Dữ liệu hợp lệ</span>';
    } else {
      note.innerHTML =
        (r.errs.length ? '<span class="badge bad">' + r.errs.length + ' lỗi</span><br>' + r.errs.slice(0, 8).join('<br>') : '') +
        (r.warns.length ? '<br><span class="badge ok">' + r.warns.length + ' cảnh báo</span><br>' + r.warns.slice(0, 5).join('<br>') : '');
    }
  });

  $('#btnSolve').addEventListener('click', () => {
    const r = checkData();
    if (r.errs.length) {
      toast('Còn ' + r.errs.length + ' lỗi dữ liệu, hãy bấm Kiểm tra dữ liệu', true);
      $('#btnCheck').click();
      return;
    }
    toast('Đang xếp, vui lòng đợi...');
    setTimeout(() => {
      const t0 = performance.now();
      const res = solveTimetable();
      const sec = ((performance.now() - t0) / 1000).toFixed(1);
      toast(res.message + ' (' + sec + ' giây)', !res.ok);
      renderResult();
    }, 50);
  });

  $('#btnResult').addEventListener('click', renderResult);
}

/* ---------- Khởi động ---------- */
bindGlobalButtons();
render();
