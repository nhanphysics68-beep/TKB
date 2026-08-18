/* =========================================================
   solver.js — Thuật toán xếp thời khóa biểu

   Ý tưởng (min-conflicts / tìm kiếm cục bộ):
   1. Mỗi lớp có days x periods ô. Số tiết của lớp luôn <= số ô.
      Ta rải toàn bộ tiết của lớp vào các ô một cách ngẫu nhiên.
      => Ràng buộc "một lớp không học 2 môn cùng lúc" LUÔN đúng, khỏi cần kiểm tra.
   2. Phần còn lại là các vi phạm: giáo viên trùng tiết, giáo viên bận,
      môn vượt số tiết liên tiếp, môn vượt số tiết trong ngày.
      Ta tính "điểm phạt" cho mỗi vi phạm.
   3. Lặp: chọn một ô đang vi phạm, thử hoán đổi nó với các ô khác TRONG CÙNG LỚP,
      giữ lại hoán đổi làm giảm điểm phạt nhiều nhất. Lặp đến khi phạt = 0.
   4. Nếu bí, khởi tạo lại từ đầu (restart) và thử lần khác.
   ========================================================= */

const W_TEACHER = 100;  // phạt khi giáo viên dạy 2 lớp cùng lúc
const W_BUSY    = 100;  // phạt khi xếp vào tiết giáo viên bận
const W_CONSEC  = 20;   // phạt khi vượt số tiết liên tiếp
const W_PERDAY  = 20;   // phạt khi vượt số tiết tối đa trong ngày
const W_GAP     = 1;    // phạt nhẹ khi lớp có tiết trống xen giữa

