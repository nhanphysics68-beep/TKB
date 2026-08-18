/* =========================================================
   ui.js — Các hàm dựng giao diện dùng chung
   ========================================================= */

const $  = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

/* Tạo thẻ HTML nhanh */
function el(tag, attrs = {}, html = '') {
  const n = document.createElement(tag);
  for (const k in attrs) {
    if (k === 'class') n.className = attrs[k];
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
    else n.setAttribute(k, attrs[k]);
  }
  if (html) n.innerHTML = html;
  return n;
}

/* Thông báo góc màn hình */
let toastTimer = null;
function toast(msg, isErr = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 2600);
}

/* Tên hiển thị của ngày: 0 -> "Thứ 2" */
function dayLabel(d) {
  const n = DB.meta.startDay + d;      // 2,3,4...
  return n <= 7 ? 'Thứ ' + n : 'Chủ nhật';
}

/* Ô nhập liệu gắn thẳng vào một thuộc tính của object */
function bindInput(obj, key, opts = {}) {
  const input = el('input', {
    type: opts.type || 'text',
    value: obj[key] ?? '',
    placeholder: opts.placeholder || ''
  });
  input.addEventListener('input', () => {
    obj[key] = opts.type === 'number'
      ? (input.value === '' ? '' : Number(input.value))
      : input.value;
    saveDB();
    if (opts.onChange) opts.onChange();
  });
  return input;
}

/* Ô chọn (select) gắn thẳng vào thuộc tính */
function bindSelect(obj, key, options, opts = {}) {
  const sel = el('select');
  if (opts.empty) sel.appendChild(el('option', { value: '' }, opts.empty));
  options.forEach(o => {
    const op = el('option', { value: o.id }, o.name);
    if (obj[key] === o.id) op.selected = true;
    sel.appendChild(op);
  });
  sel.addEventListener('change', () => {
    obj[key] = sel.value;
    saveDB();
    if (opts.onChange) opts.onChange();
  });
  return sel;
}

/* Dựng bảng: cols = [{title, width, render(row,index)}] */
function buildTable(cols, rows) {
  const table = el('table');
  const thead = el('thead');
  const trh = el('tr');
  cols.forEach(c => trh.appendChild(el('th', { class: c.class || '' }, c.title)));
  thead.appendChild(trh);
  table.appendChild(thead);

  const tbody = el('tbody');
  rows.forEach((row, i) => {
    const tr = el('tr');
    cols.forEach(c => {
      const td = el('td', { class: c.class || '' });
      const v = c.render(row, i);
      if (v instanceof Node) td.appendChild(v);
      else td.innerHTML = v ?? '';
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  return table;
}

/* Khung tiêu đề cho mỗi trang bước */
function pageHead(title, buttons = []) {
  const head = el('div', { class: 'page-head' });
  head.appendChild(el('h2', { class: 'page-title' }, title));
  const box = el('div', { class: 'topbar-actions' });
  buttons.forEach(b => box.appendChild(
    el('button', { class: 'btn ' + (b.class || 'btn-primary'), onclick: b.onClick }, b.label)
  ));
  head.appendChild(box);
  return head;
}

/* Nút xóa một dòng trong danh sách */
function delButton(list, id, after) {
  return el('button', {
    class: 'btn btn-danger btn-sm',
    onclick: () => {
      const i = list.findIndex(x => x.id === id);
      if (i >= 0) list.splice(i, 1);
      saveDB();
      after();
    }
  }, 'Xóa');
}
