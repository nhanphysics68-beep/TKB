/* =========================================================
   store.js — Toàn bộ dữ liệu của ứng dụng
   Mọi thứ nằm trong một object DB duy nhất, lưu vào localStorage.
   ========================================================= */

const DB_KEY = 'tkb_db_v1';

/* Sinh mã định danh ngẫu nhiên cho mỗi bản ghi */
const uid = () => Math.random().toString(36).slice(2, 9);

/* Dữ liệu mặc định khi mở lần đầu */
function defaultDB() {
  return {
    meta: {
      name: 'Thời khóa biểu mới',
      school: '',
      year: '',
      days: 6,            // số ngày học trong tuần (Thứ 2 -> Thứ 7)
      periods: 5,         // số tiết trong một buổi
      startDay: 2         // ngày đầu tuần hiển thị là "Thứ 2"
    },
    subjects: [],   // {id,name,short,maxConsecutive,maxPerDay,pin}
    depts: [],      // {id,name}                        - tổ chuyên môn
    teachers: [],   // {id,name,short,deptId,busy:[]}   - busy: mảng "day-period"
    grades: [],     // {id,name,program:{subjectId:soTiet}}  - khối
    classes: [],    // {id,name,gradeId,program:{subjectId:soTiet}}
    assigns: [],    // {id,teacherId,subjectId,classId,periods} - phân công giảng dạy
    timetable: {}   // "classId|day|period" -> {subjectId,teacherId}
  };
}

let DB = loadDB();

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return defaultDB();
    return Object.assign(defaultDB(), JSON.parse(raw));
  } catch (e) {
    console.warn('Dữ liệu hỏng, dùng mặc định', e);
    return defaultDB();
  }
}

function saveDB() {
  localStorage.setItem(DB_KEY, JSON.stringify(DB));
}

function resetDB() {
  DB = defaultDB();
  saveDB();
}

/* ---------- Hàm tra cứu nhanh ---------- */
const byId  = (list, id) => list.find(x => x.id === id) || null;
const nameOf = (list, id) => (byId(list, id) || {}).name || '';

function subjectName(id) { return nameOf(DB.subjects, id); }
function teacherName(id) { return nameOf(DB.teachers, id); }
function className(id)   { return nameOf(DB.classes, id); }

/* Tên rút gọn: ưu tiên short, không có thì lấy tên đầy đủ */
function shortOf(list, id) {
  const o = byId(list, id);
  if (!o) return '';
  return o.short && o.short.trim() ? o.short.trim() : o.name;
}

/* Khóa ô trong bảng thời khóa biểu */
const slotKey = (classId, day, period) => `${classId}|${day}|${period}`;

/* Tổng số tiết một lớp phải học theo phân công */
function totalPeriodsOfClass(classId) {
  return DB.assigns
    .filter(a => a.classId === classId)
    .reduce((s, a) => s + (Number(a.periods) || 0), 0);
}

/* Tổng số tiết một giáo viên phải dạy */
function totalPeriodsOfTeacher(teacherId) {
  return DB.assigns
    .filter(a => a.teacherId === teacherId)
    .reduce((s, a) => s + (Number(a.periods) || 0), 0);
}

/* Số ô trống tối đa của một lớp trong tuần */
function capacityPerClass() {
  return DB.meta.days * DB.meta.periods;
}

/* ---------- Xuất / nhập file JSON ---------- */
function exportJSON() {
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (DB.meta.name || 'thoi-khoa-bieu').replace(/\s+/g, '-') + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

function importJSON(file, done) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      DB = Object.assign(defaultDB(), JSON.parse(reader.result));
      saveDB();
      done(null);
    } catch (e) {
      done(e);
    }
  };
  reader.readAsText(file, 'utf-8');
}