function solveTimetable(options) {
  options = options || {};
  const maxRestart = options.restarts || 12;
  const maxIter    = options.iterations || 20000;

  const days = DB.meta.days, periods = DB.meta.periods;
  const classes = DB.classes.filter(c => c.name);
  if (!classes.length) return { ok: false, message: 'Chưa có lớp học nào.' };

  /* --- Bước A: gom danh sách tiết cần xếp cho từng lớp --- */
  const lessonsOf = classes.map(cls => {
    const list = [];
    DB.assigns.filter(a => a.classId === cls.id && a.subjectId).forEach(a => {
      const n = Number(a.periods) || 0;
      for (let i = 0; i < n; i++) list.push({ subjectId: a.subjectId, teacherId: a.teacherId });
    });
    return list;
  });

  for (let i = 0; i < classes.length; i++) {
    if (lessonsOf[i].length > days * periods) {
      return { ok: false, message: 'Lớp ' + classes[i].name + ' có ' + lessonsOf[i].length +
        ' tiết, vượt quá sức chứa ' + (days * periods) + ' tiết/tuần.' };
    }
  }

  /* --- Bảng tra cứu nhanh --- */
  const subjMap = {};
  DB.subjects.forEach(s => {
    subjMap[s.id] = {
      maxConsec: Number(s.maxConsecutive) || 99,
      maxPerDay: s.maxPerDay === '' || s.maxPerDay == null ? 99 : Number(s.maxPerDay),
      pin: parsePin(s.pin, days, periods)
    };
  });
  const busyMap = {};
  DB.teachers.forEach(t => {
    busyMap[t.id] = {};
    (t.busy || []).forEach(k => { busyMap[t.id][k] = true; });
  });

  const nSlot = days * periods;
  const slotIndex = (d, p) => d * periods + p;

  /* --- Trạng thái làm việc --- */
  let grid, locked, tCount, teacherCost, cdCost, totalCost;
  let best = null, bestCost = Infinity;
  let stuckOnPinned = false;   // bế tắc vì vi phạm nằm ở ô ghim cố định

  for (let r = 0; r < maxRestart; r++) {
    init();
    let cost = totalCost;

    for (let it = 0; it < maxIter && cost > 0; it++) {
      const spot = pickConflictSpot();
      if (!spot) { if (cost > 0) stuckOnPinned = true; break; }
      cost += improveAt(spot.ci, spot.d, spot.p);
    }

    if (cost < bestCost) {
      bestCost = cost;
      best = grid.map(g => g.map(row => row.slice()));
      if (bestCost === 0) break;
    }
  }

  /* --- Ghi kết quả vào DB --- */
  DB.timetable = {};
  best.forEach((g, ci) => {
    for (let d = 0; d < days; d++) for (let p = 0; p < periods; p++) {
      const L = g[d][p];
      if (L) DB.timetable[slotKey(classes[ci].id, d, p)] = { subjectId: L.subjectId, teacherId: L.teacherId };
    }
  });
  saveDB();

  let msg;
  if (bestCost === 0) {
    msg = 'Xếp thành công, không còn vi phạm nào.';
  } else if (stuckOnPinned) {
    msg = 'Còn ' + bestCost + ' điểm vi phạm nằm ở các ô GHIM CỐ ĐỊNH nên thuật toán không thể ' +
          'tự sửa. Hãy xem lại cột "Ghim cố định" ở Bước 2 và phân công ở Bước 7 ' +
          '(thường do nhiều lớp bị ghim cùng một ô mà lại chung một giáo viên).';
  } else {
    msg = 'Đã xếp xong nhưng còn ' + bestCost + ' điểm vi phạm. ' +
          'Thử bấm xếp lại vài lần, hoặc nới lỏng ràng buộc ở Bước 2.';
  }

  return { ok: bestCost === 0, cost: bestCost, stuckOnPinned: stuckOnPinned, message: msg };

  /* ================= Các hàm bên trong ================= */

  /* Khởi tạo ngẫu nhiên: ghim môn cố định trước, phần còn lại rải ngẫu nhiên */
  function init() {
    grid = [], locked = [];
    tCount = {}; DB.teachers.forEach(t => { tCount[t.id] = new Array(nSlot).fill(0); });
    teacherCost = 0;

    classes.forEach((cls, ci) => {
      const g = [], lk = [];
      for (let d = 0; d < days; d++) { g.push(new Array(periods).fill(null)); lk.push(new Array(periods).fill(false)); }
      grid.push(g); locked.push(lk);

      const pool = lessonsOf[ci].slice();

      /* Ghim môn cố định (Chào cờ, Sinh hoạt lớp...) */
      for (let i = pool.length - 1; i >= 0; i--) {
        const pin = subjMap[pool[i].subjectId] && subjMap[pool[i].subjectId].pin;
        if (!pin) continue;
        if (g[pin.d][pin.p]) continue;         // ô đã bị ghim bởi môn khác
        g[pin.d][pin.p] = pool[i];
        lk[pin.d][pin.p] = true;
        pool.splice(i, 1);
      }

      /* Rải phần còn lại vào các ô trống */
      const freeSlots = [];
      for (let d = 0; d < days; d++) for (let p = 0; p < periods; p++) if (!g[d][p]) freeSlots.push([d, p]);
      shuffle(freeSlots);
      pool.forEach((L, i) => { const s = freeSlots[i]; g[s[0]][s[1]] = L; });
    });

    /* Tính lại toàn bộ chi phí */
    teacherCost = 0;
    classes.forEach((cls, ci) => {
      for (let d = 0; d < days; d++) for (let p = 0; p < periods; p++) {
        const L = grid[ci][d][p];
        if (L) teacherCost += addTeacher(L, d, p, 1);
      }
    });
    cdCost = classes.map((cls, ci) => {
      const arr = [];
      for (let d = 0; d < days; d++) arr.push(classDayCost(ci, d));
      return arr;
    });
    totalCost = teacherCost + cdCost.reduce((s, a) => s + a.reduce((x, y) => x + y, 0), 0);
  }

  /* Thêm/bớt một tiết khỏi bảng đếm giáo viên, trả về thay đổi chi phí */
  function addTeacher(L, d, p, sign) {
    if (!L || !L.teacherId) return 0;
    const arr = tCount[L.teacherId];
    if (!arr) return 0;
    const s = slotIndex(d, p);
    const before = Math.max(0, arr[s] - 1);
    arr[s] += sign;
    const after = Math.max(0, arr[s] - 1);
    let delta = (after - before) * W_TEACHER;
    if (busyMap[L.teacherId] && busyMap[L.teacherId][d + '-' + p]) delta += sign * W_BUSY;
    return delta;
  }

  /* Chi phí của một lớp trong một ngày: tiết liên tiếp, tiết/ngày, khoảng trống */
  function classDayCost(ci, d) {
    const row = grid[ci][d];
    let cost = 0;
    const perDay = {};
    let run = 1;
    for (let p = 0; p < periods; p++) {
      const L = row[p];
      if (L) perDay[L.subjectId] = (perDay[L.subjectId] || 0) + 1;
      if (p > 0 && L && row[p - 1] && L.subjectId === row[p - 1].subjectId) run++;
      else run = 1;
      if (L) {
        const lim = subjMap[L.subjectId] ? subjMap[L.subjectId].maxConsec : 99;
        if (run > lim) cost += W_CONSEC;
      }
    }
    for (const sid in perDay) {
      const lim = subjMap[sid] ? subjMap[sid].maxPerDay : 99;
      if (perDay[sid] > lim) cost += (perDay[sid] - lim) * W_PERDAY;
    }
    /* Khoảng trống xen giữa buổi học */
    let first = -1, last = -1;
    for (let p = 0; p < periods; p++) if (row[p]) { if (first < 0) first = p; last = p; }
    if (first >= 0) for (let p = first; p <= last; p++) if (!row[p]) cost += W_GAP;
    return cost;
  }

  /* Tìm một ô đang gây vi phạm */
  function pickConflictSpot() {
    const bad = [];
    for (let ci = 0; ci < classes.length; ci++) {
      for (let d = 0; d < days; d++) {
        const dayBad = cdCost[ci][d] > 0;
        for (let p = 0; p < periods; p++) {
          if (locked[ci][d][p]) continue;
          const L = grid[ci][d][p];
          if (!L) { if (dayBad) bad.push({ ci: ci, d: d, p: p }); continue; }
          const s = slotIndex(d, p);
          const clash = L.teacherId && tCount[L.teacherId] && tCount[L.teacherId][s] > 1;
          const busy  = L.teacherId && busyMap[L.teacherId] && busyMap[L.teacherId][d + '-' + p];
          if (clash || busy || dayBad) bad.push({ ci: ci, d: d, p: p });
        }
      }
    }
    if (!bad.length) return null;
    return bad[(Math.random() * bad.length) | 0];
  }

  /* Thử mọi hoán đổi trong cùng lớp, giữ lại cái tốt nhất */
  function improveAt(ci, d, p) {
    let bestDelta = 0, bestTarget = null;
    for (let d2 = 0; d2 < days; d2++) {
      for (let p2 = 0; p2 < periods; p2++) {
        if (d2 === d && p2 === p) continue;
        if (locked[ci][d2][p2]) continue;
        const delta = applySwap(ci, d, p, d2, p2);
        if (delta < bestDelta) { bestDelta = delta; bestTarget = [d2, p2]; }
        applySwap(ci, d, p, d2, p2);   // hoàn tác
      }
    }
    if (bestTarget) return applySwap(ci, d, p, bestTarget[0], bestTarget[1]);

    /* Không có nước đi tốt hơn -> đi ngang ngẫu nhiên để thoát bế tắc */
    const d2 = (Math.random() * days) | 0, p2 = (Math.random() * periods) | 0;
    if ((d2 === d && p2 === p) || locked[ci][d2][p2]) return 0;
    return applySwap(ci, d, p, d2, p2);
  }

  /* Hoán đổi 2 ô trong một lớp, trả về thay đổi chi phí (gọi lần 2 = hoàn tác) */
  function applySwap(ci, dA, pA, dB, pB) {
    const g = grid[ci];
    const A = g[dA][pA], B = g[dB][pB];
    let delta = 0;

    delta += addTeacher(A, dA, pA, -1);
    delta += addTeacher(B, dB, pB, -1);
    g[dA][pA] = B; g[dB][pB] = A;
    delta += addTeacher(B, dA, pA, 1);
    delta += addTeacher(A, dB, pB, 1);

    const oldA = cdCost[ci][dA];
    const newA = classDayCost(ci, dA);
    cdCost[ci][dA] = newA;
    delta += newA - oldA;

    if (dB !== dA) {
      const oldB = cdCost[ci][dB];
      const newB = classDayCost(ci, dB);
      cdCost[ci][dB] = newB;
      delta += newB - oldB;
    }
    return delta;
  }
}

/* "1-1" -> {d:0,p:0}. Trả về null nếu để trống hoặc sai định dạng */
function parsePin(str, days, periods) {
  if (!str) return null;
  const m = String(str).trim().match(/^(\d+)\s*-\s*(\d+)$/);
  if (!m) return null;
  const d = Number(m[1]) - 1, p = Number(m[2]) - 1;
  if (d < 0 || d >= days || p < 0 || p >= periods) return null;
  return { d: d, p: p };
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

/* ---------- Kiểm tra dữ liệu trước khi xếp ---------- */
function checkData() {
  const errs = [], warns = [];
  const cap = capacityPerClass();

  if (!DB.subjects.length) errs.push('Chưa có môn học nào (Bước 2).');
  if (!DB.teachers.length) errs.push('Chưa có giáo viên nào (Bước 4).');
  if (!DB.classes.length)  errs.push('Chưa có lớp học nào (Bước 6).');
  if (!DB.assigns.length)  errs.push('Chưa có phân công giảng dạy nào (Bước 7).');

  DB.subjects.forEach((s, i) => { if (!s.name.trim()) errs.push('Môn dòng ' + (i + 1) + ' chưa có tên.'); });
  DB.teachers.forEach((t, i) => { if (!t.name.trim()) errs.push('Giáo viên dòng ' + (i + 1) + ' chưa có tên.'); });
  DB.classes.forEach((c, i)  => { if (!c.name.trim()) errs.push('Lớp dòng ' + (i + 1) + ' chưa có tên.'); });

  DB.assigns.forEach((a, i) => {
    const n = i + 1;
    if (!a.teacherId) errs.push('Phân công dòng ' + n + ' chưa chọn giáo viên.');
    if (!a.subjectId) errs.push('Phân công dòng ' + n + ' chưa chọn môn.');
    if (!a.classId)   errs.push('Phân công dòng ' + n + ' chưa chọn lớp.');
    if (!(Number(a.periods) > 0)) errs.push('Phân công dòng ' + n + ' chưa có số tiết.');
  });

  DB.classes.forEach(c => {
    const n = totalPeriodsOfClass(c.id);
    if (n > cap) errs.push('Lớp ' + c.name + ': ' + n + ' tiết vượt sức chứa ' + cap + '.');
    else if (n === 0) warns.push('Lớp ' + c.name + ' chưa được phân công tiết nào.');
    else if (n < cap) warns.push('Lớp ' + c.name + ' còn trống ' + (cap - n) + ' tiết.');
  });

  DB.teachers.forEach(t => {
    const n = totalPeriodsOfTeacher(t.id);
    const free = capacityPerClass() - (t.busy || []).length;
    if (n > free) errs.push('Giáo viên ' + t.name + ' phải dạy ' + n + ' tiết nhưng chỉ rảnh ' + free + ' tiết.');
  });

  /* Môn ghim cố định: mọi lớp dồn vào cùng một ô, nên mỗi lớp phải một giáo viên khác nhau */
  const pinUse = {};
  DB.subjects.forEach(s => {
    const pin = parsePin(s.pin, DB.meta.days, DB.meta.periods);
    if (!pin) return;
    DB.assigns.forEach(a => {
      if (a.subjectId !== s.id || !a.teacherId || !a.classId) return;
      const k = pin.d + '-' + pin.p + '|' + a.teacherId;
      (pinUse[k] = pinUse[k] || []).push({ subject: s.name, teacher: a.teacherId, cls: className(a.classId) });
    });
  });
  for (const k in pinUse) {
    const g = pinUse[k];
    if (g.length > 1) {
      errs.push('Môn "' + g[0].subject + '" ghim cố định nên tất cả các lớp học cùng lúc, ' +
        'nhưng giáo viên ' + teacherName(g[0].teacher) + ' lại được phân công ' + g.length +
        ' lớp (' + g.map(x => x.cls).join(', ') + '). ' +
        'Hãy để mỗi lớp một giáo viên riêng (thường là GVCN), hoặc bỏ ghim cố định.');
    }
  }

  return { errs: errs, warns: warns };
}
