function authorizeDriveAccess() {
  DriveApp.getRootFolder();
  console.log('ได้รับอนุญาตสำเร็จ');
}

// =========================================================
// 🚨 THP Sales Team Reg.10 Unified Backend Script (Code.gs)
// รวมโค้ดหลังบ้านทั้งหมดฝั่งเซิร์ฟเวอร์เพื่อให้ประมวลผลได้รวดเร็วขึ้น
// =========================================================


// ==========================================
// 📦 SECTION: Code_Main.js
// ==========================================

// ==========================================
// 🚨 ไฟล์หลัก: ตั้งค่า Global และจุดเริ่มต้นระบบ (Code_Main.gs)
// ==========================================

// ตัวแปร Global สำหรับอ้างอิง ID ของ Sheet และ Folder ต่างๆ
var SPREADSHEET_ID = '1uo2vKwNI--USPCLg_jZNmWWxbcV8aHheem4ZAfobIg4'; // ฐานข้อมูลการเข้าพบลูกค้า
var FOLDER_ID = '1WCLeKoEtHjVseS0f0hp1zF5MPQxzFNMc'; // โฟลเดอร์เก็บรูปภาพ
var TARGET_SS_ID = '1rg-HOLCgxgoKOqGx3GxmtUmDc0joNRGUYs7Skc4zxzM'; // ฐานข้อมูลกำหนดเป้าหมาย
var SERVICES_SS_ID = '1q-Jx-irTuftdAKHIWn6I8v4Sun0Wuzv0oSR-MMaTdXw'; // ฐานข้อมูลบริการที่แนะนำ
var PK_SS_ID = '1Kih3OdhLlAbVTc9i7ooZW6g5KFCCk0ur4l3uDfVq6P4'; // ฐานข้อมูลลูกค้า ปก.
var BIGLOT_SS_ID = '1_bVjdCFybI6BczhO9lmRw1O49mj-Y40O0n0rokgA5jY'; // ฐานข้อมูล สั่งสินค้า BigLot

var EXCLUDED_ZIPCODES = ["00066", "00074", "00086", "00129", "00166", "00167", "00181", "00246", "00308", "00320", "00342", "00343", "00361", "00427", "08027", "08057", "09096", "09126", "09237"];

/**
 * จุดเริ่มต้นของ Web App และ API
 */
function doGet(e) {
  // ตรวจสอบว่าเป็นการเรียกผ่าน API หรือไม่ (เช่น ดึงข้อมูล User)
  if (e && e.parameter && e.parameter.api === 'getUser') {
    if (typeof handleApiRequest === 'function') {
      return handleApiRequest(e.parameter); // เรียกใช้จากไฟล์ Code_Auth.gs
    } else {
      return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'API module not loaded' })).setMimeType(ContentService.MimeType.JSON);
    }
  }

  // ถ้าเป็นการเรียกผ่านเบราว์เซอร์ปกติ ให้แสดงหน้า Web App
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('THP Sales Team Reg.10')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * ฟังก์ชันสำหรับนำเข้าไฟล์ HTML ย่อย (Include)
 * 💡 [แก้ไขแล้ว] ใช้ createTemplateFromFile().evaluate() เพื่อให้รองรับไฟล์ย่อยซ้อนไฟล์ย่อย
 */
function include(filename) {
  try {
    return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    console.error("Include Error: ไม่พบไฟล์ HTML ชื่อ '" + filename + "' ในระบบ");
    return "<!-- Missing HTML File: " + filename + " -->";
  }
}

/**
 * ฟังก์ชันอัปโหลดรูปภาพขึ้น Google Drive
 */
function uploadImageToDrive(fileData, fileName, userInfo) {
  try {
    var folder = DriveApp.getFolderById(FOLDER_ID);
    if (!fileData || fileData.indexOf(',') === -1) return "Error: Invalid Data";

    var contentType = fileData.substring(5, fileData.indexOf(';'));
    var base64Data = fileData.split(',')[1];
    var blob = Utilities.newBlob(Utilities.base64Decode(base64Data), contentType, fileName);
    var file = folder.createFile(blob);

    try {
      // กำหนดสิทธิ์ให้ทุกคนที่มีลิงก์สามารถดูรูปได้
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      console.log("ข้ามการแชร์ Public (อาจติด Policy องค์กร): " + shareErr);
    }

    return file.getUrl();
  } catch (err) {
    var errMsg = err ? err.toString() : "";
    if (errMsg.indexOf("DriveApp") === -1 && errMsg.indexOf("ไม่ได้รับอนุญาตให้เข้าถึง") === -1) {
      var contextMsg = "พบปัญหาอัปโหลดรูปจากผู้ใช้: " + (userInfo || "ไม่ระบุ");
      if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(err, contextMsg);
    }

    console.error("Upload Image Error: " + err.message);
    return "Error Uploading";
  }
}

/**
 * 💡 ฟังก์ชันสำหรับใช้ "เรียกใช้ (Run)" เพื่อกดยืนยันสิทธิ์ (Authorization) 
 */
function setupDrivePermissions() {
  try {
    var folder = DriveApp.getFolderById(FOLDER_ID);
    var ssServices = SpreadsheetApp.openById(SERVICES_SS_ID);
    Logger.log("เข้าถึงโฟลเดอร์และชีตสำเร็จ! สิทธิ์การเข้าถึงสมบูรณ์แล้ว");
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    Logger.log("เกิดข้อผิดพลาด: " + e.message);
  }
}

// ==========================================
// 📦 SECTION: Code_Auth.js
// ==========================================

// ==========================================
// การตรวจสอบสิทธิ์ (Authentication & API)
// ==========================================

/**
 * ฟังก์ชัน 1: ตรวจสอบ Login จากหน้าเว็บ
 */
function checkLogin_(formObject) {
  try {
    // SPREADSHEET_ID ถูกประกาศไว้ใน Code_Main.gs สามารถเรียกใช้ได้เลย
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('user');

    if (!sheet) {
      return { status: 'error', message: 'ไม่พบฐานข้อมูลผู้ใช้งาน' };
    }

    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == formObject.username && data[i][1] == formObject.password) {
        // สถานะ "Inactive" = admin ระงับการใช้งาน (หน้าจัดการผู้ใช้ 2026-12-08)
        if (String(data[i][3] || '').trim().toLowerCase() === 'inactive') return { status: 'error', message: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' };
        // บันทึกเวลาเข้าสู่ระบบล่าสุด (คอลัมน์ E และ F)
        sheet.getRange(i + 1, 5).setValue(new Date());
        sheet.getRange(i + 1, 6).setValue("Logged In");

        var info = {
          status: 'success',
          user: data[i][0],
          name: data[i][2],
          zipcode: data[i][0],
          team: data[i][6] ? data[i][6] : "",
          role: String(data[i][3] || '').trim().toLowerCase() // Status → สิทธิ์ (dataentry ฯลฯ) เก็บในเซสชัน หลังบ้านใช้ตรวจสิทธิ์
        };
        info.token = createSession_(info);
        return info;
      }
    }
    return { status: 'error', message: 'User หรือ Password ไม่ถูกต้อง' };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'เกิดข้อผิดพลาด: ' + e.message };
  }
}

/**
 * ฟังก์ชัน 2: จัดการคำขอ API เพื่อดึงข้อมูล User (เรียกใช้ผ่าน doGet ใน Code_Main)
 */
function handleApiRequest(params) {
  var username = params.username;




  if (!username) {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: 'กรุณาระบุพารามิเตอร์ username'
    })).setMimeType(ContentService.MimeType.JSON);
  }

  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('user');

    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        message: 'ไม่พบฐานข้อมูลผู้ใช้งาน'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(username).trim()) {
        var result = {
          status: 'success',
          user: data[i][0],
          name: data[i][2],
          zipcode: data[i][0],
          team: data[i][6] ? data[i][6] : ""
        };

        return ContentService.createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }

    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: 'ไม่พบผู้ใช้งานนี้ในระบบ'
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: 'เกิดข้อผิดพลาดเซิร์ฟเวอร์: ' + e.message
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ==========================================
// 👥 จัดการผู้ใช้ (ผู้ใช้ขอ 2026-12-08) — admin เท่านั้น (ผู้ใช้จาก session)
// ชีต 'user': A User | B Password | C Name | D Status | E TimeStamp | F StatusLogin | G Team
// ไม่ส่งรหัสผ่านกลับไปหน้าเว็บ · เปลี่ยนรหัสผ่าน = ส่งค่าใหม่เท่านั้น (ว่าง = คงเดิม)
// ลบ/ระงับ/แก้ไขผู้ใช้อื่น → เพิกถอน session ของผู้ใช้นั้น (ต้องล็อกอินใหม่)
// ==========================================
var USER_STATUSES = ['Staff', 'Admin', 'prepost', 'viewer', 'dataentry', 'Inactive']; // dataentry = คีย์ข้อมูลลูกค้า: ใช้ได้เฉพาะเมนูเพิ่มข้อมูลลูกค้า (ผู้ใช้ขอ 2026-12-11)
function userMgmtSheet_() {
  var sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('user');
  if (!sh) throw new Error('ไม่พบชีต user');
  return sh;
}
function userMgmtRows_(sh) {
  var last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, 7).getValues();
}
function userMgmtFind_(rows, user) {
  var k = String(user || '').trim().toLowerCase();
  for (var i = 0; i < rows.length; i++) if (String(rows[i][0]).trim().toLowerCase() === k) return i;
  return -1;
}
function userMgmtStatus_(s) {
  var v = String(s || '').trim();
  for (var i = 0; i < USER_STATUSES.length; i++) if (USER_STATUSES[i].toLowerCase() === v.toLowerCase()) return USER_STATUSES[i];
  return '';
}
function userMgmtText_(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
function userMgmtList_(sh) {
  var tz = 'Asia/Bangkok', teams = {};
  var list = userMgmtRows_(sh).map(function (r, i) {
    var t = userMgmtText_(r[6], 60); if (t) teams[t] = 1;
    var ts = r[4] instanceof Date ? Utilities.formatDate(r[4], tz, 'dd/MM/yyyy HH:mm') : userMgmtText_(r[4], 30);
    return { row: i + 2, user: String(r[0]).trim(), name: userMgmtText_(r[2], 120), status: userMgmtText_(r[3], 20), lastLogin: ts, loginStatus: userMgmtText_(r[5], 30), team: t, hasPw: String(r[1]) !== '' };
  }).filter(function (u) { return u.user; });
  return { status: 'success', users: list, teams: Object.keys(teams).sort(), statuses: USER_STATUSES };
}
function listUsers_(actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    return userMgmtList_(userMgmtSheet_());
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'listUsers_');
    return { status: 'error', message: e.toString() };
  }
}
// payload = { mode: 'add'|'edit', user, name, status, team, password }
function saveUser_(payload, actor) {
  var lock = LockService.getScriptLock();
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    payload = payload || {};
    var add = payload.mode === 'add';
    var user = String(payload.user || '').trim();
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(user)) return { status: 'error', message: 'User ต้องเป็นตัวอักษรอังกฤษ/ตัวเลข 3–30 ตัว (เช่น รหัสไปรษณีย์ 5 หลัก)' };
    var name = userMgmtText_(payload.name, 120), team = userMgmtText_(payload.team, 60), status = userMgmtStatus_(payload.status);
    if (!name) return { status: 'error', message: 'กรุณากรอก Name' };
    if (!status) return { status: 'error', message: 'Status ไม่ถูกต้อง' };
    var pw = String(payload.password == null ? '' : payload.password);
    if (pw && (pw.length < 4 || pw.length > 50 || /^\s|\s$/.test(pw))) return { status: 'error', message: 'Password ต้องยาว 4–50 ตัว และไม่ขึ้นต้น/ลงท้ายด้วยช่องว่าง' };
    if (add && !pw) return { status: 'error', message: 'กรุณากำหนด Password ของผู้ใช้ใหม่' };
    var self = user.toLowerCase() === String(actor.user).trim().toLowerCase();
    if (self && status === 'Inactive') return { status: 'error', message: 'ระงับบัญชีของตัวเองไม่ได้' };
    lock.waitLock(20000);
    var sh = userMgmtSheet_(), rows = userMgmtRows_(sh), idx = userMgmtFind_(rows, user);
    if (add) {
      if (idx >= 0) return { status: 'error', message: 'มี User "' + user + '" อยู่แล้ว' };
      var r = sh.getLastRow() + 1;
      sh.getRange(r, 1, 1, 2).setNumberFormat('@').setValues([[user, pw]]);
      sh.getRange(r, 3, 1, 2).setValues([[name, status]]);
      sh.getRange(r, 7).setValue(team);
    } else {
      if (idx < 0) return { status: 'error', message: 'ไม่พบ User "' + user + '" (อาจถูกลบไปแล้ว) — กรุณาโหลดรายชื่อใหม่' };
      var row = idx + 2, cur = rows[idx];
      sh.getRange(row, 3, 1, 2).setValues([[name, status]]);
      sh.getRange(row, 7).setValue(team);
      if (pw) sh.getRange(row, 2).setNumberFormat('@').setValue(pw);
      var changed = pw || String(cur[3]).trim() !== status || String(cur[6]).trim() !== team || String(cur[2]).trim() !== name;
      if (changed && !self) revokeUserSessions_(user);
    }
    SpreadsheetApp.flush();
    var out = userMgmtList_(sh); out.saved = user; return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveUser_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// payload = { user } — ลบแถว (ลบตัวเองหรือบัญชี admin ไม่ได้)
function deleteUser_(payload, actor) {
  var lock = LockService.getScriptLock();
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var user = String((payload || {}).user || '').trim();
    if (!user) return { status: 'error', message: 'ไม่ทราบผู้ใช้ที่จะลบ' };
    if (user.toLowerCase() === 'admin' || user.toLowerCase() === String(actor.user).trim().toLowerCase()) return { status: 'error', message: 'ลบบัญชี admin หรือบัญชีของตัวเองไม่ได้' };
    lock.waitLock(20000);
    var sh = userMgmtSheet_(), idx = userMgmtFind_(userMgmtRows_(sh), user);
    if (idx < 0) return { status: 'error', message: 'ไม่พบ User "' + user + '" (อาจถูกลบไปแล้ว)' };
    sh.deleteRow(idx + 2);
    revokeUserSessions_(user);
    SpreadsheetApp.flush();
    var out = userMgmtList_(sh); out.deleted = user; return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'deleteUser_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// payload = { users: [...], status?, team? } — ปรับ Status/Team หลายคนพร้อมกัน (ค่าว่าง = ไม่เปลี่ยน)
function bulkUpdateUsers_(payload, actor) {
  var lock = LockService.getScriptLock();
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    payload = payload || {};
    var users = (Array.isArray(payload.users) ? payload.users : []).map(function (u) { return String(u || '').trim(); }).filter(Boolean).slice(0, 500);
    var status = payload.status ? userMgmtStatus_(payload.status) : '', team = payload.team != null && payload.team !== '' ? userMgmtText_(payload.team, 60) : null;
    if (!users.length) return { status: 'error', message: 'ยังไม่ได้เลือกผู้ใช้' };
    if (payload.status && !status) return { status: 'error', message: 'Status ไม่ถูกต้อง' };
    if (!status && team === null) return { status: 'error', message: 'เลือก Status หรือ Team ที่จะปรับ' };
    var me = String(actor.user).trim().toLowerCase();
    if (status === 'Inactive' && users.some(function (u) { return u.toLowerCase() === me; })) return { status: 'error', message: 'ระงับบัญชีของตัวเองไม่ได้' };
    lock.waitLock(20000);
    var sh = userMgmtSheet_(), rows = userMgmtRows_(sh), n = 0, miss = [];
    users.forEach(function (u) {
      var idx = userMgmtFind_(rows, u); if (idx < 0) { miss.push(u); return; }
      if (status) sh.getRange(idx + 2, 4).setValue(status);
      if (team !== null) sh.getRange(idx + 2, 7).setValue(team);
      if (u.toLowerCase() !== me) revokeUserSessions_(u);
      n++;
    });
    SpreadsheetApp.flush();
    var out = userMgmtList_(sh); out.updated = n; out.missing = miss; return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'bulkUpdateUsers_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}

// ==========================================
// 📊 Dashboard หน้าตั้งค่าระบบ (ผู้ใช้ขอ 2026-12-08) — admin เท่านั้น
// รวมตัวเลขการใช้งาน/สุขภาพระบบ ไม่มีรหัสผ่าน ไม่มีข้อมูลลูกค้า (เฉพาะรหัส/ชื่อที่ทำการ + ตัวเลขรวม)
// แคช 5 นาที (payload.force = โหลดใหม่)
// ==========================================
var ADM_DASH_CACHE_KEY = 'adm_dash_v1';
var ADM_CONTRACT_DEADLINE = '2026-12-20T23:59:59+07:00'; // กำหนดส่งสัญญาปี 2570 ตามประกาศ (20 ธ.ค. 2569)
function getAdminDashboard_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    payload = payload || {};
    var cache = CacheService.getScriptCache();
    if (!payload.force) { var c = cache.get(ADM_DASH_CACHE_KEY); if (c) { try { var o0 = JSON.parse(c); o0.cached = true; return o0; } catch (eC) { } } }
    var out = admDashBuild_();
    try { cache.put(ADM_DASH_CACHE_KEY, JSON.stringify(out), 300); } catch (eP) { }
    return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getAdminDashboard_');
    return { status: 'error', message: e.toString() };
  }
}
function admDashBuild_() {
  var tz = 'Asia/Bangkok', now = new Date(), nowMs = now.getTime(), DAY = 86400000;
  var todayKey = Utilities.formatDate(now, tz, 'yyyyMMdd');
  var fmt = function (d) { return Utilities.formatDate(d, tz, 'dd/MM/yyyy HH:mm'); };
  var out = { status: 'success', at: nowMs, atText: fmt(now), kpi: {}, teams: [], stale: [], staleTotal: 0, recent: [], health: [], errors: [] };
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  // --- ผู้ใช้ (ชีต user: A User | C Name | D Status | E TimeStamp | G Team — ไม่อ่าน/ไม่ส่งรหัสผ่าน) ---
  var sh = ss.getSheetByName('user'), last = sh ? sh.getLastRow() : 0, users = [];
  if (last >= 2) {
    var A = sh.getRange(2, 1, last - 1, 1).getValues(), CE = sh.getRange(2, 3, last - 1, 3).getValues(), G = sh.getRange(2, 7, last - 1, 1).getValues();
    for (var i = 0; i < A.length; i++) {
      var u = String(A[i][0] || '').trim(); if (!u) continue;
      var st = String(CE[i][1] || '').trim(), ts = CE[i][2];
      if (!(ts instanceof Date) && ts) { var p = new Date(ts); ts = isNaN(p.getTime()) ? null : p; }
      if (!(ts instanceof Date)) ts = null;
      users.push({ user: u, name: userMgmtText_(CE[i][0], 80), status: st, team: userMgmtText_(G[i][0], 60) || '(ไม่ระบุทีม)', ts: ts });
    }
  }
  var act = users.filter(function (u) { return u.status.toLowerCase() !== 'inactive'; });
  var zipTeam = {}, teams = {};
  var teamOf = function (t) { return teams[t] || (teams[t] = { team: t, users: 0, act7: 0, visits: 0, cN: 0, cD: 0 }); };
  var today = 0, d7 = 0;
  act.forEach(function (u) {
    if (/^\d{5}$/.test(u.user)) zipTeam[u.user] = u.team;
    var t = teamOf(u.team); t.users++;
    if (u.ts) {
      var age = nowMs - u.ts.getTime();
      if (Utilities.formatDate(u.ts, tz, 'yyyyMMdd') === todayKey) today++;
      if (age < 7 * DAY) { d7++; t.act7++; }
    }
  });
  out.kpi.users = act.length; out.kpi.inactive = users.length - act.length;
  out.kpi.loginToday = today; out.kpi.login7 = d7;
  // ที่ต้องติดตาม: ไม่เข้าระบบเกิน 14 วัน หรือไม่เคยเข้า (ไม่นับ admin)
  var stale = act.filter(function (u) { return u.user.toLowerCase() !== 'admin' && (!u.ts || nowMs - u.ts.getTime() >= 14 * DAY); })
    .map(function (u) { return { user: u.user, name: u.name, team: u.team, days: u.ts ? Math.floor((nowMs - u.ts.getTime()) / DAY) : null }; })
    .sort(function (a, b) { return (b.days == null ? 1e9 : b.days) - (a.days == null ? 1e9 : a.days); });
  out.staleTotal = stale.length; out.stale = stale.slice(0, 40);
  out.recent = act.filter(function (u) { return u.ts; }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 10)
    .map(function (u) { return { user: u.user, name: u.name, team: u.team, at: fmt(u.ts), min: Math.max(0, Math.round((nowMs - u.ts.getTime()) / 60000)) }; });

  // --- การเข้าพบ: เดือนนี้ เทียบช่วงวันเดียวกันของเดือนก่อน (อ่านแค่คอลัมน์ A วันที่ + F รหัสที่ทำการ) ---
  try {
    var vs = ss.getSheetByName('ข้อมูลการเข้าพบ'), vl = vs ? vs.getLastRow() : 0, mNow = 0, mPrev = 0;
    var y = Number(Utilities.formatDate(now, tz, 'yyyy')), m = Number(Utilities.formatDate(now, tz, 'MM')), dd = Number(Utilities.formatDate(now, tz, 'dd'));
    var mStart = new Date(Utilities.formatString('%04d-%02d-01T00:00:00+07:00', y, m)).getTime();
    var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
    var pStart = new Date(Utilities.formatString('%04d-%02d-01T00:00:00+07:00', py, pm)).getTime();
    var pEnd = pStart + (nowMs - mStart); // ช่วงวันเดียวกันของเดือนก่อน
    if (vl >= 2) {
      var VA = vs.getRange(2, 1, vl - 1, 1).getValues(), VF = vs.getRange(2, 6, vl - 1, 1).getValues();
      for (var j = 0; j < VA.length; j++) {
        var d = VA[j][0]; if (!(d instanceof Date)) continue;
        var t0 = d.getTime();
        if (t0 >= mStart && t0 <= nowMs) {
          mNow++;
          var z = String(VF[j][0] || '').replace(/^'/, '').trim();
          var tm = zipTeam[z]; if (tm) teamOf(tm).visits++;
        } else if (t0 >= pStart && t0 < pEnd) mPrev++;
      }
    }
    out.kpi.visits = mNow; out.kpi.visitsPrev = mPrev; out.kpi.visitDay = dd;
  } catch (eV) { out.errors.push('การเข้าพบ: ' + eV.message); }

  // --- สัญญาปี 2570 (ตัวเลขรวม + รายที่ทำการ จากค่าสรุปที่บันทึกไว้; เก่าเกิน 60 นาที/ไม่มีรายที่ทำการ → คำนวณใหม่) ---
  try {
    var props = PropertiesService.getScriptProperties(), sum = null;
    try { sum = JSON.parse(props.getProperty(CONTRACT_PROMO_SUM_KEY) || 'null'); } catch (eS) { }
    if (!sum || !sum.z || !(nowMs - sum.at < 60 * 60 * 1000)) {
      var r = listContractFiles_({ user: 'admin', name: 'admin dashboard' });
      if (r && r.status === 'success') { try { sum = JSON.parse(props.getProperty(CONTRACT_PROMO_SUM_KEY) || 'null'); } catch (eS2) { } }
    }
    if (sum) {
      out.kpi.contract = { n: sum.n, d: sum.d, s: sum.s, nr: sum.nr, at: fmt(new Date(sum.at)) };
      Object.keys(sum.z || {}).forEach(function (zp) { var tm = zipTeam[zp]; if (!tm) return; var t = teamOf(tm); t.cN += sum.z[zp][0]; t.cD += sum.z[zp][1]; });
    }
    out.kpi.deadline = ADM_CONTRACT_DEADLINE;
    out.kpi.daysLeft = Math.ceil((new Date(ADM_CONTRACT_DEADLINE).getTime() - nowMs) / DAY);
  } catch (eK) { out.errors.push('สัญญา: ' + eK.message); }

  out.teams = Object.keys(teams).map(function (k) { return teams[k]; })
    .sort(function (a, b) { return a.team.localeCompare(b.team, 'th', { numeric: true }); });

  // --- สุขภาพระบบ/ความสดของข้อมูล — แต่ละข้อแยก try ---
  var H = function (key, label, state, value, note) { out.health.push({ key: key, label: label, state: state, value: value, note: note || '' }); };
  var ago = function (ms) { var dy = Math.floor((nowMs - ms) / DAY); return dy <= 0 ? 'วันนี้' : dy + ' วันที่แล้ว'; };
  try {
    var pr = PropertiesService.getScriptProperties();
    var imp = [['revenue', 'นำเข้ารายได้ (Tableau)'], ['logistics', 'นำเข้าข้อมูลขนส่ง']];
    imp.forEach(function (k) {
      var v = Number(pr.getProperty('ADM_LAST_IMPORT_' + k[0]) || 0);
      if (!v) H('imp_' + k[0], k[1], 'unknown', 'ยังไม่มีบันทึก', 'เริ่มบันทึกตั้งแต่การนำเข้าครั้งถัดไป');
      else { var age2 = (nowMs - v) / DAY; H('imp_' + k[0], k[1], age2 > 35 ? 'crit' : age2 > 10 ? 'warn' : 'ok', fmt(new Date(v)), ago(v)); }
    });
    var dp = {}; try { dp = JSON.parse(pr.getProperty(DPOST_DONE_KEY) || '{}') || {}; } catch (eD) { }
    var lastDp = '', dpErr = 0;
    Object.keys(dp).forEach(function (k) { var s = String(dp[k] || ''); if (/^error/i.test(s)) dpErr++; else if (s > lastDp) lastDp = s; });
    if (lastDp) {
      var dpMs = new Date(lastDp.replace(' ', 'T') + ':00+07:00').getTime();
      var ag = isNaN(dpMs) ? 0 : (nowMs - dpMs) / DAY;
      H('dpost', 'นำเข้า D-POST', dpErr ? 'warn' : ag > 10 ? 'warn' : 'ok', isNaN(dpMs) ? lastDp : fmt(new Date(dpMs)),(dpErr ? 'ผิดพลาด ' + dpErr + ' ไฟล์ · ' : '') + (isNaN(dpMs) ? '' : ago(dpMs)));
    } else H('dpost', 'นำเข้า D-POST', 'unknown', 'ยังไม่มีบันทึก');
  } catch (eI) { out.errors.push('นำเข้า: ' + eI.message); }
  try {
    var a1 = getLastUpdateDateA1A14_();
    if (a1 && a1.status === 'success') { var am = new Date(a1.data).getTime(), ag1 = (nowMs - am) / DAY; H('a1a14', 'อัปเดตลูกค้า A1–A14', ag1 > 3 ? 'crit' : ag1 > 1.5 ? 'warn' : 'ok', fmt(new Date(am)), ago(am)); }
    else H('a1a14', 'อัปเดตลูกค้า A1–A14', 'warn', 'ไม่พบวันที่');
  } catch (eA) { out.errors.push('A1-A14: ' + eA.message); }
  try {
    var tg = checkDailyTriggerA1A14_();
    H('trigger', 'งานอัตโนมัติรายวัน A1–A14', tg.status === 'active' ? 'ok' : 'crit', tg.status === 'active' ? 'ทำงานอยู่' : 'ปิดอยู่', tg.status === 'active' ? 'ทุกวัน 01:00 น.' : 'เปิดได้ที่ งานอัตโนมัติ');
  } catch (eT) { out.errors.push('Trigger: ' + eT.message); }
  try {
    var lq = checkLineQuotaStatus_();
    if (lq && lq.status === 'success') {
      var used = lq.totalUsed || 0, lim = lq.totalLimit || 0, pct = lim ? used / lim : 0;
      H('line', 'โควตา LINE เดือนนี้', lq.allFull ? 'crit' : pct >= 0.8 ? 'warn' : 'ok', used.toLocaleString() + ' / ' + lim.toLocaleString(), 'เหลือ ' + (lq.totalRemaining || 0).toLocaleString() + ' ข้อความ');
      out.health[out.health.length - 1].meter = { used: used, limit: lim };
    } else H('line', 'โควตา LINE เดือนนี้', 'warn', 'ตรวจไม่ได้');
  } catch (eL) { out.errors.push('LINE: ' + eL.message); }
  try {
    var ai = getAiUsageStats_(), cm = ai && ai.currentMonth;
    if (cm) H('ai', 'การใช้ AI เดือนนี้', 'ok', (cm.total || 0).toLocaleString() + ' ครั้ง', 'API ' + (cm.apiCalls || 0).toLocaleString() + ' · แคช ' + (cm.cacheHits || 0).toLocaleString());
  } catch (eAi) { out.errors.push('AI: ' + eAi.message); }
  out.kpi.healthOk = out.health.filter(function (h) { return h.state === 'ok'; }).length;
  out.kpi.healthTotal = out.health.length;
  return out;
}

// ==========================================
// 📦 SECTION: Code_Visit.js
// ==========================================

// (หมายเหตุ: ฟังก์ชัน sendBugReportToLine_ แบบ Messaging API อยู่ใน SECTION: LINE OA)

// ==========================================
// การจัดการข้อมูลการเข้าพบลูกค้า (Visit Data)
// ==========================================

/**
 * ฟังก์ชัน: บันทึกข้อมูลการเข้าพบใหม่
 */
function saveData_(data, actor) {
  try {
    var phone = data.entrepreneurPhone ? data.entrepreneurPhone.toString().trim() : "";
    if (!/^0\d{8,9}$/.test(phone)) {
      return { status: 'error', message: 'เบอร์โทรศัพท์ไม่ถูกต้อง' };
    }

    var imageUrl = "";
    if (data.fileData && data.fileName) {
      // เรียกใช้จาก Code_Settings.gs
      var userInfo = (data.salesName || "") + " (" + (data.officeName || "") + ")";
      imageUrl = uploadImageToDrive(data.fileData, data.fileName, userInfo);
    }

    var offerResult = data.offerResult || "";
    var recommendedService = data.recommendedService || "";
    var lostReason = data.lostReason || "";

    // SPREADSHEET_ID ประกาศไว้ใน Code_Main.gs
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('ข้อมูลการเข้าพบ');

    var newRow = [
      new Date(), data.subject, data.customerGroup, data.officeRegion, data.officeName, "'" + data.zipCode,
      data.salesName, data.entrepreneurName, "'" + phone, data.productType, data.salesChannel,
      data.shippingVolume, data.currentCarrier, data.needs, data.problems, data.suggestions,
      data.postFamilyStatus, data.postFamilyID, imageUrl, offerResult, recommendedService, lostReason
    ];
    // แผนเข้าพบอีกครั้ง (2026-12-15): W เดือนที่วางแผน (ข้อความ YYYY-MM), X ผู้บันทึก (login จาก session), Y ปิดแจ้งเตือน
    var rvMonth = revisitMonthOf_(data);
    if (rvMonth) {
      ensureRevisitHeaders_(sheet);
      var rvUser = String((actor && actor.user) || '').trim();
      newRow.push("'" + rvMonth, rvUser ? "'" + rvUser : '', '');
    }

    sheet.appendRow(newRow);
    // แผนเข้าพบของลูกค้ารายนี้ → เข้าพบแล้ว (ผิดพลาดไม่กระทบการบันทึก)
    try { vpLinkVisit_(data, actor, newRow[0]); } catch (eVp) { if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(eVp, 'vpLinkVisit_'); }
    // ข้อ 10 ปัญหาที่พบ → สร้างเรื่องติดตาม (ผิดพลาดไม่กระทบการบันทึก)
    try { issueFromVisit_(data, actor); } catch (eIs) { if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(eIs, 'issueFromVisit_'); }

    // อัปเดตไปยังชีตลูกค้า ปก. อัตโนมัติ (ฟังก์ชันจะอยู่ใน Code_PK.gs)
    if (typeof updatePKSheet === 'function') {
      updatePKSheet(data.entrepreneurName, data.customerGroup, lostReason);
    }

    return { status: 'success' };
  } catch (e) {
    var errMsg = e ? e.toString() : "";
    
    // แจ้งชื่อ user เข้าไปใน LINE Notify
    var loggedInUser = data.salesName || "ไม่ทราบชื่อ";
    var officeName = data.officeName || "ไม่ระบุที่ทำการ";
    var userInfoContext = "👤 User: " + loggedInUser + " (" + officeName + ")";

    if (errMsg.indexOf("DriveApp") === -1 && errMsg.indexOf("ไม่ได้รับอนุญาตให้เข้าถึง") === -1) {
      if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, userInfoContext);
    }

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ดึงข้อมูลการเข้าพบทั้งหมดเพื่อแสดงในตาราง
 */
// requestingUser มาจาก session เสมอ (อยู่ใน AUTH_USER_SCOPED_FUNCTIONS) ไม่มี session = ต้องล็อกอินใหม่
// admin/viewer ได้ข้อมูลเต็ม ผู้ใช้อื่นได้ข้อมูลเต็มเฉพาะที่ทำการของตน
// ที่ทำการอื่นตัดข้อมูลส่วนบุคคลออก (ชื่อ, เบอร์โทร, รหัส Post Family, รูป) แต่คงคอลัมน์ที่ใช้นับ/สรุปภาพรวม
var VISIT_PII_COLUMNS = [7, 8, 17, 18];

// เบอร์โทร: เหลือ 3 ตัวหน้า + 2 ตัวท้าย เช่น 081*****78
function visitMaskPhone_(v) {
  return String(v || '').replace(/^'/, '').trim().replace(/\d(?:[\s-]?\d){6,}/g, function (s) { var d = s.replace(/\D/g, ''); return d.slice(0, 3) + '*****' + d.slice(-2); });
}

function getDataForTable_(requestingUser) {
  var login = (requestingUser && requestingUser.user) ? String(requestingUser.user).trim().toLowerCase() : '';
  if (!login) throw new Error('SESSION_EXPIRED');
  var fullAccess = (login === 'admin' || login === 'viewer');
  var ownZip = String(requestingUser.zipcode || '').trim();
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('ข้อมูลการเข้าพบ');

    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต ข้อมูลการเข้าพบ' };
    }

    // ส่งถึงคอลัมน์ W (แผนเข้าพบอีกครั้ง) เท่านั้น — X ผู้บันทึก / Y ปิดแจ้งเตือน ใช้ภายในระบบแจ้งเตือน ไม่แสดงในตาราง
    var data = sheet.getDataRange().getDisplayValues().map(function (r, ri) {
      var o = r.slice(0, 23);
      while (o.length < 23) o.push('');
      if (ri === 0 && !o[22]) o[22] = REVISIT_HEADERS[0];
      return o;
    });

    // สร้าง Mapping สำหรับที่ทำการไปรษณีย์จากชีต user
    var userSheet = ss.getSheetByName('user');
    var zipToPostOfficeMap = {};
    if (userSheet) {
      var userData = userSheet.getDataRange().getDisplayValues();
      for (var i = 1; i < userData.length; i++) {
        var uZip = String(userData[i][0]).trim(); // คอลัมน์ A: รหัสไปรษณีย์
        var uPostOffice = String(userData[i][2]).trim(); // คอลัมน์ C: ที่ทำการไปรษณีย์
        if (uZip && uPostOffice) {
          zipToPostOfficeMap[uZip] = uPostOffice;
        }
      }
    }

    var headers = data[0];
    var filteredRows = data.slice(1).filter(function(row) {
      var zip = String(row[5]).replace(/^'/, "").trim(); // คอลัมน์ F: รหัสไปรษณีย์
      return EXCLUDED_ZIPCODES.indexOf(zip) === -1;
    });
    
    // แมปข้อมูลที่ทำการไปรษณีย์ที่ว่างเปล่า
    for (var j = 0; j < filteredRows.length; j++) {
      var pOffice = String(filteredRows[j][4]).trim();
      if (!pOffice || pOffice === '-') {
        var zipCode = String(filteredRows[j][5]).replace(/^'/, "").trim();
        if (zipToPostOfficeMap[zipCode]) {
          filteredRows[j][4] = zipToPostOfficeMap[zipCode];
        }
      }
    }
    
    if (!fullAccess) {
      for (var k = 0; k < filteredRows.length; k++) {
        var rowZip = String(filteredRows[k][5]).replace(/^'/, "").trim();
        if (rowZip !== ownZip) {
          for (var c = 0; c < VISIT_PII_COLUMNS.length; c++) {
            if (filteredRows[k].length > VISIT_PII_COLUMNS[c]) filteredRows[k][VISIT_PII_COLUMNS[c]] = '';
          }
        }
      }
    }

    // viewer: ปิดบังชื่อ เบอร์โทร และเลขสมาชิกบางส่วน (PDPA — ผู้ใช้ขอ 2026-12-28)
    if (login === 'viewer') {
      filteredRows.forEach(function (r) {
        r[7] = revMaskName_(String(r[7] || '').replace(/^'/, ''));
        r[8] = visitMaskPhone_(r[8]);
        r[17] = revMaskMember_(String(r[17] || '').replace(/^'/, ''));
      });
    }

    var resultData = [headers].concat(filteredRows);
    return { status: 'success', data: resultData };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 🔔 แผนเข้าพบลูกค้าอีกครั้ง (ผู้ใช้ขอ 2026-12-15)
// ==========================================
// ข้อ 13 "ปิดไม่ได้" → เลือกเดือนที่จะเข้าพบอีกครั้ง (ไม่บังคับ) เก็บใน W / ผู้บันทึก X / ปิดแจ้งเตือน Y
// ถึงวันที่ 1 ของเดือนนั้น → กระดิ่งของผู้บันทึกเท่านั้น · admin ดูทั้งหมดที่เมนู "แผนเข้าพบอีกครั้ง"
// "เข้าพบแล้ว" คำนวณตอนอ่าน: มีแถวที่บันทึกทีหลัง (อยู่ล่างกว่า) ของลูกค้ารายเดียวกัน (รหัสไปรษณีย์เดียวกัน + ชื่อหรือเบอร์ตรงกัน)
var REVISIT_HEADERS = ['แผนเข้าพบอีกครั้ง', 'ผู้บันทึกแผน', 'ปิดแจ้งเตือน'];

function revisitMonthOf_(data) {
  if (!data || String(data.offerResult || '') !== 'ปิดไม่ได้') return '';
  var m = String(data.revisitMonth || '').trim();
  return /^20\d{2}-(0[1-9]|1[0-2])$/.test(m) ? m : '';
}

function ensureRevisitHeaders_(sheet) {
  var mc = sheet.getMaxColumns();
  if (mc < 25) sheet.insertColumnsAfter(mc, 25 - mc); // ชีตเดิมกว้างถึง V — เพิ่ม W..Y
  var h = sheet.getRange(1, 23, 1, 3);
  var cur = h.getDisplayValues()[0];
  if (cur[0] !== REVISIT_HEADERS[0] || cur[1] !== REVISIT_HEADERS[1] || cur[2] !== REVISIT_HEADERS[2]) h.setValues([REVISIT_HEADERS]);
}

function revisitNormName_(s) { return String(s || '').replace(/^'/, '').replace(/\s+/g, '').toLowerCase(); }
function revisitNormPhone_(s) { return String(s || '').replace(/\D/g, ''); }

// แผนทั้งหมด = แผนจากการบันทึกเข้าพบ + แผนจากหน้าสรุปการใช้บริการ (opts.user = ของผู้ใช้นี้, opts.zip = แผนจากสรุปของที่ทำการนี้ด้วย)
function readRevisitPlans_(opts) { return readVisitRowPlans_(opts).concat(readRevenueVisitPlans_(opts)); }
// อ่านแผนในชีตการเข้าพบ พร้อมสถานะ — opts.user = เฉพาะแผนของผู้ใช้นี้
function readVisitRowPlans_(opts) {
  opts = opts || {};
  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('ข้อมูลการเข้าพบ');
  if (!sheet) return [];
  var last = sheet.getLastRow();
  if (last < 2 || sheet.getLastColumn() < 23) return [];
  var width = Math.min(25, sheet.getMaxColumns());
  var vals = sheet.getRange(2, 1, last - 1, width).getDisplayValues();
  vals.forEach(function (x) { while (x.length < 25) x.push(''); });
  var curYM = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Bangkok', 'yyyy-MM');
  var cy = parseInt(curYM.slice(0, 4), 10), cm = parseInt(curYM.slice(5, 7), 10);
  // ดัชนีลูกค้า → แถวทั้งหมด (ใช้หาการเข้าพบครั้งถัดไป)
  var byZip = {};
  for (var i = 0; i < vals.length; i++) {
    var z = normVisitCell_(vals[i][5]);
    (byZip[z] = byZip[z] || []).push(i);
  }
  var want = opts.user ? String(opts.user).trim().toLowerCase() : '';
  var out = [];
  for (var r = 0; r < vals.length; r++) {
    var v = vals[r], month = normVisitCell_(v[22]);
    if (!/^20\d{2}-\d{2}$/.test(month)) continue;
    var by = normVisitCell_(v[23]);
    if (want && by.toLowerCase() !== want) continue;
    var zip = normVisitCell_(v[5]);
    if (EXCLUDED_ZIPCODES.indexOf(zip) !== -1) continue;
    var nm = revisitNormName_(v[7]), ph = revisitNormPhone_(v[8]), doneAt = '';
    var list = byZip[zip] || [];
    for (var k = 0; k < list.length; k++) {
      var j = list[k];
      if (j <= r) continue;
      if ((nm && revisitNormName_(vals[j][7]) === nm) || (ph && revisitNormPhone_(vals[j][8]) === ph)) { doneAt = vals[j][0]; break; }
    }
    var py = parseInt(month.slice(0, 4), 10), pm = parseInt(month.slice(5, 7), 10);
    var late = (cy - py) * 12 + (cm - pm); // >= 0 = ถึงกำหนดแล้ว
    var dismissed = normVisitCell_(v[24]);
    var status = doneAt ? 'done' : (dismissed ? 'off' : (late >= 0 ? 'due' : 'wait'));
    out.push({
      row: r + 2, month: month, by: by, status: status, late: late, doneAt: doneAt, dismissed: dismissed,
      date: v[0], subject: v[1], group: v[2], office: v[4], zip: zip, team: v[6],
      name: normVisitCell_(v[7]), phone: normVisitCell_(v[8]),
      needs: v[13], problems: v[14], service: v[20]
    });
  }
  return out;
}

function revisitBellAllowed_(actor) {
  var login = String((actor && actor.user) || '').trim().toLowerCase();
  if (!login || login === 'viewer' || login === 'prepost') return false;
  return String((actor && actor.role) || '').toLowerCase() !== 'dataentry';
}

// กระดิ่ง: แผนของผู้ใช้ที่ถึงกำหนดแล้ว ยังไม่ได้เข้าพบ และยังไม่ปิดแจ้งเตือน
function getMyRevisitAlerts_(actor) {
  try {
    if (!revisitBellAllowed_(actor)) return { status: 'success', items: [] };
    var set = vpScheduled_(); // กำหนดวันในแผนเข้าพบลูกค้าแล้ว = เตือนตามวันแทน
    var items = readRevisitPlans_({ user: actor.user, zip: actor.zipcode }).filter(function (p) { return p.status === 'due' && !set[vpSrcKey_(p.zip, p.month, p.name)]; });
    items.sort(function (a, b) { return a.month < b.month ? -1 : a.month > b.month ? 1 : a.row - b.row; });
    return {
      status: 'success', items: items.map(function (p) {
        return { row: p.row, month: p.month, late: p.late, date: p.date, name: p.name, zip: p.zip, office: p.office, member: p.member || '', phone: p.phone, group: p.group,
          subject: p.subject, needs: p.needs, problems: p.problems, service: p.service, src: p.src || '', reason: p.reason || '' };
      })
    };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

// ปิดแจ้งเตือน: เจ้าของแผน (หรือ admin) · ตรวจว่าแถวยังเป็นแผนเดิม (เดือน + ชื่อ) กันแถวเลื่อน
function dismissRevisitAlert_(payload, actor) {
  try {
    payload = payload || {};
    var login = String((actor && actor.user) || '').trim().toLowerCase();
    if (!login) throw new Error('SESSION_EXPIRED');
    var row = parseInt(payload.row, 10);
    if (row < 0) { // แผนจากหน้าสรุปการใช้บริการ: ผู้วางแผน ที่ทำการของลูกค้า หรือ admin
      var ps = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(REV_PLAN_SHEET);
      if (!ps || -row < 2 || -row > ps.getLastRow()) return { status: 'error', message: VISIT_ROW_CHANGED_MSG };
      var pv = ps.getRange(-row, 1, 1, 9).getDisplayValues()[0];
      if (pv[6] !== String(payload.month || '') || revisitNormName_(pv[4]) !== revisitNormName_(payload.name)) return { status: 'error', message: VISIT_ROW_CHANGED_MSG };
      if (login !== 'admin' && (!revisitBellAllowed_(actor) || (pv[1].trim().toLowerCase() !== login && pv[2] !== String(actor.zipcode || '').trim()))) return { status: 'error', message: 'ปิดได้เฉพาะแผนของที่ทำการตนเอง' };
      ps.getRange(-row, 9).setValue('ปิด ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') + ' โดย ' + login);
      return { status: 'success' };
    }
    var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('ข้อมูลการเข้าพบ');
    if (!sheet || !(row >= 2) || row > sheet.getLastRow() || sheet.getMaxColumns() < 25) return { status: 'error', message: VISIT_ROW_CHANGED_MSG };
    var v = sheet.getRange(row, 1, 1, 25).getDisplayValues()[0];
    if (normVisitCell_(v[22]) !== String(payload.month || '') || revisitNormName_(v[7]) !== revisitNormName_(payload.name)) {
      return { status: 'error', message: VISIT_ROW_CHANGED_MSG };
    }
    if (normVisitCell_(v[23]).toLowerCase() !== login && login !== 'admin') return { status: 'error', message: 'ปิดได้เฉพาะแผนที่คุณบันทึก' };
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
    sheet.getRange(row, 25).setValue('ปิด ' + stamp + ' โดย ' + login);
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

// หน้า admin "แผนเข้าพบอีกครั้ง": ทุกแผน + ทีม/ที่ทำการจากชีต user
function getRevisitPlans_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var plans = readRevisitPlans_({});
    var us = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('user');
    var teamOf = {}, officeOf = {};
    if (us && us.getLastRow() > 1) {
      us.getRange(2, 1, us.getLastRow() - 1, 7).getDisplayValues().forEach(function (u) {
        var z = String(u[0]).trim(); if (!z) return;
        teamOf[z] = String(u[6] || '').trim(); officeOf[z] = String(u[2] || '').trim();
      });
    }
    plans.forEach(function (p) {
      p.teamName = teamOf[p.zip] || p.team || '';
      if (!p.office || p.office === '-') p.office = officeOf[p.zip] || '';
    });
    return { status: 'success', items: plans, today: Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Bangkok', 'yyyy-MM') };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: อัปเดต/แก้ไขข้อมูลการเข้าพบเดิม
 */
// ---------- ระบุแถวการเข้าพบที่จะแก้/ลบให้ถูกแถว ----------
// หน้าเว็บส่งเลขแถวที่นับจากรายการของ getDataForTable_ (ตัดแถวรหัสยกเว้นออกแล้ว แถวหัวตาราง = 1)
// จึงต้องแปลงกลับเป็นแถวจริงในชีตด้วยกฎตัดแถวเดียวกัน แล้วตรวจว่าเป็นแถวเดียวกับที่ผู้ใช้เห็น
// ถ้าไม่ตรง (มีคนลบแถวด้านบน หรือหน้าเว็บแสดงข้อมูลเก่าจากแคช) ค้นแถวที่ตรงทั้งชีต เจอแถวเดียวจึงใช้ ไม่งั้นให้รีเฟรช
var VISIT_SIG_COLUMNS = [0, 5, 7, 8]; // A วันที่, F รหัสไปรษณีย์, H ชื่อผู้ประกอบการ, I เบอร์โทร
var VISIT_ROW_NOT_FOUND_MSG = 'ไม่พบแถวข้อมูลนี้ในระบบ กรุณากดรีเฟรชแล้วลองใหม่';
var VISIT_ROW_CHANGED_MSG = 'ข้อมูลแถวนี้ถูกแก้ไขหรือลบไปแล้ว กรุณากดรีเฟรชแล้วลองใหม่';

function normVisitCell_(v) {
  return String(v == null ? '' : v).replace(/^'/, '').trim();
}

function visitRowMatches_(rowVals, expected) {
  for (var k = 0; k < VISIT_SIG_COLUMNS.length; k++) {
    if (normVisitCell_(rowVals[VISIT_SIG_COLUMNS[k]]) !== normVisitCell_(expected[k])) return false;
  }
  return true;
}

// frontRow = เลขแถวจากหน้าเว็บ, expected = [วันที่, รหัสไปรษณีย์, ชื่อผู้ประกอบการ, เบอร์] ที่ผู้ใช้เห็น (หน้าเว็บรุ่นเก่าไม่ส่ง)
// sheetRowHint = แถวจริงที่รู้อยู่แล้ว (ใช้ตอนตรวจซ้ำหลังอัปโหลดรูป) -> คืน { row, values } หรือ { error, code }
function resolveVisitRow_(sheet, frontRow, expected, sheetRowHint) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { error: VISIT_ROW_NOT_FOUND_MSG, code: 'ROW_CHANGED' };
  var vals = sheet.getRange(2, 1, lastRow - 1, 9).getDisplayValues(); // A..I ตั้งแต่แถว 2
  var idx = -1;
  if (sheetRowHint) {
    idx = parseInt(sheetRowHint, 10) - 2;
  } else {
    var want = parseInt(frontRow, 10);
    var pos = 1; // แถวหัวตาราง
    for (var r = 0; r < vals.length && want >= 2; r++) {
      if (EXCLUDED_ZIPCODES.indexOf(normVisitCell_(vals[r][5])) !== -1) continue;
      pos++;
      if (pos === want) { idx = r; break; }
    }
  }
  var inRange = idx >= 0 && idx < vals.length;
  var hasExpected = Array.isArray(expected) && expected.length === VISIT_SIG_COLUMNS.length;
  if (!hasExpected) {
    return inRange ? { row: idx + 2, values: vals[idx] } : { error: VISIT_ROW_NOT_FOUND_MSG, code: 'ROW_CHANGED' };
  }
  if (inRange && visitRowMatches_(vals[idx], expected)) return { row: idx + 2, values: vals[idx] };
  var found = -1;
  for (var k = 0; k < vals.length; k++) {
    if (!visitRowMatches_(vals[k], expected)) continue;
    if (found !== -1) return { error: VISIT_ROW_CHANGED_MSG, code: 'ROW_CHANGED' }; // ตรงมากกว่า 1 แถว ไม่เดา
    found = k;
  }
  if (found === -1) return { error: VISIT_ROW_CHANGED_MSG, code: 'ROW_CHANGED' };
  return { row: found + 2, values: vals[found] };
}

// สิทธิ์เดียวกับปุ่มบนหน้าเว็บ: admin แก้ได้ทุกแถว, viewer แก้ไม่ได้, ผู้ใช้อื่นแก้ได้เฉพาะแถวของรหัสไปรษณีย์ตน
// actor มาจาก session เสมอ (dispatchApiCall_ ใส่ให้ตาม AUTH_SESSION_USER_ARG)
function canEditVisitRow_(actor, rowVals) {
  var login = (actor && actor.user) ? String(actor.user).trim().toLowerCase() : '';
  if (!login || login === 'viewer') return false;
  if (login === 'admin') return true;
  var rowZip = normVisitCell_(rowVals[5]);
  var ownZip = (actor.zipcode != null) ? String(actor.zipcode).trim() : '';
  return rowZip === login || (ownZip !== '' && rowZip === ownZip);
}

function updateVisitData_(rowIndex, data, expected, actor) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('ข้อมูลการเข้าพบ');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีตข้อมูล' };
    data = data || {};

    var phone = data.entrepreneurPhone ? data.entrepreneurPhone.toString().trim() : "";
    if (!/^0\d{8,9}$/.test(phone)) {
      return { status: 'error', message: 'เบอร์โทรศัพท์ไม่ถูกต้อง' };
    }

    var target = resolveVisitRow_(sheet, rowIndex, expected);
    if (target.error) return { status: 'error', code: target.code, message: target.error };
    if (!canEditVisitRow_(actor, target.values)) {
      return { status: 'error', message: 'ไม่มีสิทธิ์แก้ไขข้อมูลการเข้าพบรายการนี้' };
    }

    var imageUrl = data.oldImageUrl || "";
    if (data.fileData && data.fileName) {
      var userInfo = (data.salesName || "") + " (" + (data.officeName || "") + ")";
      imageUrl = uploadImageToDrive(data.fileData, data.fileName, userInfo);
      // อัปโหลดรูปใช้เวลา: ตรวจซ้ำว่าแถวยังอยู่ที่เดิม (ถ้ามีคนลบแถวด้านบนระหว่างนี้ แถวจะเลื่อน)
      var sig = VISIT_SIG_COLUMNS.map(function (c) { return target.values[c]; });
      target = resolveVisitRow_(sheet, null, sig, target.row);
      if (target.error) return { status: 'error', code: target.code, message: target.error };
    }

    var offerResult = data.offerResult || "";
    var recommendedService = data.recommendedService || "";
    var lostReason = data.lostReason || "";

    var range = sheet.getRange(target.row, 2, 1, 21);
    var updateValues = [[
      data.subject, data.customerGroup, data.officeRegion, data.officeName, "'" + data.zipCode,
      data.salesName, data.entrepreneurName, "'" + phone, data.productType, data.salesChannel,
      data.shippingVolume, data.currentCarrier, data.needs, data.problems, data.suggestions,
      data.postFamilyStatus, data.postFamilyID, imageUrl, offerResult, recommendedService, lostReason
    ]];

    range.setValues(updateValues);

    // แผนเข้าพบอีกครั้ง: เปลี่ยนเดือน = แจ้งเตือนใหม่ (ล้าง Y) · แถวเก่าที่ยังไม่มีผู้บันทึก ใช้ผู้ที่แก้ (ไม่ย้อนหลังแถวที่ไม่ได้ตั้งแผน)
    var rvNew = revisitMonthOf_(data);
    var rvOld = sheet.getMaxColumns() >= 25 ? sheet.getRange(target.row, 23, 1, 3).getDisplayValues()[0] : ['', '', ''];
    if (rvNew || rvOld[0]) {
      ensureRevisitHeaders_(sheet);
      var rvBy = rvOld[1] || String((actor && actor.user) || '').trim();
      var rvDis = (rvNew && rvNew === normVisitCell_(rvOld[0])) ? rvOld[2] : '';
      sheet.getRange(target.row, 23, 1, 3).setValues([[rvNew ? "'" + rvNew : '', rvBy ? "'" + rvBy : '', rvDis]]);
    }

    // อัปเดตไปยังชีตลูกค้า ปก. อัตโนมัติ
    if (typeof updatePKSheet === 'function') {
      updatePKSheet(data.entrepreneurName, data.customerGroup, lostReason);
    }

    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ลบข้อมูลการเข้าพบ
 */
function deleteVisitData_(rowIndex, expected, actor) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('ข้อมูลการเข้าพบ');

    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีตข้อมูล' };
    }

    var target = resolveVisitRow_(sheet, rowIndex, expected);
    if (target.error) return { status: 'error', code: target.code, message: target.error };
    if (!canEditVisitRow_(actor, target.values)) {
      return { status: 'error', message: 'ไม่มีสิทธิ์ลบข้อมูลการเข้าพบรายการนี้' };
    }

    sheet.deleteRow(target.row);
    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_Revenue.js
// ==========================================

// ==========================================
// ระบบนำเข้าและดึงข้อมูลรายได้/เป้าหมาย (Revenue Data) - [Optimized O(1)]
// ==========================================

/**
 * ฟังก์ชัน: ประมวลผลข้อมูลรายได้แบบ Batch (Tableau ทั่วไป)
 */
// แคชหน้าแรกต้องเปลี่ยนเวอร์ชันทั้ง "ก่อน" และ "หลัง" เขียนข้อมูล ถ้าเปลี่ยนแค่ก่อน (แบบเดิม)
// หน้าแรกที่โหลดระหว่างนำเข้าจะเก็บยอดที่ยังเขียนไม่ครบไว้ในแคช 30 นาที ทำให้ยอดเดือนนี้ต่ำกว่าหน้าสรุปการใช้บริการ
function withHomeRevCacheBump_(fn, args) {
  bumpHomeRevCacheVersion_();
  try {
    return fn.apply(null, args);
  } finally {
    bumpHomeRevCacheVersion_();
  }
}

function processRevenueBatch_(csvChunk, selectedYear) {
  return withHomeRevCacheBump_(processRevenueBatchImpl_, [csvChunk, selectedYear]);
}
function processDropOffExcelData_(groupedJsonString) {
  return withHomeRevCacheBump_(processDropOffExcelDataImpl_, [groupedJsonString]);
}
function processLogisticsBatch_(csvChunk, selectedYear) {
  return withHomeRevCacheBump_(processLogisticsBatchImpl_, [csvChunk, selectedYear]);
}
function processAddLogisticsBatch_(jsonStr) {
  return withHomeRevCacheBump_(processAddLogisticsBatchImpl_, [jsonStr]);
}

function processRevenueBatchImpl_(csvChunk, selectedYear) {
  try {
    var TARGET_TABLEAU_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
    var TARGET_SHEET_NAME = 'Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)';
    var ss = SpreadsheetApp.openById(TARGET_TABLEAU_SS_ID);
    var sheet = ss.getSheetByName(TARGET_SHEET_NAME);
    if (!sheet) return { status: 'error', message: 'ไม่พบชีตปลายทาง' };

    // 1. โหลดข้อมูลกลุ่มบริการ (ใช้ Map เร็วกว่า {})
    var serviceSheet = ss.getSheetByName('รายชื่อบริการ');
    var serviceMap = new Map();
    if (serviceSheet) {
      // โหลดคอลัมน์ C, D และ E (ร่นเวลาโหลด)
      var srvData = serviceSheet.getRange(2, 3, serviceSheet.getLastRow() - 1, 3).getValues();
      for (var s = 0; s < srvData.length; s++) {
        var srvName = String(srvData[s][0]).trim();
        if (srvName !== "") {
          serviceMap.set(srvName, {
            group: String(srvData[s][1]).trim(),
            type: String(srvData[s][2]).trim()
          });
        }
      }
    }

    // 2. โหลดข้อมูลจังหวัด (ใช้ Map เร็วกว่า {})
    var REF_SS_ID = '1uo2vKwNI--USPCLg_jZNmWWxbcV8aHheem4ZAfobIg4';
    var refSheet = SpreadsheetApp.openById(REF_SS_ID).getSheetByName('ที่ทำการ');
    var provinceMap = new Map();
    if (refSheet) {
      // โหลดเฉพาะคอลัมน์ A และ B
      var refData = refSheet.getRange(2, 1, refSheet.getLastRow() - 1, 2).getValues();
      for (var p = 0; p < refData.length; p++) {
        provinceMap.set(String(refData[p][0]).trim(), String(refData[p][1]).trim());
      }
    }

    var csvData = Utilities.parseCsv(csvChunk);
    if (csvData.length === 0) return { status: 'success', updateCount: 0, addCount: 0, unmatchedCount: 0 };

    var lastRow = sheet.getLastRow();
    var existingData = [];
    var dataMapCustomer = new Map();
    var dataMapMember = new Map();
    var unmatchedServices = new Set(); // ต้องประกาศก่อนลูปซ่อมข้อมูลเก่า (เดิมประกาศทีหลัง ทำให้นำเข้าล้มทั้งชุดเมื่อเจอบริการที่ไม่มีในรายชื่อ)

    // 3. สร้างดัชนีข้อมูลเดิม (In-Memory Indexing) และซ่อมแซมข้อมูลเก่าอัตโนมัติ
    var isDataChanged = false; // ย้ายตัวแปรมารับค่าการซ่อมแซม
    var minUpdateIndex = -1;
    var maxUpdateIndex = -1;
    
    if (lastRow > 1) {
      existingData = sheet.getRange(2, 1, lastRow - 1, 13).getValues();
      for (var i = 0; i < existingData.length; i++) {
        var row = existingData[i];

        // --- ระบบซ่อมแซมข้อมูลเก่า (Auto-Fill Column M) ---
        var currentItemName = String(row[2]).trim();
        var currentType = String(row[12]).trim();
        if (currentType === "" && currentItemName !== "") {
            if (serviceMap.has(currentItemName)) {
                var expectedType = serviceMap.get(currentItemName).type;
                if (expectedType !== "") {
                    existingData[i][12] = expectedType;
                    isDataChanged = true;
                    if (minUpdateIndex === -1 || i < minUpdateIndex) minUpdateIndex = i;
                    if (maxUpdateIndex === -1 || i > maxUpdateIndex) maxUpdateIndex = i;
                }
            } else {
                unmatchedServices.add(currentItemName);
            }
        }

        // สร้าง Base Key ครั้งเดียว ประหยัดเวลาประมวลผล
        var keyBase = "_" + String(row[2]).trim() + "_" + String(row[1]).trim() + "_" + String(row[6]).trim() + "_" + String(row[7]).trim() + "_" + String(row[9]).trim();

        var keyCust = String(row[3]).trim() + keyBase;
        dataMapCustomer.set(keyCust, i);

        var memberId = String(row[4]).trim();
        if (memberId && memberId !== "-" && memberId !== "ไม่เป็นสมาชิก") {
          dataMapMember.set(memberId + keyBase, i);
        }
      }
    }

    var newRows = [];
    var updateCount = 0;
    var addCount = 0;
    var selectedYearStr = String(selectedYear).trim();

    // รายการสินค้า/บริการที่ไม่ต้องการนำเข้า (เฉพาะข้อมูลลูกค้าเฉพาะราย)
    var excludedFruitItems = [
      "กล่องบรรจุผลไม้ ขนาด L",
      "กล่องบรรจุผลไม้ ขนาด M",
      "กล่องบรรจุผลไม้ ขนาด M+",
      "กล่องบรรจุผลไม้ ขนาด S+",
      "กล่องบรรจุผลไม้ขนาด S+ แนวตั้ง",
      "ไส้ผลไม้และนัท",
      "กล่องผลไม้ 5 กก.+ไส้ใน",
      "กล่องผลไม้ 10 กก.+ไส้ใน",
      "กล่องผลไม้ตามฤดูกาล ขนาด 5 กก.",
      "กล่องผลไม้ตามฤดูกาล ขนาด 10 กก.",
      "ส่วนลด 10% ผลไม้",
      "ส่วนลดผลไม้ 5%",
      "ส่วนลดผลไม้ 10%",
      "ตะกร้าพลาสติกสำหรับใส่ผลไม้ 5 กก.",
      "ตะกร้าพลาสติกสำหรับใส่ผลไม้ 10 กก.",
      "ตะกร้าพลาสติกสำหรับใส่ผลไม้ 3 กก.",
      "บริการฝากส่งบรรจุภัณฑ์ผลไม้ DIT  (กล่อง M)",
      "บริการฝากส่งบรรจุภัณฑ์ผลไม้ DIT (กล่อง M)"
    ];

    // 4. ลูปข้อมูลจาก CSV
    for (var i = 0; i < csvData.length; i++) {
      var csvRow = csvData[i];
      if (csvRow.length < 9) continue;
      
      var csvItemName = String(csvRow[2]).trim();
      var normalizedItemName = csvItemName.replace(/\s+/g, ' ');
      
      // 1. ข้ามการบันทึกถ้าชื่อบริการอยู่ในรายการที่ไม่ต้องการ
      if (excludedFruitItems.indexOf(csvItemName) !== -1 || excludedFruitItems.indexOf(normalizedItemName) !== -1) {
        continue;
      }

      // 2. ข้ามการบันทึกถ้าคอลัมน์ D (รายชื่อลูกค้า) และ คอลัมน์ E (รหัสสมาชิก) เป็น "ไม่เป็นสมาชิก" ทั้งคู่ (หรือไม่มีข้อมูลทั้งคู่)
      var csvCustName = String(csvRow[3] || "").trim();
      var csvMemberId = String(csvRow[4] || "").trim();
      var isCustNonMember = (csvCustName === "ไม่เป็นสมาชิก" || csvCustName === "-" || csvCustName === "");
      var isMemNonMember = (csvMemberId === "ไม่เป็นสมาชิก" || csvMemberId === "-" || csvMemberId === "");
      if (isCustNonMember && isMemNonMember) {
        continue;
      }

      var newValue = parseFloat(String(csvRow[8]).replace(/,/g, ''));
      var officeNameFull = String(csvRow[1]).trim();
      var zipCodeLookup = officeNameFull.length >= 5 ? officeNameFull.substring(0, 5) : officeNameFull;
      var provinceVal = provinceMap.get(zipCodeLookup) || "";

      var matchedGroup = "";
      var matchedType = "";
      
      if (serviceMap.has(csvItemName)) {
        var srvInfo = serviceMap.get(csvItemName);
        matchedGroup = srvInfo.group;
        matchedType = srvInfo.type;
      } else if (csvItemName !== "") {
        unmatchedServices.add(csvItemName);
      }

      var keyBaseCSV = "_" + csvItemName + "_" + officeNameFull + "_" + String(csvRow[6]).trim() + "_" + String(csvRow[7]).trim() + "_" + selectedYearStr;
      var csvCustKey = csvCustName + keyBaseCSV;
      var csvMemKey = (csvMemberId && csvMemberId !== "-" && csvMemberId !== "ไม่เป็นสมาชิก") ? (csvMemberId + keyBaseCSV) : "";

      var foundIndex = -1;
      // ค้นหาแบบความเร็วสูง O(1)
      // หาจากเลขสมาชิกก่อน: ลูกค้าชื่อซ้ำกันแต่คนละเลขสมาชิกต้องอัปเดตคนละแถว (เดิมหาจากชื่อก่อน ยอดจึงเข้าผิดแถว)
      if (csvMemKey && dataMapMember.has(csvMemKey)) {
        foundIndex = dataMapMember.get(csvMemKey);
      } else if (dataMapCustomer.has(csvCustKey)) {
        foundIndex = dataMapCustomer.get(csvCustKey);
      }

      if (foundIndex !== -1) {
        // [UPDATE] ข้อมูลที่มีอยู่แล้ว
        var existingRow = existingData[foundIndex];
        var existingValue = parseFloat(String(existingRow[8]).replace(/,/g, ''));
        var needUpdate = false;

        if (!isNaN(newValue) && (isNaN(existingValue) || newValue > existingValue)) {
          existingRow[8] = newValue;
          needUpdate = true;
        }

        if (provinceVal !== "" && existingRow[10] !== provinceVal) {
          while (existingRow.length < 11) existingRow.push("");
          existingRow[10] = provinceVal;
          needUpdate = true;
        }

        if (matchedGroup !== "" && existingRow[11] !== matchedGroup) {
          while (existingRow.length < 12) existingRow.push("");
          existingRow[11] = matchedGroup;
          needUpdate = true;
        }

        if (matchedType !== "" && existingRow[12] !== matchedType) {
          while (existingRow.length < 13) existingRow.push("");
          existingRow[12] = matchedType;
          needUpdate = true;
        }

        if (needUpdate) {
          isDataChanged = true;
          updateCount++;
          if (minUpdateIndex === -1 || foundIndex < minUpdateIndex) minUpdateIndex = foundIndex;
          if (maxUpdateIndex === -1 || foundIndex > maxUpdateIndex) maxUpdateIndex = foundIndex;
        }
      } else {
        // [INSERT] ข้อมูลใหม่
        var customerName = csvRow[3];
        if (!customerName || String(customerName).trim() === "") customerName = csvRow[4];

        newRows.push([csvRow[0], officeNameFull, csvItemName, customerName, csvRow[4], csvRow[5], csvRow[6], csvRow[7], newValue, selectedYearStr, provinceVal, matchedGroup, matchedType]);
        addCount++;
      }
    }

    // 5. เขียนข้อมูลกลับลงชีต (เขียนเฉพาะส่วนที่ถูกอัปเดตเพื่อความรวดเร็ว)
    if (isDataChanged && minUpdateIndex !== -1 && maxUpdateIndex !== -1) { 
        var numRowsToUpdate = maxUpdateIndex - minUpdateIndex + 1;
        var dataToWrite = existingData.slice(minUpdateIndex, maxUpdateIndex + 1);
        sheet.getRange(2 + minUpdateIndex, 1, numRowsToUpdate, 13).setValues(dataToWrite); 
    }
    if (newRows.length > 0) { sheet.getRange(lastRow + 1, 1, newRows.length, 13).setValues(newRows); }

    // 6. เพิ่มรายชื่อบริการที่ยังไม่มีลงในชีต 'รายชื่อบริการ' คอลัมน์ C
    if (unmatchedServices.size > 0 && serviceSheet) {
      var newServices = Array.from(unmatchedServices).map(function(srv) { return [srv]; });
      var srvLastRow = serviceSheet.getLastRow();
      if (srvLastRow < 1) srvLastRow = 1;
      serviceSheet.getRange(srvLastRow + 1, 3, newServices.length, 1).setValues(newServices);
    }

    return { status: 'success', addCount: addCount, updateCount: updateCount, unmatchedCount: unmatchedServices.size, newServicesAdded: Array.from(unmatchedServices) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
 return { status: 'error', message: 'Error in batch: ' + e.toString() }; }
}

/**
 * ฟังก์ชัน: นำเข้า E-PARCEL (ชี้ไปยังฟังก์ชันประมวลผล Revenue หลัก)
 */
function processEparcelBatch_(csvChunk, selectedYear) {
  return processRevenueBatch_(csvChunk, selectedYear);
}

/**
 * ฟังก์ชันพิเศษ: อัปเดตข้อมูลคอลัมน์ M (ประเภท) สำหรับข้อมูลเก่าทั้งหมดในชีตแบบย้อนหลัง
 */
function retroactiveUpdateTableauType() {
  try {
    var TARGET_TABLEAU_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
    var TARGET_SHEET_NAME = 'Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)';
    var ss = SpreadsheetApp.openById(TARGET_TABLEAU_SS_ID);
    var sheet = ss.getSheetByName(TARGET_SHEET_NAME);
    if (!sheet) return 'ไม่พบชีตเป้าหมาย';

    var serviceSheet = ss.getSheetByName('รายชื่อบริการ');
    var serviceMap = new Map();
    if (serviceSheet) {
      var srvData = serviceSheet.getRange(2, 3, serviceSheet.getLastRow() - 1, 3).getValues();
      for (var s = 0; s < srvData.length; s++) {
        var srvName = String(srvData[s][0]).trim();
        if (srvName !== "") {
          serviceMap.set(srvName, String(srvData[s][2]).trim()); // คอลัมน์ E (ประเภท)
        }
      }
    }

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return 'ไม่มีข้อมูล';

    var existingData = sheet.getRange(2, 1, lastRow - 1, 13).getValues();
    var updateCount = 0;
    var unmatchedServices = new Set();

    for (var i = 0; i < existingData.length; i++) {
      var itemName = String(existingData[i][2]).trim(); // คอลัมน์ C (Item Name)
      var currentType = String(existingData[i][12]).trim(); // คอลัมน์ M (ประเภท)
      
      if (itemName !== "") {
        if (serviceMap.has(itemName)) {
          var expectedType = serviceMap.get(itemName);
          if (expectedType !== "" && currentType !== expectedType) {
            existingData[i][12] = expectedType;
            updateCount++;
          }
        } else if (currentType === "") {
          unmatchedServices.add(itemName);
        }
      }
    }

    if (updateCount > 0) {
      sheet.getRange(2, 1, existingData.length, 13).setValues(existingData);
    }
    
    if (unmatchedServices.size > 0 && serviceSheet) {
      var newServices = Array.from(unmatchedServices).map(function(srv) { return [srv]; });
      var srvLastRow = serviceSheet.getLastRow();
      if (srvLastRow < 1) srvLastRow = 1;
      serviceSheet.getRange(srvLastRow + 1, 3, newServices.length, 1).setValues(newServices);
    }

    var msg = 'อัปเดตข้อมูลเก่าเรียบร้อย จำนวน ' + updateCount.toLocaleString() + ' รายการ';
    if (unmatchedServices.size > 0) {
       msg += '\\n\\nพบรายการที่ไม่รู้จักและถูกเพิ่มลงฐานข้อมูลใหม่จำนวน ' + unmatchedServices.size + ' รายการ\\n- ' + Array.from(unmatchedServices).join('\\n- ');
    }
    return msg;
  } catch (e) {
    return 'เกิดข้อผิดพลาด: ' + e.toString();
  }
}

/**
 * ฟังก์ชัน: ดึงรายงานข้อมูลรายได้ลูกค้าเพื่อนำไปแสดงผลบน Dashboard
 */
// ข้อมูลเต็มทุกที่ทำการ ใช้ภายในหลังบ้านเท่านั้น — หน้าเว็บใช้ getRevenueReportData_ (ตัดตามสิทธิ์)
// กลุ่มเดียวกันแต่ชีตเขียนชื่อต่างกัน (มี "(เพิ่มเติม)" / เลขนำหน้า / สะกด "โลจีติกส์") — รวมเป็นชื่อเดียวตอนอ่าน ไม่แก้ชีต (ผู้ใช้กำหนด 2026-12-27)
function revServiceName_(name) {
  var s = String(name || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  if (/^((5\.\s*)?e-?parcel|EMS\s*V\s*-?Rich|EMS\s*Page\s*365)$/i.test(s)) return 'e-Parcel'; // EMS VRich / EMS Page365 อยู่กลุ่ม e-Parcel
  // EMS (จัดส่งยา) อยู่กลุ่มขนส่งและโลจิสติกส์
  return /^((2\.\s*)?กลุ่มบริการขนส่งและโลจ[^\s(]*\s*(\(เพิ่มเติม\))?|EMS\s*\(จัดส่งยาฯ?\))$/.test(s) ? 'กลุ่มบริการขนส่งและโลจิสติกส์' : s;
}
function revenueReportFull_() {
  try {
    var TARGET_TABLEAU_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
    var TARGET_SHEET_NAME = 'Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)';
    var ss = SpreadsheetApp.openById(TARGET_TABLEAU_SS_ID);
    var sheet = ss.getSheetByName(TARGET_SHEET_NAME);

    if (!sheet) return { status: 'error', message: 'Sheet not found' };

    var data = sheet.getDataRange().getDisplayValues();
    var rows = data.slice(1);

    

    var pivotedMap = {};

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var officeStr = String(row[1]);
      var officeZip = officeStr.length >= 5 ? officeStr.substring(0, 5) : "";

      if (EXCLUDED_ZIPCODES.indexOf(officeZip) !== -1) { continue; }

      

      var serviceGroup = revServiceName_((row.length > 11 && String(row[11]).trim() !== "") ? row[11] : row[2]);
      var serviceType = (row.length > 12 && String(row[12]).trim() !== "") ? String(row[12]).trim() : "";
      var customerName = String(row[3]).trim();

      // ควบรวมลูกค้ากลุ่ม Tiktok ให้เหลือชื่อเดียว
      if (customerName.indexOf("Thai Happy Logistics Ltd.(DropOff)") !== -1 ||
        customerName.indexOf("Thai Happy Logistics Ltd.(PickUp)") !== -1 ||
        customerName.indexOf("Thai Happy Logistics Ltd.(Fruit)") !== -1) {
        customerName = "Thai Happy Logistics Ltd.(Tiktok)";
      }

      var rawLevel = String(row[5]).trim();
      var upperLevel = rawLevel.toUpperCase();
      var finalLevel = rawLevel;
      if (upperLevel !== "PLATINUM BOX" && upperLevel !== "BLUE BOX" && upperLevel !== "RED BOX") {
        finalLevel = "Customer";
      } else {
        finalLevel = upperLevel;
      }

      var key = customerName + "|" + String(row[1]).trim() + "|" + serviceGroup + "|" + String(row[4]).trim() + "|" + finalLevel + "|" + String(row[6]).trim() + "|" + String(row[9]).trim() + "|" + serviceType;

      if (!pivotedMap[key]) {
        pivotedMap[key] = { customer: customerName, office: row[1], item: serviceGroup, member: row[4], level: finalLevel, month: row[6], year: row[9], type: serviceType, revenue: 0, pieces: 0 };
      }

      var metricName = String(row[7]).trim();
      var metricValue = parseFloat(String(row[8]).replace(/,/g, '')) || 0;

      if (metricName === 'รายได้รวม') { pivotedMap[key].revenue += metricValue; }
      else if (metricName === 'จำนวนชิ้นงาน') { pivotedMap[key].pieces += metricValue; }
    }

    var resultData = [];
    for (var k in pivotedMap) {
      var obj = pivotedMap[k];
      resultData.push([obj.office, obj.customer, obj.member, obj.level, obj.item, obj.month, obj.year, obj.pieces, obj.revenue, obj.type]);
    }

    var thaiMonths = { "มกราคม": 1, "กุมภาพันธ์": 2, "มีนาคม": 3, "เมษายน": 4, "พฤษภาคม": 5, "มิถุนายน": 6, "กรกฎาคม": 7, "สิงหาคม": 8, "กันยายน": 9, "ตุลาคม": 10, "พฤศจิกายน": 11, "ธันวาคม": 12 };

    resultData.sort(function (a, b) {
      var yearA = parseInt(a[6]) || 0; var yearB = parseInt(b[6]) || 0;
      if (yearA !== yearB) return yearB - yearA;

      var monthA = thaiMonths[a[5]] || 0; var monthB = thaiMonths[b[5]] || 0;
      if (monthA !== monthB) return monthB - monthA;

      if (a[0] < b[0]) return -1; if (a[0] > b[0]) return 1;
      if (a[1] < b[1]) return -1; if (a[1] > b[1]) return 1;
      if (a[4] < b[4]) return -1; if (a[4] > b[4]) return 1;
      return 0;
    });

    return { status: 'success', data: resultData };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
 return { status: 'error', message: e.toString() }; }
}

// ==========================================
// 📦 SECTION: Home Revenue Summary (สรุปยอดรายได้หน้าแรกฝั่งเซิร์ฟเวอร์)
// ==========================================
// หน้าแรกใช้แค่ยอดเดือนนี้ + ลูกค้า 10 อันดับแรก จึงสรุปที่หลังบ้านแทนการส่งข้อมูลดิบ 26MB
// ผลลัพธ์อยู่ในรูปแบบแถวเดียวกับ getRevenueReportData_:
// [office, customer, member, level, item, month, year, pieces, revenue, type]
var HOME_REV_CACHE_TTL = 1800; // 30 นาที

function getHomeRevenueSummary_(requestingUser) {
  try {
    var login = (requestingUser && requestingUser.user) ? String(requestingUser.user).trim().toLowerCase() : '';
    var scope = (login === 'admin' || login === 'viewer') ? 'ALL' : String((requestingUser && requestingUser.zipcode) || '').trim();
    if (!scope) return { status: 'success', data: [] };

    var viewer = login === 'viewer';
    var cacheKey = 'home_rev4_' + getHomeRevCacheVersion_() + '_' + scope + (viewer ? '_v' : ''); // v4 = ปจ. เห็นทั้งจังหวัด + viewer ปิดบังชื่อ (2026-12-28)
    var cached = getChunkedCache_(cacheKey);
    if (cached) return { status: 'success', data: JSON.parse(cached), cached: true };

    var full = revenueReportFull_();
    if (!full || full.status !== 'success') return full;

    var allRows = full.data;
    var memberToRealName = buildMemberToRealNameMap_(allRows);
    var rows = allRows;
    if (scope !== 'ALL') {
      rows = rows.filter(function(r) { return revInScope_(scope, r[0]); });
    }
    var data = buildHomeRevenueRows_(rows, memberToRealName);
    if (viewer) data = revMaskRows_(data).data;
    putChunkedCache_(cacheKey, JSON.stringify(data), HOME_REV_CACHE_TTL);
    return { status: 'success', data: data, cached: false };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    return { status: 'error', message: e.toString() };
  }
}

function buildHomeRevenueRows_(rows, memberToRealName) {
  var fullThaiMonths = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  var now = new Date();
  var curMonthName = fullThaiMonths[parseInt(Utilities.formatDate(now, "Asia/Bangkok", "M"), 10) - 1];
  var curYear = parseInt(Utilities.formatDate(now, "Asia/Bangkok", "yyyy"), 10);
  var isCurrent = function(r) {
    var y = parseInt(r[6], 10); if (y > 2500) y -= 543;
    return String(r[5]).trim() === curMonthName && y === curYear;
  };

  // 1) เดือนนี้: รวมยอดตาม office + ลูกค้า + บริการ
  var curMap = {};
  var customerTotals = {};
  rows.forEach(function(r) {
    if (!isCurrent(r)) return;
    var rev = parseFloat(String(r[8]).replace(/,/g, '')) || 0;
    var rawName = String(r[1] || '').trim();
    var memId = String(r[2] || '').trim();
    var cName = (memId && memberToRealName && memberToRealName[memId]) ? memberToRealName[memId] : rawName;
    var k = r[0] + '|' + cName + '|' + r[4];
    if (!curMap[k]) curMap[k] = [r[0], cName, '', '', r[4], r[5], r[6], 0, 0, ''];
    curMap[k][7] += parseFloat(r[7]) || 0;
    curMap[k][8] += rev;
    customerTotals[cName] = (customerTotals[cName] || 0) + rev;
  });

  // 2) ลูกค้า 10 อันดับแรกของเดือนนี้: เก็บประวัติรายเดือน (รวมตาม office + ลูกค้า + เดือน)
  var top = Object.keys(customerTotals).sort(function(a, b) { return customerTotals[b] - customerTotals[a]; }).slice(0, 10);
  var topSet = {};
  top.forEach(function(c) { topSet[c] = true; });
  var histMap = {};
  rows.forEach(function(r) {
    var rawName = String(r[1] || '').trim();
    var memId = String(r[2] || '').trim();
    var cName = (memId && memberToRealName && memberToRealName[memId]) ? memberToRealName[memId] : rawName;
    if (!topSet[cName] || isCurrent(r)) return;
    var k = r[0] + '|' + cName + '|' + r[5] + '|' + r[6];
    if (!histMap[k]) histMap[k] = [r[0], cName, '', '', 'อื่นๆ', r[5], r[6], 0, 0, ''];
    histMap[k][7] += parseFloat(r[7]) || 0;
    histMap[k][8] += parseFloat(String(r[8]).replace(/,/g, '')) || 0;
  });

  var out = [];
  for (var a in curMap) out.push(curMap[a]);
  for (var b in histMap) out.push(histMap[b]);
  return out;
}

// เวอร์ชันแคช: เพิ่มค่าเมื่อมีการอัปโหลดข้อมูลรายได้ใหม่ เพื่อให้หน้าแรกคำนวณใหม่
function getHomeRevCacheVersion_() {
  return PropertiesService.getScriptProperties().getProperty('HOME_REV_CACHE_VER') || '1';
}

function bumpHomeRevCacheVersion_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var v = parseInt(props.getProperty('HOME_REV_CACHE_VER') || '1', 10) + 1;
    props.setProperty('HOME_REV_CACHE_VER', String(v));
  } catch (e) {}
}

// CacheService เก็บได้ไม่เกิน 100KB ต่อคีย์ จึงแบ่งเป็นหลายชิ้น
function putChunkedCache_(key, str, ttl) {
  try {
    var size = 90000;
    var n = Math.ceil(str.length / size);
    if (n > 50) return;
    var obj = {};
    for (var i = 0; i < n; i++) obj[key + '_' + i] = str.substring(i * size, (i + 1) * size);
    obj[key + '_n'] = String(n);
    CacheService.getScriptCache().putAll(obj, ttl);
  } catch (e) {}
}

function getChunkedCache_(key) {
  try {
    var cache = CacheService.getScriptCache();
    var n = parseInt(cache.get(key + '_n') || '0', 10);
    if (!n) return null;
    var keys = [];
    for (var i = 0; i < n; i++) keys.push(key + '_' + i);
    var parts = cache.getAll(keys);
    var str = '';
    for (var j = 0; j < n; j++) {
      if (parts[keys[j]] === undefined) return null;
      str += parts[keys[j]];
    }
    return str;
  } catch (e) { return null; }
}

// ==========================================
// 📦 SECTION: สรุปการใช้บริการ (2026-12-27) — ขอบเขต/ปิดบังข้อมูลตามผู้ใช้ · ประเภทสินค้า · แผนเข้าพบ · สรุปติดตามรายเดือน
// ==========================================
// ข้อมูลรายได้ที่ส่งให้หน้าเว็บ: admin ทั้งหมด · viewer ทั้งหมดแต่ปิดบังชื่อ/เลขสมาชิก (PDPA) · ปจ. ทั้งจังหวัด (ไม่รวม ศป.) · ที่ทำการ เฉพาะของตน
// requestingUser.view = 'offices' → ยอดรวมรายที่ทำการทุกแห่ง ไม่มีชื่อลูกค้า (หน้าวางแผนเป้าหมาย ทุกคนดูได้)
function getRevenueReportData_(requestingUser) {
  var ru = requestingUser || {};
  var login = String(ru.user || '').trim().toLowerCase(), zip = String(ru.zipcode || '').trim();
  var full = revenueReportFull_();
  if (full.status !== 'success') return full;
  if (ru.view === 'offices') return { status: 'success', data: revOfficeTotals_(full.data) };
  var rows = full.data;
  if (login !== 'admin' && login !== 'viewer') {
    rows = rows.filter(function (r) { return revInScope_(zip, r[0]); });
  }
  var goods = {};
  try { goods = goodsForRows_(rows); } catch (e) { console.warn('goodsForRows_: ' + e); }
  if (login === 'viewer') return revMaskRows_(rows, goods);
  return { status: 'success', data: rows, goods: goods };
}

function revOfficeTotals_(rows) {
  var m = {};
  rows.forEach(function (r) {
    var k = [r[0], r[4], r[5], r[6], r[9]].join('|');
    var o = m[k] || (m[k] = [r[0], '', '', '', r[4], r[5], r[6], 0, 0, r[9]]);
    o[7] += Number(r[7]) || 0; o[8] += Number(r[8]) || 0;
  });
  return Object.keys(m).map(function (k) { return m[k]; });
}

// ---------- ปิดบังข้อมูลส่วนบุคคลสำหรับ viewer ----------
var REV_ORG_RE = /บริษัท|บจก|บมจ|หจก|ห้างหุ้นส่วน|จำกัด|\bCo\b|Ltd|Inc\b|Tiktok|Thai Happy|สำนักงาน|กรม|กระทรวง|โรงเรียน|วิทยาลัย|มหาวิทยาลัย|โรงพยาบาล|เทศบาล|องค์การ|ธนาคาร|สหกรณ์/i;
function revMaskName_(n) {
  n = String(n || '').trim();
  if (!n || n === '-' || REV_ORG_RE.test(n)) return n;
  if (/^THP-?\d/i.test(n)) return revMaskMember_(n);
  if (/^ไม่(ระบุ|ทราบ|บันทึกบัตร|พกบัตร)/.test(n)) return n;
  var p = n.split(/\s+/);
  return p[0].slice(0, 2) + '***' + (p.length > 1 ? ' ' + p[p.length - 1].slice(0, 1) + '*****' : '');
}
function revMaskMember_(m) { return String(m || '').trim().replace(/^(THP-?)?(\d{4})\d+/i, '$1$2****'); }
// ลูกค้าคนละรายที่ปิดบังแล้วหน้าตาเหมือนกันต้องไม่ถูกรวมยอด จึงต่อท้ายลำดับ " #n"
function revMaskRows_(rows, goods) {
  var codes = {}, n = 0, outGoods = {};
  var code = function (k) { return codes[k] || (codes[k] = ' #' + (++n)); };
  var isMem = function (s) { return /^THP-?\d|^\d{7,}$/i.test(s); };
  var data = rows.map(function (r) {
    var o = r.slice(), mem = String(r[2] || '').trim(), nm = String(r[1] || '').trim(), mk = revMaskName_(nm);
    if (isMem(mem)) {
      o[2] = revMaskMember_(mem) + code(mem);
      o[1] = /^THP-?\d/i.test(nm) ? o[2] : mk;
      if (goods && goods[mem]) outGoods[o[2]] = goods[mem];
    } else {
      o[1] = mk === nm ? nm : mk + code(nm);
      if (isMem(nm) && goods && goods[nm]) outGoods[o[1]] = goods[nm];
    }
    return o;
  });
  return { status: 'success', data: data, goods: outGoods, masked: true };
}

// ---------- ประเภทสินค้าจากชีตรายชื่อ/สัญญา (คอลัมน์ "ประเภทสิ่งของที่ฝากส่ง") ----------
var GOODS_CACHE_KEY = 'rev_goods_v1';
function goodsSheet_() {
  var sh = renewalSheet_();
  if (!sh || sh.getLastRow() < 2) return null;
  var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0], col = -1;
  header.forEach(function (h, i) { if (col < 0 && String(h).trim() === 'ประเภทสิ่งของที่ฝากส่ง') col = i; });
  var thp = renewalCols_(header).thp;
  return thp < 0 || col < 0 ? null : { sh: sh, thp: thp, col: col, n: sh.getLastRow() - 1 };
}
function goodsMap_() {
  var hit = getChunkedCache_(GOODS_CACHE_KEY);
  if (hit) return JSON.parse(hit);
  var g = goodsSheet_(), out = {};
  if (g) {
    var ids = g.sh.getRange(2, g.thp + 1, g.n, 1).getDisplayValues(), v = g.sh.getRange(2, g.col + 1, g.n, 1).getDisplayValues();
    for (var i = 0; i < g.n; i++) {
      var d = String(ids[i][0]).replace(/\D/g, ''), t = String(v[i][0]).trim();
      if (d.length >= 7 && t && t !== '-') out[d] = t;
    }
  }
  putChunkedCache_(GOODS_CACHE_KEY, JSON.stringify(out), 1800);
  return out;
}
function goodsForRows_(rows) {
  var map = goodsMap_(), out = {};
  rows.forEach(function (r) {
    [r[2], r[1]].forEach(function (m) {
      m = String(m || '').trim();
      if (!/^THP-?\d|^\d{7,}$/i.test(m) || out[m]) return;
      var t = map[m.replace(/\D/g, '')]; if (t) out[m] = t;
    });
  });
  return out;
}
var GOODS_CATS = ['เสื้อผ้า', 'เครื่องสำอาง', 'ผลไม้และสินค้าเกษตร', 'อาหารและขนม', 'ต้นไม้และพันธุ์พืช', 'พระเครื่องและวัตถุมงคล', 'เครื่องจักสาน', 'อะไหล่และอุปกรณ์รถ', 'อื่นๆ'];
// เติมประเภทสินค้า (admin เท่านั้น — ผู้ใช้กำหนด 2026-12-27): เขียนเฉพาะช่องที่ยังว่าง ไม่ทับของเดิม
function saveCustomerGoods_(payload, actor) {
  if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
  var p = payload || {}, id = String(p.member || '').replace(/\D/g, ''), cat = String(p.category || '').trim();
  var detail = String(p.detail || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (id.length < 7) return { status: 'error', message: 'เลขสมาชิกไม่ถูกต้อง' };
  if (GOODS_CATS.indexOf(cat) === -1) return { status: 'error', message: 'กรุณาเลือกหมวดสินค้า' };
  if (cat === 'อื่นๆ' && !detail) return { status: 'error', message: 'เลือก "อื่นๆ" กรุณาระบุรายละเอียด' };
  var text = detail ? cat + ' (' + detail + ')' : cat;
  var lock = custLock_(60000);
  if (!lock) return { status: 'error', code: 'LOCK', message: CUST_LOCK_MSG };
  try {
    var g = goodsSheet_();
    if (!g) return { status: 'error', message: 'ไม่พบคอลัมน์ประเภทสิ่งของที่ฝากส่งในชีตรายชื่อ' };
    var ids = g.sh.getRange(2, g.thp + 1, g.n, 1).getDisplayValues(), v = g.sh.getRange(2, g.col + 1, g.n, 1).getDisplayValues();
    var found = 0, wrote = 0, old = '';
    for (var i = 0; i < g.n; i++) {
      if (String(ids[i][0]).replace(/\D/g, '') !== id) continue;
      found++;
      var cur = String(v[i][0]).trim();
      if (cur && cur !== '-') { old = cur; continue; }
      g.sh.getRange(i + 2, g.col + 1).setValue(text); wrote++;
    }
    if (!found) return { status: 'error', message: 'ไม่พบลูกค้ารายนี้ในชีตรายชื่อ/สัญญา ต้องเพิ่มข้อมูลลูกค้าก่อน' };
    CacheService.getScriptCache().remove(GOODS_CACHE_KEY + '_n');
    if (!wrote) return { status: 'success', goods: old, message: 'มีข้อมูลอยู่แล้ว ไม่ได้เขียนทับ' };
    return { status: 'success', goods: old || text };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  } finally { lock.release(); }
}

// ---------- แผนเข้าพบที่วางจากหน้าสรุปการใช้บริการ (ชีตแยก) ----------
var REV_PLAN_SHEET = 'แผนเข้าพบจากสรุปบริการ';
var REV_PLAN_HEADERS = ['วันที่วางแผน', 'ผู้บันทึกแผน', 'รหัสไปรษณีย์', 'ที่ทำการ', 'ชื่อลูกค้า', 'เลขสมาชิก', 'เดือนที่จะเข้าพบ', 'เหตุผล', 'ปิดแจ้งเตือน'];
function saveRevenueVisitPlan_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    if (!revisitBellAllowed_(actor)) return { status: 'error', message: 'บัญชีนี้วางแผนเข้าพบไม่ได้' };
    var p = payload || {}, clean = function (s, n) { return String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); };
    var zip = clean(p.zip, 5), member = clean(p.member, 30), name = clean(p.name, 200), month = clean(p.month, 7);
    if (!renewalIsAdmin_(actor) && !revInScope_(actor.zipcode, zip)) return { status: 'error', message: 'วางแผนได้เฉพาะลูกค้าในพื้นที่ของตนเอง' };
    if (!/^\d{5}$/.test(zip) || !name || !member) return { status: 'error', message: 'ข้อมูลลูกค้าไม่ครบ' };
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || month < Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM')) return { status: 'error', message: 'กรุณาเลือกเดือนที่จะเข้าพบ' };
    locked = lock.tryLock(20000);
    if (!locked) return { status: 'error', message: 'ระบบกำลังทำงานอื่นอยู่ กรุณาลองใหม่' };
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID), sh = ss.getSheetByName(REV_PLAN_SHEET);
    if (!sh) {
      sh = ss.insertSheet(REV_PLAN_SHEET);
      sh.getRange(1, 2, sh.getMaxRows(), 8).setNumberFormat('@'); // เก็บเป็นข้อความ (กันเดือน/รหัสถูกแปลง และกันสูตร)
      sh.getRange(1, 1, 1, REV_PLAN_HEADERS.length).setValues([REV_PLAN_HEADERS]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    var last = sh.getLastRow();
    var dup = last > 1 && sh.getRange(2, 1, last - 1, 9).getDisplayValues().some(function (v) { return v[2] === zip && v[5] === member && v[6] === month && !v[8]; });
    if (dup) return { status: 'error', message: 'มีแผนเข้าพบลูกค้ารายนี้ในเดือนที่เลือกแล้ว' };
    var row = last + 1;
    if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
    sh.getRange(row, 2, 1, 8).setNumberFormat('@');
    sh.getRange(row, 1, 1, 9).setValues([[new Date(), String(actor.user), zip, clean(p.office, 120), name, member, month, clean(p.reason, 300), '']]);
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
}
// รูปแบบรายการเดียวกับแผนจากการเข้าพบ · row เป็นเลขลบ = แถวในชีตแผนจากสรุปบริการ · "เข้าพบแล้ว" = มีการเข้าพบหลังวันที่วางแผน
function readRevenueVisitPlans_(opts) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID), sh = ss.getSheetByName(REV_PLAN_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  var rng = sh.getRange(2, 1, sh.getLastRow() - 1, 9), vals = rng.getDisplayValues(), at = rng.getValues();
  var user = String((opts && opts.user) || '').trim().toLowerCase(), zip = String((opts && opts.zip) || '').trim();
  var now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM').split('-'), out = [], visits = null;
  vals.forEach(function (v, i) {
    if (!/^20\d{2}-\d{2}$/.test(v[6]) || (user && v[1].trim().toLowerCase() !== user && v[2] !== zip)) return;
    if (!visits) {
      var vs = ss.getSheetByName('ข้อมูลการเข้าพบ'), n = vs ? vs.getLastRow() - 1 : 0;
      visits = n > 0 ? vs.getRange(2, 1, n, 9).getValues() : [];
    }
    var made = at[i][0] instanceof Date ? at[i][0].getTime() : 0, nm = revisitNormName_(v[4]), done = '', ph = '';
    visits.forEach(function (x) {
      if (normVisitCell_(x[5]) !== v[2] || revisitNormName_(x[7]) !== nm) return;
      ph = normVisitCell_(x[8]) || ph;
      if (!done && x[0] instanceof Date && x[0].getTime() > made) done = Utilities.formatDate(x[0], 'Asia/Bangkok', 'dd/MM/yyyy');
    });
    var ym = v[6].split('-'), late = (now[0] - ym[0]) * 12 + (now[1] - ym[1]);
    out.push({
      row: -(i + 2), src: 'rev', month: v[6], by: v[1], late: late, doneAt: done, dismissed: v[8], reason: v[7], member: v[5],
      status: done ? 'done' : v[8] ? 'off' : late >= 0 ? 'due' : 'wait',
      date: '', subject: 'ติดตามจากหน้าสรุปการใช้บริการ' + (v[7] ? ': ' + v[7] : ''), group: '', office: v[3].replace(/^\d{5}\s*/, ''), zip: v[2], team: '', name: v[4], phone: ph, needs: '', problems: '', service: ''
    });
  });
  return out;
}

// ---------- กล่องข้อความ: สรุปลูกค้าที่ควรติดตาม ทุกวันที่ 5 ของเดือน (ผู้ใช้ขอ 2026-12-27) ----------
// ตั้งแต่วันที่ 5 คนแรกที่เข้าระบบทำให้ระบบคำนวณ 1 ครั้งแล้วเก็บลงชีต (ทุกคนเห็นตัวเลขชุดเดียวกันทั้งเดือน) ไม่ต้องตั้งทริกเกอร์
// ขอบเขต: admin ทั้งหมด · viewer ทั้งหมดแต่ปิดบัง · ปจ. ทั้งจังหวัด (ไม่รวม ศป.) · ที่ทำการ เฉพาะของตน · prepost/dataentry ไม่ได้รับ
var FU_SHEET = 'สรุปลูกค้าติดตามรายเดือน';
var FU_HEADERS = ['เดือนที่สรุป', 'รหัสไปรษณีย์', 'ที่ทำการ', 'เลขสมาชิก', 'ชื่อลูกค้า', 'กลุ่ม', 'ส่งล่าสุด', 'ข้อมูลถึงเดือน', 'รายได้ปีก่อน', 'รายได้ปีนี้', 'รายได้ที่หายไป'];
var FU_MIN_LOST = 30000; // รายได้หายไปขั้นต่ำ (บาท) ที่นับเป็นลูกค้าที่ควรติดตาม — ผู้ใช้กำหนด 2026-12-27 · ต้องตรงกับ Module_RevenueSummary.html
var FU_GROUPS = ['ผู้เริ่มขายออนไลน์', 'ส่งเป็นประจำ', 'ส่งตามฤดูกาล', 'ส่งไม่สม่ำเสมอ', 'หยุดส่ง'];
function absToYm_(a) { return Math.floor(a / 12) + '-' + ('0' + (a % 12 + 1)).slice(-2); }
function followupDigestYm_(now) {
  var p = Utilities.formatDate(now || new Date(), 'Asia/Bangkok', 'yyyy-MM-dd').split('-');
  return Number(p[2]) >= 5 ? p[0] + '-' + p[1] : '';
}
// คืน true = มีสรุปของเดือนนี้แล้ว · false = คนอื่นกำลังสร้าง
function followupDigestEnsure_(ym) {
  var props = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  if (!ym || (props.getProperty('FU_DIGEST_YM') || '') >= ym) return true;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return false;
  try {
    if (cache.get('fu_digest_busy')) return false;
    cache.put('fu_digest_busy', '1', 600); // ล้มเหลวกลางทาง = ลองใหม่ได้หลัง 10 นาที
  } finally { lock.releaseLock(); }
  var full = revenueReportFull_();
  if (full.status !== 'success') throw new Error(full.message);
  var teams = {}, tg = getRevenueTargets_();
  if (tg.status !== 'success') throw new Error(tg.message);
  tg.data.slice(1).forEach(function (t) { if (String(t[6]).trim()) teams[String(t[2]).trim()] = 1; }); // หน้าเว็บไม่แสดงที่ทำการที่ไม่มีทีม
  var rows = full.data.filter(function (r) { return teams[String(r[0] || '').trim().substring(0, 5)]; });
  var cur = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1;
  var an = custAnalyze_(rows, cur, true), ref = absToYm_(an.ref);
  if (!an.list.length) throw new Error('ไม่มีข้อมูลรายได้สำหรับสรุปลูกค้าติดตาม');
  var out = an.list.filter(function (c) { return c.follow; }).sort(custFollowSort_).map(function (c) {
    return [ym, c.zip, c.office.replace(/^\d{5}\s*/, ''), c.member, c.name, FU_GROUPS[c.group], absToYm_(c.last), ref, Math.round(c.ly), Math.round(c.cy), Math.round(c.lost)];
  });
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID), sh = ss.getSheetByName(FU_SHEET);
  if (!sh) {
    sh = ss.insertSheet(FU_SHEET);
    sh.getRange(1, 1, 1, FU_HEADERS.length).setValues([FU_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  var last = sh.getLastRow(); // ล้างของเดือนเดียวกันที่ค้างจากครั้งก่อนที่ล้มเหลว (อยู่ท้ายชีตเสมอ)
  if (last > 1) {
    var k = sh.getRange(2, 1, last - 1, 1).getDisplayValues(), keep = k.length;
    while (keep > 0 && k[keep - 1][0] === ym) keep--;
    if (keep < k.length) { sh.getRange(keep + 2, 1, k.length - keep, FU_HEADERS.length).clearContent(); last = keep + 1; }
  }
  if (out.length) {
    var need = last + out.length - sh.getMaxRows();
    if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need);
    sh.getRange(last + 1, 1, out.length, 8).setNumberFormat('@');
    sh.getRange(last + 1, 1, out.length, FU_HEADERS.length).setValues(out);
    SpreadsheetApp.flush();
  }
  props.setProperty('FU_DIGEST_YM', ym);
  cache.remove('fu_digest_busy');
  return true;
}
// fullYm = 'yyyy-MM' ส่งทุกรายการของเดือนนั้น (ส่งออก Excel) · ไม่ระบุ = ทุกเดือน เดือนละ 100 รายแรก
function getMyFollowupDigest_(actor, fullYm) {
  try {
    var login = String((actor && actor.user) || '').trim().toLowerCase(), zip = String((actor && actor.zipcode) || '').trim();
    if (login !== 'viewer' && !revisitBellAllowed_(actor)) return { status: 'success', items: [] };
    var ready = followupDigestEnsure_(followupDigestYm_());
    var props = PropertiesService.getScriptProperties(), ck = 'fu_digest_rows_' + (props.getProperty('FU_DIGEST_YM') || '');
    var hit = getChunkedCache_(ck), rows;
    if (hit) rows = JSON.parse(hit);
    else {
      var sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(FU_SHEET);
      rows = sh && sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, FU_HEADERS.length).getValues() : [];
      var yms = {}; rows.forEach(function (r) { yms[r[0]] = 1; });
      var keep = Object.keys(yms).sort().slice(-3); // 3 เดือนล่าสุด
      rows = rows.filter(function (r) { return keep.indexOf(String(r[0])) !== -1; });
      if (ready) putChunkedCache_(ck, JSON.stringify(rows), 21600);
    }
    var all = login === 'admin' || login === 'viewer', by = {};
    rows.forEach(function (r) {
      if ((Number(r[10]) || 0) < FU_MIN_LOST) return; // สรุปที่เก็บไว้ก่อนมีเกณฑ์ขั้นต่ำ
      if ((fullYm && String(r[0]) !== String(fullYm)) || (!all && !revInScope_(zip, r[1]))) return;
      var d = by[r[0]] || (by[r[0]] = { ym: r[0], ref: r[7], total: 0, stopped: 0, lost: 0, rows: [] });
      d.total++; d.lost += Number(r[10]) || 0; if (r[5] === 'หยุดส่ง') d.stopped++;
      if (fullYm || d.rows.length < 100) d.rows.push(login === 'viewer' ? [r[1], r[2], revMaskMember_(r[3]), revMaskName_(r[4])].concat(r.slice(5)) : r.slice(1));
    });
    return {
      status: 'success', pending: !ready, read: props.getProperty('FU_READ_' + login) || '',
      items: Object.keys(by).sort().reverse().map(function (k) { return by[k]; })
    };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getMyFollowupDigest_');
    return { status: 'error', message: e.toString() };
  }
}
function markFollowupDigestRead_(payload, actor) {
  var ym = String((payload && payload.ym) || ''), login = String((actor && actor.user) || '').trim().toLowerCase();
  if (!login || !/^20\d{2}-\d{2}$/.test(ym)) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
  var props = PropertiesService.getScriptProperties(), k = 'FU_READ_' + login;
  if ((props.getProperty(k) || '') < ym) props.setProperty(k, ym);
  return { status: 'success' };
}

// วิเคราะห์ลูกค้ารายคนจากแถวรายได้ (สูตรเดียวกัน 2 ที่: Code.js custAnalyze_ และ Module_RevenueSummary.html — แก้แล้วต้องแก้ให้ตรงกัน)
// curAbs = ปี ค.ศ. * 12 + เดือน (0-11) ของวันนี้ · เดือนปัจจุบันยังไม่ครบ จึงเทียบถึงเดือนก่อนหน้า (ref)
// กลุ่ม: 0 ผู้เริ่มขายออนไลน์ (เริ่มไม่เกิน 6 เดือน) · 1 ส่งเป็นประจำ (>= 9 ใน 12 เดือน) · 2 ส่งตามฤดูกาล (เดือนเดิมทั้ง 2 ปี มีช่วงเว้น) · 3 ส่งไม่สม่ำเสมอ · 4 หยุดส่ง (ไม่ส่ง >= 3 เดือน)
// follow = หยุดส่ง หรือรายได้ลดเกิน 30% เทียบช่วงเดือนเดียวกันของปีก่อน (ลูกค้าตามฤดูกาลดูเฉพาะเมื่ออยู่ในช่วงส่ง) และรายได้หายไปตั้งแต่ FU_MIN_LOST บาท
function custAnalyze_(rows, curAbs, byOffice, lastAbs) { // lastAbs = เดือนล่าสุดของข้อมูลก่อนกรอง (กรองเฉพาะลูกค้าที่หยุดส่ง ต้องยังนับว่าหยุดส่ง)
  var TH = { 'มกราคม': 0, 'กุมภาพันธ์': 1, 'มีนาคม': 2, 'เมษายน': 3, 'พฤษภาคม': 4, 'มิถุนายน': 5, 'กรกฎาคม': 6, 'สิงหาคม': 7, 'กันยายน': 8, 'ตุลาคม': 9, 'พฤศจิกายน': 10, 'ธันวาคม': 11 };
  var MEM = /^THP-?\d|^\d{7,}$/i, BAD = /^(-|ไม่บันทึกบัตร|ไม่ระบุ|ไม่ทราบ|ไม่พกบัตร.*|THP-?\d.*|EVENT\b.*|.*ส่วนลด.*)?$/i;
  var map = {}, maxAbs = lastAbs >= 0 ? Math.min(lastAbs, curAbs) : -1, i, k, a;
  for (i = 0; i < rows.length; i++) {
    var r = rows[i], mi = TH[String(r[5]).trim()], y = parseInt(r[6], 10);
    if (mi === undefined || isNaN(y)) continue;
    if (y > 2400) y -= 543;
    var rev = typeof r[8] === 'number' ? r[8] : (parseFloat(String(r[8]).replace(/,/g, '')) || 0);
    var mem = String(r[2] || '').trim(), nm = String(r[1] || '').trim();
    if (!MEM.test(mem)) { if (/^THP-?\d/i.test(nm)) mem = nm; else continue; }
    var off = String(r[0] || '').trim(), zip = off.substring(0, 5), key = byOffice ? mem + '|' + zip : mem;
    a = y * 12 + mi;
    if (rev > 0 && a > maxAbs && a <= curAbs) maxAbs = a;
    var c = map[key] || (map[key] = { key: key, member: mem, zip: zip, office: off, team: String(r[10] || ''), nm: {}, offs: {}, svc: {}, m: {} });
    c.m[a] = (c.m[a] || 0) + rev;
    c.offs[off] = (c.offs[off] || 0) + rev;
    c.svc[r[4]] = (c.svc[r[4]] || 0) + rev;
    if (!BAD.test(nm)) c.nm[nm] = (c.nm[nm] || 0) + Math.max(rev, 1);
  }
  var ref = Math.min(maxAbs, curAbs - 1), jan = ref - (ref % 12), next = (curAbs + 1) % 12, list = [];
  var top = function (o) { var b = '', v = -Infinity; for (var x in o) if (o[x] > v) { v = o[x]; b = x; } return b; };
  for (k in map) {
    var d = map[k], first = Infinity, last = -1, S = [], inA = 0, inB = 0, both = 0, any = 0;
    for (a in d.m) if (d.m[a] > 0) { a = Number(a); if (a < first) first = a; if (a > last) last = a; }
    if (last < 0) continue;
    for (i = 0; i < 12; i++) {
      var A = d.m[ref - i] > 0, B = d.m[ref - i - 12] > 0;
      if (A) inA++; if (B) inB++; if (A && B) both++; if (A || B) { any++; S[(ref - i) % 12] = true; }
    }
    var gap = 0, run = 0;
    for (i = 0; i < 24; i++) { run = S[i % 12] ? 0 : run + 1; if (run > gap) gap = run; }
    var idle = last <= ref - 3;
    var seasonal = inA > 0 && inA <= 8 && inB > 0 && inB <= 8 && both / any >= 0.5 && gap >= 3;
    d.group = !idle && first > ref - 6 ? 0 : !idle && inA >= 9 ? 1 : seasonal ? 2 : idle ? 4 : 3;
    d.cy = 0; d.ly = 0;
    for (a = jan; a <= ref; a++) { d.cy += d.m[a] || 0; d.ly += d.m[a - 12] || 0; }
    d.lost = Math.max(0, d.ly - d.cy);
    var drop = d.ly > 0 && d.cy < d.ly * 0.7;
    d.follow = Math.round(d.lost) >= FU_MIN_LOST && (d.group === 4 || (d.group === 2 ? drop && !!S[ref % 12] : drop));
    d.first = first; d.last = last;
    d.name = top(d.nm) || d.member;
    if (!byOffice) { d.office = top(d.offs); d.zip = d.office.substring(0, 5); }
    if (d.group === 2 && S[next] && !S[(next + 11) % 12]) { // จะเริ่มช่วงส่งเดือนหน้า
      d.season = { from: next, to: next, est: 0 };
      for (i = 0; i < 12 && S[(next + i) % 12]; i++) { d.season.to = (next + i) % 12; d.season.est += d.m[curAbs + 1 + i - 12] || d.m[curAbs + 1 + i - 24] || 0; }
    }
    list.push(d);
  }
  return { ref: ref, list: list };
}
function custFollowSort_(a, b) { return b.lost - a.lost || (b.cy + b.ly) - (a.cy + a.ly); }

// ==========================================
// 📦 SECTION: AI Revenue Analysis (รายงานวิเคราะห์รายได้ด้วย Gemini สำหรับนำเสนอหัวหน้า)
// ==========================================
// ระบบคำนวณตัวเลขทั้งหมดเอง แล้วให้ Gemini เขียนบทวิเคราะห์จากตัวเลขเท่านั้น (กัน AI คิดเลขผิด)
// ต้องตั้ง Script Properties: GEMINI_API_KEY (และ GEMINI_MODEL ถ้าต้องการเปลี่ยนรุ่น)
var AI_REPORT_CACHE_TTL = 1800; // 30 นาที

// ขอบเขตข้อมูลรายได้ (ผู้ใช้กำหนด 2026-12-27): ปจ. เห็นทุกที่ทำการในจังหวัด ยกเว้น ศป.อุบลราชธานี (34010) / ศป.สกลนคร (47010) ซึ่งเห็นเฉพาะของตนเอง
// office = รหัสไปรษณีย์ หรือชื่อที่ทำการที่ขึ้นต้นด้วยรหัส · หน้าเว็บใช้กติกาเดียวกันที่ thpRevInScope (Module_Revenue)
var REV_SEPARATE_ZIPS = ['34010', '47010'];
function revInScope_(userZip, office) {
  var u = String(userZip || '').trim(), z = String(office || '').trim().substring(0, 5), hub = PROVINCIAL_HUBS[u];
  if (!u || !z) return false;
  return hub ? contractProvinceOfZip_(z) === hub.province && REV_SEPARATE_ZIPS.indexOf(z) === -1 : z === u; // รวมที่ทำการรหัสพิเศษ เช่น 00074
}
var PROVINCIAL_HUBS = {
  '33000': { prefix: '33', province: 'ศรีสะเกษ' },
  '34000': { prefix: '34', province: 'อุบลราชธานี' },
  '35000': { prefix: '35', province: 'ยโสธร' },
  '37000': { prefix: '37', province: 'อำนาจเจริญ' },
  '47000': { prefix: '47', province: 'สกลนคร' },
  '48000': { prefix: '48', province: 'นครพนม' },
  '49000': { prefix: '49', province: 'มุกดาหาร' }
};

/**
 * 💡 บันทึกสถิติการใช้งาน AI วิเคราะห์รายได้ในแต่ละเดือน
 * บันทึกลง Google Sheet: (1) สรุปรายเดือน 'สรุปการใช้งาน AI รายเดือน' และ (2) ละเอียด 'ประวัติการใช้งาน AI'
 * เริ่มต้นบันทึกใน SERVICES_SS_ID (หรือกำหนด AI_STATS_SS_ID ใน Script Properties ได้)
 */
function recordAiUsage_(requestingUser, scope, periodDesc, isNewAnalysis, modelName, status) {
  var lock = LockService.getScriptLock();
  try {
    lock.tryLock(10000);

    var now = new Date();
    var timeZone = "Asia/Bangkok";
    var timestampStr = Utilities.formatDate(now, timeZone, "dd/MM/yyyy HH:mm:ss");
    var monthKey = Utilities.formatDate(now, timeZone, "yyyy-MM");

    var THAI_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    var mIdx = parseInt(Utilities.formatDate(now, timeZone, "MM"), 10) - 1;
    var thaiYear = parseInt(Utilities.formatDate(now, timeZone, "yyyy"), 10) + 543;
    var thaiMonthName = THAI_MONTHS[mIdx] + " " + thaiYear;

    var login = (requestingUser && requestingUser.user) ? String(requestingUser.user).trim() : 'ไม่ระบุ';
    var scopeName = scope === 'ALL' ? 'ภาพรวมทั้งภาค ปข.10' : (PROVINCIAL_HUBS[scope] ? ('จังหวัด' + PROVINCIAL_HUBS[scope].province) : ('ที่ทำการ ' + scope));

    var ssId = PropertiesService.getScriptProperties().getProperty('AI_STATS_SS_ID') || SERVICES_SS_ID;
    var ss = SpreadsheetApp.openById(ssId);

    // 1. ชีต "สรุปการใช้งาน AI รายเดือน"
    var summarySheet = ss.getSheetByName('สรุปการใช้งาน AI รายเดือน');
    if (!summarySheet) {
      summarySheet = ss.insertSheet('สรุปการใช้งาน AI รายเดือน');
      summarySheet.getRange(1, 1, 1, 6).setValues([[
        "เดือน-ปี (Key)", "เดือน (ภาษาไทย)", "จำนวนครั้งที่ AI วิเคราะห์ (ครั้ง)", "จำนวนครั้งที่ดูจากแคช (ครั้ง)", "รวมทั้งหมด (ครั้ง)", "อัปเดตล่าสุด"
      ]]);
      summarySheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#fed7aa").setFontColor("#9a3412");
      summarySheet.setFrozenRows(1);
      try {
        summarySheet.setColumnWidth(1, 120);
        summarySheet.setColumnWidth(2, 160);
        summarySheet.setColumnWidth(3, 190);
        summarySheet.setColumnWidth(4, 180);
        summarySheet.setColumnWidth(5, 140);
        summarySheet.setColumnWidth(6, 170);
      } catch (_) {}
    }

    var summaryData = summarySheet.getDataRange().getValues();
    var targetRowIdx = -1;
    for (var i = 1; i < summaryData.length; i++) {
      if (String(summaryData[i][0]).trim() === monthKey) {
        targetRowIdx = i + 1;
        break;
      }
    }

    var currentApiCalls = 0;
    var currentCacheHits = 0;
    var currentTotal = 0;

    if (targetRowIdx > 0) {
      currentApiCalls = parseInt(summaryData[targetRowIdx - 1][2], 10) || 0;
      currentCacheHits = parseInt(summaryData[targetRowIdx - 1][3], 10) || 0;

      if (isNewAnalysis) {
        currentApiCalls++;
      } else {
        currentCacheHits++;
      }
      currentTotal = currentApiCalls + currentCacheHits;

      summarySheet.getRange(targetRowIdx, 3, 1, 4).setValues([[
        currentApiCalls,
        currentCacheHits,
        currentTotal,
        timestampStr
      ]]);
    } else {
      currentApiCalls = isNewAnalysis ? 1 : 0;
      currentCacheHits = isNewAnalysis ? 0 : 1;
      currentTotal = 1;

      summarySheet.appendRow([
        monthKey,
        thaiMonthName,
        currentApiCalls,
        currentCacheHits,
        currentTotal,
        timestampStr
      ]);
    }

    // 2. ชีต "ประวัติการใช้งาน AI" (Detailed Log)
    var logSheet = ss.getSheetByName('ประวัติการใช้งาน AI');
    if (!logSheet) {
      logSheet = ss.insertSheet('ประวัติการใช้งาน AI');
      logSheet.getRange(1, 1, 1, 9).setValues([[
        "วัน-เวลา", "เดือน-ปี (Key)", "เดือน (ภาษาไทย)", "ผู้ใช้งาน", "รหัสไปรษณีย์ / พื้นที่", "ช่วงเวลาที่วิเคราะห์", "ประเภทการเรียก", "โมเดล AI", "สถานะ"
      ]]);
      logSheet.getRange(1, 1, 1, 9).setFontWeight("bold").setBackground("#fed7aa").setFontColor("#9a3412");
      logSheet.setFrozenRows(1);
      try {
        logSheet.setColumnWidth(1, 160);
        logSheet.setColumnWidth(2, 110);
        logSheet.setColumnWidth(3, 150);
        logSheet.setColumnWidth(4, 150);
        logSheet.setColumnWidth(5, 180);
        logSheet.setColumnWidth(6, 280);
        logSheet.setColumnWidth(7, 180);
        logSheet.setColumnWidth(8, 140);
        logSheet.setColumnWidth(9, 140);
      } catch (_) {}
    }

    logSheet.appendRow([
      timestampStr,
      monthKey,
      thaiMonthName,
      login,
      scopeName,
      periodDesc || "-",
      isNewAnalysis ? "วิเคราะห์ใหม่ (Gemini API)" : "ดึงจากแคช (Cache)",
      isNewAnalysis ? (modelName || "-") : "-",
      status || "สำเร็จ"
    ]);

    return {
      monthKey: monthKey,
      monthName: thaiMonthName,
      apiCalls: currentApiCalls,
      cacheHits: currentCacheHits,
      total: currentTotal,
      lastUpdated: timestampStr
    };
  } catch (err) {
    console.error("recordAiUsage_ error: " + err);
    return null;
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/**
 * 💡 ดึงข้อมูลสถิติการใช้งาน AI วิเคราะห์รายได้ในแต่ละเดือน
 */
function getAiUsageStats_() {
  try {
    var ssId = PropertiesService.getScriptProperties().getProperty('AI_STATS_SS_ID') || SERVICES_SS_ID;
    var ss = SpreadsheetApp.openById(ssId);
    var summarySheet = ss.getSheetByName('สรุปการใช้งาน AI รายเดือน');

    var now = new Date();
    var timeZone = "Asia/Bangkok";
    var currentMonthKey = Utilities.formatDate(now, timeZone, "yyyy-MM");
    var THAI_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    var mIdx = parseInt(Utilities.formatDate(now, timeZone, "MM"), 10) - 1;
    var thaiYear = parseInt(Utilities.formatDate(now, timeZone, "yyyy"), 10) + 543;
    var currentThaiMonthName = THAI_MONTHS[mIdx] + " " + thaiYear;

    var currentMonthStats = {
      monthKey: currentMonthKey,
      monthName: currentThaiMonthName,
      apiCalls: 0,
      cacheHits: 0,
      total: 0,
      lastUpdated: '-'
    };

    var list = [];
    if (summarySheet) {
      var data = summarySheet.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        var row = data[i];
        var mKey = String(row[0] || '').trim();
        if (!mKey) continue;
        var item = {
          monthKey: mKey,
          monthName: String(row[1] || ''),
          apiCalls: parseInt(row[2], 10) || 0,
          cacheHits: parseInt(row[3], 10) || 0,
          total: parseInt(row[4], 10) || 0,
          lastUpdated: String(row[5] || '')
        };
        list.push(item);
        if (mKey === currentMonthKey) {
          currentMonthStats = item;
        }
      }
    }

    return {
      status: 'success',
      currentMonth: currentMonthStats,
      monthlySummary: list
    };
  } catch (err) {
    console.error("getAiUsageStats_ error: " + err);
    return { status: 'error', message: err.toString() };
  }
}

// ตัวกรองจากหน้าสรุปการใช้บริการ (options.filters) — ใช้กติกาเดียวกับ applyRevenueFilters ใน Module_Revenue.html · ไม่ได้กรอง = null
function revCleanFilters_(f) {
  if (!f || typeof f !== 'object') return null;
  var txt = function (v) { return String(v || '').trim().substring(0, 200); };
  var arr = function (v) { return Array.isArray(v) ? v.slice(0, 200).map(txt).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).sort() : null; };
  var o = { office: txt(f.office).toLowerCase(), customer: txt(f.customer).toLowerCase(), member: txt(f.member).toLowerCase(), teams: arr(f.teams), levels: arr(f.levels), services: arr(f.services), provs: arr(f.provs) };
  return o.office || o.customer || o.member || o.teams || o.levels || o.services || o.provs ? o : null;
}
function revFilterText_(f) {
  if (!f) return '';
  var list = function (a) { return a.slice(0, 6).join(', ') + (a.length > 6 ? ' และอีก ' + (a.length - 6) + ' รายการ' : ''); };
  return [['ที่ทำการ: ', f.office], ['จังหวัด: ', f.provs && list(f.provs)], ['ทีม: ', f.teams && list(f.teams)], ['บริการ: ', f.services && list(f.services)], ['ระดับลูกค้า: ', f.levels && list(f.levels)], ['ลูกค้า: ', f.customer], ['รหัสสมาชิก: ', f.member]]
    .filter(function (x) { return x[1]; }).map(function (x) { return x[0] + x[1]; }).join(' · ');
}
// คืน { rows, refRows, noTarget, tgtOk } · noTarget = กรองระดับลูกค้า/บริการ เทียบเป้าของทั้งที่ทำการไม่ได้
function revApplyFilters_(rows, f, targets) {
  f = f || { office: '', customer: '', member: '', teams: null, levels: null, services: null, provs: null }; // ไม่ได้กรอง: ยังต้องตัดที่ทำการที่ไม่มีทีม เหมือนหน้าเว็บ
  var teamYm = {}, teamZip = {};
  targets.forEach(function (t) {
    var y = parseInt(t[0], 10); if (y > 2500) y -= 543;
    var z = String(t[2]).trim(), tm = String(t[6]).trim();
    if (!z || !tm) return;
    teamZip[z] = tm; teamYm[y + '_' + String(t[1]).trim() + '_' + z] = tm;
  });
  var terms = [];
  f.office.split(/[,;\n]+/).map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (t) {
    var w = t.split(/\s+/); terms = terms.concat(w.every(function (x) { return /^\d+$/.test(x); }) ? w : [t]);
  });
  var offOk = function (s) { s = String(s || '').toLowerCase(); return !f.office || terms.some(function (t) { return s.indexOf(t) !== -1; }); };
  var has = function (a, v) { return !a || a.indexOf(v) !== -1; };
  var provOk = function (z) { if (!f.provs) return true; var p = contractProvinceOfZip_(z); return f.provs.indexOf(Object.keys(PROVINCIAL_HUBS).some(function (k) { return PROVINCIAL_HUBS[k].province === p; }) ? p : 'อื่นๆ') !== -1; };
  var zips = {};
  var teamOf = function (r) { var z = String(r[0] || '').trim().substring(0, 5); return teamYm[String(r[6]).trim() + '_' + String(r[5]).trim() + '_' + z] || teamZip[z] || ''; };
  var out = rows.filter(function (r) {
    var z = String(r[0] || '').trim().substring(0, 5), tm = teamOf(r);
    if (!tm || !has(f.teams, tm) || !provOk(z) || !offOk(r[0])) return false;
    if (f.customer && String(r[1]).toLowerCase().indexOf(f.customer) === -1) return false;
    if (f.member && String(r[2]).toLowerCase().indexOf(f.member) === -1) return false;
    if (!has(f.levels, String(r[3])) || !has(f.services, String(r[4]).trim())) return false;
    zips[z] = 1;
    return true;
  });
  return {
    rows: out, refRows: rows, teamOf: teamOf, noTarget: !!(f.customer || f.member || f.levels || f.services),
    tgtOk: function (z, name, tm) { tm = tm || teamZip[z]; return !!tm && has(f.teams, tm) && provOk(z) && (!f.office || !!zips[z] || offOk(z + ' - ' + name)); }
  };
}

// options.month: 0-11 = วิเคราะห์เฉพาะเดือนนั้น (เทียบเดือนเดียวกันปีก่อน), ไม่ระบุ/'all' = สะสมทั้งปี
function getRevenueAnalysisReport_(requestingUser, options) {
  // Apps Script ตัดการทำงานที่ 6 นาที ถ้าถูกตัด เว็บจะได้แค่ "Failed to fetch" จึงกันเวลาไว้ให้ตอบกลับเป็นข้อความได้ทัน
  var startedAt = Date.now();
  try {
    var login = (requestingUser && requestingUser.user) ? String(requestingUser.user).trim().toLowerCase() : '';
    var scope = (login === 'admin' || login === 'viewer') ? 'ALL' : String((requestingUser && requestingUser.zipcode) || '').trim();
    if (!scope) return { status: 'error', message: 'ไม่พบรหัสไปรษณีย์ของผู้ใช้' };

    var sel = parseAnalysisPeriod_(options);
    var periodKeyPart = sel.kind === 'range' ? ('range_' + sel.year + '_' + sel.from + '_' + sel.to) : (sel.kind + '_' + sel.year + '_' + sel.index);
    var filters = revCleanFilters_(options && options.filters), filterText = revFilterText_(filters);
    var filterKey = filters ? '_f' + Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(filters), Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('') : '';
    var cacheKey = 'ai_rev_v34_' + getHomeRevCacheVersion_() + '_' + scope + (login === 'viewer' ? '_v' : '') + '_' + periodKeyPart + filterKey;
    var cached = getChunkedCache_(cacheKey);
    if (cached) {
      var cachedResult = JSON.parse(cached);
      try {
        var periodDesc = (cachedResult.stats && cachedResult.stats.period) ? describeAnalysisPeriod_(cachedResult.stats.period) : ('ช่วง ' + periodKeyPart);
        if (filters) periodDesc += ' · ตามตัวกรอง';
        var usage = recordAiUsage_(requestingUser, scope, periodDesc, false, '-', 'สำเร็จ (จากแคช)');
        if (usage) cachedResult.aiUsage = usage;
      } catch (logErr) {
        console.warn('recordAiUsage_ (cache hit) error: ' + logErr);
      }
      return cachedResult;
    }

    var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
    if (!apiKey) return { status: 'error', message: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Script Properties' };

    var full = revenueReportFull_();
    if (!full || full.status !== 'success') return full;
    var allRows = login === 'viewer' ? revMaskRows_(full.data).data : full.data; // viewer: ปิดบังชื่อลูกค้า (PDPA)
    var memberToRealName = buildMemberToRealNameMap_(allRows);

    var rows = allRows;
    if (scope !== 'ALL') {
      if (PROVINCIAL_HUBS[scope]) {
        var hub = PROVINCIAL_HUBS[scope];
        rows = rows.filter(function(r) { return revInScope_(scope, r[0]); });
      } else {
        rows = rows.filter(function(r) { return String(r[0] || '').substring(0, 5) === scope; });
      }
    }

    var tg = getRevenueTargets_();
    if (!tg || tg.status !== 'success') return { status: 'error', message: 'อ่านข้อมูลทีมจากชีตเป้าหมายไม่สำเร็จ กรุณาลองใหม่' };
    var flt = revApplyFilters_(rows, filters, tg.data.slice(1));
    rows = flt.rows;
    var stats = buildRevenueAnalysisStats_(rows, scope, sel, memberToRealName, flt);
    stats.scope = scope;
    stats.filterText = filterText;
    stats.noTarget = flt.noTarget;
    if (filters && !stats.overall.ytd && !stats.overall.lastYear) return { status: 'error', message: 'ไม่พบข้อมูลรายได้ตามตัวกรองที่เลือก (' + filterText + ') ในช่วงเวลานี้ กรุณาปรับตัวกรองหรือช่วงเวลา' };
    var modelName = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || 'gemini-3.8-flash';
    var ai = callGeminiForRevenueReport_(stats, apiKey, startedAt + 270 * 1000);

    var periodDesc = describeAnalysisPeriod_(stats.period) + (filters ? ' · ตามตัวกรอง' : '');
    var usageStats = null;
    try {
      usageStats = recordAiUsage_(requestingUser, scope, periodDesc, true, lastGeminiModelUsed_ || modelName, 'สำเร็จ');
    } catch (logErr) {
      console.warn('recordAiUsage_ (new analysis) error: ' + logErr);
    }

    var result = {
      status: 'success',
      generatedAt: Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm"),
      scope: scope,
      stats: stats,
      ai: ai,
      aiUsage: usageStats
    };
    putChunkedCache_(cacheKey, JSON.stringify(result), AI_REPORT_CACHE_TTL);
    return result;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    try {
      recordAiUsage_(requestingUser, scope, (typeof periodDesc !== 'undefined' ? periodDesc : 'เกิดข้อผิดพลาด'), true, '-', 'ข้อผิดพลาด: ' + e.message);
    } catch (_) {}
    return { status: 'error', message: e.toString() };
  }
}

// ช่วงวิเคราะห์จากหน้าเว็บ: options.period = 'ytd' | 'm:<ปี ค.ศ.>:<0-11>' | 'q:<ปี>:<1-4>' | 'y:<ปี>' | 'r:<ปี>:<จาก 0-11>:<ถึง 0-11>'
// (รองรับ options.month แบบเดิม = เดือนของปีปัจจุบัน)
function parseAnalysisPeriod_(options) {
  var nowYear = parseInt(Utilities.formatDate(new Date(), "Asia/Bangkok", "yyyy"), 10);
  var sel = { kind: 'ytd', year: nowYear, index: 0, from: 0, to: 0 };
  var p = options && options.period ? String(options.period) : '';
  if (!p && options && options.month !== undefined && options.month !== 'all' && options.month !== '') p = 'm:' + nowYear + ':' + options.month;
  var parts = p.split(':');
  var y = parseInt(parts[1], 10), n = parseInt(parts[2], 10);
  if (parts[0] === 'm' && y && n >= 0 && n <= 11) sel = { kind: 'month', year: y, index: n, from: n, to: n };
  else if (parts[0] === 'q' && y && n >= 1 && n <= 4) sel = { kind: 'quarter', year: y, index: n, from: (n - 1) * 3, to: (n - 1) * 3 + 2 };
  else if (parts[0] === 'y' && y) sel = { kind: y === nowYear ? 'ytd' : 'year', year: y, index: 0, from: 0, to: 11 };
  else if (parts[0] === 'r' && y) {
    var f = parseInt(parts[2], 10), t = parseInt(parts[3], 10);
    if (isNaN(f) || f < 0) f = 0;
    if (isNaN(t) || t > 11) t = 11;
    if (f > t) { var tmp = f; f = t; t = tmp; }
    f = Math.max(0, Math.min(11, f));
    t = Math.max(0, Math.min(11, t));
    sel = { kind: 'range', year: y, from: f, to: t, index: f };
  }
  return sel;
}

// ฟังก์ชัน: สร้างแผนที่เชื่อมโยงรหัสสมาชิก THP- กับชื่อจริงของลูกค้าที่ถูกต้องที่สุด
function buildMemberToRealNameMap_(rows) {
  var memberScores = {};
  var NOT_NAME_REGEX = /^(-|ไม่บันทึกบัตร|ไม่ระบุ|ไม่ทราบ|ไม่พกบัตร|ไม่พกบัตรประชาชน)$/;
  var POLICE = /^(กองบังคับการตำรวจ|สถานีตำรวจ|กองกำกับการ|สำนักงานตำรวจ)/;
  var EVENT_REGEX = /^(EVENT\b|ส่วนลด)/i;

  if (!rows || !rows.length) return {};

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var mem = String(r[2] || '').trim();
    var name = String(r[1] || '').trim();
    if (!/^THP-\d+/i.test(mem) && /^THP-\d+/i.test(name)) {
      mem = name;
    }
    if (!/^THP-\d+/i.test(mem)) continue;

    // กรองชื่อที่ไม่ใช่ชื่อลูกค้าจริง (เช่น รหัสสมาชิก, ข้อความระบบ, แคมเปญส่วนลด)
    if (!name || NOT_NAME_REGEX.test(name) || POLICE.test(name) || /^THP-\d+/i.test(name) || EVENT_REGEX.test(name) || name.indexOf('ส่วนลด') !== -1) {
      continue;
    }

    if (!memberScores[mem]) memberScores[mem] = {};
    var val = parseFloat(String(r[8]).replace(/,/g, '')) || 0;
    memberScores[mem][name] = (memberScores[mem][name] || 0) + (val > 0 ? val : 1);
  }

  var memberToRealName = {};
  var keys = Object.keys(memberScores);
  for (var k = 0; k < keys.length; k++) {
    var memId = keys[k];
    var names = Object.keys(memberScores[memId]);
    if (names.length === 1) {
      memberToRealName[memId] = names[0];
    } else if (names.length > 1) {
      names.sort(function(a, b) { return memberScores[memId][b] - memberScores[memId][a]; });
      memberToRealName[memId] = names[0];
    }
  }

  // เติมเต็มชื่อลูกค้าจากฐานข้อมูล ปก. (PK_SS_ID) เพิ่มเติมสำหรับรหัสที่ยังไม่มีชื่อจริงในประวัติ Tableau
  try {
    if (typeof getInactiveCustomersPK_ === 'function') {
      var pkRes = getInactiveCustomersPK_();
      if (pkRes && pkRes.status === 'success' && pkRes.data) {
        for (var p = 0; p < pkRes.data.length; p++) {
          var item = pkRes.data[p];
          var m = String(item.memberCode || '').trim();
          var n = String(item.name || '').trim();
          if (/^THP-\d+/i.test(m) && n && !memberToRealName[m]) {
            memberToRealName[m] = n;
          }
        }
      }
    }
  } catch (pkErr) {}

  return memberToRealName;
}

// flt = ผลจาก revApplyFilters_ (ไม่ระบุ = ไม่ได้กรอง)
function buildRevenueAnalysisStats_(rows, scope, sel, memberToRealName, flt) {
  sel = sel || { kind: 'ytd' };
  memberToRealName = memberToRealName || buildMemberToRealNameMap_(rows);
  var MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  var nowYear = parseInt(Utilities.formatDate(new Date(), "Asia/Bangkok", "yyyy"), 10);
  var curYear = sel.year || nowYear;
  var lyYear = curYear - 1;
  var num = function(v) { return parseFloat(String(v).replace(/,/g, '')) || 0; };
  var yearOf = function(r) { var y = parseInt(r[6], 10); return y > 2500 ? y - 543 : y; };
  var round = function(v) { return Math.round(v); };
  var pct = function(a, b) { return b ? Math.round(((a - b) / b) * 1000) / 10 : null; };

  // 1) รายได้รายเดือน ปีนี้/ปีก่อน
  var monthCur = [], monthLy = [];
  for (var m = 0; m < 12; m++) { monthCur.push(0); monthLy.push(0); }
  rows.forEach(function(r) {
    var mi = MONTHS.indexOf(String(r[5]).trim()); if (mi === -1) return;
    var y = yearOf(r);
    if (y === curYear) monthCur[mi] += num(r[8]);
    else if (y === lyYear) monthLy[mi] += num(r[8]);
  });

  // เดือนล่าสุดที่นำมาเทียบ (กติกาเดียวกับหน้าสรุปการใช้บริการ): เดือนล่าสุดที่มีข้อมูล และไม่นับเดือนปัจจุบันเพราะยังไม่จบเดือน
  // ใช้ข้อมูลก่อนกรอง: ลูกค้าที่กรองไว้อาจหยุดส่งไปแล้ว ไม่ได้แปลว่าข้อมูลเดือนนั้นยังไม่มา
  var nowMi = parseInt(Utilities.formatDate(new Date(), "Asia/Bangkok", "MM"), 10) - 1, nowAbs = nowYear * 12 + nowMi;
  var lastAbs = -1, lastIdx = -1, incompleteMonth = null;
  (flt ? flt.refRows : rows).forEach(function(r) {
    var mi = MONTHS.indexOf(String(r[5]).trim()), y = yearOf(r), a = y * 12 + mi;
    if (mi === -1 || a > nowAbs || !(num(r[8]) > 0)) return;
    if (a > lastAbs) lastAbs = a;
    if (y === curYear && mi > lastIdx) lastIdx = mi;
  });
  if (curYear === nowYear && lastIdx === nowMi && nowMi > 0) { incompleteMonth = MONTHS[nowMi]; lastIdx--; }
  // ต้นปีที่ยังไม่มีเดือนที่จบแล้ว: ใช้ข้อมูลทั้งปีก่อน
  if (sel.kind === 'ytd' && curYear === nowYear && (lastIdx < 0 || nowMi === 0)) {
    return buildRevenueAnalysisStats_(rows, scope, { kind: 'year', year: nowYear - 1, index: 0, from: 0, to: 11 }, memberToRealName, flt);
  }
  var fromIdx = 0, toIdx = lastIdx, selectedIncomplete = false;
  if (sel.kind === 'month') { fromIdx = toIdx = sel.index; }
  else if (sel.kind === 'quarter') { fromIdx = (sel.index - 1) * 3; toIdx = fromIdx + 2; }
  else if (sel.kind === 'year') { fromIdx = 0; toIdx = 11; }
  else if (sel.kind === 'range') { fromIdx = sel.from; toIdx = sel.to; }
  var droppedMonth = incompleteMonth && toIdx >= nowMi && fromIdx < nowMi ? incompleteMonth : null;
  if (sel.kind === 'ytd') droppedMonth = incompleteMonth;
  else if (toIdx > lastIdx) {
    if (fromIdx <= lastIdx) toIdx = lastIdx;
    else if (curYear === nowYear) selectedIncomplete = true; // เลือกเฉพาะเดือนที่ยังไม่จบหรือยังมาไม่ถึง
  }
  var inPeriod = function(r, y) {
    var mi = MONTHS.indexOf(String(r[5]).trim());
    return yearOf(r) === y && mi !== -1 && mi >= fromIdx && mi <= toIdx;
  };

  // 2) เป้าหมายและทีม (จากชีตเป้าหมาย)
  var tgtRes = getRevenueTargets_();
  var targets = (tgtRes && tgtRes.status === 'success') ? tgtRes.data.slice(1) : [];
  var zipTeam = {}, zipTarget = {}, teamTarget = {}, zipProvince = {}, provinceTarget = {}, zipTargetName = {};
  targets.forEach(function(t) {
    var ty = parseInt(t[0], 10); if (ty > 2500) ty -= 543;
    var zip = String(t[2]).trim(); var team = String(t[6]).trim();
    if (flt && !flt.tgtOk(zip, String(t[3] || ''), team)) return;
    if (zip && team) zipTeam[zip] = team;
    // จังหวัดตามชีตเป้าหมาย (ศป.อุบลราชธานี / ศป.สกลนคร แยกเป็นหน่วยของตัวเองอยู่แล้ว)
    var prov = String(t[7] || '').trim();
    if (zip && prov) zipProvince[zip] = prov;
    var offName = String(t[3] || '').trim();
    if (zip && offName) zipTargetName[zip] = offName;
    var mi = MONTHS.indexOf(String(t[1]).trim());
    var inScope = false;
    if (scope === 'ALL') {
      inScope = true;
    } else if (PROVINCIAL_HUBS[scope]) {
      var hub = PROVINCIAL_HUBS[scope];
      inScope = revInScope_(scope, zip);
    } else {
      inScope = (zip === scope);
    }
    if (ty === curYear && mi !== -1 && mi >= fromIdx && mi <= toIdx && inScope && !(flt && flt.noTarget)) {
      zipTarget[zip] = (zipTarget[zip] || 0) + num(t[4]);
      if (team) teamTarget[team] = (teamTarget[team] || 0) + num(t[4]);
      if (prov) provinceTarget[prov] = (provinceTarget[prov] || 0) + num(t[4]);
    }
  });

  // 3) รวมตามมิติต่างๆ (ช่วงเดียวกันของปีนี้เทียบปีก่อน)
  var agg = function(keyFn) {
    var map = {};
    rows.forEach(function(r) {
      var cur = inPeriod(r, curYear), ly = inPeriod(r, lyYear);
      if (!cur && !ly) return;
      var k = keyFn(r); if (!k) return;
      if (!map[k]) map[k] = { name: k, cur: 0, ly: 0 };
      if (cur) map[k].cur += num(r[8]); else map[k].ly += num(r[8]);
    });
    return Object.keys(map).map(function(k) {
      var o = map[k];
      return { name: o.name, ytd: round(o.cur), lastYear: round(o.ly), growthPct: pct(o.cur, o.ly), diff: round(o.cur - o.ly) };
    });
  };
  var zipOf = function(r) { return String(r[0] || '').substring(0, 5); };

  // ข้อมูลระดับลูกค้านับเฉพาะสมาชิกที่มีรหัส THP- (ไม่รวม "ไม่เป็นสมาชิก" และลูกค้าที่ไม่มีรหัส)
  var NOT_CUSTOMER = /^(-|ไม่บันทึกบัตร|ไม่ระบุ|ไม่ทราบ|ไม่พกบัตร|ไม่พกบัตรประชาชน)$/;
  // หน่วยงานตำรวจทุกหน่วย (กองบังคับการ/สถานี/กองกำกับการ/สำนักงานตำรวจ) รวมเป็นลูกค้ารายเดียว และนับเป็นลูกค้าแม้ไม่มีรหัส THP-
  var POLICE = /^(กองบังคับการตำรวจ|สถานีตำรวจ|กองกำกับการ|สำนักงานตำรวจ)/;
  var MEMBER = /^THP-?\d|^\d{7,}$/i, custName = {};
  var nameOf = function(k) { return custName[k] || k; };
  var customerKey = function(r) {
    var rawName = String(r[1] || '').trim();
    if (/Tiktok/i.test(rawName)) return null; // ไม่จัดอันดับ Tiktok
    if (POLICE.test(rawName)) return 'สำนักงานตำรวจแห่งชาติ';

    // แยกตามเลขสมาชิกเหมือนหน้าสรุป (คนละคนที่ชื่อเหมือนกันต้องไม่ถูกรวมยอด)
    var memId = String(r[2] || '').trim();
    if (!MEMBER.test(memId)) { if (!/^THP-?\d/i.test(rawName)) return null; memId = rawName; }
    if (!custName[memId]) custName[memId] = String(memberToRealName[memId] || (NOT_CUSTOMER.test(rawName) ? memId : rawName)).replace(/ #\d+$/, '');
    return memId;
  };

  // รวบรวมชื่อที่ทำการจากข้อมูลจริงใน Tableau
  // เลือกชื่อที่มีจุด (.) เช่น "34000 - ปจ.อุบลราชธานี", "37120 - ปณ.ลืออำนาจ", "34010 - ศป.อุบลราชธานี" เป็นชื่อหลัก
  var zipNamesInRows = {};
  var zipStats = {};
  var officeSrv = {}, officeCust = {}, officeCustSrv = {};
  var teamStats = {}, teamSrv = {};

  rows.forEach(function(r) {
    var z = zipOf(r);
    if (!z || !zipTeam[z]) return;
    var rawName = String(r[0] || '').trim();
    if (rawName) {
      if (!zipNamesInRows[z]) zipNamesInRows[z] = {};
      zipNamesInRows[z][rawName] = (zipNamesInRows[z][rawName] || 0) + 1;
    }
    var cur = inPeriod(r, curYear), ly = inPeriod(r, lyYear);
    if (!cur && !ly) return;
    var val = num(r[8]);
    if (!zipStats[z]) zipStats[z] = { cur: 0, ly: 0 };
    if (cur) zipStats[z].cur += val;
    if (ly) zipStats[z].ly += val;

    // สะสมระดับที่ทำการ (Office-level): บริการ และ ลูกค้า
    var srv = String(r[4] || '').trim() || 'อื่นๆ';
    if (!officeSrv[z]) officeSrv[z] = {};
    if (!officeSrv[z][srv]) officeSrv[z][srv] = { cur: 0, ly: 0 };
    if (cur) officeSrv[z][srv].cur += val; else officeSrv[z][srv].ly += val;

    var c = customerKey(r);
    if (c) {
      if (!officeCust[z]) officeCust[z] = {};
      if (!officeCust[z][c]) officeCust[z][c] = { cur: 0, ly: 0 };
      if (cur) officeCust[z][c].cur += val; else officeCust[z][c].ly += val;

      // สะสมบริการรายลูกค้า (ยกเว้น ตร. ที่เปลี่ยนไปชำระรวมส่วนกลาง) เพื่อวิเคราะห์แนวโน้มการเปลี่ยนกลุ่มบริการ (Service Migration)
      if (c !== 'สำนักงานตำรวจแห่งชาติ') {
        if (!officeCustSrv[z]) officeCustSrv[z] = {};
        if (!officeCustSrv[z][c]) officeCustSrv[z][c] = {};
        if (!officeCustSrv[z][c][srv]) officeCustSrv[z][c][srv] = { cur: 0, ly: 0 };
        if (cur) officeCustSrv[z][c][srv].cur += val; else officeCustSrv[z][c][srv].ly += val;
      }
    }

    // สะสมระดับทีม (Team-level)
    var tm = flt ? flt.teamOf(r) : zipTeam[z];
    if (tm && tm !== 'ไม่ระบุทีม') {
      if (!teamStats[tm]) teamStats[tm] = { cur: 0, ly: 0 };
      if (!teamSrv[tm]) teamSrv[tm] = {};
      if (cur) teamStats[tm].cur += val; else teamStats[tm].ly += val;

      if (!teamSrv[tm][srv]) teamSrv[tm][srv] = { cur: 0, ly: 0 };
      if (cur) teamSrv[tm][srv].cur += val; else teamSrv[tm][srv].ly += val;

    }
  });

  var pickPrimaryOfficeName = function(z) {
    var rawList = Object.keys(zipNamesInRows[z] || {});
    var withDot = rawList.filter(function(n) { return n.indexOf('.') !== -1; });
    var chosen = null;
    if (withDot.length > 0) {
      chosen = withDot.find(function(n) { return / - (ปจ\.|ศป\.|ปณ\.)/.test(n); }) || withDot[0];
    } else if (rawList.length > 0) {
      chosen = rawList[0];
    }
    if (!chosen) {
      var tgtName = zipTargetName[z] || z;
      chosen = z + ' - ' + (tgtName.indexOf('.') !== -1 ? tgtName : 'ปณ.' + tgtName);
    } else if (chosen.indexOf('.') === -1) {
      chosen = chosen.replace(/^(\d{5}\s*-\s*)(?!ป[จณฝ]\.|ศป\.)/, '$1ปณ.');
    }
    return chosen;
  };

  var targetTeams = Object.keys(teamTarget);
  Object.keys(teamStats).forEach(function(tm) {
    if (targetTeams.indexOf(tm) === -1) targetTeams.push(tm);
  });
  if (scope !== 'ALL') {
    if (PROVINCIAL_HUBS[scope]) {
      var hub = PROVINCIAL_HUBS[scope];
      var provTeams = {};
      Object.keys(zipTeam).forEach(function(z) {
        if (revInScope_(scope, z) && zipTeam[z] && zipTeam[z] !== 'ไม่ระบุทีม') {
          provTeams[zipTeam[z]] = true;
        }
      });
      targetTeams = targetTeams.filter(function(tm) { return provTeams[tm]; });
    } else {
      var myTeam = zipTeam[scope];
      targetTeams = myTeam ? [myTeam] : [];
    }
  }

  // ลูกค้าที่ควรติดตามและกลุ่มลูกค้า: เกณฑ์เดียวกับหน้าสรุปการใช้บริการและกล่องข้อความ (custAnalyze_) สถานะ ณ ปัจจุบันเสมอ (ม.ค. ถึงเดือนล่าสุดที่จบแล้ว) แม้เลือกช่วงอื่น
  // ไม่รวมหน่วยงานตำรวจ เพราะย้ายไปชำระที่ส่วนกลาง ไม่ได้หยุดส่งจริง
  var teamRows = rows.filter(function(r) { return zipTeam[zipOf(r)]; });
  var absText = function(a) { return MONTHS[a % 12] + ' ' + (Math.floor(a / 12) + 543); };
  var custOff = custAnalyze_(teamRows, nowAbs, true, lastAbs), custAll = custAnalyze_(teamRows, nowAbs, false, lastAbs);
  var follow = custOff.list.filter(function(d) { return d.follow && !POLICE.test(d.name); }).sort(custFollowSort_).map(function(d) {
    var nm = /^THP-?\d/i.test(d.name) && memberToRealName[d.member] ? memberToRealName[d.member] : d.name;
    return {
      name: nm.replace(/ #\d+$/, ''), zip: d.zip, office: pickPrimaryOfficeName(d.zip), group: FU_GROUPS[d.group],
      services: Object.keys(d.svc).filter(function(s) { return d.svc[s] > 0; }).sort(function(a, b) { return d.svc[b] - d.svc[a]; }).slice(0, 2).join(', ') || '-',
      ytd: round(d.cy), lastYear: round(d.ly), diff: -round(d.lost), lostPct: d.ly ? Math.round(d.lost / d.ly * 1000) / 10 : null, lastActiveMonth: absText(d.last)
    };
  });
  var stopped = follow.filter(function(c) { return c.group === FU_GROUPS[4]; });
  var declining = follow.filter(function(c) { return c.group !== FU_GROUPS[4]; });
  // ลูกค้าทั้งหมดในช่วงนี้ รวมคนที่ไม่มีเลขสมาชิก (นับแบบเดียวกับหน้าสรุป)
  var allCust = {};
  rows.forEach(function(r) {
    if (!inPeriod(r, curYear) || !(num(r[8]) > 0)) return;
    var mm = String(r[2] || '').trim(), kk = mm && mm !== '-' && mm !== 'ไม่เป็นสมาชิก' ? mm : String(r[1] || '').trim();
    if (kk) allCust[kk] = 1;
  });
  var customerGroups = FU_GROUPS.map(function(n, g) {
    var L = custAll.list.filter(function(d) { return d.group === g; });
    return { name: n, count: L.length, ytd: round(L.reduce(function(t, d) { for (var a = curYear * 12 + fromIdx; a <= curYear * 12 + toIdx; a++) t += d.m[a] || 0; return t; }, 0)) };
  });

  var teams = targetTeams.map(function(tm) {
    var stat = teamStats[tm] || { cur: 0, ly: 0 };
    var t = teamTarget[tm] || 0;
    var cur = stat.cur, ly = stat.ly;

    var srvList = Object.keys(teamSrv[tm] || {}).map(function(s) {
      var o = teamSrv[tm][s];
      return { service: s, cur: round(o.cur), ly: round(o.ly), diff: round(o.cur - o.ly), growthPct: pct(o.cur, o.ly) };
    }).filter(function(s) { return s.diff < 0; }).sort(function(a, b) { return a.diff - b.diff; }).slice(0, 3);

    var custList = follow.filter(function(c) { return zipTeam[c.zip] === tm; }).slice(0, 3).map(function(c) {
      return { customer: c.name, cur: c.ytd, ly: c.lastYear, diff: c.diff, group: c.group };
    });

    return {
      name: tm,
      ytd: round(cur),
      lastYear: round(ly),
      growthPct: pct(cur, ly),
      diff: round(cur - ly),
      target: round(t),
      achievementPct: t ? Math.round(cur / t * 1000) / 10 : null,
      decliningServices: srvList,
      decliningCustomers: custList
    };
  }).sort(function(a, b) { return b.ytd - a.ytd; });

  var provinces = agg(function(r) { return zipProvince[zipOf(r)] || null; }).map(function(o) {
    var t = provinceTarget[o.name] || 0; o.target = round(t); o.achievementPct = t ? Math.round(o.ytd / t * 1000) / 10 : null;
    var zips = {};
    Object.keys(zipProvince).forEach(function(z) { if (zipProvince[z] === o.name && zipStats[z] && zipStats[z].cur > 0) zips[z] = true; });
    o.officeCount = Object.keys(zips).length;
    return o;
  }).sort(function(a, b) { return b.ytd - a.ytd; });

  var services = agg(function(r) { return String(r[4]).trim() || 'อื่นๆ'; }).sort(function(a, b) { return b.ytd - a.ytd; });
  var customers = agg(customerKey);

  // ที่ทำการของลูกค้า: ใช้ที่ทำการที่มีรายได้มากที่สุด ถ้าใช้หลายแห่ง (เช่น ตำรวจ) บอกจำนวนแห่งด้วย
  // บริการของลูกค้า: เรียงตามรายได้สูงก่อน แสดงไม่เกิน 2 รายการต่อลูกค้า
  var custOfficeRev = {}, custServiceRevCur = {}, custServiceRevLy = {};
  rows.forEach(function(r) {
    var k = customerKey(r); if (!k) return;
    var z = zipOf(r);
    var off = (z && zipTeam[z]) ? pickPrimaryOfficeName(z) : String(r[0]).trim();
    var val = num(r[8]);
    var cur = inPeriod(r, curYear), ly = inPeriod(r, lyYear);
    if (off && (cur || ly)) {
      if (!custOfficeRev[k]) custOfficeRev[k] = {};
      custOfficeRev[k][off] = (custOfficeRev[k][off] || 0) + val;
    }
    var sv = String(r[4] || '').trim();
    if (sv && (cur || ly)) {
      if (cur) {
        if (!custServiceRevCur[k]) custServiceRevCur[k] = {};
        custServiceRevCur[k][sv] = (custServiceRevCur[k][sv] || 0) + val;
      } else {
        if (!custServiceRevLy[k]) custServiceRevLy[k] = {};
        custServiceRevLy[k][sv] = (custServiceRevLy[k][sv] || 0) + val;
      }
    }
  });
  customers.forEach(function(cu) {
    var offs = custOfficeRev[cu.name] || {};
    var names = Object.keys(offs).sort(function(a, b) { return offs[b] - offs[a]; });
    cu.office = names.length === 0 ? '-' : (names.length === 1 ? names[0] : names[0] + ' และอีก ' + (names.length - 1) + ' แห่ง');

    // บริการที่ใช้: เอาบริการที่รายได้สูงก่อน แสดงไม่เกิน 2 รายการต่อลูกค้า
    var curSvs = custServiceRevCur[cu.name] || {};
    var lySvs = custServiceRevLy[cu.name] || {};
    var allKeys = {};
    Object.keys(curSvs).forEach(function(s) { allKeys[s] = true; });
    Object.keys(lySvs).forEach(function(s) { allKeys[s] = true; });
    var svNames = Object.keys(allKeys).sort(function(a, b) {
      var maxA = Math.max(curSvs[a] || 0, lySvs[a] || 0);
      var maxB = Math.max(curSvs[b] || 0, lySvs[b] || 0);
      if (maxB !== maxA) return maxB - maxA;
      return (curSvs[b] || 0) - (curSvs[a] || 0);
    });
    cu.services = svNames.length === 0 ? '-' : svNames.slice(0, 2).join(', ');
  });

  var totalCur = monthCur.slice(fromIdx, toIdx + 1).reduce(function(a, b) { return a + b; }, 0);
  var totalLy = monthLy.slice(fromIdx, toIdx + 1).reduce(function(a, b) { return a + b; }, 0);
  var totalTarget = Object.keys(zipTarget).reduce(function(a, z) { return a + zipTarget[z]; }, 0);
  services.forEach(function(s) { s.sharePct = totalCur ? Math.round(s.ytd / totalCur * 1000) / 10 : null; });

  customers.forEach(function(cu) { cu.name = nameOf(cu.name); });

  // 4) ลูกค้า: อันดับสูงสุดและเพิ่มขึ้นมาก
  var byCur = customers.slice().sort(function(a, b) { return b.ytd - a.ytd; });
  var top10Sum = byCur.slice(0, 10).reduce(function(a, c) { return a + c.ytd; }, 0);

  // 5) ประมวลผลข้อมูลรายที่ทำการอย่างละเอียด (ครบ 4 ด้าน: รายได้เด่น/ด้อย, ลูกค้าที่หายไป, แนวทางหารายได้, อัตราส่วนบริการ)
  var targetZips = Object.keys(zipTeam);
  if (scope !== 'ALL') {
    if (PROVINCIAL_HUBS[scope]) {
      var hub = PROVINCIAL_HUBS[scope];
      targetZips = targetZips.filter(function(z) {
        return revInScope_(scope, z);
      });
    } else {
      targetZips = targetZips.filter(function(z) { return z === scope; });
    }
  }

  if (flt && flt.noTarget) targetZips = targetZips.filter(function(z) { return zipStats[z]; }); // กรองลูกค้า/บริการ: แสดงเฉพาะที่ทำการที่มีข้อมูล

  var offices = targetZips.map(function(z) {
    var stat = zipStats[z] || { cur: 0, ly: 0 };
    var t = zipTarget[z] || 0;
    var cur = stat.cur, ly = stat.ly;
    var offTotalCur = cur;

    // 4. อัตราส่วนแต่ละบริการ (Service Mix)
    var srvMap = officeSrv[z] || {};
    var srvList = Object.keys(srvMap).map(function(s) {
      var o = srvMap[s];
      return {
        name: s,
        ytd: round(o.cur),
        lastYear: round(o.ly),
        growthPct: pct(o.cur, o.ly),
        diff: round(o.cur - o.ly),
        sharePct: offTotalCur ? Math.round(o.cur / offTotalCur * 1000) / 10 : 0
      };
    }).sort(function(a, b) { return b.ytd - a.ytd; });

    // 1. รายได้ เด่น - ด้อย
    var strengths = srvList.filter(function(s) { return s.diff > 0; })
      .sort(function(a, b) { return b.diff - a.diff; }).slice(0, 3);
    var weaknesses = srvList.filter(function(s) { return s.diff < 0; })
      .sort(function(a, b) { return a.diff - b.diff; }).slice(0, 3);

    // 2. ลูกค้าที่หยุดส่ง (เกณฑ์เดียวกับหน้าสรุปการใช้บริการ)
    var offInactive = stopped.filter(function(c) { return c.zip === z; });

    // ลูกค้าที่ยอดลดลงมากสุดและเพิ่มขึ้นมากสุดในที่ทำการ
    var custMap = officeCust[z] || {};
    var offDecliningCust = declining.filter(function(c) { return c.zip === z; }).slice(0, 3);

    var offGrowingCust = Object.keys(custMap).map(function(cn) {
      var o = custMap[cn];
      return { name: nameOf(cn), cur: round(o.cur), lastYear: round(o.ly), diff: round(o.cur - o.ly) };
    }).filter(function(c) { return c.diff > 0; }).sort(function(a, b) { return b.diff - a.diff; }).slice(0, 3);

    // 3. แนวทางว่าจะหารายได้จากไหน (Revenue Opportunities)
    var opps = [];
    if (offInactive.length > 0) {
      var sumLost = offInactive.reduce(function(acc, c) { return acc - c.diff; }, 0);
      var sumStr = sumLost >= 1000000 ? ((Math.round(sumLost / 10000) / 100).toLocaleString('en-US') + ' ล้านบาท') : (Math.round(sumLost).toLocaleString('en-US') + ' บาท');
      opps.push('ติดต่อลูกค้าสมาชิกที่หยุดส่ง ' + offInactive.length + ' ราย รายได้หายไปรวม ' + sumStr);
    }
    if (weaknesses.length > 0) {
      opps.push('บริการ ' + weaknesses[0].name + ' รายได้ลดลง ' + Math.abs(weaknesses[0].diff).toLocaleString('en-US') + ' บาท ควรเข้าพบลูกค้าเดิมที่เคยส่งประจำ');
    }
    // หาบริการที่มีส่วนแบ่งในภาพรวมภาคสูง แต่ที่ทำการนี้ยังมีสัดส่วนน้อย (Underpenetrated)
    services.slice(0, 4).forEach(function(topS) {
      var myS = srvList.find(function(s) { return s.name === topS.name; });
      var myShare = myS ? myS.sharePct : 0;
      if (topS.sharePct && topS.sharePct >= 10 && myShare < topS.sharePct * 0.5) {
        opps.push('แนะนำบริการ ' + topS.name + ' ให้ลูกค้ามากขึ้น ที่ทำการนี้มีรายได้จากบริการนี้ ' + myShare + '% ขณะที่ภาพรวมอยู่ที่ ' + topS.sharePct + '%');
      }
    });
    if (opps.length < 3) {
      opps.push('หาลูกค้าขายออนไลน์รายใหม่ในพื้นที่ และชวน อบต. เทศบาล หรือหน่วยงานใกล้เคียงมาส่งเอกสารและพัสดุ');
    }

    // 5. ภาพรวมแนวโน้มการเปลี่ยนกลุ่มบริการของลูกค้า (Service Migration Analysis)
    var custSrvMap = officeCustSrv[z] || {};
    var migrationMap = {};
    var migratedCustSet = {};

    Object.keys(custSrvMap).forEach(function(cn) {
      var srvs = custSrvMap[cn];
      var drops = [];
      var gains = [];

      Object.keys(srvs).forEach(function(s) {
        var scur = srvs[s].cur;
        var sly = srvs[s].ly;
        var sdiff = scur - sly;
        // เกณฑ์ยอดลดลง: ลดลงเกิน 500 บาท และยอดเดิมปีที่แล้วอย่างน้อย 500 บาท
        if (sdiff < -500 && sly >= 500) {
          drops.push({ srv: s, drop: Math.abs(sdiff) });
        }
        // เกณฑ์ยอดเพิ่มขึ้น: เพิ่มขึ้นเกิน 500 บาท
        if (sdiff > 500) {
          gains.push({ srv: s, gain: sdiff });
        }
      });

      if (drops.length > 0 && gains.length > 0) {
        drops.sort(function(a, b) { return b.drop - a.drop; });
        gains.sort(function(a, b) { return b.gain - a.gain; });
        var topDrop = drops[0];
        var topGain = gains[0];
        var shiftAmount = Math.min(topDrop.drop, topGain.gain);

        if (shiftAmount >= 500) {
          var flowKey = topDrop.srv + ' ➔ ' + topGain.srv;
          if (!migrationMap[flowKey]) {
            migrationMap[flowKey] = {
              from: topDrop.srv,
              to: topGain.srv,
              amount: 0,
              custCount: 0
            };
          }
          migrationMap[flowKey].amount += shiftAmount;
          migrationMap[flowKey].custCount += 1;
          migratedCustSet[cn] = true;
        }
      }
    });

    var offMigrations = Object.keys(migrationMap).map(function(k) {
      return {
        from: migrationMap[k].from,
        to: migrationMap[k].to,
        amount: round(migrationMap[k].amount),
        custCount: migrationMap[k].custCount
      };
    }).sort(function(a, b) { return b.amount - a.amount; }).slice(0, 5);

    var totalMigratedCust = Object.keys(migratedCustSet).length;
    var totalMigratedAmount = round(offMigrations.reduce(function(sum, m) { return sum + m.amount; }, 0));

    return {
      name: pickPrimaryOfficeName(z),
      zipcode: z,
      ytd: round(cur),
      lastYear: round(ly),
      growthPct: pct(cur, ly),
      diff: round(cur - ly),
      team: zipTeam[z] || 'ไม่ระบุทีม',
      target: round(t),
      achievementPct: t ? Math.round(cur / t * 1000) / 10 : null,
      strengths: strengths,
      weaknesses: weaknesses,
      inactiveCustomers: offInactive,
      decliningCustomers: offDecliningCust,
      growingCustomers: offGrowingCust,
      opportunities: opps,
      serviceMigrations: offMigrations,
      migratedCustomerCount: totalMigratedCust,
      migratedTotalAmount: totalMigratedAmount,
      services: srvList
    };
  }).sort(function(a, b) { return b.ytd - a.ytd; });

  // สรุปภาพรวมแนวโน้มการเปลี่ยนกลุ่มบริการระดับพื้นที่/ภาค (Regional Service Migrations)
  var regMigrationMap = {};
  offices.forEach(function(o) {
    (o.serviceMigrations || []).forEach(function(m) {
      var k = m.from + ' ➔ ' + m.to;
      if (!regMigrationMap[k]) {
        regMigrationMap[k] = { from: m.from, to: m.to, amount: 0, custCount: 0 };
      }
      regMigrationMap[k].amount += m.amount;
      regMigrationMap[k].custCount += m.custCount;
    });
  });
  var regionalMigrations = Object.keys(regMigrationMap).map(function(k) {
    return {
      from: regMigrationMap[k].from,
      to: regMigrationMap[k].to,
      amount: round(regMigrationMap[k].amount),
      custCount: regMigrationMap[k].custCount
    };
  }).sort(function(a, b) { return b.amount - a.amount; }).slice(0, 8);

  return {
    scope: scope,
    period: {
      year: curYear, compareYear: lyYear, mode: sel.kind, quarter: sel.kind === 'quarter' ? sel.index : null,
      fromMonth: MONTHS[fromIdx] || '-', toMonth: MONTHS[toIdx] || '-',
      fromIdx: fromIdx, toIdx: toIdx,
      incompleteMonth: droppedMonth, selectedMonthIncomplete: selectedIncomplete
    },
    overall: {
      ytd: round(totalCur), lastYear: round(totalLy), growthPct: pct(totalCur, totalLy),
      target: round(totalTarget), achievementPct: totalTarget ? Math.round(totalCur / totalTarget * 1000) / 10 : null,
      customerCount: custAll.list.filter(function(d) { var t = 0; for (var a = curYear * 12 + fromIdx; a <= curYear * 12 + toIdx; a++) if (d.m[a] > 0) t = 1; return t; }).length,
      customerCountAll: Object.keys(allCust).length,
      top1SharePct: totalCur && byCur[0] ? Math.round(byCur[0].ytd / totalCur * 1000) / 10 : null,
      top10SharePct: totalCur ? Math.round(top10Sum / totalCur * 1000) / 10 : null
    },
    monthly: MONTHS.map(function(n, idx) { return { month: n, cur: round(monthCur[idx]), lastYear: round(monthLy[idx]) }; }),
    provinces: provinces,
    teams: teams,
    offices: offices,
    services: services.slice(0, 15),
    serviceMigrations: regionalMigrations,
    topCustomers: byCur.slice(0, 15),
    growingCustomers: customers.filter(function(c) { return c.diff > 0; }).sort(function(a, b) { return b.diff - a.diff; }).slice(0, 10),
    decliningCustomers: declining.slice(0, 10),
    inactiveCustomers: stopped.slice(0, 50),
    customerGroups: customerGroups,
    followup: { total: follow.length, stopped: stopped.length, declining: declining.length, lost: follow.reduce(function(t, c) { return t - c.diff; }, 0), minLost: FU_MIN_LOST, refMonth: custOff.ref >= 0 ? absText(custOff.ref) : '-' }
  };
}

function describeAnalysisPeriod_(pd) {
  var be = pd.year + 543, cbe = pd.compareYear + 543;
  if (pd.mode === 'month') return 'วิเคราะห์เฉพาะเดือน' + pd.fromMonth + ' พ.ศ. ' + be + ' เทียบเดือนเดียวกัน พ.ศ. ' + cbe;
  if (pd.mode === 'quarter') return 'วิเคราะห์ไตรมาส ' + pd.quarter + ' (' + pd.fromMonth + '–' + pd.toMonth + ') พ.ศ. ' + be + ' เทียบไตรมาสเดียวกัน พ.ศ. ' + cbe;
  if (pd.mode === 'year') return 'วิเคราะห์ทั้งปี พ.ศ. ' + be + ' (' + pd.fromMonth + '–' + pd.toMonth + ') เทียบช่วงเดียวกัน พ.ศ. ' + cbe;
  if (pd.mode === 'range') {
    if (pd.fromMonth === pd.toMonth) return 'วิเคราะห์เฉพาะเดือน' + pd.fromMonth + ' พ.ศ. ' + be + ' เทียบเดือนเดียวกัน พ.ศ. ' + cbe;
    return 'วิเคราะห์ช่วงเดือน' + pd.fromMonth + ' ถึง ' + pd.toMonth + ' พ.ศ. ' + be + ' เทียบช่วงเดียวกัน พ.ศ. ' + cbe;
  }
  return 'ช่วงเวลาที่เปรียบเทียบ: สะสม ' + pd.fromMonth + '–' + pd.toMonth + ' พ.ศ. ' + be + ' เทียบช่วงเดียวกัน พ.ศ. ' + cbe;
}

// รุ่น Gemini ที่ตอบสำเร็จล่าสุด (อาจเป็นรุ่นสำรอง) ใช้บันทึกประวัติการใช้งาน
var lastGeminiModelUsed_ = '';

// deadline (ms) = เวลาที่ต้องหยุดลองใหม่ เพื่อให้ตอบกลับก่อน Apps Script ตัดที่ 6 นาที (ไม่ระบุ = ไม่จำกัด)
function callGeminiForRevenueReport_(stats, apiKey, deadline) {
  var model = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || 'gemini-3.8-flash';
  
  // สร้างเวอร์ชันกระชับของ stats สำหรับส่งให้ AI เพื่อไม่ให้ขนาด prompt ใหญ่เกินไปและประมวลผลได้รวดเร็ว
  var statsForAi = {
    period: stats.period,
    overall: stats.overall,
    monthly: stats.monthly,
    provinces: stats.provinces,
    teams: stats.teams,
    services: stats.services,
    serviceMigrations: (stats.serviceMigrations || []).slice(0, 5),
    topCustomers: stats.topCustomers,
    growingCustomers: stats.growingCustomers,
    decliningCustomers: stats.decliningCustomers,
    inactiveCustomers: (stats.inactiveCustomers || []).slice(0, 12),
    customerGroups: stats.customerGroups,
    followup: stats.followup,
    keyOffices: {
      top5ByTarget: (stats.offices || []).filter(function(o) { return o.achievementPct != null; }).slice().sort(function(a, b) { return b.achievementPct - a.achievementPct; }).slice(0, 5),
      bottom5ByTarget: (stats.offices || []).filter(function(o) { return o.achievementPct != null; }).slice().sort(function(a, b) { return a.achievementPct - b.achievementPct; }).slice(0, 5)
    },
    officesOverview: (stats.offices || []).slice(0, 20).map(function(o) {
      return {
        name: o.name, team: o.team, ytd: o.ytd, target: o.target, achievementPct: o.achievementPct, growthPct: o.growthPct,
        topStrength: (o.strengths && o.strengths[0]) ? (o.strengths[0].name + ' +' + o.strengths[0].diff) : '-',
        topWeakness: (o.weaknesses && o.weaknesses[0]) ? (o.weaknesses[0].name + ' ' + o.weaknesses[0].diff) : '-',
        inactiveCustCount: o.inactiveCustomers ? o.inactiveCustomers.length : 0,
        mainService: (o.services && o.services[0]) ? (o.services[0].name + ' ' + o.services[0].sharePct + '%') : '-'
      };
    })
  };

  var hub = PROVINCIAL_HUBS[stats.scope];
  var rolePrompt = hub
    ? ('คุณคือผู้ช่วยวิเคราะห์รายได้ของทีมขาย ไปรษณีย์ไทย ปข.10 เขียนรายงานสรุปรายได้ของจังหวัด' + hub.province + ' ให้หัวหน้าไปรษณีย์จังหวัดและผู้บริหารอ่านแล้วเข้าใจทันที')
    : 'คุณคือผู้ช่วยวิเคราะห์รายได้ของทีมขาย ไปรษณีย์ไทย ปข.10 เขียนรายงานสรุปรายได้ให้ผู้บริหารและทีมขายอ่านแล้วเข้าใจทันที';
  var scopePrompt = hub
    ? ('- ขอบเขตข้อมูล: ผลการดำเนินงานและข้อมูลเชิงสถิติทั้งหมดของทุกที่ทำการใน "จังหวัด' + hub.province + '" สังกัด ปข.10')
    : (stats.scope === 'ALL'
        ? '- ขอบเขตข้อมูล: ภาพรวมผลการดำเนินงานทั้ง ปข.10 ครอบคลุม 7 จังหวัด (96 ที่ทำการ)'
        : ('- ขอบเขตข้อมูล: เฉพาะพื้นที่รหัสไปรษณีย์ ' + stats.scope));

  if (stats.filterText) {
    scopePrompt = '- ขอบเขตข้อมูล: เฉพาะข้อมูลตามตัวกรองที่ผู้ใช้เลือกใน' + (hub ? 'จังหวัด' + hub.province : stats.scope === 'ALL' ? ' ปข.10' : 'พื้นที่รหัสไปรษณีย์ ' + stats.scope) + ' (' + stats.filterText + ') ให้ระบุขอบเขตนี้ในข้อแรกของ executiveSummary ห้ามสรุปว่าเป็นผลของทั้ง ปข.10 ห้ามกล่าวถึงจังหวัด ทีม หรือที่ทำการที่ไม่อยู่ในข้อมูล และถ้าข้อมูลมีน้อยให้เขียนน้อยข้อกว่าที่กำหนดได้';
    if (stats.noTarget) scopePrompt += '\n- ข้อมูลชุดนี้กรองเฉพาะลูกค้าหรือบริการบางส่วน จึงไม่มีเป้าหมายให้เทียบ ห้ามประเมินว่าบรรลุหรือต่ำกว่าเป้าหมาย ให้วิเคราะห์จากการเติบโตเทียบปีก่อนแทน';
  }

  var prompt = [
    rolePrompt,
    'ข้อกำหนดและมาตรฐานการจัดทำรายงาน:',
    scopePrompt,
    '- เรียกชื่อสังกัด/พื้นที่นี้ว่า "ปข.10" เสมอ (ห้ามใช้คำว่า "ภาค 10" หรือ "ภาค10")',
    '- ภาษา: ใช้ภาษาไทยที่อ่านง่าย สุภาพ เหมือนอธิบายให้เพื่อนร่วมงานที่ไม่เคยเห็นข้อมูลนี้ฟัง ใช้คำสั้นที่พูดกันทั่วไป เช่น "รายได้เพิ่มขึ้น" "ทำได้ต่ำกว่าเป้า" "ลูกค้าหยุดส่ง" "ควรโทรหาหรือเข้าพบลูกค้า"',
    '- ห้ามใช้ศัพท์วิชาการ คำราชการ หรือคำอังกฤษที่มีคำไทยใช้อยู่แล้ว เช่น "เชิงประจักษ์" "เชิงยุทธศาสตร์" "เชิงกลยุทธ์" "บูรณาการ" "ขับเคลื่อน" "ผลิตภาพ" "พอร์ตโฟลิโอ" "มิติ" "ศักยภาพ" "อย่างมีนัยสำคัญ" "สะท้อนให้เห็นถึง" "ชะลอตัว" "YTD" "Top" "Key Drivers"',
    '- วิธีเขียนแต่ละข้อ: บอกก่อนว่าเกิดอะไรขึ้น ตามด้วยตัวเลขสำคัญไม่เกิน 2-3 ตัว แล้วบอกสาเหตุหรือสิ่งที่ควรทำถ้ามีในข้อมูล เช่น "รายได้ EMS ในฯ Package A11 ลดลง 5.6 ล้านบาท เพราะลูกค้ารายใหญ่หยุดส่ง ควรเข้าพบเพื่อถามสาเหตุ"',
    '- ใช้เฉพาะตัวเลขในข้อมูล JSON ด้านล่าง ห้ามคำนวณหรือแต่งตัวเลขใหม่ ถ้าอ้างตัวเลขให้คัดลอกจากข้อมูล',
    '- หน่วยเงินเป็นบาท เขียนแบบย่อได้ เช่น 33.8 ล้านบาท หากระบุจำนวนเต็มต้องใส่เครื่องหมายจุลภาค (,) คั่นหลักพันเสมอ เช่น 9,544,513 บาท',
    '- เมื่อกล่าวถึงลูกค้ารายใด ให้ระบุที่ทำการในวงเล็บต่อท้ายชื่อเสมอ จากฟิลด์ office และบอกบริการที่ใช้จากฟิลด์ services เช่น "ธนัญชญา รุ่งสิริฤทธิเวทย์ (34010 - ศป.อุบลราชธานี) ใช้บริการ e-Parcel"',
    '- ข้อมูลรายลูกค้า (topCustomers, growingCustomers, decliningCustomers, inactiveCustomers, customerCount, top1SharePct, top10SharePct) นับเฉพาะลูกค้าที่มีเลขสมาชิก ส่วน customerCountAll คือลูกค้าทุกคนรวมที่ไม่มีเลขสมาชิก ข้อมูลรายลูกค้านับเฉพาะลูกค้าสมาชิก THP และสำนักงานตำรวจแห่งชาติ (รวมทุกหน่วยตำรวจเป็นรายเดียว) ให้เรียกว่า "ลูกค้าสมาชิก"',
    '- เกณฑ์ลูกค้าที่ควรติดตาม (followup): ลูกค้าที่หยุดส่งตั้งแต่ 3 เดือน (inactiveCustomers) หรือรายได้ลดลงเกิน 30% (decliningCustomers) และรายได้หายไปตั้งแต่ ' + FU_MIN_LOST.toLocaleString('en-US') + ' บาท เทียบเดือนมกราคมถึง' + (stats.followup || {}).refMonth + ' กับช่วงเดียวกันของปีก่อน ส่วน customerWatch และ recommendations ให้กล่าวถึงเฉพาะลูกค้าในสองรายการนี้ ห้ามบอกให้ติดตามลูกค้าที่ไม่เข้าเกณฑ์ (diff = รายได้ที่หายไป, lastActiveMonth = เดือนที่ส่งล่าสุด)',
    '- กลุ่มลูกค้า (customerGroups) แบ่งตามประวัติการส่ง: ผู้เริ่มขายออนไลน์ = เริ่มส่งไม่เกิน 6 เดือน, ส่งเป็นประจำ = ส่งอย่างน้อย 9 ใน 12 เดือน, ส่งตามฤดูกาล = ส่งช่วงเดือนเดิมทุกปี, หยุดส่ง = ไม่ส่งตั้งแต่ 3 เดือน, ส่งไม่สม่ำเสมอ = นอกเหนือจากนี้ ให้ใช้ชื่อกลุ่มตามนี้เท่านั้น และห้ามบอกว่าลูกค้าตามฤดูกาลหยุดส่ง',
    '- ข้อเท็จจริงสำคัญเกี่ยวกับ "สำนักงานตำรวจแห่งชาติ": ยอดรายได้ในระดับพื้นที่ที่ลดลง (เช่น บริการ e-Parcel, ลงทะเบียน PTM) เกิดจากการเปลี่ยนวิธีการชำระค่าบริการ จากเดิมที่ชำระในระดับพื้นที่ทุกที่ทำการ มาเป็นการชำระรวมจากส่วนกลาง (สำนักงานตำรวจแห่งชาติ) ไม่ใช่การหยุดใช้บริการหรือเลิกส่งเอกสารจริง ดังนั้น "ห้าม" เสนอแนะให้ทีมขายหรือที่ทำการระดับพื้นที่ไปติดตามงานกลับมา และให้ชี้แจงสาเหตุเรื่องการเปลี่ยนไปชำระที่ส่วนกลางนี้ในจุดที่ต้องระวัง/หมายเหตุ/ลูกค้าที่ต้องจับตาแทน',
    '- ห้ามใช้ชื่อฟิลด์ภาษาอังกฤษจาก JSON (เช่น growthPct, diff, achievementPct, sharePct, ytd) ให้ใช้คำไทยง่ายๆ แทน เช่น "รายได้เพิ่มขึ้น 61% จากปีก่อน", "รายได้เพิ่มขึ้น 15.0 ล้านบาท", "ทำได้ 84.1% ของเป้า", "คิดเป็น 35.4% ของรายได้ทั้งหมด"',
    '- ใช้ปีพุทธศักราช (พ.ศ.) โดยบวก 543 จากปีในข้อมูล เช่น 2026 = พ.ศ. 2569',
    '- แต่ละข้อพูดเรื่องเดียว ไม่เกิน 2 ประโยคสั้นๆ',
    '- ในส่วน serviceMix หรือ executiveSummary: หากพบข้อมูลการเปลี่ยนกลุ่มบริการของลูกค้า (serviceMigrations) ให้บอกว่าลูกค้าส่วนใหญ่เปลี่ยนจากบริการใดไปใช้บริการใด และคิดเป็นเงินเท่าไร',
    '- ในส่วน teamPerformance: ให้วิเคราะห์ผลงานรายทีม 3-5 ข้อ โดย"ต้อง"มีข้อที่วิเคราะห์เจาะลึกทีมที่ทำผลงานต่ำกว่าเป้าหมายมากที่สุด 2-3 อันดับล่าง ว่าไม่เข้าเป้าเพราะเหตุใด รายได้จากกลุ่มบริการใดลดลงมากที่สุด (ดูจากฟิลด์ decliningServices ของทีมนั้น เช่น EMS ในฯ Package ต่างๆ, e-Parcel ฯลฯ พร้อมระบุจำนวนเงินที่ลดลง) และเกิดจากลูกค้ารายใดที่มียอดลดลงหรือหยุดส่ง (ดูจากฟิลด์ decliningCustomers) เพื่อให้ผู้บริหารทราบสาเหตุที่แท้จริง',
    '- ในส่วน officeGrowth: วิเคราะห์ภาพรวมรายที่ทำการ 3-5 ข้อ โดยครอบคลุม 4 ประเด็นสำคัญ: 1) ที่ทำการที่มีรายได้เด่นและรายได้ด้อย 2) ที่ทำการที่ได้รับผลกระทบจากลูกค้าที่หายไป (inactive customers) 3) แนวทางว่าจะหารายได้จากไหนมาเติมเป้าหมาย (เช่น การดึงลูกค้าเดิมกลับมา และผลักดันบริการที่มีศักยภาพ) 4) อัตราส่วนบริการของที่ทำการสำคัญ เพื่อให้ที่ทำการนำไปปฏิบัติได้จริง',
    '- ในส่วน recommendations: สิ่งที่ทีมขายควรทำต่อ 3-5 ข้อ แต่ละข้อเริ่มด้วยคำกริยา บอกให้ชัดว่าทำอะไร กับลูกค้าหรือบริการใด (เน้นลูกค้ารายอื่นที่มียอดตกจริงตามข้อมูล และ"ห้าม"เสนอแนะให้ระดับพื้นที่ไปติดตามสำนักงานตำรวจแห่งชาติ)',
    '- ' + describeAnalysisPeriod_(stats.period) + ' (ข้อมูล monthly เป็นแนวโน้มทั้งปีไว้ประกอบเท่านั้น)',
    stats.period.selectedMonthIncomplete ? '- ช่วงที่เลือกมีเดือนที่ข้อมูลยังไม่ครบหรือยังมาไม่ถึง ตัวเลขต่ำกว่าความจริง ให้ระบุเป็นข้อสังเกตและอย่าสรุปว่ารายได้ลดลงจริง' : '',
    stats.period.incompleteMonth ? '- เดือน' + stats.period.incompleteMonth + ' ยังไม่จบเดือน จึงไม่ได้นำมานับและเทียบ ให้ระบุเป็นข้อสังเกต' : '',
    'ตอบเป็น JSON ตามโครงสร้างนี้เท่านั้น:',
    '{"executiveSummary":["3-5 ข้อ"],"highlights":["เรื่องที่ทำได้ดีและเพราะอะไร 2-4 ข้อ"],"concerns":["เรื่องที่น่าห่วงและเพราะอะไร 2-4 ข้อ"],',
    '"customerWatch":["ลูกค้าสมาชิกที่ควรติดตาม 3-6 ข้อ ระบุชื่อลูกค้า"],"serviceMix":["รายได้มาจากบริการใดบ้าง บริการใดเพิ่มหรือลด 2-4 ข้อ"],',
    '"provinceOverview":["ผลงานแต่ละจังหวัด 3-6 ข้อ (ศป.อุบลราชธานี และ ศป.สกลนคร เป็นหน่วยแยกจากจังหวัด)"],"teamPerformance":["ผลงานแต่ละทีมขาย 2-5 ข้อ"],"officeGrowth":["ผลงานแต่ละที่ทำการ 3-5 ข้อ (ครอบคลุมรายได้เด่น/ด้อย, ลูกค้าที่หายไป, แนวทางสร้างรายได้, และอัตราส่วนบริการ)"],',
    '"recommendations":["สิ่งที่ควรทำต่อ 3-5 ข้อ"]}',
    'ข้อมูล:',
    JSON.stringify(statsForAi)
  ].filter(Boolean).join('\n');

  var fetchOptions = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': apiKey },
    payload: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
    }),
    muteHttpExceptions: true
  };
  // 429/500/503 = โมเดลมีผู้ใช้หนาแน่น: สลับไปโมเดลสำรองทันที (โมเดลเดิมมักยังไม่ว่างในไม่กี่วินาที)
  // โมเดลสำรองตั้งได้ที่ Script Properties GEMINI_FALLBACK_MODELS (คั่นด้วย ,) ค่าเริ่มต้นเป็นชื่อแฝงรุ่นล่าสุดของ Gemini
  var fallbackProp = PropertiesService.getScriptProperties().getProperty('GEMINI_FALLBACK_MODELS');
  var models = [model].concat((fallbackProp || 'gemini-flash-latest,gemini-flash-lite-latest').split(','))
    .map(function(m) { return String(m).trim(); })
    .filter(function(m, i, arr) { return m && arr.indexOf(m) === i; });
  // ลำดับการลอง: ทุกโมเดล 1 รอบ แล้ววนซ้ำอีกรอบหลังรอ (สูงสุด 2 รอบ)
  var plan = [];
  for (var round = 0; round < 2; round++) {
    models.forEach(function(m, i) { plan.push({ model: m, wait: round > 0 && i === 0 ? 5000 : (plan.length ? 2000 : 0) }); });
  }
  var res = null, code = 0, lastCallMs = 0, outOfTime = false, tried = [];
  for (var p = 0; p < plan.length; p++) {
    if (p > 0) {
      // ไม่ลองต่อถ้าเวลาที่เหลือไม่พอสำหรับรอ + เรียกอีกรอบ (ประมาณจากเวลาที่ใช้ครั้งล่าสุด)
      if (deadline && Date.now() + plan[p].wait + Math.max(lastCallMs, 30000) > deadline) {
        outOfTime = true;
        break;
      }
      Utilities.sleep(plan[p].wait);
    }
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(plan[p].model) + ':generateContent';
    var callStart = Date.now();
    var r = UrlFetchApp.fetch(url, fetchOptions);
    lastCallMs = Date.now() - callStart;
    var c = r.getResponseCode();
    tried.push(plan[p].model + ' ' + c);
    // โมเดลสำรองที่ไม่มี (404) ข้ามไป แต่ถ้าเป็นโมเดลหลักให้แสดง error นั้น
    if (c === 404 && p > 0) continue;
    res = r;
    code = c;
    if (c === 200) {
      lastGeminiModelUsed_ = plan[p].model;
      break;
    }
    if ([429, 500, 503].indexOf(c) === -1) break;
  }
  console.log('Gemini attempts: ' + tried.join(', '));
  if (code !== 200) {
    if (outOfTime || code === 429 || code === 500 || code === 503) {
      throw new Error('ระบบ AI ของ Google มีผู้ใช้งานหนาแน่นชั่วคราว (Gemini API ' + code + ', ลองแล้ว ' + tried.length + ' ครั้ง ' + models.length + ' รุ่น) กรุณาลองใหม่อีกครั้งในอีก 5-10 นาที');
    }
    throw new Error('Gemini API ' + code + ': ' + (res ? res.getContentText().substring(0, 300) : ''));
  }
  var body = JSON.parse(res.getContentText());
  var text = body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts
    ? body.candidates[0].content.parts.map(function(p) { return p.text || ''; }).join('') : '';
  text = text.replace(/\s*ภาค\s*10/g, ' ปข.10').replace(/^ ปข\.10/, 'ปข.10');
  var report = addThousandSeparators_(JSON.parse(text));
  if (report && Array.isArray(report.recommendations)) {
    report.recommendations = report.recommendations.filter(function(r) {
      return !/ตำรวจ.*(ติดตาม|ประสานงาน|เข้าพบ|กลับมาใช้งาน)/.test(r);
    });
  }
  return report;
}

// กันกรณี AI ลืมใส่ , : เติมให้ตัวเลขจำนวนเงินที่ตามด้วย "บาท" (ไม่แตะรหัสไปรษณีย์/ปี)
function addThousandSeparators_(obj) {
  var fix = function(str) {
    return String(str).replace(/(\d{4,})(?=(\.\d+)?\s*บาท)/g, function(m) {
      return m.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    });
  };
  if (Array.isArray(obj)) return obj.map(addThousandSeparators_);
  if (obj && typeof obj === 'object') {
    var out = {};
    for (var k in obj) out[k] = addThousandSeparators_(obj[k]);
    return out;
  }
  return typeof obj === 'string' ? fix(obj) : obj;
}

/**
 * ฟังก์ชัน: ดึงข้อมูลเป้าหมายการเข้าพบลูกค้า (Target)
 */
function getVisitTargets_() {
  try {
    var ss = SpreadsheetApp.openById(TARGET_SS_ID);
    var sheet = ss.getSheetByName('เป้าหมายการเข้าพบลูกค้า');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต เป้าหมายการเข้าพบลูกค้า' };
    var data = sheet.getDataRange().getValues();
    
    var headers = data[0];
    var filteredRows = data.slice(1).filter(function(row) {
      var zip = String(row[2]).trim();
      return EXCLUDED_ZIPCODES.indexOf(zip) === -1;
    });
    return { status: 'success', data: [headers].concat(filteredRows) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ดึงข้อมูลเป้าหมายรายได้ (Target)
 */
function getRevenueTargets_() {
  try {
    var ss = SpreadsheetApp.openById(TARGET_SS_ID);
    var sheet = ss.getSheetByName('เป้าหมายรายได้');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต เป้าหมายรายได้' };
    var data = sheet.getDataRange().getValues();
    
    var headers = data[0];
    var filteredRows = data.slice(1).filter(function(row) {
      var zip = String(row[2]).trim();
      return EXCLUDED_ZIPCODES.indexOf(zip) === -1;
    });
    return { status: 'success', data: [headers].concat(filteredRows) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_DropOff.js
// ==========================================

/**
 * ฟังก์ชัน: ดึงข้อมูลค่าใช้จ่ายของที่ทำการ
 */
function getExpensesData_() {
  try {
    var ss = SpreadsheetApp.openById(TARGET_SS_ID);
    var sheet = ss.getSheetByName('เป้าหมายรายได้');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต เป้าหมายรายได้' };
    
    var data = sheet.getDataRange().getValues();
    var expensesMap = {};
    
    // Header คือ data[0] (ปี, เดือน, รหัสไปรษณีย์, ที่ทำการ, เป้าหมาย, ค่าใช้จ่ายทีมขาย)
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      if (!row[0] && !row[1] && !row[2]) continue;
      
      var year = String(row[0]).trim();
      var month = String(row[1]).trim();
      var zipcode = String(row[2]).trim();
      var target = parseFloat(String(row[4]).replace(/,/g, '')) || 0;
      var expenses = parseFloat(String(row[5]).replace(/,/g, '')) || 0;
      
      if (!expensesMap[zipcode]) {
        expensesMap[zipcode] = {};
      }
      
      var key = month + "_" + year;
      expensesMap[zipcode][key] = { target: target, expenses: expenses };
    }
    
    return { status: 'success', data: expensesMap };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// ระบบจัดการอัปโหลดข้อมูล DPost (Tiktok DropOff)
// ==========================================

function processDropOffExcelDataImpl_(groupedJsonString) {
  try {
    const groupedDataArray = JSON.parse(groupedJsonString);
    if (!groupedDataArray || groupedDataArray.length === 0) return { status: 'error', message: 'ไม่มีข้อมูลให้ประมวลผล' };

    let totalUniqueBarcodes = 0;

    // ==========================================
    // 2. ดึงข้อมูลจากชีต "ที่ทำการ" เพื่อหา ชื่อ ปณ. และ จังหวัด
    // ==========================================
    const REF_SS_ID = '1uo2vKwNI--USPCLg_jZNmWWxbcV8aHheem4ZAfobIg4';
    const refSheet = SpreadsheetApp.openById(REF_SS_ID).getSheetByName('ที่ทำการ');
    const locationMap = {};

    if (refSheet) {
      const refData = refSheet.getDataRange().getValues();
      for (let p = 1; p < refData.length; p++) {
        let code = String(refData[p][0]).trim();
        if (code.length > 0 && code.length < 5) code = code.padStart(5, '0');

        // ดึงชื่อ "จังหวัด" จากคอลัมน์ B (Index 1)
        let province = String(refData[p][1] || '').trim();

        // ดึงชื่อ "ชื่อ ปณ." จากคอลัมน์ C (Index 2)
        let officeNameColC = String(refData[p][2]).trim();

        // นำรหัสไปรษณีย์ มาต่อกับ ชื่อที่ทำการ (เพื่อให้มีรหัสไปรษณีย์นำหน้า)
        let fullName = "";
        if (officeNameColC !== "") {
          fullName = code + " - " + officeNameColC;
        } else {
          // ถ้าคอลัมน์ C ว่าง ให้ใช้ชื่อจังหวัดแทนชั่วคราว
          fullName = code + " - " + province;
        }

        locationMap[code] = {
          fullName: fullName,
          province: province
        };
      }
    }

    // ==========================================
    // 3. เตรียมเปรียบเทียบและอัปเดตชีต "Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)"
    // ==========================================
    const TARGET_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
    const ssTarget = SpreadsheetApp.openById(TARGET_SS_ID);
    const targetSheet = ssTarget.getSheetByName('Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)');
    if (!targetSheet) return { status: 'error', message: 'ไม่พบชีตชื่อเป้าหมาย "Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)"' };

    // ==========================================
    // 3.1. ดึงกลุ่มประเภทจาก "รายชื่อบริการ"
    // ==========================================
    const srvSheet = ssTarget.getSheetByName('รายชื่อบริการ');
    const srvMap = new Map();
    if (srvSheet) {
      const srvData = srvSheet.getRange(2, 3, srvSheet.getLastRow() - 1, 3).getValues();
      for (let s = 0; s < srvData.length; s++) {
        let itemName = String(srvData[s][0]).trim();
        if (itemName !== "") {
          srvMap.set(itemName, {
            group: String(srvData[s][1]).trim(),
            type: String(srvData[s][2]).trim()
          });
        }
      }
    }

    const targetData = targetSheet.getDataRange().getValues();
    const existingMap = {};

    // โหลดข้อมูลเก่ามาเช็ค (แถวแรกเป็น Header เริ่มที่ i=1)
    for (let i = 1; i < targetData.length; i++) {
      const row = targetData[i];
      const rOffice = String(row[1]).trim();     // B: ชื่อ ปณ.
      const rCustomer = String(row[3]).trim();   // D: รายชื่อลูกค้า
      const rMonth = String(row[6]).trim();      // G: เดือน
      const rMeasure = String(row[7]).trim();    // H: ชื่อการวัดผล
      const rYear = String(row[9]).trim();       // J: ปี

      const key = `${rOffice}_${rCustomer}_${rMonth}_${rYear}`;

      if (!existingMap[key]) existingMap[key] = { rowIndexQty: -1, rowIndexRev: -1, currentQty: 0 };

      if (rMeasure === 'จำนวนชิ้นงาน') {
        existingMap[key].rowIndexQty = i + 1; // +1 เพราะ Index ใน Sheet เริ่มที่ 1
        existingMap[key].currentQty = parseFloat(row[8]) || 0; // I: จำนวนชิ้นงาน
      } else if (rMeasure === 'รายได้รวม') {
        existingMap[key].rowIndexRev = i + 1;
      }
    }

    let rowsToAppend = [];
    let updatedCount = 0;
    let newCount = 0;
    let unmatchedServices = new Set();

    // ทำการ Loop ข้อมูลที่จัดกลุ่มมาแล้ว เพื่อเพิ่ม/อัปเดต ลงชีต
    groupedDataArray.forEach(group => {
      // ป้องกันปัญหาข้อมูลเดือนว่างเปล่า
      if (!group.month || String(group.month).trim() === "") return;
      if (!group.year || String(group.year).trim() === "") return;

      const uniqueQty = group.uniqueQty;
      totalUniqueBarcodes += uniqueQty;

      // นำรายได้รวมที่คำนวณมาจากหน้าเว็บ (ผลรวมของ EMS_PRICE) มาใช้งาน
      const calculatedRevenue = group.totalRevenue || 0;

      const locInfo = locationMap[group.postCode] || { fullName: group.postCode, province: "" };
      const matchKey = `${locInfo.fullName}_${group.vendorName}_${group.month}_${group.year}`;
      const existingInfo = existingMap[matchKey];

      let mappedServiceGroup = "e-Parcel"; // Default
      let mappedServiceType = "";
      const sInfo = srvMap.get(String(group.vendorName).trim());
      if (sInfo) {
        if (sInfo.group) mappedServiceGroup = sInfo.group;
        if (sInfo.type) mappedServiceType = sInfo.type;
      } else if (String(group.vendorName).trim() !== "") {
        unmatchedServices.add(String(group.vendorName).trim());
      }

      if (existingInfo && existingInfo.rowIndexQty !== -1) {
        if (uniqueQty >= existingInfo.currentQty) {
          targetSheet.getRange(existingInfo.rowIndexQty, 9).setValue(uniqueQty);
          targetSheet.getRange(existingInfo.rowIndexQty, 12, 1, 2).setValues([[mappedServiceGroup, mappedServiceType]]);

          if (existingInfo.rowIndexRev !== -1) {
            targetSheet.getRange(existingInfo.rowIndexRev, 9).setValue(calculatedRevenue);
            targetSheet.getRange(existingInfo.rowIndexRev, 12, 1, 2).setValues([[mappedServiceGroup, mappedServiceType]]);
          } else {
            rowsToAppend.push([
              group.region, locInfo.fullName, "5.E-PARCEL", group.vendorName, "", "ไม่เป็นสมาชิก", group.month, "รายได้รวม", calculatedRevenue, group.year, locInfo.province, mappedServiceGroup, mappedServiceType
            ]);
          }
          updatedCount++;
        }
      }
      else {
        // บรรทัดที่ 1: จำนวนชิ้นงาน
        rowsToAppend.push([
          group.region,           // A
          locInfo.fullName,       // B
          "5.E-PARCEL",           // C
          group.vendorName,       // D
          "",                     // E
          "ไม่เป็นสมาชิก",            // F
          group.month,            // G
          "จำนวนชิ้นงาน",            // H
          uniqueQty,              // I
          group.year,             // J
          locInfo.province,       // K
          mappedServiceGroup,     // L
          mappedServiceType       // M
        ]);

        // บรรทัดที่ 2: รายได้รวม
        rowsToAppend.push([
          group.region,
          locInfo.fullName,
          "5.E-PARCEL",
          group.vendorName,
          "",
          "ไม่เป็นสมาชิก",
          group.month,
          "รายได้รวม",
          calculatedRevenue,
          group.year,
          locInfo.province,
          mappedServiceGroup,
          mappedServiceType
        ]);
        newCount++;
      }
    });

    if (rowsToAppend.length > 0) {
      const lastRow = targetSheet.getLastRow();
      targetSheet.getRange(lastRow + 1, 1, rowsToAppend.length, 13).setValues(rowsToAppend);
    }

    // เพิ่มรายชื่อบริการที่ยังไม่มีลงในชีต 'รายชื่อบริการ' คอลัมน์ C
    if (unmatchedServices.size > 0 && srvSheet) {
      let newServices = Array.from(unmatchedServices).map(function(srv) { return [srv]; });
      let srvLastRow = srvSheet.getLastRow();
      if (srvLastRow < 1) srvLastRow = 1;
      srvSheet.getRange(srvLastRow + 1, 3, newServices.length, 1).setValues(newServices);
    }

    return {
      status: 'success',
      totalGroups: newCount + updatedCount, // แก้ไขตรงนี้: นำการหาร 2 ออก
      totalUniqueBarcodes: totalUniqueBarcodes,
      newRowsAdded: newCount * 2,
      rowsUpdated: updatedCount * 2,
      unmatchedCount: unmatchedServices.size,
      newServicesAdded: Array.from(unmatchedServices)
    };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_Logistics.js
// ==========================================

// ==========================================
// ระบบนำเข้าข้อมูลกลุ่มบริการขนส่งและโลจิสติกส์ (Logistics Data) - [Optimized O(1)]
// ==========================================

/**
 * ฟังก์ชัน: ประมวลผลข้อมูล Logistics เฉพาะ A1-A14 ลงชีตเป้าหมายหลัก
 */
function processLogisticsBatchImpl_(csvChunk, selectedYear) {
  try {
    var TARGET_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
    var ss = SpreadsheetApp.openById(TARGET_SS_ID);

    var targetSheet = ss.getSheetByName('Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)');
    if (!targetSheet) return { status: 'error', message: 'ไม่พบชีต "Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)" ในไฟล์ปลายทาง' };

    // 1. ดึงข้อมูลชีต "A1-A14" (ใช้ Set สำหรับความเร็ว O(1))
    var a14SS = SpreadsheetApp.openById('1OjtyfCAqGEqE3V6oXALf2UiKhAHHbxO4RwLSnZTvT7Q');
    var a14Sheet = a14SS.getSheetByName('A1-A14');
    var a14Set = new Set();
    if (a14Sheet) {
      var a14LastRow = a14Sheet.getLastRow();
      if (a14LastRow > 1) {
        var a14Data = a14Sheet.getRange(2, 2, a14LastRow - 1, 1).getValues();
        for (var i = 0; i < a14Data.length; i++) {
          if (a14Data[i][0] !== "") a14Set.add(String(a14Data[i][0]).trim());
        }
      }
    }

    // 2. ดึงจังหวัดจาก "ที่ทำการ" (ใช้ Map เร็วกว่า Object {})
    var refSS = SpreadsheetApp.openById(typeof SPREADSHEET_ID !== 'undefined' ? SPREADSHEET_ID : '1uo2vKwNI--USPCLg_jZNmWWxbcV8aHheem4ZAfobIg4'); // ใช้ SPREADSHEET_ID Global
    var provSheet = refSS.getSheetByName('ที่ทำการ');
    var provMap = new Map();
    if (provSheet) {
      var provData = provSheet.getRange(2, 1, provSheet.getLastRow() - 1, 2).getValues();
      for (var p = 0; p < provData.length; p++) {
        provMap.set(String(provData[p][0]).trim(), String(provData[p][1]).trim());
      }
    }

    // 3. ดึงกลุ่มประเภทจาก "รายชื่อบริการ"
    var srvSheet = ss.getSheetByName('รายชื่อบริการ');
    var srvMap = new Map();
    if (srvSheet) {
      var srvData = srvSheet.getRange(2, 3, srvSheet.getLastRow() - 1, 3).getValues();
      for (var s = 0; s < srvData.length; s++) {
        var itemName = String(srvData[s][0]).trim();
        if (itemName !== "") {
          srvMap.set(itemName, {
            group: String(srvData[s][1]).trim(),
            type: String(srvData[s][2]).trim()
          });
        }
      }
    }

    var csvData = Utilities.parseCsv(csvChunk);
    if (csvData.length === 0) return { status: 'success', addCount: 0, updateCount: 0 };

    var lastRow = targetSheet.getLastRow();
    var existingData = [];
    var existingMap = new Map();
    // ต้องประกาศก่อนลูปซ่อมข้อมูลเก่าด้านล่าง
    var isDataChanged = false;
    var unmatchedServices = new Set();
    var minUpdateIndex = -1;
    var maxUpdateIndex = -1;

    // 4. สร้าง Map ข้อมูลเดิม (O(1)) และซ่อมแซมข้อมูลเก่าอัตโนมัติ
    if (lastRow > 1) {
      existingData = targetSheet.getRange(2, 1, lastRow - 1, 13).getValues();
      for (var i = 0; i < existingData.length; i++) {
        var row = existingData[i];
        
        // --- ระบบซ่อมแซมข้อมูลเก่า (Auto-Fill Column L & M) ---
        var currentItemName = String(row[2]).trim();
        var currentGroup = String(row[11]).trim();
        var currentType = String(row[12]).trim();
        
        if ((currentType === "" || currentGroup === "") && currentItemName !== "") {
            if (srvMap.has(currentItemName)) {
                var sInfo = srvMap.get(currentItemName);
                // เติมเฉพาะช่องที่ว่างและมีค่าให้เติม (ไม่เขียนทับของเดิม และไม่เขียนชีตซ้ำทุกครั้งที่นำเข้า)
                var fillGroup = currentGroup === "" && sInfo.group !== "";
                var fillType = currentType === "" && sInfo.type !== "";
                if (fillGroup || fillType) {
                    if (fillGroup) existingData[i][11] = sInfo.group;
                    if (fillType) existingData[i][12] = sInfo.type;
                    isDataChanged = true;
                    if (minUpdateIndex === -1 || i < minUpdateIndex) minUpdateIndex = i;
                    if (maxUpdateIndex === -1 || i > maxUpdateIndex) maxUpdateIndex = i;
                }
            } else {
                unmatchedServices.add(currentItemName);
            }
        }
        var key = String(row[0]).trim() + "_" + String(row[1]).trim() + "_" + String(row[4]).trim() + "_" + String(row[6]).trim() + "_" + String(row[7]).trim() + "_" + String(row[9]).trim();
        existingMap.set(key, i);
      }
    }

    var newRows = [];
    var updateCount = 0;
    var addCount = 0;
    var selectedYearStr = String(selectedYear).trim();

    // 5. ลูปอ่านและตรวจสอบ CSV
    for (var i = 0; i < csvData.length; i++) {
      var csvRow = csvData[i];
      if (csvRow.length < 9) continue;

      var itemGroup = String(csvRow[2]).trim();
      var validGroups = ["2.กลุ่มบริการขนส่งและโลจีติกส์", "3.กลุ่มบริการระหว่างประเทศ", "2.กลุ่มบริการขนส่งและโลจิสติกส์"];
      if (validGroups.indexOf(itemGroup) === -1) continue;

      var memberId = String(csvRow[5]).trim();
      if (!a14Set.has(memberId)) continue;

      var area = String(csvRow[0]).trim();
      var officeNameFull = String(csvRow[1]).trim();
      var customerName = String(csvRow[3]).trim();
      var monthStr = String(csvRow[6]).trim();
      var measureName = String(csvRow[7]).trim();
      var measureValue = parseFloat(String(csvRow[8]).replace(/,/g, '')) || 0;

      var zipCodeMatch = officeNameFull.length >= 5 ? officeNameFull.substring(0, 5) : officeNameFull;
      var province = provMap.get(zipCodeMatch) || "";
      
      var mappedServiceGroup = "";
      var mappedServiceType = "";
      if (srvMap.has(itemGroup)) {
        var sInfo = srvMap.get(itemGroup);
        mappedServiceGroup = sInfo.group;
        mappedServiceType = sInfo.type;
      } else if (itemGroup !== "") {
        unmatchedServices.add(itemGroup);
      }

      var lookupKey = area + "_" + officeNameFull + "_" + memberId + "_" + monthStr + "_" + measureName + "_" + selectedYearStr;

      var rowDataToSave = [area, officeNameFull, itemGroup, customerName, memberId, "", monthStr, measureName, measureValue, selectedYearStr, province, mappedServiceGroup, mappedServiceType];

      if (existingMap.has(lookupKey)) {
        var foundIndex = existingMap.get(lookupKey);
        
        // Check if data actually changed
        var needUpdate = false;
        var existingRow = existingData[foundIndex];
        
        // Pad array if it's shorter than 13
        while (existingRow.length < 13) {
            existingRow.push("");
        }

        if (existingRow[8] !== measureValue) { existingRow[8] = measureValue; needUpdate = true; }
        if (existingRow[10] !== province) { existingRow[10] = province; needUpdate = true; }
        if (existingRow[11] !== mappedServiceGroup) { existingRow[11] = mappedServiceGroup; needUpdate = true; }
        if (existingRow[12] !== mappedServiceType) { existingRow[12] = mappedServiceType; needUpdate = true; }
        
        if (needUpdate) {
            isDataChanged = true;
            updateCount++;
            if (minUpdateIndex === -1 || foundIndex < minUpdateIndex) minUpdateIndex = foundIndex;
            if (maxUpdateIndex === -1 || foundIndex > maxUpdateIndex) maxUpdateIndex = foundIndex;
        }
      } else {
        newRows.push(rowDataToSave);
        existingData.push(rowDataToSave);
        existingMap.set(lookupKey, existingData.length - 1);
        addCount++;
      }
    }

    // 6. เขียนข้อมูลกลับ (เขียนเฉพาะส่วนที่ถูกอัปเดตเพื่อความรวดเร็ว)
    if (isDataChanged && minUpdateIndex !== -1 && maxUpdateIndex !== -1) {
      var numRowsToUpdate = maxUpdateIndex - minUpdateIndex + 1;
      var dataToWrite = existingData.slice(minUpdateIndex, maxUpdateIndex + 1);
      targetSheet.getRange(2 + minUpdateIndex, 1, numRowsToUpdate, 13).setValues(dataToWrite);
    }
    
    if (newRows.length > 0) {
      targetSheet.getRange(lastRow + 1, 1, newRows.length, 13).setValues(newRows);
    }
    
    // 7. เพิ่มรายชื่อบริการที่ยังไม่มีลงในชีต 'รายชื่อบริการ' คอลัมน์ C
    if (unmatchedServices.size > 0 && srvSheet) {
      var newServices = Array.from(unmatchedServices).map(function(srv) { return [srv]; });
      var srvLastRow = srvSheet.getLastRow();
      if (srvLastRow < 1) srvLastRow = 1;
      srvSheet.getRange(srvLastRow + 1, 3, newServices.length, 1).setValues(newServices);
    }

    return { status: 'success', addCount: addCount, updateCount: updateCount, unmatchedCount: unmatchedServices.size, newServicesAdded: Array.from(unmatchedServices) };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'Error in logistics batch: ' + e.toString() };
  }
}

/**
 * 💡 ฟังก์ชัน: ประมวลผลข้อมูลขนส่งและโลจิสติกส์ (เพิ่มเติม) ลงชีต "Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)"
 * รับข้อมูลที่จัดกลุ่มแล้วจาก Client เพื่อลดภาระเซิร์ฟเวอร์
 */
function processAddLogisticsBatchImpl_(jsonStr) {
  try {
    var data = JSON.parse(jsonStr);
    if (!data || data.length === 0) return { status: 'success', addCount: 0 };

    var TARGET_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
    var ss = SpreadsheetApp.openById(TARGET_SS_ID);

    // 💡 เปลี่ยนปลายทางไปบันทึกที่ชีต Tableau
    var targetSheet = ss.getSheetByName('Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)');
    if (!targetSheet) {
      return { status: 'error', message: 'ไม่พบชีตเป้าหมาย "Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)"' };
    }

    // ดึงจังหวัดจาก "ที่ทำการ" (ใช้ SPREADSHEET_ID แบบ Global จาก Code_Main.gs)
    var refSS = SpreadsheetApp.openById(typeof SPREADSHEET_ID !== 'undefined' ? SPREADSHEET_ID : '1uo2vKwNI--USPCLg_jZNmWWxbcV8aHheem4ZAfobIg4');
    var provSheet = refSS.getSheetByName('ที่ทำการ');
    var provMap = new Map();
    if (provSheet) {
      var provData = provSheet.getRange(2, 1, provSheet.getLastRow() - 1, 2).getValues();
      for (var p = 0; p < provData.length; p++) {
        provMap.set(String(provData[p][0]).trim(), String(provData[p][1]).trim());
      }
    }

    // ดึงกลุ่มประเภทจาก "รายชื่อบริการ"
    var srvSheet = ss.getSheetByName('รายชื่อบริการ');
    var srvMap = new Map();
    if (srvSheet) {
      var srvData = srvSheet.getRange(2, 3, srvSheet.getLastRow() - 1, 3).getValues();
      for (var s = 0; s < srvData.length; s++) {
        var itemName = String(srvData[s][0]).trim();
        if (itemName !== "") {
          srvMap.set(itemName, {
            group: String(srvData[s][1]).trim(),
            type: String(srvData[s][2]).trim()
          });
        }
      }
    }

    var lastRow = targetSheet.getLastRow();
    var existingData = [];
    var existingMap = new Map();

    // สร้าง Map ข้อมูลเดิม (O(1)) เพื่อตรวจสอบและอัปเดตทับ
    if (lastRow > 1) {
      existingData = targetSheet.getRange(2, 1, lastRow - 1, 13).getValues();
      for (var i = 0; i < existingData.length; i++) {
        var rowData = existingData[i];
        // Key: เขต_รหัสปณ_กลุ่มบริการ_รายการ_เดือน_ชื่อการวัดผล_ปี
        var key = String(rowData[0]).trim() + "_" + String(rowData[1]).trim() + "_" + String(rowData[2]).trim() + "_" + String(rowData[3]).trim() + "_" + String(rowData[6]).trim() + "_" + String(rowData[7]).trim() + "_" + String(rowData[9]).trim();
        existingMap.set(key, i);
      }
    }

    var newRows = [];
    var updateCount = 0;
    var addCount = 0;
    var isDataChanged = false;
    var unmatchedServices = new Set();

    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      // ตัดรหัส ปณ. ให้เหลือแค่ 5 หลักแรก เพื่อใช้ค้นหาใน Map
      var zip5 = String(row.zip).length >= 5 ? String(row.zip).substring(0, 5) : String(row.zip);
      var province = provMap.get(zip5) || "";

      var mappedServiceGroup = "";
      var mappedServiceType = "";
      var sInfo = srvMap.get(String(row.item).trim());
      if (sInfo) {
        mappedServiceGroup = sInfo.group;
        mappedServiceType = sInfo.type;
      } else if (String(row.item).trim() !== "") {
        unmatchedServices.add(String(row.item).trim());
      }

      var area = String(row.khet).trim();
      var officeNameFull = String(row.zip + " - " + row.pno).trim();
      var itemGroup = String(row.srvGroup).trim();
      var customerName = String(row.item).trim();
      var monthStr = String(row.monthName).trim();
      var measureName = String(row.measure).trim();
      var measureValue = row.totalVal;
      var selectedYearStr = String(row.yearCE).trim();

      var lookupKey = area + "_" + officeNameFull + "_" + itemGroup + "_" + customerName + "_" + monthStr + "_" + measureName + "_" + selectedYearStr;

      // เรียงลำดับข้อมูลตามเงื่อนไขให้ตรงกับโครงสร้างคอลัมน์ A-L ของชีตเป้าหมาย
      var rowDataToSave = [
        area,                        // คอลัมน์ A (เขต)
        officeNameFull,              // คอลัมน์ B (รหัสไปรษณีย์ - ปณ)
        itemGroup,                   // คอลัมน์ C (กลุ่มบริการ)
        customerName,                // คอลัมน์ D (รายการ/ชื่อลูกค้า)
        "",                          // คอลัมน์ E (รหัสสมาชิก - ว่าง)
        "",                          // คอลัมน์ F (ระดับสมาชิก - ว่าง)
        monthStr,                    // คอลัมน์ G (เดือนตัวหนังสือเต็ม)
        measureName,                 // คอลัมน์ H (ชื่อการวัดผล)
        measureValue,                // คอลัมน์ I (รวมยอด)
        selectedYearStr,             // คอลัมน์ J (ปี ค.ศ.)
        province,                    // คอลัมน์ K (จังหวัด)
        mappedServiceGroup,          // คอลัมน์ L (กลุ่มประเภท)
        mappedServiceType            // คอลัมน์ M (ประเภท)
      ];

      if (existingMap.has(lookupKey)) {
        var foundIndex = existingMap.get(lookupKey);
        existingData[foundIndex] = rowDataToSave;
        isDataChanged = true;
        updateCount++;
      } else {
        newRows.push(rowDataToSave);
        existingData.push(rowDataToSave);
        existingMap.set(lookupKey, existingData.length - 1);
        addCount++;
      }
    }

    // เขียนข้อมูลกลับ
    if (isDataChanged) {
      targetSheet.getRange(2, 1, existingData.length, 13).setValues(existingData);
    } else if (newRows.length > 0) {
      targetSheet.getRange(lastRow + 1, 1, newRows.length, 13).setValues(newRows);
    }

    // เพิ่มรายชื่อบริการที่ยังไม่มีลงในชีต 'รายชื่อบริการ' คอลัมน์ C
    if (unmatchedServices.size > 0 && srvSheet) {
      var newServices = Array.from(unmatchedServices).map(function(srv) { return [srv]; });
      var srvLastRow = srvSheet.getLastRow();
      if (srvLastRow < 1) srvLastRow = 1;
      srvSheet.getRange(srvLastRow + 1, 3, newServices.length, 1).setValues(newServices);
    }

    return { status: 'success', addCount: addCount, updateCount: updateCount, unmatchedCount: unmatchedServices.size, newServicesAdded: Array.from(unmatchedServices) };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'Error in processAddLogisticsBatch_: ' + e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_PK.js
// ==========================================

// ==========================================
// ระบบจัดการข้อมูลลูกค้า ปก. (PK Customers)
// ==========================================

/**
 * ฟังก์ชัน: อัปเดตข้อมูลไปยังชีตลูกค้า ปก. อัตโนมัติเมื่อมีการบันทึกการเข้าพบ
 */
function updatePKSheet(entrepreneurName, customerGroup, lostReason) {
  if (!entrepreneurName) return;
  try {
    var pkSS = SpreadsheetApp.openById(PK_SS_ID);
    var pkSheet = pkSS.getSheetByName('ปก.');
    if (!pkSheet) return;

    var groups = customerGroup ? customerGroup.split(',') : [];
    var mappedGroups = [];
    for (var i = 0; i < groups.length; i++) {
      var trimmed = groups[i].trim();
      if (trimmed === 'ไปรษณียภัณฑ์/การเงิน/ค้าปลีก (ขป.)') { mappedGroups.push('ธุรกิจไปรษณีย์'); }
      else if (trimmed === 'e-Commerce (ขล.)') { mappedGroups.push('ธุรกิจขนส่งและโลจิสติกส์'); }
      else if (trimmed === 'ระหว่างประเทศ (ขร.)') { mappedGroups.push('ธุรกิจระหว่างประเทศ'); }
      else if (trimmed === 'Fuze Post') { mappedGroups.push('ฟิ้วซ์'); }
    }
    var finalGroupStr = mappedGroups.join(', ');
    var currentDateTime = new Date();

    var data = pkSheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][5]).trim() === String(entrepreneurName).trim()) {
        if (finalGroupStr !== "") {
          pkSheet.getRange(i + 1, 20).setValue(finalGroupStr);
        }
        if (lostReason !== "") {
          pkSheet.getRange(i + 1, 21).setValue(lostReason);
        }
        pkSheet.getRange(i + 1, 22).setValue(currentDateTime);
      }
    }
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    console.error("PK Sheet Update Error: " + e.message);
  }
}

/**
 * ฟังก์ชัน: ดึงข้อมูลรายชื่อลูกค้า ปก. พร้อมเช็คสถานะการอัปเดต (สำหรับฟอร์ม)
 */
function getInactiveCustomersPK_() {
  try {
    var ss = SpreadsheetApp.openById(PK_SS_ID);
    var sheet = ss.getSheetByName('ปก.');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต "ปก."' };

    var data = sheet.getDataRange().getDisplayValues();
    var result = [];

    for (var i = 1; i < data.length; i++) {
      var accountName = String(data[i][5]).trim(); // F: Account Name
      if (accountName !== "") {
        var zipcode = String(data[i][4]).trim();     // E: Zip Code
        if (EXCLUDED_ZIPCODES.indexOf(zipcode) !== -1) { continue; }
        var updateDate = String(data[i][21]).trim(); // V: วันเวลาที่อัปเดท
        result.push({
          name: accountName,
          zipcode: zipcode,
          memberCode: String(data[i][11]).trim(), // L: Member Code
          phone: String(data[i][17]).trim(),      // R: Phone
          isUpdated: updateDate !== ""            // สถานะ: อัปเดตแล้วหรือไม่
        });
      }
    }
    return { status: 'success', data: result };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ดึงข้อมูลลูกค้า ปก. ทั้งหมดเพื่อแสดงในหน้า Admin Dashboard
 */
function getPKDashboardData_() {
  try {
    var ss = SpreadsheetApp.openById(PK_SS_ID);
    var sheet = ss.getSheetByName('ปก.');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต ปก.' };

    var data = sheet.getDataRange().getDisplayValues();
    var result = [];

    // เริ่มที่ index 1 ข้าม Header
    for (var i = 1; i < data.length; i++) {
      var accName = String(data[i][5]).trim(); // คอลัมน์ F: Account Name
      var updateDateStr = String(data[i][21]).trim(); // คอลัมน์ V: วันเวลาที่อัปเดต

      // ดึงทุกรายการที่มีชื่อลูกค้า (ไม่สนใจว่าคอลัมน์ V จะมีข้อมูลหรือไม่)
      if (accName !== "") {
        var zipcode = String(data[i][4]).trim();    // คอลัมน์ E: Zip Code
        if (EXCLUDED_ZIPCODES.indexOf(zipcode) !== -1) { continue; }
        result.push({
          row: i + 1,                            // เลขแถวสำหรับอัปเดต W
          zipcode: zipcode,    // คอลัมน์ E: Zip Code
          accName: accName,                      // คอลัมน์ F: Account Name
          memberCode: String(data[i][11]).trim(),// คอลัมน์ L: Member Code
          phone: String(data[i][17]).trim(),     // คอลัมน์ R: Phone
          group: String(data[i][19]).trim(),     // คอลัมน์ T: กลุ่มบริการ
          reason: String(data[i][20]).trim(),    // คอลัมน์ U: สาเหตุที่ยอดขายลดลง
          updateDate: updateDateStr,             // คอลัมน์ V: วันเวลาที่อัปเดต
          status: String(data[i][22]).trim(),    // คอลัมน์ W: สถานะการบันทึกข้อมูล
          prov: String(data[i][2]).trim(),       // C: Province 
          poName: String(data[i][3]).trim(),     // D: Post Office Name
          tier: String(data[i][6]).trim(),       // G: Membership Tier 
          lastTrans: String(data[i][12]).trim(), // M: Last Transaction Date 
          email: String(data[i][18]).trim()      // S: Email 
        });
      }
    }

    // เรียงลำดับ: 
    // 1. "รอตรวจสอบ" (0) -> "ยืนยันแล้ว" (1) -> "ยังไม่มีข้อมูล" (2)
    // 2. ถ้าสถานะเหมือนกัน เรียงตาม Zip Code (E) น้อยไปมาก
    // 3. ถ้า Zip Code เหมือนกัน เรียงตาม Update Date (V)
    result.sort(function (a, b) {
      var getState = function (item) {
        if (item.status !== "") return 1; // ยืนยันแล้ว
        if (item.updateDate !== "") return 0; // รอตรวจสอบ
        return 2; // ยังไม่มีข้อมูล
      };

      var stateA = getState(a);
      var stateB = getState(b);

      if (stateA !== stateB) {
        return stateA - stateB;
      }

      var zipA = parseInt(a.zipcode) || 0;
      var zipB = parseInt(b.zipcode) || 0;
      if (zipA !== zipB) return zipA - zipB;

      return a.updateDate.localeCompare(b.updateDate);
    });

    return { status: 'success', data: result };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ยืนยันการบันทึกข้อมูลลูกค้า ปก.
 */
function confirmPKCustomer_(rowIndex) {
  try {
    var ss = SpreadsheetApp.openById(PK_SS_ID);
    var sheet = ss.getSheetByName('ปก.');

    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
    var statusMessage = "ยืนยันแล้ว (" + timestamp + ")";

    sheet.getRange(rowIndex, 23).setValue(statusMessage); // คอลัมน์ W

    return { status: 'success', newStatus: statusMessage };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ยกเลิกการยืนยันข้อมูลลูกค้า ปก.
 */
function undoPKCustomer_(rowIndex) {
  try {
    var ss = SpreadsheetApp.openById(PK_SS_ID);
    var sheet = ss.getSheetByName('ปก.');

    sheet.getRange(rowIndex, 23).clearContent(); // ลบข้อมูลคอลัมน์ W

    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_Evaluation.js
// ==========================================

// ==========================================
// ระบบจัดการดึงคำถามและบันทึกคะแนนประเมินการวัดผล
// ==========================================

// ตัวแปร ID ฐานข้อมูล (ป้องกันการชนกับไฟล์อื่น)
var EVAL_DB_ID = '1JihASW_Fg3SGw0e4q1QSLSF5sKlywu5QF5kqVIJcGmM';

/**
 * ดึงรายการตัวเลือกจากชีต "ตัวเลือกประเมินวัดผล" คอลัมน์ A
 */
function getEvaluationOptions_() {
  try {
    var ss = SpreadsheetApp.openById(EVAL_DB_ID);
    var sheet = ss.getSheetByName('ตัวเลือกประเมินวัดผล');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต ตัวเลือกประเมินวัดผล' };

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { status: 'success', data: [] };

    var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var options = [];

    for (var i = 0; i < data.length; i++) {
      var val = String(data[i][0]).trim();
      if (val !== "") {
        options.push(val);
      }
    }

    return { status: 'success', data: options };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ดึงรายการคำถามจาก Column A (เริ่มแถว 2) ของชีตที่กำหนด
 */
function getEvaluationQuestions_(sheetName) {
  try {
    var ss = SpreadsheetApp.openById(EVAL_DB_ID);
    var sheet = ss.getSheetByName(sheetName);

    // ค้นหาแบบ Case Insensitive
    if (!sheet) {
      var allSheets = ss.getSheets();
      var targetName = String(sheetName).trim().toLowerCase();
      for (var i = 0; i < allSheets.length; i++) {
        if (allSheets[i].getName().trim().toLowerCase() === targetName) {
          sheet = allSheets[i];
          break;
        }
      }
    }

    if (!sheet) return { status: 'error', message: 'ไม่พบชีต "' + sheetName + '" ในฐานข้อมูล' };

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { status: 'success', data: [], actualSheetName: sheet.getName() };

    var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var questions = [];

    for (var i = 0; i < data.length; i++) {
      if (String(data[i][0]).trim() !== "") {
        questions.push({ index: i, text: String(data[i][0]).trim() });
      }
    }

    return { status: 'success', data: questions, actualSheetName: sheet.getName() };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * รับค่าคะแนนมาบวกเพิ่มใน Column B (คะแนนรวม) และ Column C (จำนวนครั้ง) ในชีตที่กำหนด
 */
function submitEvaluationScores_(scoresData, sheetName) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var ss = SpreadsheetApp.openById(EVAL_DB_ID);
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) return { status: 'error', message: 'ไม่พบชีตเป้าหมาย "' + sheetName + '"' };

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { status: 'error', message: 'ไม่มีคำถามในระบบ' };

    var currentData = sheet.getRange(2, 2, lastRow - 1, 2).getValues();

    for (var i = 0; i < scoresData.length; i++) {
      var idx = scoresData[i].index;
      var addScore = parseInt(scoresData[i].score) || 0;

      if (idx >= 0 && idx < currentData.length) {
        var currentScore = parseFloat(currentData[idx][0]) || 0;
        var currentCount = parseInt(currentData[idx][1]) || 0;

        currentData[idx][0] = currentScore + addScore;
        currentData[idx][1] = currentCount + 1;
      }
    }

    sheet.getRange(2, 2, currentData.length, 2).setValues(currentData);

    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 💡 ดึงสรุปคะแนนประเมินเพื่อแสดงบน Popup 
 * ดึงจาก คอลัมน์ A (หัวข้อ), B (คะแนน), C (จำนวนครั้ง)
 */
function getEvaluationSummary_(sheetName) {
  try {
    var ss = SpreadsheetApp.openById(EVAL_DB_ID);
    var sheet = ss.getSheetByName(sheetName);

    // ค้นหาแบบยืดหยุ่น ป้องกันชื่อเว้นวรรคไม่ตรง
    if (!sheet) {
      var allSheets = ss.getSheets();
      var targetName = String(sheetName).trim().toLowerCase();
      for (var i = 0; i < allSheets.length; i++) {
        if (allSheets[i].getName().trim().toLowerCase() === targetName) {
          sheet = allSheets[i];
          break;
        }
      }
    }

    if (!sheet) return { status: 'error', message: 'ไม่พบชีตเป้าหมาย: ' + sheetName };

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { status: 'success', data: [], totalEvaluators: 0, sheetName: sheet.getName() };

    // ใช้ getDisplayValues เพื่อป้องกันบั๊กหากในชีตมีสูตร
    var data = sheet.getRange(2, 1, lastRow - 1, 3).getDisplayValues();
    var summary = [];
    var maxCount = 0;

    for (var i = 0; i < data.length; i++) {
      var qText = String(data[i][0]).trim();
      var score = parseFloat(String(data[i][1]).replace(/,/g, '')) || 0;
      var count = parseInt(String(data[i][2]).replace(/,/g, '')) || 0;

      // แม้ว่าจะไม่มีการพิมพ์คำถาม แต่ถ้ามีช่องคะแนนอยู่ก็จะถูกดึงมาคำนวณ
      if (qText !== "" || count > 0) {
        if (qText === "") qText = "คำถามข้อที่ " + (i + 1);
        if (count > maxCount) maxCount = count;

        var avg = count > 0 ? (score / count).toFixed(2) : "0.00";

        summary.push({
          question: qText,
          avgScore: avg,
          count: count
        });
      }
    }

    return { status: 'success', data: summary, totalEvaluators: maxCount, sheetName: sheet.getName() };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_Services.js
// ==========================================

/**
 * ไฟล์จัดการ API ฝั่ง Backend สำหรับดึงข้อมูลรายการบริการ (Services)
 */

// 💡 [ปรับปรุงแล้ว] ฟังก์ชัน getServicesList_, addRecommendedService_, และ deleteRecommendedService_ 
// ถูกย้ายไปใช้เวอร์ชันที่มีฟังก์ชันการทำงานขั้นสูงกว่า (รองรับ Edit/Sort) ในส่วนของ Code_Settings.js ด้านล่าง เพื่อลดความซ้ำซ้อนของโค้ด


/**
 * 💡 ฟังก์ชันบันทึกและดึงยอดผู้เข้าชม (Visitor Counter)
 * อ้างอิง Sheet: "จำนวนครั้งผู้เข้าใช้งาน" คอลัมน์ A2
 */
function incrementVisitorCount_() {
  try {
    // ใช้ตัวแปร SERVICES_SS_ID ซึ่งตรงกับ ID ที่กำหนดไว้แล้วในระบบ
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('จำนวนครั้งผู้เข้าใช้งาน');

    if (!sheet) {
      sheet = ss.insertSheet('จำนวนครั้งผู้เข้าใช้งาน');
      sheet.getRange('A1').setValue('จำนวนผู้เข้าชม');
      sheet.getRange('A2').setValue(1);
      return { status: 'success', count: 1 };
    }

    var range = sheet.getRange('A2');
    var currentCount = parseInt(range.getValue()) || 0;
    var newCount = currentCount + 1;

    range.setValue(newCount);

    return { status: 'success', count: newCount };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_RatePrice.js
// ==========================================

// ปรับชีต "เรตราคา" ให้ตรงบันทึก ปณท.ขล.(ตอ.3)/0133 ลว. 18 พ.ย. 2569 (อัตรา EMS Package A1–A12 ปี 2570) — ผู้ใช้สั่ง 2026-11-19
// กด ▶ Run ครั้งเดียวในหน้า Apps Script (รันซ้ำได้ ค่าเดิมจะไม่เปลี่ยน) ดูผลใน Execution log
// 1) ปริมาณงานขั้นต่ำ (คอลัมน์ E): A1–A3 7,000 · A4–A5 5,000 · A6–A7 3,000 · A8–A10 2,000 · A11 500 · A12 200
// 2) ราคา (คอลัมน์ D) 5 ช่องที่เอกสารต่างจากชีตเดิม (ช่วงน้ำหนักระบุด้วยกรัมเริ่มต้น คอลัมน์ B)
function updateRatePrice0133() {
  var MIN = { 'Package A1': 7000, 'Package A2': 7000, 'Package A3': 7000, 'Package A4': 5000, 'Package A5': 5000,
    'Package A6': 3000, 'Package A7': 3000, 'Package A8': 2000, 'Package A9': 2000, 'Package A10': 2000,
    'Package A11': 500, 'Package A12': 200 };
  var PRICE = { 'Package A10|20000': 183, 'Package A7|22000': 207, 'Package A10|22000': 212, 'Package A10|24000': 242, 'Package A10|26000': 272 };
  var sheet = SpreadsheetApp.openById('1q-Jx-irTuftdAKHIWn6I8v4Sun0Wuzv0oSR-MMaTdXw').getSheetByName('เรตราคา');
  var data = sheet.getDataRange().getValues();
  var minChanged = 0, priceChanged = [], priceFound = {};
  for (var i = 1; i < data.length; i++) {
    var svc = String(data[i][0]).trim();
    if (!MIN.hasOwnProperty(svc)) continue;
    if (Number(data[i][4]) !== MIN[svc]) { sheet.getRange(i + 1, 5).setValue(MIN[svc]); minChanged++; }
    var key = svc + '|' + Number(String(data[i][1]).replace(/,/g, ''));
    if (PRICE.hasOwnProperty(key)) {
      priceFound[key] = true;
      if (Number(data[i][3]) !== PRICE[key]) { sheet.getRange(i + 1, 4).setValue(PRICE[key]); priceChanged.push(key + ': ' + data[i][3] + ' → ' + PRICE[key]); }
    }
  }
  var missing = Object.keys(PRICE).filter(function (k) { return !priceFound[k]; });
  Logger.log('ปรับปริมาณงานขั้นต่ำ ' + minChanged + ' แถว');
  Logger.log('ปรับราคา ' + priceChanged.length + ' ช่อง: ' + (priceChanged.join(' | ') || '-'));
  if (missing.length) Logger.log('⚠ ไม่พบแถว: ' + missing.join(', '));
}

// ปรับชีต "เรตราคา" ตามบันทึก 0133 ฉบับปรับปรุง (ได้รับ 2026-11-20) — Run ครั้งเดียวในหน้า Apps Script
// ฉบับปรับปรุงแก้ 5 ช่องที่ฉบับแรกพิมพ์ผิด (A10 20–21/22–23/24–25/26–27 กก., A7 22–23 กก.) กลับเป็นรูปแบบปกติ
// ตั้งราคาทั้ง 360 ช่อง (A1–A12 × 30 ช่วง) ตามรูปแบบในเอกสาร: A1 ช่วงแรก 17 บาท, +10 ถึง 10 กก., +5 ถึง 20 กก., +15 ถึง 30 กก.;
// Package ถัดไป +1 บาท (A11 = A10 + 2, A12 = A11 + 2) — ตรวจเทียบภาพเอกสารทุกแถวแล้ว; ขั้นต่ำเท่าเดิม
function updateRatePrice0133Rev() {
  var MIN = { 'Package A1': 7000, 'Package A2': 7000, 'Package A3': 7000, 'Package A4': 5000, 'Package A5': 5000,
    'Package A6': 3000, 'Package A7': 3000, 'Package A8': 2000, 'Package A9': 2000, 'Package A10': 2000,
    'Package A11': 500, 'Package A12': 200 };
  // ราคา A1 ต่อช่วง: 17…107 (+10), 112…157 (+5), 172…307 (+15)
  var base = [], p = 17;
  for (var w = 1; w <= 30; w++) { base.push(p); p += w < 10 ? 10 : (w < 20 ? 5 : 15); }
  var offset = function (n) { return n <= 10 ? n - 1 : (n === 11 ? 11 : 13); };
  var sheet = SpreadsheetApp.openById('1q-Jx-irTuftdAKHIWn6I8v4Sun0Wuzv0oSR-MMaTdXw').getSheetByName('เรตราคา');
  var data = sheet.getDataRange().getValues();
  var minChanged = 0, priceChanged = [], seen = 0;
  for (var i = 1; i < data.length; i++) {
    var svc = String(data[i][0]).trim(), m = /^Package A(\d+)$/.exec(svc);
    if (!m || !MIN.hasOwnProperty(svc)) continue;
    var start = Number(String(data[i][1]).replace(/,/g, ''));
    var tier = start <= 1 ? 1 : Math.round(start / 1000) + 1; // weightStart 1, 1000, 2000 … 29000
    if (tier < 1 || tier > 30) continue;
    seen++;
    var want = base[tier - 1] + offset(Number(m[1]));
    if (Number(data[i][4]) !== MIN[svc]) { sheet.getRange(i + 1, 5).setValue(MIN[svc]); minChanged++; }
    if (Number(data[i][3]) !== want) { sheet.getRange(i + 1, 4).setValue(want); priceChanged.push(svc + '|' + start + ': ' + data[i][3] + ' → ' + want); }
  }
  Logger.log('ตรวจ ' + seen + ' แถว (ควรเป็น 360)');
  Logger.log('ปรับปริมาณงานขั้นต่ำ ' + minChanged + ' แถว');
  Logger.log('ปรับราคา ' + priceChanged.length + ' ช่อง: ' + (priceChanged.join(' | ') || '-'));
}

// ==========================================
// API ดึงข้อมูลเรตราคาจาก Google Sheet
// ==========================================
function getRatePriceData_() {
  try {
    // ID ของไฟล์ Google Sheet "เรตราคา"
    const ssId = '1q-Jx-irTuftdAKHIWn6I8v4Sun0Wuzv0oSR-MMaTdXw';
    const sheet = SpreadsheetApp.openById(ssId).getSheetByName('เรตราคา');

    if (!sheet) {
      return { status: 'error', message: 'ไม่พบหน้าชีตชื่อ "เรตราคา"' };
    }

    // ใช้ getDisplayValues เพื่อรักษารูปแบบตัวเลข (เช่น ลูกน้ำ, ทศนิยม) ให้เหมือนที่แสดงบน Sheet
    const data = sheet.getDataRange().getDisplayValues();
    if (data.length <= 1) {
      return { status: 'success', data: [] };
    }

    const records = [];
    // เริ่ม Loop จากแถวที่ 2 (Index 1) เพื่อข้าม Header
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const serviceName = String(row[0]).trim(); // A: บริการ

      // ข้ามบรรทัดที่คอลัมน์ "บริการ" ว่างเปล่า
      if (!serviceName) continue;

      records.push({
        service: serviceName,
        weightStart: String(row[1] || '').trim(),      // B: ช่วงน้ำหนักเริ่มต้น
        weightEnd: String(row[2] || '').trim(),        // C: ช่วงน้ำหนักสุดท้าย
        price: String(row[3] || '').trim(),            // D: ค่าบริการ
        minItems: String(row[4] || '').trim(),         // E: ชิ้นงานขั้นต่ำ
        serviceCode: String(row[5] || '').trim(),      // F: รหัสบริการ
        condMinQty: String(row[6] || '').trim(),       // G: เงื่อนไขเพิ่มเติม (ชิ้นงานขั้นต่ำ)
        condMaxSize: String(row[7] || '').trim(),      // H: เงื่อนไขเพิ่มเติม (ขนาดอย่างสูง)
        condTime: String(row[8] || '').trim(),         // I: เงื่อนไขเพิ่มเติม (ระยะเวลา)
        condExtraCharge: String(row[9] || '').trim(),  // J: เงื่อนไขเพิ่มเติม (ค่าบริการเพิ่มเติม)
        condTimeExtension: String(row[10] || '').trim()// K: เงื่อนไขเพิ่มเติม (การขยายเวลา) 💡 เพิ่มใหม่
      });
    }

    return { status: 'success', data: records };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_Automations.js
// ==========================================

// ==========================================
// ระบบดึงข้อมูลลูกค้า A1-A14 และการตั้งเวลาอัตโนมัติ (Automations)
// ==========================================

/**
 * ฟังก์ชัน: ดึงรายชื่อลูกค้า EMS Package A1-A14 จาก Tableau (เฉพาะปีปัจจุบัน)
 */
// ตัวเรียกสำหรับ time-driven trigger (trigger เรียกฟังก์ชัน private ที่ลงท้าย _ ไม่ได้)
function extractA1A14Customers() {
  return extractA1A14Customers_();
}

function extractA1A14Customers_() {
  try {
    var srcSS = SpreadsheetApp.openById('1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs');
    var srcSheet = srcSS.getSheetByName('Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)');
    if (!srcSheet) return { status: 'error', message: 'ไม่พบชีตต้นทาง Tableau' };
    var srcData = srcSheet.getDataRange().getValues();

    var targetSS = SpreadsheetApp.openById('1OjtyfCAqGEqE3V6oXALf2UiKhAHHbxO4RwLSnZTvT7Q');
    var targetSheet = targetSS.getSheetByName('A1-A14');
    if (!targetSheet) return { status: 'error', message: 'ไม่พบชีตปลายทาง A1-A14' };

    var targetServices = [
      "EMS ในฯ Package A1", "EMS ในฯ Package A2", "EMS ในฯ Package A3",
      "EMS ในฯ Package A4", "EMS ในฯ Package A5", "EMS ในฯ Package A6",
      "EMS ในฯ Package A7", "EMS ในฯ Package A8", "EMS ในฯ Package A9",
      "EMS ในฯ Package A10", "EMS ในฯ Package A11", "EMS ในฯ Package A12",
      "EMS ในฯ Package A13 (ECOM)", "EMS ในฯ Package A14 (ECOM)"
    ];

    var uniqueMap = {};
    var resultData = [];

    // ดึงปีปัจจุบัน (เช่น "2026")
    var currentYear = new Date().getFullYear().toString();

    for (var i = 1; i < srcData.length; i++) {
      // ตรวจสอบปีที่คอลัมน์ J (Index 9) หากไม่ใช่ปีปัจจุบันให้ข้าม
      var rowYear = String(srcData[i][9]).trim();
      if (rowYear !== currentYear) continue;

      var serviceName = String(srcData[i][2]).trim();
      var customerName = String(srcData[i][3]).trim();
      var memberId = String(srcData[i][4]).trim();

      // กรองเอาเฉพาะบริการที่กำหนด และรหัสสมาชิกต้อง "ไม่เป็นสมาชิก"
      if (targetServices.indexOf(serviceName) !== -1 && memberId !== 'ไม่เป็นสมาชิก') {
        var key = customerName + "|" + memberId;
        if (!uniqueMap[key]) {
          uniqueMap[key] = true;
          resultData.push([customerName, memberId]);
        }
      }
    }

    var lastRow = targetSheet.getLastRow();
    if (lastRow > 1) {
      targetSheet.getRange(2, 1, lastRow - 1, 2).clearContent();
    }

    if (resultData.length > 0) {
      targetSheet.getRange(2, 1, resultData.length, 2).setValues(resultData);
    }

    var updateSheet = targetSS.getSheetByName('อัปเดต');
    if (updateSheet) {
      updateSheet.getRange('A2').setValue(new Date());
    }

    return { status: 'success', count: resultData.length };

  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'เกิดข้อผิดพลาด: ' + e.toString() };
  }
}

/**
 * ฟังก์ชัน: เช็คเวลาอัปเดตล่าสุด
 */
function getLastUpdateDateA1A14_() {
  try {
    var targetSS = SpreadsheetApp.openById('1OjtyfCAqGEqE3V6oXALf2UiKhAHHbxO4RwLSnZTvT7Q');
    var updateSheet = targetSS.getSheetByName('อัปเดต');
    if (updateSheet) {
      var dateVal = updateSheet.getRange('A2').getValue();
      if (dateVal instanceof Date) return { status: 'success', data: dateVal.toISOString() };
      else if (dateVal) return { status: 'success', data: new Date(dateVal).toISOString() };
    }
    return { status: 'error', message: 'ไม่พบข้อมูลวันที่' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * ฟังก์ชัน: ตรวจสอบสถานะ Trigger ปัจจุบัน
 */
function checkDailyTriggerA1A14_() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'extractA1A14Customers') return { status: 'active' };
    }
    return { status: 'inactive' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error' };
  }
}

/**
 * ฟังก์ชัน: สร้าง Trigger ให้รันอัตโนมัติทุกวันเวลา 01:00 น.
 */
function createDailyTriggerA1A14_() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'extractA1A14Customers') ScriptApp.deleteTrigger(triggers[i]);
    }
    ScriptApp.newTrigger('extractA1A14Customers').timeBased().everyDays(1).atHour(1).create();
    return { status: 'success', message: 'ตั้งเวลาดึงข้อมูลอัตโนมัติเวลา 01:00 น. สำเร็จ' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'เกิดข้อผิดพลาด: ' + e.toString() };
  }
}

/**
 * ฟังก์ชัน: ลบ Trigger อัตโนมัติออก
 */
function deleteDailyTriggerA1A14_() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    var deleted = false;
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'extractA1A14Customers') {
        ScriptApp.deleteTrigger(triggers[i]);
        deleted = true;
      }
    }
    if (deleted) return { status: 'success', message: 'ปิดการทำงานอัตโนมัติเรียบร้อยแล้ว' };
    else return { status: 'error', message: 'ไม่พบการตั้งเวลาอัตโนมัติในระบบ' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'เกิดข้อผิดพลาด: ' + e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Code_Settings.js
// ==========================================

// ==========================================
// ระบบการตั้งค่า (Settings & Configurations)
// ==========================================

/**
 * 1. ฟังก์ชัน: ดึงเกณฑ์ชิ้นงานขั้นต่ำจาก Google Sheets
 */
function getVolumeThresholds_() {
  try {
    var ss = SpreadsheetApp.openById('1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs');
    var sheet = ss.getSheetByName('จำนวนชิ้นงานขั้นต่ำ');

    if (!sheet) return { status: 'error', message: 'ไม่พบชีต "จำนวนชิ้นงานขั้นต่ำ"' };

    var data = sheet.getDataRange().getValues();
    var thresholds = {};

    for (var i = 1; i < data.length; i++) {
      var serviceName = String(data[i][0]).trim();
      var minVolume = parseFloat(data[i][1]) || 0;

      if (serviceName !== "") {
        thresholds[serviceName] = minVolume;
      }
    }

    return { status: 'success', data: thresholds };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// ระบบจัดการรูปภาพแม่แบบ (Post News Templates)
// ==========================================

/**
 * 2. ฟังก์ชัน: ดึงข้อมูลเทมเพลตทั้งหมดเพื่อไปแสดงผล
 */
function getPostNewsTemplates_() {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('Post News');

    if (!sheet) {
      sheet = ss.insertSheet('Post News');
      sheet.appendRow(['Link_Pic', 'Status', 'Name']);
      return { status: 'success', data: [] };
    }

    // อัปเดตหัวตารางหากไม่มีคอลัมน์ Name
    var header = sheet.getRange("A1:C1").getValues()[0];
    if (header[2] !== 'Name') {
      sheet.getRange("C1").setValue('Name');
    }

    var data = sheet.getDataRange().getValues();
    var templates = [];

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() !== "") {
        templates.push({
          url: String(data[i][0]).trim(),
          status: String(data[i][1]).trim(),
          name: String(data[i][2]).trim() || 'แม่แบบ ' + i
        });
      }
    }

    return { status: 'success', data: templates };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * 3. ฟังก์ชัน: เพิ่มลิงก์รูปลงใน Column A
 */
function addPostNewsTemplate_(url) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('Post News');

    if (!sheet) {
      sheet = ss.insertSheet('Post News');
      sheet.appendRow(['Link_Pic', 'Status', 'Name']);
    }

    var data = sheet.getDataRange().getValues();
    var statusToSet = '';
    var hasUsed = false;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim() === 'Use') {
        hasUsed = true;
        break;
      }
    }

    if (!hasUsed) {
      statusToSet = 'Use';
    }

    var newName = 'แม่แบบ ' + data.length;
    sheet.appendRow([url, statusToSet, newName]);
    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * 3.5 ฟังก์ชัน: เปลี่ยนชื่อแม่แบบ
 */
function renamePostNewsTemplate_(targetIndex, newName) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('Post News');
    var rowNum = nonBlankSheetRow_(sheet, targetIndex);
    if (rowNum === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    sheet.getRange(rowNum, 3).setValue(newName);
    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    return { status: 'error', message: e.toString() };
  }
}

/**
 * 4. ฟังก์ชัน: กำหนดรูปที่จะใช้ (ตั้งค่า 'Use' ในคอลัมน์ B)
 */
function setPostNewsTemplateActive_(targetIndex) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('Post News');
    var data = sheet.getDataRange().getValues();

    var activeRow = nonBlankSheetRow_(sheet, targetIndex);
    if (activeRow === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    for (var i = 1; i < data.length; i++) {
      var rowNum = i + 1;

      if (rowNum === activeRow) {
        sheet.getRange(rowNum, 2).setValue('Use');
        var sysSheet = ss.getSheetByName('ตั้งค่าระบบ');
        if (sysSheet) sysSheet.getRange('B1').setValue(data[i][0]);
      } else {
        sheet.getRange(rowNum, 2).setValue('');
      }
    }

    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * 5. ฟังก์ชัน: ลบเทมเพลต
 */
function deletePostNewsTemplate_(targetIndex) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('Post News');

    var rowNumToDelete = nonBlankSheetRow_(sheet, targetIndex);
    if (rowNumToDelete === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    sheet.deleteRow(rowNumToDelete);

    var data = sheet.getDataRange().getValues();
    var hasUsed = false;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim() === 'Use') {
        hasUsed = true;
        break;
      }
    }

    if (!hasUsed && data.length > 1) {
      sheet.getRange(2, 2).setValue('Use');
      var sysSheet = ss.getSheetByName('ตั้งค่าระบบ');
      if (sysSheet) sysSheet.getRange('B1').setValue(data[1][0]);
    }

    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * 6. ฟังก์ชัน: อัปเดตฟังก์ชันเดิมที่ใช้ดึงรูปลงในหน้า PostNews ให้อิงจากคอลัมน์ B (Use)
 */
function getPostNewsBackground() {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('Post News');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต Post News' };

    var data = sheet.getDataRange().getValues();
    var url = "";

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim() === 'Use') {
        url = data[i][0];
        break;
      }
    }

    if (!url && data.length > 1) {
      url = data[1][0];
    }

    if (!url) {
      return { status: 'error', message: 'ไม่พบลิงก์ในระบบ' };
    }

    return { status: 'success', url: url.toString().trim() };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: 'เกิดข้อผิดพลาด: ' + e.toString() };
  }
}

// ==========================================
// ระบบจัดการตัวเลือกบริการ (Service Manager)
// ==========================================

/**
 * 7. ฟังก์ชัน: ดึงรายการบริการที่แนะนำจากชีต "บริการ"
 */
function getServicesList_() {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('บริการ');
    if (!sheet) {
      sheet = ss.insertSheet('บริการ');
      sheet.appendRow(['บริการ']);
      return { status: 'success', data: [] };
    }

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { status: 'success', data: [] };

    var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var services = [];

    for (var i = 0; i < data.length; i++) {
      if (data[i][0] && String(data[i][0]).trim() !== "") {
        services.push(String(data[i][0]).trim());
      }
    }

    return { status: 'success', data: services };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

/**
 * 8. ฟังก์ชัน: เพิ่มบริการใหม่
 */
function addRecommendedService_(serviceName) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('บริการ');
    if (!sheet) {
      sheet = ss.insertSheet('บริการ');
      sheet.appendRow(['บริการ']);
    }

    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toLowerCase() === String(serviceName).trim().toLowerCase()) {
        return { status: 'error', message: 'มีบริการนี้ในระบบแล้ว' };
      }
    }

    sheet.appendRow([serviceName.trim()]);
    return { status: 'success' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);
 return { status: 'error', message: error.toString() }; }
}

/**
 * 9. ฟังก์ชัน: แก้ไขชื่อบริการ (Edit)
 */
// รายการบนหน้าเว็บข้ามแถวว่างในชีต ลำดับที่ส่งมาจึงไม่เท่ากับเลขแถวเสมอ — คืนเลขแถวจริงของรายการลำดับ index (-1 = ไม่พบ)
function nonBlankSheetRow_(sheet, index) {
  var last = sheet.getLastRow(), k = -1;
  if (last < 2) return -1;
  var v = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][0] === null || v[i][0] === undefined ? '' : v[i][0]).trim() === '') continue;
    if (++k === Number(index)) return i + 2;
  }
  return -1;
}
var LIST_ROW_MISSING_MSG = 'ไม่พบรายการนี้ในชีต อาจถูกแก้ไขไปแล้ว กรุณารีเฟรชแล้วลองใหม่';

function editRecommendedService_(rowIndex, newName) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('บริการ');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีตบริการ' };

    var data = sheet.getDataRange().getValues();
    var rowNum = nonBlankSheetRow_(sheet, rowIndex);
    if (rowNum === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    for (var i = 1; i < data.length; i++) {
      // ตรวจสอบว่ามีชื่อใหม่ซ้ำกับรายการอื่นในระบบไหม (ไม่รวมตัวเอง)
      if (i + 1 !== rowNum && String(data[i][0]).trim().toLowerCase() === String(newName).trim().toLowerCase()) {
        return { status: 'error', message: 'มีบริการชื่อนี้ในระบบแล้ว' };
      }
    }

    sheet.getRange(rowNum, 1).setValue(newName.trim());
    return { status: 'success' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);
 return { status: 'error', message: error.toString() }; }
}

/**
 * 10. ฟังก์ชัน: ลบบริการ
 */
function deleteRecommendedService_(rowIndex) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('บริการ');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีตบริการ' };

    var rowNum = nonBlankSheetRow_(sheet, rowIndex);
    if (rowNum === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    sheet.deleteRow(rowNum);
    return { status: 'success' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);
 return { status: 'error', message: error.toString() }; }
}

/**
 * 11. ฟังก์ชัน: บันทึกรายการบริการทั้งหมดทับลงในชีต (ใช้สำหรับการสลับลำดับ)
 */
function saveFullServicesList_(newArray) {
  try {
    var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
    var sheet = ss.getSheetByName('บริการ');
    if (!sheet) return { status: 'error', message: 'ไม่พบชีตบริการ' };

    // ล้างข้อมูลเก่าทั้งหมด (ตั้งแต่แถวที่ 2 เป็นต้นไป)
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.getRange(2, 1, lastRow - 1, 1).clearContent();
    }

    // แปลงอาเรย์ 1 มิติ เป็น 2 มิติเพื่อบันทึก
    if (newArray.length > 0) {
      var rowsToSave = newArray.map(function (item) { return [item]; });
      sheet.getRange(2, 1, rowsToSave.length, 1).setValues(rowsToSave);
    }

    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);

    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: Module_BigLot.html Backend Services
// ==========================================

function getBigLotProducts_() {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('Stock');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต Stock ในฐานข้อมูล' };
    }

    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return { status: 'success', data: [] };
    }

    var products = [];
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var rawStatus = String(row[5] || '').trim();
      var statusParts = rawStatus.split(':');
      var stockStatus = String(statusParts[0] || 'In stock').trim();
      var recommendStatus = statusParts.length > 1 ? String(statusParts[1]).trim() : 'None';

      products.push({
        rowIndex: i - 1,
        code: String(row[0] || '').trim(),
        name: String(row[1] || '').trim(),
        sourceOffice: String(row[2] || '').trim(),
        price: parseFloat(row[3]) || 0,
        image: String(row[4] || '').trim(),
        status: stockStatus,
        recommend: recommendStatus
      });
    }
    return { status: 'success', data: products };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

function submitBigLotOrders_(zipcode, officeName, ordersArray, originalZip, originalName) {
  try {
    if (!ordersArray || ordersArray.length === 0) {
      return { status: 'error', message: 'ไม่มีข้อมูลรายการสั่งซื้อ' };
    }

    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('BigLot');
    if (!sheet) {
      sheet = ss.insertSheet('BigLot');
      sheet.appendRow(['timestamp', 'รหัสไปรษณีย์', 'ที่ทำการ', 'จังหวัด', 'สินค้า', 'จำนวนสินค้า', 'จำนวนเงิน', 'กำหนดวันที่ต้องการสินค้า', 'หมายเหตุ']);
    }

    var province = '-';
    try {
      var provSS = SpreadsheetApp.openById(SPREADSHEET_ID);
      var provSheet = provSS.getSheetByName('ที่ทำการ');
      if (provSheet) {
        var provData = provSheet.getDataRange().getValues();
        var searchZip = String(zipcode || '').trim();
        for (var k = 1; k < provData.length; k++) {
          if (String(provData[k][0] || '').trim() === searchZip) {
            province = String(provData[k][1] || '').trim();
            break;
          }
        }
      }
    } catch (lookupError) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(lookupError);

      console.error("Province lookup failed:", lookupError);
    }

    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+7", "dd/MM/yyyy HH:mm:ss");

    // สร้างชื่อที่ทำการใหม่ หากมีการสั่งแทน
    var finalOfficeName = String(officeName || '').trim();
    if (originalZip && originalName && originalZip !== zipcode) {
      finalOfficeName += ' (สั่งแทนโดย: ' + String(originalName || '').trim() + ')';
    }

    // โหลดข้อมูลสินค้าเพื่อใช้แสดงชื่อภาษาไทยในการแจ้งเตือน LINE
    var stockSheet = ss.getSheetByName('Stock');
    var stockMap = {};
    if (stockSheet) {
      var stockData = stockSheet.getDataRange().getValues();
      for (var s = 1; s < stockData.length; s++) {
        var code = String(stockData[s][0] || '').trim();
        var name = String(stockData[s][1] || '').trim();
        stockMap[code] = name;
      }
    }

    var lineMsg = "🛒 มีรายการสั่งสินค้า Big Lot ใหม่!\n";
    lineMsg += "📍 ที่ทำการ: " + finalOfficeName + " (" + String(zipcode || '').trim() + ")\n";
    lineMsg += "จังหวัด: " + province + "\n";
    lineMsg += "⏰ วันเวลา: " + timestamp + "\n";

    var delDate = String(ordersArray[0].deliveryDate || '').trim();
    var rem = String(ordersArray[0].remark || '').trim();
    if (delDate) {
      var dParts = delDate.split('-');
      if (dParts.length === 3) delDate = dParts[2] + '/' + dParts[1] + '/' + (parseInt(dParts[0]) + 543);
      lineMsg += "📅 วันที่ต้องการ: " + delDate + "\n";
    }
    if (rem) {
      lineMsg += "💬 หมายเหตุ: " + rem + "\n";
    }

    lineMsg += "---------------------------\n";
    var grandTotal = 0;

    for (var i = 0; i < ordersArray.length; i++) {
      var item = ordersArray[i];
      var qty = parseInt(item.quantity) || 0;
      var price = parseFloat(item.price) || 0;
      var total = qty * price;
      grandTotal += total;

      sheet.appendRow([
        timestamp,
        String(zipcode || '').trim(),
        finalOfficeName,
        province,
        String(item.productCode || '').trim(),
        qty,
        total,
        String(item.deliveryDate || '').trim(),
        String(item.remark || '').trim()
      ]);

      var prodName = stockMap[item.productCode] || item.productCode;
      lineMsg += "📦 " + prodName + "\n   จำนวน: " + qty + " ชิ้น | " + total.toLocaleString() + " บาท\n";
    }

    lineMsg += "---------------------------\n";
    lineMsg += "💰 รวมเงินสุทธิ: " + grandTotal.toLocaleString() + " บาท";

    // ส่งข้อความแจ้งเตือนเข้า LINE Group
    sendBigLotLineNotification(lineMsg);

    return { status: 'success', message: 'บันทึกคำสั่งซื้อเรียบร้อยแล้ว' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

function submitBulkBigLotOrders_(productCode, productPrice, bulkOrdersArray, originalZip, originalName, deliveryDate, remark) {
  try {
    if (!bulkOrdersArray || bulkOrdersArray.length === 0) {
      return { status: 'error', message: 'ไม่มีข้อมูลรายการสั่งซื้อแบบกลุ่ม' };
    }

    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('BigLot');
    if (!sheet) {
      sheet = ss.insertSheet('BigLot');
      sheet.appendRow(['timestamp', 'รหัสไปรษณีย์', 'ที่ทำการ', 'จังหวัด', 'สินค้า', 'จำนวนสินค้า', 'จำนวนเงิน', 'กำหนดวันที่ต้องการสินค้า', 'หมายเหตุ']);
    }

    // Load provinces map
    var provMap = {};
    try {
      var provSS = SpreadsheetApp.openById(SPREADSHEET_ID);
      var provSheet = provSS.getSheetByName('ที่ทำการ');
      if (provSheet) {
        var provData = provSheet.getDataRange().getValues();
        for (var k = 1; k < provData.length; k++) {
          var z = String(provData[k][0] || '').trim();
          var p = String(provData[k][1] || '').trim();
          if (z) provMap[z] = p;
        }
      }
    } catch (lookupError) {
      if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(lookupError);
      console.error("Province lookup failed in bulk:", lookupError);
    }

    // Load stock map for LINE name
    var stockSheet = ss.getSheetByName('Stock');
    var stockMap = {};
    if (stockSheet) {
      var stockData = stockSheet.getDataRange().getValues();
      for (var s = 1; s < stockData.length; s++) {
        var code = String(stockData[s][0] || '').trim();
        var name = String(stockData[s][1] || '').trim();
        stockMap[code] = name;
      }
    }

    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+7", "dd/MM/yyyy HH:mm:ss");
    var prodName = stockMap[productCode] || productCode;
    var grandTotal = 0;
    var totalQty = 0;

    var lineMsg = "🚀 มีการสั่งสินค้า Big Lot แบบกลุ่ม!\n";
    lineMsg += "สั่งโดย: " + String(originalName || '').trim() + " (" + String(originalZip || '').trim() + ")\n";
    lineMsg += "📦 สินค้า: " + prodName + "\n";
    lineMsg += "⏰ วันเวลา: " + timestamp + "\n";

    var delDateBulk = String(deliveryDate || '').trim();
    var remBulk = String(remark || '').trim();
    if (delDateBulk) {
      var dbParts = delDateBulk.split('-');
      if (dbParts.length === 3) delDateBulk = dbParts[2] + '/' + dbParts[1] + '/' + (parseInt(dbParts[0]) + 543);
      lineMsg += "📅 วันที่ต้องการ: " + delDateBulk + "\n";
    }
    if (remBulk) {
      lineMsg += "💬 หมายเหตุ: " + remBulk + "\n";
    }

    lineMsg += "---------------------------\n";

    var linesData = [];
    var price = parseFloat(productPrice) || 0;

    for (var i = 0; i < bulkOrdersArray.length; i++) {
      var item = bulkOrdersArray[i];
      var qty = parseInt(item.quantity) || 0;
      if (qty <= 0) continue;
      
      var total = qty * price;
      grandTotal += total;
      totalQty += qty;
      
      var zip = String(item.zipcode || '').trim();
      var offName = String(item.officeName || '').trim();
      var province = provMap[zip] || '-';
      
      var finalOfficeName = offName + ' (สั่งแทนโดย: ' + String(originalName || '').trim() + ')';
      
      linesData.push([
        timestamp,
        zip,
        finalOfficeName,
        province,
        productCode,
        qty,
        total,
        String(deliveryDate || '').trim(),
        String(remark || '').trim()
      ]);
      
      lineMsg += "📍 " + offName + " | " + qty + " ชิ้น\n";
    }

    if (linesData.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, linesData.length, linesData[0].length).setValues(linesData);
    }

    lineMsg += "---------------------------\n";
    lineMsg += "รวมสั่งทั้งหมด: " + totalQty + " ชิ้น\n";
    lineMsg += "💰 รวมเงินสุทธิ: " + grandTotal.toLocaleString() + " บาท";

    sendBigLotLineNotification(lineMsg);

    return { status: 'success', message: 'บันทึกคำสั่งซื้อแบบกลุ่มเรียบร้อยแล้ว' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);
    return { status: 'error', message: error.toString() };
  }
}

function createBigLotProduct_(product) {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('Stock');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต Stock ในฐานข้อมูล' };
    }

    var data = sheet.getDataRange().getValues();
    var newCode = String(product.code || '').trim();

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || '').trim().toLowerCase() === newCode.toLowerCase()) {
        return { status: 'error', message: 'รหัสสินค้านี้มีอยู่แล้วในระบบ (' + newCode + ')' };
      }
    }

    var stockStatus = String(product.status || 'In stock').trim();
    var recommendStatus = String(product.recommend || 'None').trim();
    var combinedStatus = stockStatus + ' : ' + recommendStatus;

    sheet.appendRow([
      newCode,
      String(product.name || '').trim(),
      String(product.sourceOffice || '').trim(),
      parseFloat(product.price) || 0,
      String(product.image || '').trim(),
      combinedStatus
    ]);

    return { status: 'success', message: 'เพิ่มสินค้าเรียบร้อยแล้ว' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

function updateBigLotProduct_(rowIndex, product) {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('Stock');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต Stock ในฐานข้อมูล' };
    }

    var rowNum = rowIndex + 2;

    var stockStatus = String(product.status || 'In stock').trim();
    var recommendStatus = String(product.recommend || 'None').trim();
    var combinedStatus = stockStatus + ' : ' + recommendStatus;

    sheet.getRange(rowNum, 1).setValue(String(product.code || '').trim());
    sheet.getRange(rowNum, 2).setValue(String(product.name || '').trim());
    sheet.getRange(rowNum, 3).setValue(String(product.sourceOffice || '').trim());
    sheet.getRange(rowNum, 4).setValue(parseFloat(product.price) || 0);
    sheet.getRange(rowNum, 5).setValue(String(product.image || '').trim());
    sheet.getRange(rowNum, 6).setValue(combinedStatus);

    return { status: 'success', message: 'แก้ไขข้อมูลสินค้าเรียบร้อยแล้ว' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

function reorderBigLotProducts_(newOrderIndexes) {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('Stock');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต Stock' };
    }

    var fullRange = sheet.getDataRange();
    var data = fullRange.getValues();

    if (data.length <= 1) {
      return { status: 'success' };
    }

    var header = data[0];
    var productsData = data.slice(1);

    if (!Array.isArray(newOrderIndexes) || newOrderIndexes.length !== productsData.length) {
      return { status: 'error', message: 'ข้อมูลลำดับไม่ถูกต้อง หรือมีสินค้าถูกอัปเดตระหว่างทำรายการ' };
    }

    var newData = [header];
    for (var i = 0; i < newOrderIndexes.length; i++) {
      var originalIndex = parseInt(newOrderIndexes[i]);
      if (productsData[originalIndex]) {
        newData.push(productsData[originalIndex]);
      } else {
        return { status: 'error', message: 'ข้อมูลดัชนีผิดพลาด' };
      }
    }

    // Set new data back to sheet (overwrites exactly the same dimensions)
    fullRange.setValues(newData);

    return { status: 'success' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);
    return { status: 'error', message: error.toString() };
  }
}

function updateBigLotProductStatus_(rowIndex, stockStatus, recommendStatus) {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('Stock');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต Stock ในฐานข้อมูล' };
    }

    var rowNum = rowIndex + 2;
    var currentRawStatus = sheet.getRange(rowNum, 6).getValue();
    var currentParts = String(currentRawStatus || 'In stock').split(':');
    
    var finalStock = stockStatus !== undefined && stockStatus !== null ? String(stockStatus).trim() : String(currentParts[0]).trim();
    var finalRecommend = recommendStatus !== undefined && recommendStatus !== null ? String(recommendStatus).trim() : (currentParts.length > 1 ? String(currentParts[1]).trim() : 'None');
    
    var combinedStatus = finalStock + ' : ' + finalRecommend;
    sheet.getRange(rowNum, 6).setValue(combinedStatus);

    return { status: 'success', message: 'อัปเดตสถานะสินค้าเรียบร้อยแล้ว' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

function deleteBigLotProduct_(rowIndex) {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('Stock');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต Stock ในฐานข้อมูล' };
    }

    var rowNum = rowIndex + 2;
    sheet.deleteRow(rowNum);

    return { status: 'success', message: 'ลบสินค้าเรียบร้อยแล้ว' };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

function getBigLotOrders_(username, zipcode, officeName) {
  try {
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('BigLot');
    if (!sheet) {
      return { status: 'success', data: [] };
    }

    var data = sheet.getDataRange().getValues();

    // Helper function to robustly format dates in GAS V8 runtime
    function formatAppsScriptDate(val) {
      if (val instanceof Date) {
        return Utilities.formatDate(val, Session.getScriptTimeZone() || "GMT+7", "dd/MM/yyyy HH:mm:ss");
      }
      return String(val || '').trim();
    }
    if (data.length <= 1) {
      return { status: 'success', data: [] };
    }

    // Get stock product names for code mapping
    var stockSheet = ss.getSheetByName('Stock');
    var stockMap = {};
    if (stockSheet) {
      var stockData = stockSheet.getDataRange().getValues();
      for (var s = 1; s < stockData.length; s++) {
        var code = String(stockData[s][0] || '').trim();
        var name = String(stockData[s][1] || '').trim();
        var image = String(stockData[s][4] || '').trim();
        stockMap[code] = { name: name, image: image };
      }
    }

    // Determine user role and filters
    var uName = String(username || '').trim();
    var uZip = String(zipcode || '').trim();
    var uOffice = String(officeName || '').trim();
    var isAdmin = uName.toLowerCase() === 'admin';

    var specialUsers = ['33000', '34000', '35000', '37000', '47000', '48000', '49000', '34010', '47010'];
    var isSpecial = specialUsers.indexOf(uName) !== -1;

    // Resolve user's province if special
    var userProvince = '';
    if (isSpecial) {
      try {
        var provSS = SpreadsheetApp.openById(SPREADSHEET_ID);
        var provSheet = provSS.getSheetByName('ที่ทำการ');
        if (provSheet) {
          var provData = provSheet.getDataRange().getValues();
          var searchZip = uZip;
          for (var k = 1; k < provData.length; k++) {
            if (String(provData[k][0] || '').trim() === searchZip) {
              userProvince = String(provData[k][1] || '').trim();
              break;
            }
          }
        }
      } catch (lookupError) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(lookupError);

        console.error("User province lookup failed in orders:", lookupError);
      }
    }

    var orders = [];
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var rowZip = String(row[1] || '').trim();
      var rowOffice = String(row[2] || '').trim();
      var rowProvince = String(row[3] || '').trim();
      var rowProductCode = String(row[4] || '').trim();
      var rowQuantity = parseInt(row[5]) || 0;
      var rowTotal = parseFloat(row[6]) || 0;

      var shouldInclude = false;

      if (isAdmin) {
        shouldInclude = true; // Admin sees everything
      } else if (isSpecial) {
        // Special user sees all offices in their province
        if (userProvince && rowProvince.toLowerCase() === userProvince.toLowerCase()) {
          shouldInclude = true;
        } else if (rowZip === uZip) {
          shouldInclude = true; // Fallback to zipcode match
        }
      } else {
        // Normal user only sees their own office
        // (เทียบรหัสด้วย: รายการที่ ปจ. สั่งแทนให้ ชื่อที่ทำการมีคำว่า "สั่งแทนโดย" ต่อท้าย เดิมจึงไม่แสดง)
        if ((uZip && rowZip === uZip) || (uOffice && rowOffice.toLowerCase() === uOffice.toLowerCase())) {
          shouldInclude = true;
        }
      }

      var rowDeliveryDate = String(row[7] || '').trim();
      var rowRemark = String(row[8] || '').trim();

      if (shouldInclude) {
        orders.push({
          rowIndex: i + 1,
          timestamp: formatAppsScriptDate(row[0]),
          zipcode: rowZip,
          officeName: rowOffice,
          province: rowProvince,
          productCode: rowProductCode,
          productName: (stockMap[rowProductCode] && stockMap[rowProductCode].name) ? stockMap[rowProductCode].name : rowProductCode,
          productImage: (stockMap[rowProductCode] && stockMap[rowProductCode].image) ? stockMap[rowProductCode].image : '',
          quantity: rowQuantity,
          totalPrice: rowTotal,
          deliveryDate: rowDeliveryDate,
          remark: rowRemark
        });
      }
    }

    // Sort by timestamp descending (newest first)
    orders.reverse();

    return {
      status: 'success',
      data: orders,
      userProvince: userProvince,
      isSpecial: isSpecial,
      isAdmin: isAdmin
    };
  } catch (error) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(error);

    return { status: 'error', message: error.toString() };
  }
}

// Helper: ตรวจสอบว่าคำสั่งซื้อสร้างขึ้นในวันนี้หรือไม่ (อิงเวลา Asia/Bangkok)
function isOrderCreatedToday_(timestampVal) {
  if (!timestampVal) return false;
  try {
    var orderDateStr = '';
    if (timestampVal instanceof Date) {
      orderDateStr = Utilities.formatDate(timestampVal, "Asia/Bangkok", "dd/MM/yyyy");
    } else {
      var str = String(timestampVal || '').trim();
      var match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (match) {
        var d = parseInt(match[1], 10);
        var m = parseInt(match[2], 10);
        var y = parseInt(match[3], 10);
        if (y > 2500) y -= 543;
        orderDateStr = (d < 10 ? '0' : '') + d + '/' + (m < 10 ? '0' : '') + m + '/' + y;
      } else {
        var dObj = new Date(str);
        if (!isNaN(dObj.getTime())) {
          orderDateStr = Utilities.formatDate(dObj, "Asia/Bangkok", "dd/MM/yyyy");
        }
      }
    }
    var todayBangkok = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy");
    return orderDateStr === todayBangkok;
  } catch (err) {
    console.error("isOrderCreatedToday error:", err);
    return false;
  }
}

function updateBigLotOrder_(rowIndex, newQuantity, newTotalPrice, newDeliveryDate, newRemark, userInfo) {
  try {
    if (!rowIndex) return {status: 'error', message: 'ข้อมูลไม่ครบถ้วน'};
    
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('BigLot');
    if (!sheet) return {status: 'error', message: 'ไม่พบชีต BigLot'};
    
    if (rowIndex <= 1 || rowIndex > sheet.getMaxRows()) {
        return {status: 'error', message: 'แถวที่ต้องการแก้ไขไม่ถูกต้อง'};
    }
    
    // ดึงข้อมูลเดิมก่อนทำการแก้ไขเพื่อตรวจสอบสิทธิ์และนำมาแจ้งเตือน LINE
    var rowData = sheet.getRange(rowIndex, 1, 1, 9).getValues()[0];
    var orderTimestamp = rowData[0];
    var orderZip = String(rowData[1] || '').trim();
    var office = String(rowData[2] || '').trim();
    var productCode = String(rowData[4] || '').trim();
    var oldQty = parseInt(rowData[5]) || 0;
    var oldTotal = parseFloat(rowData[6]) || 0;

    // ตรวจสอบสิทธิ์การแก้ไข
    var uName = userInfo ? String(userInfo.user || '').trim().toLowerCase() : '';
    var isAdmin = uName === 'admin';

    if (!isAdmin) {
      // 1. ตรวจสอบว่ารายการถูกสร้างขึ้นในวันนี้หรือไม่
      if (!isOrderCreatedToday_(orderTimestamp)) {
        return { status: 'error', message: 'ไม่สามารถแก้ไขได้ รายการนี้ไม่ได้สั่งในวันนี้ (วันอื่นต้องเป็น Admin เท่านั้นที่แก้ไขได้)' };
      }

      // 2. ตรวจสอบว่าเป็นรายการของ User ที่ล็อกอินหรือไม่
      var userZip = userInfo ? String(userInfo.zipcode || userInfo.user || '').trim() : '';
      var userName = userInfo ? String(userInfo.name || '').trim() : '';

      var isOwner = false;
      if (userZip && orderZip === userZip) isOwner = true;
      if (userName && office.indexOf(userName) !== -1) isOwner = true;
      if (userZip && office.indexOf(userZip) !== -1) isOwner = true;

      if (!isOwner) {
        return { status: 'error', message: 'ท่านไม่มีสิทธิ์แก้ไขรายการนี้ (สามารถแก้ไขได้เฉพาะรายการของตนเองเท่านั้น)' };
      }
    }

    // ค้นชื่อสินค้าภาษาไทย
    var stockSheet = ss.getSheetByName('Stock');
    var prodName = productCode;
    if (stockSheet) {
      var stockData = stockSheet.getDataRange().getValues();
      for (var s = 1; s < stockData.length; s++) {
        if (String(stockData[s][0] || '').trim() === productCode) {
          prodName = String(stockData[s][1] || '').trim();
          break;
        }
      }
    }

    sheet.getRange(rowIndex, 6).setValue(newQuantity);
    sheet.getRange(rowIndex, 7).setValue(newTotalPrice);
    if (newDeliveryDate !== undefined && newDeliveryDate !== null && String(newDeliveryDate).trim() !== '') {
      sheet.getRange(rowIndex, 8).setValue(String(newDeliveryDate).trim());
    }
    if (newRemark !== undefined && newRemark !== null && String(newRemark).trim() !== '') {
      sheet.getRange(rowIndex, 9).setValue(String(newRemark).trim());
    }
    
    var lineMsg = "✏️ มีการแก้ไขรายการสั่งสินค้า Big Lot!\n";
    lineMsg += "📍 ที่ทำการ: " + office + " (" + orderZip + ")\n";
    lineMsg += "📦 สินค้า: " + prodName + "\n";
    lineMsg += "---------------------------\n";
    lineMsg += "🔢 จำนวนเดิม: " + oldQty + " ➡️ จำนวนใหม่: " + newQuantity + " ชิ้น\n";
    lineMsg += "💰 ราคารวมเดิม: " + oldTotal.toLocaleString() + " ➡️ ใหม่: " + parseFloat(newTotalPrice).toLocaleString() + " บาท\n";
    if (newDeliveryDate) lineMsg += "📅 วันที่ต้องการ: " + newDeliveryDate + "\n";
    if (newRemark) lineMsg += "💬 หมายเหตุ: " + newRemark + "\n";
    if (userInfo && (userInfo.name || userInfo.user)) {
      lineMsg += "👤 ผู้แก้ไข: " + (userInfo.name || userInfo.user) + (isAdmin ? ' (Admin)' : '') + "\n";
    }

    sendBigLotLineNotification(lineMsg);

    return {status: 'success', message: 'อัปเดตข้อมูลสำเร็จ'};
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    return {status: 'error', message: e.toString()};
  }
}

// เดิมไม่มี _ จึงเรียกตรงผ่าน google.script.run ได้ (โหมด Apps Script) โดยส่ง {user:'admin'} ปลอมเอง
// ไม่มีที่ใดเรียกใช้แล้ว จึงทำเป็นฟังก์ชันภายใน
function updateBigLotOrderQuantity_(rowIndex, newQuantity, newTotalPrice, userInfo) {
  return updateBigLotOrder_(rowIndex, newQuantity, newTotalPrice, null, null, userInfo);
}

function deleteBigLotOrder_(rowIndex, userInfo) {
  try {
    if (!rowIndex) return {status: 'error', message: 'ข้อมูลไม่ครบถ้วน'};
    
    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('BigLot');
    if (!sheet) return {status: 'error', message: 'ไม่พบชีต BigLot'};
    
    if (rowIndex <= 1 || rowIndex > sheet.getMaxRows()) {
        return {status: 'error', message: 'แถวที่ต้องการลบไม่ถูกต้อง'};
    }
    
    // ดึงข้อมูลก่อนลบเพื่อตรวจสอบสิทธิ์และใช้แจ้งเตือน LINE
    var rowData = sheet.getRange(rowIndex, 1, 1, 7).getValues()[0];
    var orderTimestamp = rowData[0];
    var orderZip = String(rowData[1] || '').trim();
    var office = String(rowData[2] || '').trim();
    var productCode = String(rowData[4] || '').trim();
    var qty = parseInt(rowData[5]) || 0;
    var total = parseFloat(rowData[6]) || 0;

    // ตรวจสอบสิทธิ์การลบ
    var uName = userInfo ? String(userInfo.user || '').trim().toLowerCase() : '';
    var isAdmin = uName === 'admin';

    if (!isAdmin) {
      // 1. ตรวจสอบว่ารายการถูกสร้างขึ้นในวันนี้หรือไม่
      if (!isOrderCreatedToday_(orderTimestamp)) {
        return { status: 'error', message: 'ไม่สามารถยกเลิกได้ รายการนี้ไม่ได้สั่งในวันนี้ (วันอื่นต้องเป็น Admin เท่านั้นที่ยกเลิกได้)' };
      }

      // 2. ตรวจสอบว่าเป็นรายการของ User ที่ล็อกอินหรือไม่
      var userZip = userInfo ? String(userInfo.zipcode || userInfo.user || '').trim() : '';
      var userName = userInfo ? String(userInfo.name || '').trim() : '';

      var isOwner = false;
      if (userZip && orderZip === userZip) isOwner = true;
      if (userName && office.indexOf(userName) !== -1) isOwner = true;
      if (userZip && office.indexOf(userZip) !== -1) isOwner = true;

      if (!isOwner) {
        return { status: 'error', message: 'ท่านไม่มีสิทธิ์ยกเลิกรายการนี้ (สามารถยกเลิกได้เฉพาะรายการของตนเองเท่านั้น)' };
      }
    }

    // ค้นชื่อสินค้าภาษาไทย
    var stockSheet = ss.getSheetByName('Stock');
    var prodName = productCode;
    if (stockSheet) {
      var stockData = stockSheet.getDataRange().getValues();
      for (var s = 1; s < stockData.length; s++) {
        if (String(stockData[s][0] || '').trim() === productCode) {
          prodName = String(stockData[s][1] || '').trim();
          break;
        }
      }
    }

    sheet.deleteRow(rowIndex);
    
    var lineMsg = "❌ ยกเลิกรายการสั่งสินค้า Big Lot!\n";
    lineMsg += "📍 ที่ทำการ: " + office + " (" + orderZip + ")\n";
    lineMsg += "📦 สินค้าที่ยกเลิก: " + prodName + "\n";
    lineMsg += "---------------------------\n";
    lineMsg += "🔢 จำนวน: " + qty + " ชิ้น\n";
    lineMsg += "💰 ราคารวม: " + total.toLocaleString() + " บาท\n";
    if (userInfo && (userInfo.name || userInfo.user)) {
      lineMsg += "👤 ผู้ยกเลิก: " + (userInfo.name || userInfo.user) + (isAdmin ? ' (Admin)' : '') + "\n";
    }

    sendBigLotLineNotification(lineMsg);

    return {status: 'success', message: 'ยกเลิกรายการสำเร็จ'};
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    return {status: 'error', message: e.toString()};
  }
}

function deleteMultipleBigLotOrders_(rowIndices, userInfo) {
  try {
    if (!rowIndices || !Array.isArray(rowIndices) || rowIndices.length === 0) {
      return { status: 'error', message: 'กรุณาเลือกรายการที่ต้องการยกเลิก' };
    }

    var ss = SpreadsheetApp.openById(BIGLOT_SS_ID);
    var sheet = ss.getSheetByName('BigLot');
    if (!sheet) {
      return { status: 'error', message: 'ไม่พบชีต BigLot ในฐานข้อมูล' };
    }

    var maxRows = sheet.getMaxRows();
    var cleanIndices = [];
    var seen = {};
    for (var k = 0; k < rowIndices.length; k++) {
      var r = parseInt(rowIndices[k], 10);
      if (!isNaN(r) && r > 1 && r <= maxRows && !seen[r]) {
        seen[r] = true;
        cleanIndices.push(r);
      }
    }

    if (cleanIndices.length === 0) {
      return { status: 'error', message: 'ไม่พบแถวรายการที่ถูกต้องในการยกเลิก' };
    }

    var uName = userInfo ? String(userInfo.user || '').trim().toLowerCase() : '';
    var isAdmin = uName === 'admin';
    var userZip = userInfo ? String(userInfo.zipcode || userInfo.user || '').trim() : '';
    var userName = userInfo ? String(userInfo.name || '').trim() : '';

    // Cache Stock data for product names in LINE notification
    var stockSheet = ss.getSheetByName('Stock');
    var stockMap = {};
    if (stockSheet) {
      var stockData = stockSheet.getDataRange().getValues();
      for (var s = 1; s < stockData.length; s++) {
        var code = String(stockData[s][0] || '').trim();
        var name = String(stockData[s][1] || '').trim();
        stockMap[code] = name;
      }
    }

    // Read all rows once for validation
    var allData = sheet.getDataRange().getValues();

    var rowsToDelete = [];
    var totalQty = 0;
    var grandTotal = 0;

    for (var i = 0; i < cleanIndices.length; i++) {
      var rIdx = cleanIndices[i];
      var dataIdx = rIdx - 1; // 0-based index in allData
      if (dataIdx >= allData.length) continue;

      var rowData = allData[dataIdx];
      var orderTimestamp = rowData[0];
      var orderZip = String(rowData[1] || '').trim();
      var office = String(rowData[2] || '').trim();
      var productCode = String(rowData[4] || '').trim();
      var qty = parseInt(rowData[5]) || 0;
      var total = parseFloat(rowData[6]) || 0;

      // Check permission
      if (!isAdmin) {
        if (!isOrderCreatedToday_(orderTimestamp)) {
          return {
            status: 'error',
            message: 'ไม่สามารถยกเลิกได้ มีบางรายการไม่ได้สั่งในวันนี้ (วันอื่นต้องเป็น Admin เท่านั้นที่ยกเลิกได้)'
          };
        }

        var isOwner = false;
        if (userZip && orderZip === userZip) isOwner = true;
        if (userName && office.indexOf(userName) !== -1) isOwner = true;
        if (userZip && office.indexOf(userZip) !== -1) isOwner = true;

        if (!isOwner) {
          return {
            status: 'error',
            message: 'ท่านไม่มีสิทธิ์ยกเลิกบางรายการ (สามารถยกเลิกได้เฉพาะรายการของตนเองเท่านั้น)'
          };
        }
      }

      var prodName = stockMap[productCode] || productCode;
      rowsToDelete.push({
        rowIndex: rIdx,
        office: office,
        orderZip: orderZip,
        prodName: prodName,
        qty: qty,
        total: total
      });
      totalQty += qty;
      grandTotal += total;
    }

    if (rowsToDelete.length === 0) {
      return { status: 'error', message: 'ไม่พบรายการที่ตรงกับเงื่อนไขการยกเลิก' };
    }

    // CRITICAL: Sort descending by rowIndex so deleting rows doesn't shift remaining row indices
    rowsToDelete.sort(function(a, b) {
      return b.rowIndex - a.rowIndex;
    });

    for (var d = 0; d < rowsToDelete.length; d++) {
      sheet.deleteRow(rowsToDelete[d].rowIndex);
    }

    // Send LINE Notification summary
    var lineMsg = "❌ ยกเลิกรายการสั่งสินค้า Big Lot (ลบแบบเลือกหลายรายการ)!\n";
    lineMsg += "🔢 จำนวนที่ยกเลิก: " + rowsToDelete.length + " รายการ\n";
    lineMsg += "📦 ยอดชิ้นรวม: " + totalQty.toLocaleString() + " ชิ้น\n";
    lineMsg += "💰 ยอดเงินรวม: " + grandTotal.toLocaleString() + " บาท\n";
    lineMsg += "---------------------------\n";
    
    var showCount = Math.min(rowsToDelete.length, 5);
    for (var m = 0; m < showCount; m++) {
      var item = rowsToDelete[m];
      lineMsg += "• " + item.office + " : " + item.prodName + " (" + item.qty + " ชิ้น)\n";
    }
    if (rowsToDelete.length > 5) {
      lineMsg += "... และอีก " + (rowsToDelete.length - 5) + " รายการ\n";
    }

    if (userInfo && (userInfo.name || userInfo.user)) {
      lineMsg += "👤 ผู้ยกเลิก: " + (userInfo.name || userInfo.user) + (isAdmin ? ' (Admin)' : '') + "\n";
    }

    sendBigLotLineNotification(lineMsg);

    return {
      status: 'success',
      message: 'ยกเลิกรายการสั่งซื้อสำเร็จ ' + rowsToDelete.length + ' รายการ',
      deletedCount: rowsToDelete.length
    };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: LINE Notify Error Reporting
// ==========================================
// 🔐 Token เก็บใน Script Properties (Project Settings > Script properties) ห้ามฝังในโค้ด
// LINE_CHANNEL_ACCESS_TOKENS = token1,token2 (คั่นด้วย ,) | BIGLOT_LINE_ACCESS_TOKEN = token
const LINE_DESTINATION_IDS = [
  "Udba02d86c39dfa195baeb0e7a4328d05", // บอทหลัก (@963ytjpu)
  "Ud6defadda15e984a8efeed16f89b4e9c"  // บอทสำรอง 1 (@580islli)
];
const LINE_USER_ID = "Ud6defadda15e984a8efeed16f89b4e9c";

function getLineChannelAccessTokens_() {
  var list = [];
  try {
    var customTokens = PropertiesService.getScriptProperties().getProperty('LINE_CHANNEL_ACCESS_TOKENS');
    if (customTokens) {
      list = customTokens.split(',').map(function(t) { return t.trim(); }).filter(Boolean);
    }
    // Token เดี่ยวที่บันทึกจากหน้า Settings (updateLineConfig_) ให้ใช้เป็นตัวแรก
    var singleToken = PropertiesService.getScriptProperties().getProperty('LINE_CHANNEL_ACCESS_TOKEN');
    if (singleToken) {
      // รองรับกรณีใส่หลาย token คั่นด้วย , ในช่องนี้
      singleToken.split(',').map(function(t) { return t.trim(); }).filter(Boolean).reverse().forEach(function(t) {
        if (list.indexOf(t) === -1) list.unshift(t);
      });
    }
  } catch (e) {}
  return list;
}

function getLineChannelAccessToken_() {
  var tokens = getLineChannelAccessTokens_();
  return tokens[0] || '';
}

function getLineDestinationId_(tokenIndex) {
  try {
    var customIds = PropertiesService.getScriptProperties().getProperty('LINE_DESTINATION_IDS');
    if (customIds) {
      var list = customIds.split(',').map(function(id) { return id.trim(); }).filter(Boolean);
      if (typeof tokenIndex === 'number' && list[tokenIndex]) return list[tokenIndex];
      if (list.length > 0) return list[0];
    }
    var singleId = PropertiesService.getScriptProperties().getProperty('LINE_USER_ID');
    if (singleId && singleId.trim() !== '') return singleId.trim();
  } catch (e) {}

  if (typeof tokenIndex === 'number' && LINE_DESTINATION_IDS[tokenIndex]) {
    return LINE_DESTINATION_IDS[tokenIndex];
  }
  return LINE_USER_ID;
}

/**
 * ส่งคำขอ Push Message ไปยัง LINE API พร้อมระบบสลับ Token อัตโนมัติเมื่อโควตาเต็ม (Auto-Failover)
 * หาก Token แรกโควตาเต็ม (429) หรือมีปัญหา จะสลับไปใช้ Token ถัดไปทันที
 * พร้อมส่งคืนสถานะแจ้งเตือนโควตา (Quota Alerts)
 */
// เรียก LINE API แบบลองซ้ำ (แก้ 2026-11-25): Google บางครั้งต่อ api.line.me ไม่ได้ชั่วคราว
// ("Exception: ที่อยู่ไม่สามารถใช้ได้" / Address unavailable / DNS / timeout) หรือ LINE ตอบ 5xx → รอ 1, 2 วินาทีแล้วลองใหม่ รวม 3 ครั้ง
function lineFetchRetry_(url, options) {
  var lastErr = null, resp = null;
  for (var t = 0; t < 3; t++) {
    if (t) Utilities.sleep(1000 * t);
    try {
      resp = UrlFetchApp.fetch(url, options);
      if (resp.getResponseCode() < 500) return resp;
      lastErr = null;
    } catch (e) { lastErr = e; console.warn('LINE fetch ครั้งที่ ' + (t + 1) + ' ไม่สำเร็จ: ' + e); }
  }
  if (resp && !lastErr) return resp;
  throw new Error('เชื่อมต่อ LINE ไม่ได้ชั่วคราว (ลองแล้ว 3 ครั้ง) กรุณาลองส่งใหม่อีกครั้งในอีกสักครู่ — ' + String(lastErr && lastErr.message || lastErr));
}
function sendLinePushWithFailover_(payload) {
  var tokens = getLineChannelAccessTokens_();
  var lastError = "";
  var lastCode = 0;
  var all429 = true;

  for (var i = 0; i < tokens.length; i++) {
    var token = tokens[i];
    var currentPayload = JSON.parse(JSON.stringify(payload));

    // สลับ Destination ID ให้ตรงกับ Provider ของ Bot แต่ละตัวอัตโนมัติ (หากไม่ใช่ Group ID)
    if (LINE_DESTINATION_IDS[i] && (!currentPayload.to || !currentPayload.to.startsWith('C'))) {
      currentPayload.to = LINE_DESTINATION_IDS[i];
    }

    var options = {
      method: 'post',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(currentPayload),
      muteHttpExceptions: true
    };

    var response;
    try { response = lineFetchRetry_('https://api.line.me/v2/bot/message/push', options); }
    catch (eNet) { lastCode = 0; lastError = String(eNet && eNet.message || eNet); all429 = false; console.warn('LINE Token ' + (i + 1) + ': ' + lastError); continue; } // เครือข่ายล้ม → ลองบอทถัดไป
    var code = response.getResponseCode();
    var body = response.getContentText();

    if (code === 200) {
      return {
        success: true,
        responseCode: 200,
        usedTokenIndex: i,
        switchedFromPrimary: i > 0,
        notice: i > 0 ? "บอทหลักโควตาเต็ม ระบบได้สลับไปส่งผ่านบอทสำรอง (@580islli) สำเร็จ" : ""
      };
    }

    lastCode = code;
    lastError = body;
    if (code !== 429) {
      all429 = false;
    }
    console.warn("LINE Push failed with Token " + (i + 1) + " (Code " + code + "): " + body);
    console.log("Token " + (i + 1) + " returned code " + code + ". Attempting next token in pool...");
  }

  var isQuotaExhausted = all429 || (lastCode === 429) || (lastError && lastError.indexOf("monthly limit") !== -1);
  return {
    success: false,
    responseCode: lastCode,
    errorText: lastError,
    isQuotaFull: isQuotaExhausted,
    quotaMessage: isQuotaExhausted ? "โควตาส่งข้อความฟรีประจำเดือนของ LINE OA เต็มแล้วทั้ง 2 บัญชี (300/300 ข้อความ)" : ""
  };
}

/**
 * ตรวจสอบสถานะโควตาส่งข้อความ LINE รายเดือนของทุก Token ในระบบ
 * ดึงข้อมูลทั้ง Limit (300) และ Consumption (จำนวนที่ส่งไปแล้ว)
 */
function checkLineQuotaStatus_() {
  try {
    var tokens = getLineChannelAccessTokens_();
    var result = {
      status: 'success',
      tokens: [],
      allFull: true,
      hasAvailable: false,
      activeTokenIndex: -1,
      totalLimit: 0,
      totalUsed: 0,
      totalRemaining: 0,
      summaryText: "",
      alertType: "info"
    };

    for (var i = 0; i < tokens.length; i++) {
      var token = tokens[i];
      var quotaInfo = {
        index: i,
        label: i === 0 ? "บอทหลัก (@963ytjpu)" : ("บอทสำรอง " + i + " (@580islli)"),
        limit: 300,
        used: 0,
        remaining: 0,
        isFull: true,
        error: null
      };

      try {
        var headers = { 'Authorization': 'Bearer ' + token };
        var qRes = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/quota', { headers: headers, muteHttpExceptions: true });
        if (qRes.getResponseCode() === 200) {
          var qData = JSON.parse(qRes.getContentText());
          if (qData.type === 'limited' && typeof qData.value === 'number') {
            quotaInfo.limit = qData.value;
          }
        }

        var cRes = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/quota/consumption', { headers: headers, muteHttpExceptions: true });
        if (cRes.getResponseCode() === 200) {
          var cData = JSON.parse(cRes.getContentText());
          quotaInfo.used = typeof cData.totalUsage === 'number' ? cData.totalUsage : 0;
        }

        quotaInfo.remaining = Math.max(0, quotaInfo.limit - quotaInfo.used);
        quotaInfo.isFull = quotaInfo.remaining <= 0;

        if (!quotaInfo.isFull) {
          result.allFull = false;
          result.hasAvailable = true;
          if (result.activeTokenIndex === -1) {
            result.activeTokenIndex = i;
          }
        }
      } catch (tErr) {
        quotaInfo.error = tErr.toString();
      }
      result.totalLimit += quotaInfo.limit;
      result.totalUsed += quotaInfo.used;
      result.totalRemaining += quotaInfo.remaining;
      result.tokens.push(quotaInfo);
    }

    if (result.allFull) {
      result.alertType = "danger";
      result.summaryText = "⚠️ โควตาส่งข้อความฟรีประจำเดือนของ LINE OA เต็มแล้วทุกบัญชี (0/" + result.totalLimit + " ข้อความ) ไม่สามารถส่งได้จนกว่าจะขึ้นรอบบิลเดือนใหม่ หรือเพิ่ม Token สำรอง";
    } else if (result.activeTokenIndex > 0) {
      result.alertType = "warning";
      var activeToken = result.tokens[result.activeTokenIndex];
      result.summaryText = "บอทหลักโควตาเต็มแล้ว ระบบกำลังส่งผ่าน " + activeToken.label + " · โควตารวมทุกบอทเหลือ " + result.totalRemaining + "/" + result.totalLimit + " ข้อความ";
    } else {
      result.alertType = "success";
      var detailParts = result.tokens.map(function(t, idx) {
        return (idx === 0 ? "บอทหลัก " : ("บอทสำรอง " + idx + " ")) + t.remaining + "/" + t.limit;
      }).join(", ");
      result.summaryText = "บอทหลักพร้อมใช้งาน · โควตารวมทุกบอทเหลือ " + result.totalRemaining + "/" + result.totalLimit + " ข้อความ (" + detailParts + ")";
    }

    return result;
  } catch (e) {
    console.error("checkLineQuotaStatus error: " + e.toString());
    return { status: 'error', message: e.toString() };
  }
}


function sendErrorToLine_(errorObj, contextInfo) {
  try {
    var errorMessage = errorObj && errorObj.stack ? errorObj.stack : String(errorObj);
    
    // แยกเฉพาะ Message สั้นๆ ออกมา
    var shortMessage = errorObj && errorObj.message ? errorObj.message : String(errorObj);
    
    // Throttling: ป้องกัน Error ส่งซ้ำๆ จนโควตาข้อความ LINE (300 ข้อความ/เดือน) หมดเกลี้ยง
    try {
      var cache = CacheService.getScriptCache();
      var cacheKey = 'err_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, shortMessage)).substring(0, 16);
      if (cache && cache.get(cacheKey)) {
        console.warn("Throttled duplicate error to LINE: " + shortMessage);
        return;
      }
      if (cache) cache.put(cacheKey, '1', 600); // ไม่ส่ง Error ซ้ำเดิมภายใน 10 นาที
    } catch(cErr) {}
    
    // พยายามดึงชื่อฟังก์ชันและบรรทัดที่เกิด Error จาก Stack Trace (ถ้ามี)
    var errorLocation = "ไม่ทราบตำแหน่ง";
    if (errorObj && errorObj.stack) {
       var match = errorObj.stack.match(/at\s+([^\n]+)/);
       if (match && match[1]) {
         errorLocation = match[1].trim();
       }
    }

    var nowStr = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
    var fullText = '🚨 พบข้อผิดพลาด Backend (THP Sales Reg.10)\n\n';
    fullText += "⏰ วัน/เวลา: " + nowStr + "\n";
    if (contextInfo) fullText += "📌 ข้อมูลเพิ่มเติม: " + contextInfo + "\n";
    fullText += "📍 ตำแหน่ง: " + errorLocation + "\n";
    fullText += "⚠️ ปัญหา: " + shortMessage + "\n\n";
    fullText += "🔍 Stack Trace เต็ม:\n" + errorMessage.substring(0, 400);

    var payload = {
      to: getLineDestinationId_(),
      messages: [{
        type: 'text',
        text: fullText
      }]
    };
    sendLinePushWithFailover_(payload);
  } catch (errLine) {
    console.error("LINE Notify Error: " + errLine.toString());
  }
}

function sendSuccessToLine_(message) {
  try {
    var nowStr = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
    var fullText = '✅ แจ้งเตือนการอัปโหลดสำเร็จ\n\n⏰ วัน/เวลา: ' + nowStr + '\n\n' + message;

    var payload = {
      to: getLineDestinationId_(),
      messages: [{ type: 'text', text: fullText }]
    };
    sendLinePushWithFailover_(payload);
  } catch (errLine) {
    console.error("LINE Notify Error: " + errLine.toString());
  }
}

/**
 * ฟังก์ชันรับ Error จากฝั่ง Frontend (หน้าเว็บ) เพื่อส่งเข้า LINE
 */
function logFrontendErrorToLine_(msg, url, line, errStack, userContext, browserInfo, base64Image) {
  try {
    // Throttling: ป้องกันหน้าเว็บ loop error ยิงรัวจนโควตา LINE 300 ข้อความ/เดือน หมด
    var cache = CacheService.getScriptCache();
    var cacheKey = 'fe_err_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(msg) + String(line))).substring(0, 16);
    if (cache && cache.get(cacheKey)) {
      console.warn("Throttled duplicate frontend error to LINE: " + msg);
      return;
    }
    if (cache) cache.put(cacheKey, '1', 600); // 10 นาที
  } catch(cErr) {}

  // ดึงชื่อเบราว์เซอร์อย่างง่าย
  var browserName = browserInfo ? browserInfo.substring(0, 45) + "..." : "N/A";
  
  var nowStr = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
  var errorMessage = "🛑 พบข้อผิดพลาด Frontend (หน้าเว็บ)\n\n" +
                     "⏰ วัน/เวลา: " + nowStr + "\n" +
                     "👤 ผู้ใช้งาน: " + (userContext || "ไม่ทราบ/ยังไม่ล็อกอิน") + "\n" +
                     "🌐 เบราว์เซอร์: " + browserName + "\n" +
                     "📍 ไฟล์: " + url + " (บรรทัด " + line + ")\n" +
                     "⚠️ ปัญหา: " + msg + "\n\n" +
                     "🔍 Stack Trace:\n" + (errStack ? errStack.substring(0, 400) : "N/A");
  
  var fileId = null;
  var imageUrl = null;
  var driveLink = null;
  
  if (base64Image) {
    try {
      var folder = DriveApp.getFolderById(FOLDER_ID);
      var base64Data = base64Image.split(',')[1];
      var blob = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/jpeg', 'BugReport_' + new Date().getTime() + '.jpg');
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      fileId = file.getId();
      imageUrl = "https://drive.google.com/uc?export=download&id=" + fileId;
      driveLink = "https://drive.google.com/file/d/" + fileId + "/view";
      errorMessage += "\n\n📸 ดูภาพหน้าจอ: " + driveLink;
    } catch(e) {
      errorMessage += "\n\n(ไม่สามารถอัปโหลดภาพหน้าจอได้: " + e.toString() + ")";
    }
  }

  try {
    var messages = [{ type: 'text', text: errorMessage }];
    
    // ลองส่งเป็นรูปภาพด้วย (ถ้า LINE รองรับ URL ของ Google Drive)
    if (imageUrl) {
        messages.push({ type: 'image', originalContentUrl: imageUrl, previewImageUrl: imageUrl });
    }
    
    var payload = {
      to: getLineDestinationId_(),
      messages: messages
    };
    
    var pushRes = sendLinePushWithFailover_(payload);
    
    // ถ้าส่งรูปไม่ผ่าน ให้ลองส่งแค่ข้อความอย่างเดียว
    if (!pushRes.success && imageUrl) {
       payload.messages = [{ type: 'text', text: errorMessage }];
       sendLinePushWithFailover_(payload);
    }
  } catch (e) {
    console.error("LINE Frontend Notify Error: " + e.toString());
  }
}

/**
 * ฟังก์ชันดึงรายชื่อที่ทำการสำหรับผู้ใช้งานที่สั่งสินค้าแทน
 * @param {string} prefix - รหัสไปรษณีย์ 2 ตัวหน้า (เช่น "33") หรือ "admin"
 * @returns {Array} - [{zip: '33000', name: 'ปณ.ศรีสะเกษ'}, ...]
 */
function getOfficesForSubstitute_(userLogin) {
  try {
    var provSS = SpreadsheetApp.openById(SPREADSHEET_ID);
    var provSheet = provSS.getSheetByName('ที่ทำการ');
    if (!provSheet) return { status: 'error', message: 'ไม่พบชีตที่ทำการ' };

    var data = provSheet.getDataRange().getValues();
    var offices = [];
    
    var targetProvince = "";
    if (userLogin !== 'admin') {
      for (var j = 1; j < data.length; j++) {
        if (String(data[j][0]).trim() === userLogin) {
          targetProvince = String(data[j][1]).trim();
          break;
        }
      }
    }
    
    // Skip header row (index 0)
    for (var i = 1; i < data.length; i++) {
      var zip = String(data[i][0] || '').trim();
      var prov = String(data[i][1] || '').trim();
      var name = String(data[i][2] || '').trim(); 
      if (!zip || !name) continue;
      if (EXCLUDED_ZIPCODES.indexOf(zip) !== -1) continue;
      
      var isMatch = false;
      if (userLogin === 'admin') {
        isMatch = true;
      } else if (targetProvince && prov === targetProvince) {
        isMatch = true;
      } else if (zip.substring(0, 2) === userLogin.substring(0, 2)) {
        isMatch = true;
      }
      
      if (isMatch) {
        offices.push({ zip: zip, name: name });
      }
    }
    
    // Sort offices by zip
    offices.sort(function(a, b) {
      return a.zip.localeCompare(b.zip);
    });
    
    return { status: 'success', data: offices };
  } catch(e) {
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📦 SECTION: LINE OA (Messaging API) Integration
// ==========================================
function getBigLotLineAccessToken_() {
  return PropertiesService.getScriptProperties().getProperty('BIGLOT_LINE_ACCESS_TOKEN') || '';
}

/**
 * ส่งข้อความ Push Message ไปยังกลุ่ม LINE
 */
function sendBigLotLineNotification(message) {
  try {
    var groupId = PropertiesService.getScriptProperties().getProperty('BIGLOT_LINE_GROUP_ID');
    if (!groupId) {
      console.warn("LINE Notification Warning: ไม่พบ Group ID ในระบบ กรุณาเชิญบอทเข้ากลุ่มก่อน");
      return;
    }

    var url = 'https://api.line.me/v2/bot/message/push';
    var payload = {
      to: groupId,
      messages: [{
        type: 'text',
        text: message
      }]
    };

    var options = {
      method: 'post',
      headers: {
        'Authorization': 'Bearer ' + getBigLotLineAccessToken_(),
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    var response = lineFetchRetry_(url, options);
    console.log("LINE Notification Response: " + response.getContentText());
  } catch (e) {
    console.error("LINE Notification Error: " + e.toString());
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, "ส่งแจ้งเตือน LINE BigLot ล้มเหลว");
  }
}

// 🔐 รายชื่อฟังก์ชันที่หน้าเว็บเรียกผ่าน executeFunction ได้ (ฟังก์ชันอื่นจะถูกปฏิเสธ)
// เพิ่มฟังก์ชันใหม่ที่หน้าเว็บต้องเรียกใช้ลงในรายการนี้ด้วย
// ==========================================
// 🎯 SECTION: ข้อมูลรายได้ระหว่างประเทศสำหรับวางแผนเป้าหมาย (หน้า Module_TargetPlan, admin เท่านั้น)
// ==========================================
// ชีตรายได้หลักแทบไม่มีกลุ่ม 3 ระหว่างประเทศ ผู้ใช้จึงให้ใช้ไฟล์ส่งออก Tableau (ข้อมูลสำหรับกำหนดเป้าหมาย/ระหว่างประเทศ/*.csv)
// หน้าเว็บอ่าน CSV แล้วส่งเฉพาะยอดรวมรายที่ทำการ-รายเดือนมาเก็บ (ไม่มีชื่อลูกค้า/เลขบัตรประชาชน)
// ห้ามฝังข้อมูลนี้ในหน้าเว็บ (salesreg10.vercel.app เป็นไฟล์สาธารณะ) — ดึงผ่านฟังก์ชันนี้หลังล็อกอินเท่านั้น
// ผู้ใช้กำหนด 2026-11-09: เก็บในไฟล์เป้าหมาย (1rg-HOLC…) ชีตใหม่ เฉพาะข้อมูลที่ประมวลผลแล้ว
var TARGET_PLAN_INTL_SS_ID = '1rg-HOLCgxgoKOqGx3GxmtUmDc0joNRGUYs7Skc4zxzM';
var TARGET_PLAN_INTL_SHEET = 'เป้าหมาย_ระหว่างประเทศ';
var TARGET_PLAN_INTL_HEADER = ['ปี ค.ศ.', 'รหัส ปณ.', 'ชื่อ ปณ.', 'เดือน', 'รายได้รวม', 'ชื่อไฟล์', 'วันที่บันทึก'];

function isTargetPlanAdmin_(actor) {
  return !!(actor && String(actor.user || '').toLowerCase() === 'admin');
}

// ==========================================
// 📢 ข้อความวิ่ง "แจ้งเพื่อดำเนินการ" (ผู้ใช้ขอ 2026-11-25) — admin เพิ่ม/แก้/ลบ/จัดลำดับ/กำหนดวันเวลาสิ้นสุด/สีข้อความ
// เก็บใน Script Properties 'ANNOUNCEMENTS' = [{ id, text, until: 'yyyy-MM-ddTHH:mm' (เวลาไทย, ว่าง = ไม่มีกำหนด), color: '#rrggbb' }] เรียงตามลำดับแสดง
// ==========================================
var ANNOUNCE_PROP = 'ANNOUNCEMENTS';
var ANNOUNCE_DEFAULT = [{ id: 'a1', color: '#9a3412', until: '2026-12-31T23:59',
  text: 'ขอให้ทีมขายประจำที่ทำการทุกแห่ง ดาวน์โหลดเอกสารขยายอายุสัญญาขนส่ง A11–A14 ประจำปี 2570 เพื่อดำเนินการให้ลูกค้าลงนามให้แล้วเสร็จสมบูรณ์ และนำส่งให้ ผปข.10 พิจารณาอนุมัติ ภายในวันที่ 20 ธันวาคม 2569 ทั้งนี้ ขอความร่วมมือดำเนินการให้แล้วเสร็จตามกำหนดเวลาดังกล่าว' }];
function announceRead_() {
  var raw = PropertiesService.getScriptProperties().getProperty(ANNOUNCE_PROP);
  if (raw == null) return ANNOUNCE_DEFAULT.slice();
  try { var a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function announceUntilMs_(until) { return until ? Date.parse(until + ':00+07:00') : Infinity; }
function getAnnouncements_(actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var all = announceRead_(), now = Date.now(), admin = isTargetPlanAdmin_(actor);
    return { status: 'success', items: admin ? all : all.filter(function (x) { return now <= announceUntilMs_(x.until); }), admin: admin, now: now };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}
function saveAnnouncements_(payload, actor) {
  try {
    if (!isTargetPlanAdmin_(actor)) return { status: 'error', message: 'แก้ไขข้อความประกาศได้เฉพาะผู้ดูแลระบบ (admin)' };
    var list = payload && payload.items;
    if (!Array.isArray(list)) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    if (list.length > 20) return { status: 'error', message: 'ประกาศได้ไม่เกิน 20 ข้อความ' };
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i] || {}, text = String(x.text || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      if (text.length > 500) return { status: 'error', message: 'ข้อความที่ ' + (i + 1) + ' ยาวเกิน 500 ตัวอักษร' };
      var until = String(x.until || '').trim();
      if (until && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(until) || isNaN(Date.parse(until + ':00+07:00')))) return { status: 'error', message: 'วันเวลาสิ้นสุดของข้อความที่ ' + (i + 1) + ' ไม่ถูกต้อง' };
      var color = /^#[0-9a-fA-F]{6}$/.test(String(x.color || '')) ? String(x.color).toLowerCase() : '#9a3412';
      out.push({ id: /^[\w-]{1,20}$/.test(String(x.id || '')) ? String(x.id) : 'a' + Date.now().toString(36) + i, text: text, until: until, color: color });
    }
    PropertiesService.getScriptProperties().setProperty(ANNOUNCE_PROP, JSON.stringify(out));
    return { status: 'success', items: out };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveAnnouncements_');
    return { status: 'error', message: e.toString() };
  }
}

function getTargetPlanIntlSheet_(createIfMissing) {
  var ss = SpreadsheetApp.openById(TARGET_PLAN_INTL_SS_ID);
  var sheet = ss.getSheetByName(TARGET_PLAN_INTL_SHEET);
  if (!sheet && createIfMissing) {
    sheet = ss.insertSheet(TARGET_PLAN_INTL_SHEET);
    sheet.getRange(1, 1, 1, TARGET_PLAN_INTL_HEADER.length).setValues([TARGET_PLAN_INTL_HEADER]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// เป้าหมายรายได้ระหว่างประเทศปี 2569 (ผู้ใช้กำหนด 2026-11-09): ไฟล์ 1oBOGzfK… ชีต gid 205227328
// คอลัมน์: ลำดับ | ที่ทำการ | รหัส | ม.ค. … ธ.ค. | รวม — ใช้เฉพาะ มี.ค.–ธ.ค. (รวม 13,000,000)
var TARGET_PLAN_INTL_TARGET_SS_ID = '1oBOGzfK709V8p-1XtOU_2z7629TjeKMIg3w9g5o6MN0';
var TARGET_PLAN_INTL_TARGET_GID = 205227328;
var TARGET_PLAN_INTL_TARGET_YEAR = 2026;
var TARGET_PLAN_INTL_TARGET_FROM_MONTH = 3; // มี.ค.

// คืน { year, fromMonth, toMonth, byZip: { zip: เป้ารวมช่วงเดือน }, error? } — ใช้ภายใน (เรียกจาก getTargetPlanIntlData_ ที่ตรวจ admin แล้ว)
function getTargetPlanIntlTargets_() {
  try {
    var ss = SpreadsheetApp.openById(TARGET_PLAN_INTL_TARGET_SS_ID);
    var sheet = ss.getSheets().filter(function (sh) { return sh.getSheetId() === TARGET_PLAN_INTL_TARGET_GID; })[0];
    if (!sheet) return { error: 'ไม่พบชีตเป้าหมายระหว่างประเทศ (gid ' + TARGET_PLAN_INTL_TARGET_GID + ')' };
    var data = sheet.getDataRange().getValues();
    var head = data[0].map(function (h) { return String(h).trim(); });
    var iZip = head.indexOf('รหัส');
    var iJan = head.indexOf('ม.ค.');
    if (iZip < 0 || iJan < 0) return { error: 'ชีตเป้าหมายระหว่างประเทศไม่มีคอลัมน์ รหัส / ม.ค.' };
    var byZip = {};
    for (var i = 1; i < data.length; i++) {
      var zip = String(data[i][iZip]).replace(/^'/, '').trim();
      if (!/^\d{1,5}$/.test(zip)) continue;
      zip = ('00000' + zip).slice(-5);
      var sum = 0;
      for (var m = TARGET_PLAN_INTL_TARGET_FROM_MONTH; m <= 12; m++) {
        sum += parseFloat(String(data[i][iJan + m - 1]).replace(/,/g, '')) || 0;
      }
      byZip[zip] = (byZip[zip] || 0) + sum;
    }
    return { year: TARGET_PLAN_INTL_TARGET_YEAR, fromMonth: TARGET_PLAN_INTL_TARGET_FROM_MONTH, toMonth: 12, byZip: byZip };
  } catch (e) {
    return { error: e.toString() };
  }
}

// คืน { status, years: { ปี ค.ศ.: { zip: { name, m: { เดือน: รายได้ } } } }, files: [{ name, year, total, savedAt }], intlTargets }
function getTargetPlanIntlData_(actor) {
  try {
    if (!isTargetPlanAdmin_(actor)) return { status: 'error', message: 'ใช้ได้เฉพาะผู้ดูแลระบบ (admin)' };
    var sheet = getTargetPlanIntlSheet_(false);
    if (!sheet || sheet.getLastRow() < 2) return { status: 'success', years: {}, files: [], intlTargets: getTargetPlanIntlTargets_() };
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, TARGET_PLAN_INTL_HEADER.length).getValues();
    var years = {}, files = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var y = parseInt(r[0], 10), zip = String(r[1]).replace(/^'/, '').trim(), m = parseInt(r[3], 10);
      var v = parseFloat(r[4]) || 0;
      if (!y || !zip || !(m >= 1 && m <= 12)) continue;
      if (zip.length < 5) zip = ('00000' + zip).slice(-5);
      years[y] = years[y] || {};
      var rec = years[y][zip] || (years[y][zip] = { name: String(r[2]), m: {} });
      rec.m[m] = (rec.m[m] || 0) + v;
      var fkey = y + '|' + r[5];
      if (!files[fkey]) files[fkey] = { name: String(r[5]), year: y, total: 0, savedAt: r[6] instanceof Date ? Utilities.formatDate(r[6], 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') : String(r[6]) };
      files[fkey].total += v;
    }
    var fileList = Object.keys(files).map(function (k) { return files[k]; }).sort(function (a, b) { return a.year - b.year; });
    return { status: 'success', years: years, files: fileList, intlTargets: getTargetPlanIntlTargets_() };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getTargetPlanIntlData_');
    return { status: 'error', message: e.toString() };
  }
}

// payload = { files: [{ name, year, byZip: { zip: { name, m: { เดือน: รายได้ } } } }] } — แทนแถวของปีที่ส่งมา ปีอื่นคงไว้
function saveTargetPlanIntlData_(payload, actor) {
  try {
    if (!isTargetPlanAdmin_(actor)) return { status: 'error', message: 'ใช้ได้เฉพาะผู้ดูแลระบบ (admin)' };
    var files = (payload && Array.isArray(payload.files)) ? payload.files : [];
    if (!files.length) return { status: 'error', message: 'ไม่มีข้อมูลไฟล์' };
    var now = new Date();
    var newRows = [], replaceYears = {};
    files.forEach(function (f) {
      var y = parseInt(f.year, 10);
      if (!(y >= 2000 && y <= 2100)) throw new Error('ปีไม่ถูกต้อง: ' + f.year);
      replaceYears[y] = true;
      var fname = String(f.name || '').substring(0, 200);
      Object.keys(f.byZip || {}).forEach(function (zip) {
        if (!/^\d{5}$/.test(zip)) return;
        var rec = f.byZip[zip] || {};
        Object.keys(rec.m || {}).forEach(function (ms) {
          var m = parseInt(ms, 10), v = Number(rec.m[ms]);
          if (!(m >= 1 && m <= 12) || !isFinite(v)) return;
          newRows.push([y, "'" + zip, String(rec.name || zip).substring(0, 200), m, Math.round(v * 100) / 100, fname, now]);
        });
      });
    });
    if (!newRows.length) return { status: 'error', message: 'ไม่พบแถวรายได้ที่ใช้ได้' };

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = getTargetPlanIntlSheet_(true);
      var keep = [];
      if (sheet.getLastRow() >= 2) {
        keep = sheet.getRange(2, 1, sheet.getLastRow() - 1, TARGET_PLAN_INTL_HEADER.length).getValues()
          .filter(function (r) { return !replaceYears[parseInt(r[0], 10)]; })
          .map(function (r) { r[1] = "'" + ('00000' + String(r[1]).replace(/^'/, '').trim()).slice(-5); return r; }); // รหัสต้องเป็นข้อความ (00066 ไม่กลายเป็น 66)
        sheet.getRange(2, 1, sheet.getLastRow() - 1, TARGET_PLAN_INTL_HEADER.length).clearContent();
      }
      var all = keep.concat(newRows);
      if (all.length) sheet.getRange(2, 1, all.length, TARGET_PLAN_INTL_HEADER.length).setValues(all);
    } finally {
      lock.releaseLock();
    }
    return getTargetPlanIntlData_(actor);
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveTargetPlanIntlData_');
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 🎯 บันทึกเป้าปีถัดไปจากหน้าวางแผนเป้าหมาย ลงชีต "เป้าหมายรายได้" (ไฟล์ TARGET_SS_ID) — admin เท่านั้น (ผู้ใช้กำหนด 2026-11-09)
// คอลัมน์: A ปี | B เดือน | C รหัสไปรษณีย์ | D ที่ทำการ (ชื่อ ไม่มีรหัส) | E เป้าหมาย (รวมในประเทศ + ระหว่างประเทศ) | F ค่าใช้จ่ายทีมขาย (คงค่าเดิม)
//          | G ทีม | H จังหวัด (34010 = ศป.อุบลราชธานี, 47010 = ศป.สกลนคร) | I เป้าในประเทศ | J เป้าระหว่างประเทศ
// ปี/เดือนเขียนตามรูปแบบแถวเดิมในชีต (พ.ศ./ค.ศ., ชื่อเดือนเต็ม/ย่อ/ตัวเลข); แถว ปี-เดือน-รหัส ที่มีอยู่แล้วแก้ในที่ (ไม่แตะ F) ไม่มีก็เพิ่มต่อท้าย
// payload = { year: ปี ค.ศ., offices: [{ zip, name, team, province, dom: [12 เดือน], intl: [12 เดือน] }] }
var TARGET_DOM_COL_HEADER = 'เป้าในประเทศ';
var TARGET_INTL_COL_HEADER = 'เป้าระหว่างประเทศ';
// เป้าการเข้าพบลูกค้าปีถัดไป = คัดลอกเป้าปีฐานรายที่ทำการ-รายเดือน (ผู้ใช้กำหนด 2026-11-16) — admin เท่านั้น
// payload: { fromYear, toYear } (ค.ศ. หรือ พ.ศ.) · แทนแถวของ toYear ที่มีอยู่เดิม · คัดลอกฝั่งเซิร์ฟเวอร์จากชีตโดยตรง
function saveVisitTargetsCopyYear_(payload, actor) {
  try {
    if (!isTargetPlanAdmin_(actor)) return { status: 'error', message: 'ใช้ได้เฉพาะผู้ดูแลระบบ (admin)' };
    var toCE = function (v) { var y = parseInt(v, 10); return y > 2500 ? y - 543 : y; };
    var fromY = toCE(payload && payload.fromYear), toY = toCE(payload && payload.toYear);
    if (!(fromY >= 2000 && fromY <= 2100) || toY !== fromY + 1) return { status: 'error', message: 'ปีไม่ถูกต้อง' };
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = SpreadsheetApp.openById(TARGET_SS_ID).getSheetByName('เป้าหมายการเข้าพบลูกค้า');
      if (!sheet) return { status: 'error', message: 'ไม่พบชีต เป้าหมายการเข้าพบลูกค้า' };
      var data = sheet.getDataRange().getValues();
      var width = data[0].length, src = [], delRows = [];
      for (var i = 1; i < data.length; i++) {
        var y = toCE(data[i][0]);
        if (y === toY) delRows.push(i + 1);
        else if (y === fromY) src.push(data[i]);
      }
      if (!src.length) return { status: 'error', message: 'ไม่พบเป้าปีฐาน ' + (fromY + 543) };
      // ลบเฉพาะแถวปีเป้าหมายเดิม (จากล่างขึ้นบน) แถวปีอื่นไม่แตะ
      for (var d = delRows.length - 1; d >= 0; d--) sheet.deleteRow(delRows[d]);
      var useBE = parseInt(src[0][0], 10) > 2500;
      var add = src.map(function (r) {
        var c = r.slice(0, width); c[0] = useBE ? toY + 543 : toY;
        c[2] = "'" + String(r[2]).replace(/^'/, ''); // คงเลข 0 นำหน้ารหัสไปรษณีย์
        return c;
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, add.length, width).setValues(add);
      var total = add.reduce(function (a, r) { return a + (parseFloat(r[4]) || 0); }, 0);
      return { status: 'success', year: toY, rows: add.length, total: total, replaced: delRows.length };
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveVisitTargetsCopyYear_');
    return { status: 'error', message: e.toString() };
  }
}

function saveNextYearTargets_(payload, actor) {
  try {
    if (!isTargetPlanAdmin_(actor)) return { status: 'error', message: 'ใช้ได้เฉพาะผู้ดูแลระบบ (admin)' };
    var year = parseInt(payload && payload.year, 10);
    var offices = (payload && Array.isArray(payload.offices)) ? payload.offices : [];
    if (!(year >= 2000 && year <= 2100)) return { status: 'error', message: 'ปีไม่ถูกต้อง' };
    if (!offices.length) return { status: 'error', message: 'ไม่มีข้อมูลเป้าหมาย' };
    var FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    var SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    var monthOf = function (v) {
      if (v instanceof Date) return v.getMonth() + 1;
      var t = String(v).trim(), n = parseInt(t, 10);
      if (FULL.indexOf(t) >= 0) return FULL.indexOf(t) + 1;
      if (SHORT.indexOf(t) >= 0) return SHORT.indexOf(t) + 1;
      return (n >= 1 && n <= 12 && String(n) === t) ? n : 0;
    };
    var cleanName = function (zip, name) { return String(name || zip).replace(/^\s*\d{5}\s*-\s*/, '').trim().substring(0, 200) || zip; };
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = SpreadsheetApp.openById(TARGET_SS_ID).getSheetByName('เป้าหมายรายได้');
      if (!sheet) return { status: 'error', message: 'ไม่พบชีต เป้าหมายรายได้' };
      var data = sheet.getDataRange().getValues();
      var useBE = false, mFmt = 'full';
      for (var i = 1; i < data.length; i++) {
        var y0 = parseInt(data[i][0], 10);
        if (!y0) continue;
        useBE = y0 > 2500;
        var mv = data[i][1];
        mFmt = (typeof mv === 'number' || /^\d+$/.test(String(mv).trim())) ? 'num' : (SHORT.indexOf(String(mv).trim()) >= 0 ? 'short' : 'full');
        break;
      }
      var yearVal = useBE ? year + 543 : year;
      var monthVal = function (m) { return mFmt === 'num' ? m : (mFmt === 'short' ? SHORT[m - 1] : FULL[m - 1]); };
      var width = Math.max(10, data[0].length);
      data = data.map(function (r) { while (r.length < width) r.push(''); return r; });
      var head = data[0].slice();
      if (!String(head[6] || '').trim()) head[6] = 'ทีม';
      if (!String(head[7] || '').trim()) head[7] = 'จังหวัด';
      if (!String(head[8] || '').trim()) head[8] = TARGET_DOM_COL_HEADER;
      if (!String(head[9] || '').trim()) head[9] = TARGET_INTL_COL_HEADER;
      var idx = {};
      for (var j = 1; j < data.length; j++) {
        var yy = parseInt(data[j][0], 10);
        if (yy > 2500) yy -= 543;
        if (yy !== year) continue;
        var mm = monthOf(data[j][1]);
        if (!mm) continue;
        idx[mm + '|' + String(data[j][2]).replace(/^'/, '').trim()] = j;
      }
      var appended = [], updated = 0, total = { dom: 0, intl: 0 }, hit = [];
      offices.forEach(function (o) {
        var zip = String(o.zip || '').trim();
        if (!/^\d{5}$/.test(zip)) return;
        var name = cleanName(zip, o.name), team = String(o.team || '').substring(0, 100), prov = String(o.province || '').substring(0, 100);
        for (var m = 1; m <= 12; m++) {
          var d = Math.round(Number((o.dom || [])[m - 1]) || 0), t = Math.round(Number((o.intl || [])[m - 1]) || 0);
          total.dom += d; total.intl += t;
          var at = idx[m + '|' + zip];
          if (at !== undefined) {
            var r = data[at];
            r[3] = name; r[4] = d + t; r[6] = team; r[7] = prov; r[8] = d; r[9] = t;
            updated++; hit.push(at);
          } else {
            var row = [yearVal, monthVal(m), zip, name, d + t, '', team, prov, d, t];
            while (row.length < width) row.push('');
            appended.push(row);
          }
        }
      });
      sheet.getRange(1, 7, 1, 4).setValues([head.slice(6, 10)]);
      if (hit.length) {
        // เขียนเฉพาะช่วงแถวปีนี้ที่แก้: D–E และ G–J (ไม่แตะ A–C, F)
        var r0 = Math.min.apply(null, hit), r1 = Math.max.apply(null, hit), span = data.slice(r0, r1 + 1);
        sheet.getRange(r0 + 1, 4, span.length, 2).setValues(span.map(function (r) { return [r[3], r[4]]; }));
        sheet.getRange(r0 + 1, 7, span.length, 4).setValues(span.map(function (r) { return [r[6], r[7], r[8], r[9]]; }));
      }
      if (appended.length) sheet.getRange(data.length + 1, 1, appended.length, width).setValues(appended);
      return { status: 'success', year: year, updated: updated, appended: appended.length, totalDom: total.dom, totalIntl: total.intl };
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveNextYearTargets_');
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 📄 SECTION: สร้างสัญญาขนส่งภายในประเทศ (หน้า Module_Contract, ผู้ใช้ขอ 2026-11-18)
// ==========================================
// PDF ต้องเหมือน "แบบฟอร์มสัญญาขนส่ง ปี2570.pdf" (ผู้ใช้กำหนด 2026-11-18) จึงไม่ผ่าน Google Docs (ไม่มีฟอนต์ TH SarabunPSK บรรทัดเลื่อน 3 → 9 หน้า)
//   PDF: หน้าเว็บดึง PDF ต้นฉบับ (getContractTemplatePdf) แล้วเขียนข้อความทับบนเส้นประตามพิกัด (pdf-lib) ในเบราว์เซอร์
//   Word: หลังบ้านแทนค่าตัวแปร {{ชื่อช่อง}} ใน .docx ต้นฉบับใส่ตัวแปร (แก้ XML ตรง ๆ หน้าตาเหมือนต้นฉบับ)
//   ทั้ง 2 ไฟล์เก็บสำเนาไว้ที่โฟลเดอร์ "สัญญาที่สร้างจากระบบ" ข้างไฟล์ต้นฉบับ
// ไม่รับ/ไม่บันทึกเลขบัตรประชาชน (ช่องนั้นในสัญญาเว้นว่างให้กรอกด้วยมือ)
// แบบฟอร์มรุ่นใหม่ (ส่วนกลางปรับ 18/11/2569: 4 หน้า, เพิ่มข้อ 2 การคิดค่าบริการตามขนาด) อยู่ในโฟลเดอร์ CONTRACT_TEMPLATE_FOLDER_NAME
// ชื่อ PDF ซ้ำกับรุ่นเดิมในโฟลเดอร์แม่ จึงหาไฟล์ในโฟลเดอร์นี้ก่อน (findContractFile_)
var CONTRACT_TEMPLATE_FOLDER_NAME = '3. สัญญาขนส่งปี 2570 New_18112026';
var CONTRACT_TEMPLATE_BASE_NAME = 'แบบฟอร์มสัญญาขนส่ง ปี2570 (ต้นฉบับระบบ)'; // .docx ใส่ตัวแปร (สร้างด้วย tools/contract_make_template.py + tools/contract_fields_v2.json)
var CONTRACT_TEMPLATE_PDF_NAME = 'แบบฟอร์มสัญญาขนส่ง ปี2570.pdf';                  // PDF ต้นฉบับส่วนกลาง
var CONTRACT_OUTPUT_FOLDER_NAME = 'สัญญาที่สร้างจากระบบ';
// ความยาวช่องว่างเดิมของแต่ละช่อง (จำนวนเว้นวรรค) ใช้เติมช่องว่างให้เส้นประยาวใกล้เดิม (เฉพาะไฟล์ Word)
var CONTRACT_FIELD_WIDTHS = {
  no_a: 10, no_b: 13, no_c: 17, sign_date: 43, start_date: 29, end_date: 30, office: 48,
  corp_name: 96, corp_reg_no: 41, corp_reg_at: 21, corp_no: 15, corp_building: 32, corp_road: 40,
  corp_subdistrict: 31, corp_district: 34, corp_province: 31, corp_signer: 99, corp_cert_date: 69, corp_poa_date: 21,
  person_name: 96, person_idcard: 45, person_no: 15, person_building: 24, person_road: 34, person_subdistrict: 34, person_district: 31, person_province: 31,
  cod_pct: 4, min_qty: 16, goods_type: 92, label_detail: 43, other_detail: 27,
  contact_name: 65, contact_tel: 38, contact_email: 53, post_family: 37, wallet_tel: 22, wallet_name: 46,
  thp_signer: 50, cus_signer: 46, thp_position: 42, cus_position: 43,
  wit1_name: 50, wit2_name: 46, wit1_position: 42, wit2_position: 43
};
  // ส่วนที่ 2 ผู้ใช้บริการ บังคับ (ผู้ใช้กำหนด 2026-11-18) — ยกเว้นวันที่หนังสือมอบอำนาจ, อาคาร, ถนน (มีเฉพาะกรณีมอบอำนาจ); ช่องที่ไม่มีให้ใส่ "-"
var CONTRACT_REQUIRED_CORP = [['corp_name', 'ชื่อนิติบุคคล'], ['corp_reg_no', 'ทะเบียนนิติบุคคลเลขที่'], ['corp_reg_at', 'จดทะเบียน ณ'], ['corp_no', 'สำนักงานใหญ่ เลขที่'], ['corp_subdistrict', 'ตำบล/แขวง'], ['corp_district', 'อำเภอ/เขต'], ['corp_province', 'จังหวัด'], ['corp_zip', 'รหัสไปรษณีย์'],
  ['corp_signer', 'ผู้มีอำนาจลงนาม'], ['corp_cert_date', 'หนังสือรับรอง ออกให้ ณ วันที่']];
var CONTRACT_REQUIRED_PERSON = [['person_name', 'ชื่อ-สกุล'], ['person_idcard', 'เลขบัตรประชาชน'], ['person_no', 'บ้านเลขที่'], ['person_subdistrict', 'ตำบล/แขวง'], ['person_district', 'อำเภอ/เขต'], ['person_province', 'จังหวัด'], ['person_zip', 'รหัสไปรษณีย์']];
// เลขบัตรประชาชน 13 หลัก + หลักตรวจสอบ → "1-2345-67890-12-3"
function contractIdCard_(v) {
  var d = String(v || '').replace(/\D/g, '');
  if (d.length !== 13) return null;
  var sum = 0;
  for (var i = 0; i < 12; i++) sum += Number(d.charAt(i)) * (13 - i);
  if ((11 - (sum % 11)) % 10 !== Number(d.charAt(12))) return null;
  return d.charAt(0) + '-' + d.substr(1, 4) + '-' + d.substr(5, 5) + '-' + d.substr(10, 2) + '-' + d.charAt(12);
}
var CONTRACT_CHECKBOXES = ['x_label_yes', 'x_label_no', 'x_capos', 'x_pickup', 'x_dropoff', 'x_other'];
var CONTRACT_PRICE_COUNT = 30;

function findDriveFileByName_(name) {
  var it = DriveApp.getFilesByName(name);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  return null;
}

function findContractFile_(name) {
  var folders = DriveApp.getFoldersByName(CONTRACT_TEMPLATE_FOLDER_NAME);
  while (folders.hasNext()) {
    var fd = folders.next();
    if (fd.isTrashed()) continue;
    var it = fd.getFilesByName(name);
    while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; }
  }
  return null;
}

function getContractOutputFolder_(templateFile) {
  var parents = templateFile.getParents();
  var base = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  var it = base.getFoldersByName(CONTRACT_OUTPUT_FOLDER_NAME);
  return it.hasNext() ? it.next() : base.createFolder(CONTRACT_OUTPUT_FOLDER_NAME);
}

// PDF ต้นฉบับ (base64) ให้หน้าเว็บใช้เป็นพื้นหลัง — ผู้ใช้ที่ล็อกอินทุกคน
// แบบฟอร์มต้นฉบับ (ยังไม่กรอก) ให้ผู้ใช้ดาวน์โหลดไปแก้เอง: payload.kind = 'pdf' | 'docx'
var CONTRACT_TEMPLATE_DOCX_NAME = 'แบบฟอร์มสัญญาขนส่ง ปี2570.docx';
function getContractTemplateFile_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var kind = payload && payload.kind === 'docx' ? 'docx' : 'pdf';
    var name = kind === 'docx' ? CONTRACT_TEMPLATE_DOCX_NAME : CONTRACT_TEMPLATE_PDF_NAME;
    var f = findContractFile_(name);
    if (!f) return { status: 'error', message: 'ไม่พบไฟล์ต้นฉบับ "' + name + '" ในโฟลเดอร์ "' + CONTRACT_TEMPLATE_FOLDER_NAME + '"' };
    return { status: 'success', name: f.getName(), kind: kind, data: Utilities.base64Encode(f.getBlob().getBytes()) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getContractTemplateFile_');
    return { status: 'error', message: e.toString() };
  }
}

// แบบฟอร์มเฉพาะ Package (ผู้ใช้กำหนด 2026-11-19): แยกจาก "แนวทางการขยายระยะเวลาการให้บริการ A13 และ A14.pdf" หน้า 3–5 = A13, หน้า 6–8 = A14
// (เฉพาะหน้าแบบฟอร์มสัญญา ไม่รวมบันทึกข้อความลับหน้า 1–2) อยู่ในโฟลเดอร์ CONTRACT_TEMPLATE_FOLDER_NAME
var CONTRACT_TEMPLATE_PDF_BY_PKG = {
  A13: 'แบบฟอร์มสัญญาขนส่ง ปี2570 A13.pdf',
  A14: 'แบบฟอร์มสัญญาขนส่ง ปี2570 A14.pdf'
};
function getContractTemplatePdf_(actor, variant) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var name = CONTRACT_TEMPLATE_PDF_BY_PKG.hasOwnProperty(String(variant || '')) ? CONTRACT_TEMPLATE_PDF_BY_PKG[variant] : CONTRACT_TEMPLATE_PDF_NAME;
    var f = findContractFile_(name);
    if (!f) return { status: 'error', message: 'ไม่พบไฟล์ต้นฉบับ "' + name + '" ในโฟลเดอร์ "' + CONTRACT_TEMPLATE_FOLDER_NAME + '"' };
    return { status: 'success', name: f.getName(), pdf: Utilities.base64Encode(f.getBlob().getBytes()) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getContractTemplatePdf_');
    return { status: 'error', message: e.toString() };
  }
}

// เติมค่าให้กว้างใกล้ช่องเดิม: สระบน/ล่างและวรรณยุกต์ไม่กินที่ ตัวอักษร 1 ตัว ≈ เว้นวรรค 2 ช่อง
function contractPadValue_(value, width) {
  var v = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!width) return v;
  if (!v) return new Array(width + 1).join(' ');
  var visible = v.replace(/[ัิ-ฺ็-๎]/g, '').length;
  var pad = Math.max(2, width - visible * 2);
  var left = Math.floor(pad / 2);
  return new Array(left + 1).join(' ') + v + new Array(pad - left + 1).join(' ');
}

// คืน { values: {ชื่อช่อง: ข้อความที่จะแทนใน Word}, customer } หรือ { error }
function buildContractValues_(p) {
  if (!p || typeof p !== 'object') return { error: 'ไม่พบข้อมูลสัญญา' };
  var str = function (k, max) {
    var s = String(p[k] == null ? '' : p[k]).replace(/[\u0000-\u001F]/g, ' ').trim();
    return s.length > (max || 200) ? s.substring(0, max || 200) : s;
  };
  var type = p.customerType === 'person' ? 'person' : 'corp';
  var customer = type === 'corp' ? str('corp_name') : str('person_name');
  if (!customer) return { error: 'กรุณากรอกชื่อผู้ใช้บริการ' };
  // ส่วนที่ 1 (เลขที่หนังสือ ที่ทำการ วันที่) บังคับทุกช่อง (ผู้ใช้กำหนด 2026-11-18)
  var required = [['no_a', 'เลขที่หนังสือ ช่องที่ 1'], ['no_b', 'เลขที่หนังสือ ช่องที่ 2'], ['no_c', 'เลขที่หนังสือ ช่องที่ 3'],
    ['office', 'ที่ทำการไปรษณีย์'], ['sign_date', 'วันที่ทำสัญญา'], ['start_date', 'สัญญาเริ่มวันที่'], ['end_date', 'ถึงวันที่']];
  var miss = required.filter(function (r) { return !str(r[0]); }).map(function (r) { return r[1]; });
  if (miss.length) return { error: 'กรุณากรอก: ' + miss.join(', ') };
  var miss2 = (type === 'corp' ? CONTRACT_REQUIRED_CORP : CONTRACT_REQUIRED_PERSON).filter(function (r) { return !str(r[0]); }).map(function (r) { return r[1]; });
  if (miss2.length) return { error: 'กรุณากรอกข้อมูลผู้ใช้บริการ: ' + miss2.join(', ') };
  if (!/^THP-\d{8}$/.test(str('post_family'))) return { error: 'หมายเลข Post Family ต้องเป็น THP- ตามด้วยตัวเลข 8 หลัก' }; // ผู้ใช้กำหนด 2026-11-18 บังคับ
  if (!/^\d+$/.test(str('min_qty').replace(/,/g, ''))) return { error: 'กรุณากรอกปริมาณงานขั้นต่ำ (ชิ้น/เดือน) เป็นตัวเลข' };
  if (!/^\d+(\.\d{1,2})?$/.test(str('cod_pct'))) return { error: 'กรุณากรอก COD คิดในอัตรา (%) เป็นตัวเลข' }; // ผู้ใช้กำหนด 2026-11-18 บังคับ
  if (!str('goods_type')) return { error: 'กรุณากรอกประเภทสิ่งของที่ฝากส่ง' };
  // Package A1–A10 + พิเศษเฉพาะราย เฉพาะ admin (ผู้ใช้กำหนด 2026-11-18); A11–A14 ทุกคน (A13/A14 เพิ่ม 2026-11-19) — buildContractValues_ รับ actor จาก generateTransportContract_
  var pkgSel = str('pkg');
  if (pkgSel && ['Package A11', 'Package A12', 'Package A13', 'Package A14'].indexOf(pkgSel) === -1 && !(p.__actorIsAdmin)) return { error: (pkgSel === '__custom' ? 'อัตราค่าบริการพิเศษเฉพาะราย' : pkgSel) + ' เลือกได้เฉพาะผู้ดูแลระบบ (admin)' };
  if (str('wallet_tel') && !/^\d{10}$/.test(str('wallet_tel'))) return { error: 'เบอร์ Wallet@post ต้องเป็นตัวเลข 10 หลัก' }; // ผู้ใช้กำหนด 2026-11-18
  if (str('contact_email') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str('contact_email'))) return { error: 'Email ไม่ถูกต้อง (รูปแบบ name@example.com)' }; // ผู้ใช้กำหนด 2026-11-18
  if (!/^\d{5}$/.test(str(type === 'corp' ? 'corp_zip' : 'person_zip'))) return { error: 'รหัสไปรษณีย์ผู้ใช้บริการต้องเป็นตัวเลข 5 หลัก' }; // ผู้ใช้กำหนด 2026-11-18
  if (!str('contact_name') || !str('contact_tel')) return { error: 'กรุณากรอกผู้ประสานงาน ชื่อ-สกุล และเบอร์โทร' }; // ผู้ใช้กำหนด 2026-11-18
  if ((p.checks || {}).x_label_yes && !str('label_detail')) return { error: 'เลือกระบบจ่าหน้า "มี" กรุณาระบุระบบจ่าหน้าที่ใช้' }; // ผู้ใช้กำหนด 2026-11-18
  if ((p.checks || {}).x_other && !str('other_detail')) return { error: 'เลือกการรับฝาก "อื่นๆ" กรุณาระบุ' }; // ผู้ใช้กำหนด 2026-11-18
  if (type === 'person') {
    var idc = contractIdCard_(str('person_idcard'));
    if (!idc) return { error: 'เลขบัตรประชาชนไม่ถูกต้อง (ต้องเป็นตัวเลข 13 หลักที่ถูกต้อง)' };
    p.person_idcard = idc;
  }
  if (!/^(\d{3,5}|-)$/.test(str('no_c'))) return { error: 'เลขที่หนังสือ ช่องที่ 3 ต้องเป็นตัวเลขไม่เกิน 5 หลัก เช่น 001, 12345 หรือขีด -' }; // ผู้ใช้กำหนด 2026-11-18: ใส่ - ได้ · 2026-12-04: ไม่เกิน 5 หลัก (1–2 หลักเติม 0 ข้างหน้าเป็น 3 หลัก)
  var values = {};
  Object.keys(CONTRACT_FIELD_WIDTHS).forEach(function (k) {
    var isOtherType = (type === 'corp' && k.indexOf('person_') === 0) || (type === 'person' && k.indexOf('corp_') === 0);
    values[k] = contractPadValue_(isOtherType ? '' : str(k), CONTRACT_FIELD_WIDTHS[k]);
  });
  var checks = p.checks || {};
  CONTRACT_CHECKBOXES.forEach(function (k) { values[k] = checks[k] ? '☑' : '☐'; });
  var prices = Array.isArray(p.prices) ? p.prices : [];
  for (var i = 0; i < CONTRACT_PRICE_COUNT; i++) {
    var raw = String(prices[i] == null ? '' : prices[i]).replace(/,/g, '').trim();
    if (!raw) return { error: 'กรุณากรอกอัตราค่าบริการให้ครบ 30 ช่อง (ช่องที่ ' + (i + 1) + ' ว่าง)' }; // ผู้ใช้กำหนด 2026-11-18 บังคับ
    if (raw === '-' && i >= 20) { values['p' + (i + 1)] = '-'; continue; } // น้ำหนัก 21–30 กก. ใส่ขีด - ได้ = แสดง - ในสัญญา (ผู้ใช้ขอ 2026-12-04)
    if (raw && !/^\d+(\.\d{1,2})?$/.test(raw)) return { error: 'อัตราค่าบริการช่องที่ ' + (i + 1) + ' ไม่ใช่ตัวเลข' + (i >= 20 ? ' หรือขีด -' : '') };
    values['p' + (i + 1)] = raw ? Number(raw).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '';
  }
  return { values: values, customer: customer };
}

function contractXmlEscape_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// แทนค่าตัวแปรใน word/document.xml ของ .docx → Blob .docx ใหม่
function fillContractDocx_(templateBlob, values, fileName) {
  // Utilities.unzip รับเฉพาะ Blob ชนิด application/zip (.docx เป็น zip แต่ Drive ระบุชนิดเป็น Word)
  var parts = Utilities.unzip(Utilities.newBlob(templateBlob.getBytes(), 'application/zip', 'template.zip'));
  var out = parts.map(function (b) {
    if (b.getName() !== 'word/document.xml') return b;
    var xml = b.getDataAsString('UTF-8').replace(/\{\{([a-z0-9_]+)\}\}/g, function (m, k) {
      return values.hasOwnProperty(k) ? contractXmlEscape_(values[k]) : '';
    });
    return Utilities.newBlob(xml, 'application/xml', 'word/document.xml');
  });
  return Utilities.zip(out, fileName).setContentType('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

// ===== เขียนข้อมูลลูกค้ากลับลงชีตต้นทาง + ไฟล์สำเนา หลังสร้างสัญญาต่อ/เปลี่ยน (ผู้ใช้กำหนด 2026-11-19) =====
// เติมเฉพาะช่องที่ว่างหรือเป็น "-" (ไม่เขียนทับข้อมูลเดิม); ข้อมูลที่ไม่มีคอลัมน์ → เพิ่มคอลัมน์ท้ายชีต (RENEWAL_EXTRA_COLS)
// หาแถวลูกค้าจาก THP 8 หลัก หรือ ชื่อ+รหัสที่ทำการ (เลือกแถวที่ไม่ใช่ยกเลิกสัญญา, ล่างสุด) — ทำในแต่ละไฟล์แยกกัน
var CONTRACT_LINK_COL = 'ไฟล์สัญญาจากระบบ'; // ลิงก์ PDF สัญญาที่ระบบสร้าง (ผู้ใช้ขอ 2026-11-23 — แยกจากคอลัมน์ R ไฟล์แนบ)
var RENEWAL_EXTRA_COLS = ['ประเภทสิ่งของที่ฝากส่ง', 'Email', 'เบอร์ Wallet@post', 'ชื่อเจ้าของ Wallet@post', 'อาคาร', 'ถนน', 'อัปเดตข้อมูลจากระบบสัญญา', CONTRACT_LINK_COL];
// มี THP: เลือกแถวที่ THP และรหัสที่ทำการตรงกันก่อน — ลูกค้า THP เดียวกันมีแถวได้หลายที่ทำการ
// (เดิมจับ THP อย่างเดียว บันทึก/แนบไฟล์ไปแถวของที่ทำการอื่น — ผู้ใช้แจ้ง 2026-11-29: แนบที่ 48170 แต่ไปนับที่ 48160)
// คะแนน: รหัสที่ทำการตรง (เมื่อจับด้วย THP) +2, ไม่ยกเลิก +1 · เท่ากัน = แถวที่ไม่ยกเลิกล่างสุดชนะ (เหมือนเดิม)
function renewalFindRow_(data, c, thpDigits, name, zip) {
  var hit = -1, best = -1, useThp = !!(thpDigits && thpDigits.length === 8), z0 = String(zip || '').trim();
  for (var i = 1; i < data.length; i++) {
    var r = data[i], t = c.thp >= 0 ? String(r[c.thp] || '').replace(/\D/g, '') : '';
    var zipOk = String(r[c.zip] || '').trim() === z0;
    var ok = useThp ? t === thpDigits : (String(r[c.name] || '').trim() === name && zipOk);
    if (!ok) continue;
    var live = !isCancelledSvc_(r[c.svc]), score = (useThp && zipOk ? 2 : 0) + (live ? 1 : 0);
    if (score > best || (score === best && live)) { best = score; hit = i; }
  }
  return hit;
}
// values = { หัวคอลัมน์(ขึ้นต้นด้วย): ค่า } → คืนจำนวนช่องที่เติม
function renewalFillSheet_(sh, thpDigits, name, zip, values, stamp, link) {
  var lastCol = sh.getLastColumn();
  var header = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  // เพิ่มคอลัมน์ที่ยังไม่มี (ท้ายชีต)
  var add = RENEWAL_EXTRA_COLS.filter(function (h) { return header.indexOf(h) === -1; });
  if (add.length) {
    if (sh.getMaxColumns() < lastCol + add.length) sh.insertColumnsAfter(sh.getMaxColumns(), lastCol + add.length - sh.getMaxColumns());
    sh.getRange(1, lastCol + 1, 1, add.length).setValues([add]);
    header = header.concat(add); lastCol = header.length;
  }
  var data = sh.getRange(1, 1, sh.getLastRow(), lastCol).getDisplayValues();
  var c = renewalCols_(header);
  var idx = renewalFindRow_(data, c, thpDigits, name, zip);
  if (idx < 0) return { found: false, filled: 0 };
  var row = data[idx], filled = 0;
  var findCol = function (prefix) {
    if (header.indexOf(prefix) !== -1) return header.indexOf(prefix); // ชื่อตรงตัวก่อน (คอลัมน์ที่ระบบเพิ่ม)
    for (var j = 0; j < header.length; j++) if (String(header[j]).trim().indexOf(prefix) === 0) return j;
    return -1;
  };
  Object.keys(values).forEach(function (h) {
    var v = String(values[h] == null ? '' : values[h]).trim(); if (!v) return;
    var j = findCol(h); if (j < 0) return;
    var cur = String(row[j] || '').trim();
    if (cur && cur !== '-') return; // มีข้อมูลอยู่แล้ว ไม่เขียนทับ
    sh.getRange(idx + 1, j + 1).setNumberFormat('@').setValue(v);
    filled++;
  });
  if (filled) { var sj = findCol('อัปเดตข้อมูลจากระบบสัญญา'); if (sj >= 0) sh.getRange(idx + 1, sj + 1).setNumberFormat('@').setValue(stamp); }
  if (link) { var lj = header.indexOf(CONTRACT_LINK_COL); if (lj >= 0) sh.getRange(idx + 1, lj + 1).setValue(link); } // ลิงก์สัญญาล่าสุด (เขียนทับ)
  return { found: true, filled: filled, link: !!link };
}
function renewalWriteBack_(p, actor, pdfUrl) {
  var lock = LockService.getScriptLock();
  try {
    if (!renewalCanUse_(actor) || (!renewalEnabled_() && !renewalIsAdmin_(actor))) return { skipped: 'ไม่มีสิทธิ์' };
    var rn = p.renewal || {};
    var name = String(rn.name || '').trim(), zip = String(rn.zip || '').trim(), thp = String(rn.thp || '').replace(/\D/g, '');
    if (!name || !renewalInScope_(actor, zip)) return { skipped: 'ไม่มีสิทธิ์' };
    var s = function (k) { return String(p[k] == null ? '' : p[k]).replace(/\s+/g, ' ').trim(); };
    var corp = p.customerType === 'corp', t = corp ? 'corp_' : 'person_';
    var d = function (v) { return String(v || '').replace(/\D/g, ''); };
    var tel = d(p.contact_tel), id = d(p.person_idcard), pf = d(p.post_family);
    // บ้านเลขที่ + "หมู่ที่ N" → "99 ม.N" (รูปแบบเดิมในชีต); อาคารอื่น ๆ เก็บคอลัมน์ อาคาร
    var bld = s(t + 'building'), moo = /^(?:หมู่ที่|หมู่|ม\.)\s*(\d+)$/.exec(bld);
    var province = s(t + 'province').replace(/\s+\d{5}$/, ''); // หน้าเว็บต่อรหัสไปรษณีย์ท้ายจังหวัด
    var values = {
      'หมายเลขสมาชิก': pf.length === 8 ? pf : '',
      'เบอร์โทร': tel.length === 10 ? tel.slice(0, 3) + '-' + tel.slice(3, 6) + '-' + tel.slice(6) : (tel.length === 9 ? tel.slice(0, 2) + '-' + tel.slice(2, 5) + '-' + tel.slice(5) : ''),
      'เลขบัตรประชาชน': !corp && id.length === 13 ? id.charAt(0) + ' ' + id.substr(1, 4) + ' ' + id.substr(5, 5) + ' ' + id.substr(10, 2) + ' ' + id.charAt(12) : '',
      'CUSTOMER_ADDRESS': s(t + 'no') ? s(t + 'no') + (moo ? ' ม.' + moo[1] : '') : '',
      'CUSTOMER_SUBDISTRICT': s(t + 'subdistrict'), 'CUSTOMER_DISTRICT': s(t + 'district'),
      'CUSTOMER_PROVINCE': province, 'CUSTOMER_POSTCODE': d(p[t + 'zip']).slice(0, 5),
      'customer_contact': s('contact_name') ? s('contact_name') + (tel ? ' ' + (tel.length === 10 ? tel.slice(0, 3) + '-' + tel.slice(3, 6) + '-' + tel.slice(6) : tel) : '') : '',
      'ชื่อโปรแกรมจ่าหน้า': (p.checks || {}).x_label_yes ? s('label_detail') : '',
      'ประเภทสิ่งของที่ฝากส่ง': s('goods_type'), 'Email': s('contact_email'),
      'เบอร์ Wallet@post': d(p.wallet_tel), 'ชื่อเจ้าของ Wallet@post': s('wallet_name'),
      'อาคาร': moo ? '' : bld, 'ถนน': s(t + 'road')
    };
    // 2026-12-08: เติมเฉพาะเซลล์ว่างของแถวลูกค้าเดิม (ไม่เพิ่มแถว) → ไม่ได้ล็อกใน 30 วิ ก็ทำต่อได้ ไม่ให้ข้อมูลหาย
    try { lock.tryLock(30000); } catch (eTL) { }
    var stamp = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') + ' ' + actor.user;
    var out = {};
    var live = renewalSheet_();
    if (live) out.live = renewalFillSheet_(live, thp, name, zip, values, stamp, pdfUrl);
    var info = renewalArchiveInfo_();
    if (info) { var arc = SpreadsheetApp.openById(info.id).getSheetByName(RENEWAL_ARCHIVE_SHEET); if (arc) out.archive = renewalFillSheet_(arc, thp, name, zip, values, stamp, pdfUrl); }
    return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'renewalWriteBack_');
    return { error: e.toString() };
  } finally {
    try { lock.releaseLock(); } catch (e2) { }
  }
}

// ===== ทะเบียนสัญญาปี 2570 (ผู้ใช้กำหนด 2026-11-19) =====
// ทุกสัญญาที่สร้างจากระบบ (รายใหม่ + ต่อ/เปลี่ยน) → แท็บ "ปี 2570" ในไฟล์สำเนา 1Z0qQ… (สร้างแท็บอัตโนมัติ)
// หัวคอลัมน์ชื่อเดียวกับชีต "รายชื่อ/สัญญา A1-A12" (renewalCols_ อ่านได้ → ปีถัดไปใช้ต่อสัญญาได้) + ข้อมูลเฉพาะสัญญา
// 1 ลูกค้า 1 แถว: สร้างซ้ำ (แก้สัญญา) = แทนแถวเดิม (คีย์ THP 8 หลัก หรือ ชื่อ+รหัสที่ทำการ)
var CONTRACT_REGISTER_SS_ID = '1Z0qQYRI5czF0p25pquIN8UWVJ8LBFgAYlHJSUX8cPi0';
var CONTRACT_REGISTER_SHEET = 'ปี 2570';
var CONTRACT_REGISTER_HEADER = ['ปน./ปข.', 'รหัสที่ทำการ', 'ที่ทำการรับฝาก', 'ชื่อลูกค้า', 'หมายเลขสมาชิก THP-', 'รหัสบริการปัจจุบัน', 'ค่าบริการปัจจุบันเริ่มต้น',
  'ค่าธรรมเนียม COD(%)', 'วันที่เริ่มต้น', 'วันที่สิ้นสุด', 'ชื่อโปรแกรมจ่าหน้าที่ใช้งาน', 'เบอร์โทร', 'เลขบัตรประชาชน',
  'CUSTOMER_ADDRESS', 'CUSTOMER_SUBDISTRICT', 'CUSTOMER_DISTRICT', 'CUSTOMER_PROVINCE', 'CUSTOMER_POSTCODE', 'customer_contact',
  'ประเภทสิ่งของที่ฝากส่ง', 'Email', 'เบอร์ Wallet@post', 'ชื่อเจ้าของ Wallet@post', 'อาคาร', 'ถนน',
  'ประเภทผู้ใช้บริการ', 'ทะเบียนนิติบุคคลเลขที่', 'ผู้มีอำนาจลงนาม', 'ประเภทสัญญา', 'เลขที่หนังสือ', 'วันที่ทำสัญญา', 'ปริมาณงานขั้นต่ำ (ชิ้น/เดือน)',
  'ไฟล์สัญญา PDF', 'สร้างโดย', 'บันทึกเมื่อ', 'อัตราค่าบริการ 30 ช่วงน้ำหนัก'];
// อัตรา 30 ช่วงน้ำหนัก (คั่นด้วย " | ") — ผู้ใช้ขอ 2026-12-04: เลือกลูกค้าแล้วดึงข้อมูลสัญญาเดิมมาทั้งหมด รวมอัตราพิเศษเฉพาะราย
var CONTRACT_REG_PRICES_COL = 'อัตราค่าบริการ 30 ช่วงน้ำหนัก';
// ข้อมูลสัญญาล่าสุดของลูกค้าจากทะเบียนปี 2570 (จับแบบเดียวกับ contractRegister_) → ใช้เติมฟอร์มตอนเลือกลูกค้า; ไม่พบ = null
function contractRegisterPrev_(thpDigits, name, zip) {
  var sh = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID).getSheetByName(CONTRACT_REGISTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return null;
  var lastCol = sh.getLastColumn();
  var all = sh.getRange(1, 1, sh.getLastRow(), lastCol).getDisplayValues(), header = all[0].map(function (h) { return String(h).trim(); });
  var ci = header.indexOf('หมายเลขสมาชิก THP-'), ni = header.indexOf('ชื่อลูกค้า'), zi = header.indexOf('รหัสที่ทำการ');
  var hit = null;
  for (var i = 1; i < all.length; i++) {
    var r = all[i], zipOk = zi < 0 || String(r[zi] || '').trim() === zip;
    var same = thpDigits && thpDigits.length === 8 && ci >= 0 ? (String(r[ci] || '').replace(/\D/g, '') === thpDigits && zipOk) : (ni >= 0 && String(r[ni] || '').trim() === name && zipOk);
    if (same) hit = r; // แถวล่างสุดชนะ
  }
  if (!hit) return null;
  var g = function (h) { var j = header.indexOf(h); var v = j >= 0 ? String(hit[j] || '').replace(/\s+/g, ' ').trim() : ''; return v === '-' ? '' : v; };
  var pr = g(CONTRACT_REG_PRICES_COL);
  return {
    svc: g('รหัสบริการปัจจุบัน'), minQty: g('ปริมาณงานขั้นต่ำ (ชิ้น/เดือน)').replace(/\D/g, ''),
    goods: g('ประเภทสิ่งของที่ฝากส่ง'), email: g('Email'), walletTel: g('เบอร์ Wallet@post').replace(/\D/g, ''), walletName: g('ชื่อเจ้าของ Wallet@post'),
    building: g('อาคาร'), road: g('ถนน'), corpRegNo: g('ทะเบียนนิติบุคคลเลขที่'), corpSigner: g('ผู้มีอำนาจลงนาม'),
    prices: pr ? pr.split('|').map(function (x) { return x.trim(); }) : []
  };
}
// "1 มกราคม 2570" → "1/1/2027" (รูปแบบวันที่ในชีตเดิม)
function contractThaiToDmy_(v) {
  var months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var m = /^(\d{1,2})\s+(\S+)\s+(\d{4})$/.exec(String(v || '').trim());
  if (!m || months.indexOf(m[2]) < 0) return String(v || '');
  return Number(m[1]) + '/' + (months.indexOf(m[2]) + 1) + '/' + (Number(m[3]) - 543);
}
function contractRegister_(p, actor, pdfUrl) {
  var lock = LockService.getScriptLock();
  try {
    var s = function (k) { return String(p[k] == null ? '' : p[k]).replace(/\s+/g, ' ').trim(); };
    var d = function (v) { return String(v || '').replace(/\D/g, ''); };
    var tel3 = function (t) { return t.length === 10 ? t.slice(0, 3) + '-' + t.slice(3, 6) + '-' + t.slice(6) : (t.length === 9 ? t.slice(0, 2) + '-' + t.slice(2, 5) + '-' + t.slice(5) : t); };
    var corp = p.customerType === 'corp', t = corp ? 'corp_' : 'person_';
    var name = corp ? s('corp_name') : s('person_name');
    var rn = p.renewal || {};
    var zip = String(rn.zip || '').trim() || (/^\d{5}$/.test(s('no_b')) ? s('no_b') : (/^\d{5}$/.test(String(actor.zipcode || '')) ? String(actor.zipcode) : ''));
    var pf = d(p.post_family), tel = d(p.contact_tel), id = d(p.person_idcard);
    var bld = s(t + 'building'), moo = /^(?:หมู่ที่|หมู่|ม\.)\s*(\d+)$/.exec(bld);
    var pkg = s('pkg'), pm = /^Package A(\d+)$/.exec(pkg);
    var svc = pm ? (pm[1] === '13' ? 'A13 (EMS ECOM 5013)' : pm[1] === '14' ? 'A14 (EMS ECOM 5014)' : 'A' + pm[1]) : (pkg === '__custom' ? 'อัตราค่าบริการพิเศษเฉพาะราย' : pkg);
    var price0 = String((p.prices || [])[0] || '').replace(/,/g, '').trim();
    var v = {
      'ปน./ปข.': 'ปข.10', 'รหัสที่ทำการ': zip, 'ที่ทำการรับฝาก': s('office').replace(/^(ปณ\.|ปจ\.)\s*/, ''), 'ชื่อลูกค้า': name,
      'หมายเลขสมาชิก THP-': pf.length === 8 ? pf : '', 'รหัสบริการปัจจุบัน': svc, 'ค่าบริการปัจจุบันเริ่มต้น': price0 ? price0 + ' บาท' : '',
      'ค่าธรรมเนียม COD(%)': s('cod_pct') ? s('cod_pct') + '%' : '', 'วันที่เริ่มต้น': contractThaiToDmy_(s('start_date')), 'วันที่สิ้นสุด': contractThaiToDmy_(s('end_date')),
      'ชื่อโปรแกรมจ่าหน้าที่ใช้งาน': (p.checks || {}).x_label_yes ? s('label_detail') : '', 'เบอร์โทร': tel3(tel),
      'เลขบัตรประชาชน': !corp && id.length === 13 ? id.charAt(0) + ' ' + id.substr(1, 4) + ' ' + id.substr(5, 5) + ' ' + id.substr(10, 2) + ' ' + id.charAt(12) : '',
      'CUSTOMER_ADDRESS': s(t + 'no') + (moo ? ' ม.' + moo[1] : ''), 'CUSTOMER_SUBDISTRICT': s(t + 'subdistrict'), 'CUSTOMER_DISTRICT': s(t + 'district'),
      'CUSTOMER_PROVINCE': s(t + 'province').replace(/\s+\d{5}$/, ''), 'CUSTOMER_POSTCODE': d(p[t + 'zip']).slice(0, 5),
      'customer_contact': s('contact_name') + (tel ? ' ' + tel3(tel) : ''), 'ประเภทสิ่งของที่ฝากส่ง': s('goods_type'), 'Email': s('contact_email'),
      'เบอร์ Wallet@post': d(p.wallet_tel), 'ชื่อเจ้าของ Wallet@post': s('wallet_name'), 'อาคาร': moo ? '' : bld, 'ถนน': s(t + 'road'),
      'ประเภทผู้ใช้บริการ': corp ? 'นิติบุคคล' : 'บุคคลธรรมดา', 'ทะเบียนนิติบุคคลเลขที่': corp ? s('corp_reg_no') : '', 'ผู้มีอำนาจลงนาม': corp ? s('corp_signer') : '',
      'ประเภทสัญญา': rn.name ? 'ต่อ/เปลี่ยนสัญญาลูกค้าเดิม' : 'ลูกค้ารายใหม่', 'เลขที่หนังสือ': 'ที่ ปณท ' + s('no_a') + ' (' + s('no_b') + ')/' + s('no_c'),
      'วันที่ทำสัญญา': contractThaiToDmy_(s('sign_date')), 'ปริมาณงานขั้นต่ำ (ชิ้น/เดือน)': d(p.min_qty), 'ไฟล์สัญญา PDF': pdfUrl || '',
      'สร้างโดย': actor.user + (actor.name ? ' (' + actor.name + ')' : ''), 'บันทึกเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm')
    };
    v[CONTRACT_REG_PRICES_COL] = (p.prices || []).some(function (x) { return String(x || '').trim(); }) ? (p.prices || []).map(function (x) { return String(x || '').replace(/,/g, '').trim(); }).join(' | ') : '';
    // 2026-12-08: ล็อกถูกงานยาว (บันทึก/แนบไฟล์) ถือไว้ → เดิม waitLock หมดเวลา = แถวทะเบียนหาย ทั้งที่ PDF สร้างแล้ว
    // รอได้ถึง 30 วิ ไม่ได้ล็อกก็ทำต่อ: แถวใหม่ใช้ appendRow (atomic ไม่ทับแถวคนอื่น), แถวเดิมเขียนทับเฉพาะแถวของลูกค้ารายนี้
    var gotLock = false;
    try { gotLock = lock.tryLock(30000); } catch (eTL) { }
    var ss = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID);
    var sh = ss.getSheetByName(CONTRACT_REGISTER_SHEET);
    if (!sh) {
      sh = ss.insertSheet(CONTRACT_REGISTER_SHEET);
      sh.getRange(1, 1, 1, CONTRACT_REGISTER_HEADER.length).setValues([CONTRACT_REGISTER_HEADER]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    var lastCol = Math.max(sh.getLastColumn(), 1);
    var header = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    var miss = CONTRACT_REGISTER_HEADER.filter(function (h) { return header.indexOf(h) === -1; }); // คอลัมน์ที่เพิ่มภายหลัง
    if (miss.length) {
      if (sh.getMaxColumns() < lastCol + miss.length) sh.insertColumnsAfter(sh.getMaxColumns(), lastCol + miss.length - sh.getMaxColumns());
      sh.getRange(1, lastCol + 1, 1, miss.length).setValues([miss]).setFontWeight('bold');
      header = header.concat(miss); lastCol = header.length;
    }
    var rowVals = header.map(function (h) { return v.hasOwnProperty(h) ? v[h] : ''; });
    // หาแถวเดิมของลูกค้ารายนี้ (แก้สัญญาแล้วสร้างใหม่ = แทนแถวเดิม)
    var target = -1, lastRow = sh.getLastRow();
    if (lastRow > 1) {
      var data = sh.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
      var ci = header.indexOf('หมายเลขสมาชิก THP-'), ni = header.indexOf('ชื่อลูกค้า'), zi = header.indexOf('รหัสที่ทำการ');
      for (var i = 0; i < data.length; i++) {
        // ลูกค้าหลายที่ทำการ = คนละแถว: THP ต้องตรงพร้อมรหัสที่ทำการ (2026-11-30 — เดิม THP อย่างเดียว สัญญาที่ทำการที่ 2 ทับแถวที่ 1)
        var zipOk = zi < 0 || !zip || String(data[i][zi] || '').trim() === zip;
        var same = pf.length === 8 ? (String(data[i][ci] || '').replace(/\D/g, '') === pf && zipOk) : (String(data[i][ni] || '').trim() === name && String(data[i][zi] || '').trim() === zip);
        if (same) { target = i + 2; break; }
      }
      // แทนแถวเดิม: คอลัมน์ที่สัญญาไม่ได้กำหนด (เช่น Wallet@post เบอร์ที่ 2 จากหน้าเพิ่มข้อมูลลูกค้า) คงค่าเดิม ไม่ล้างเป็นว่าง (2026-12-08)
      if (target > 0) { var old = data[target - 2]; rowVals = header.map(function (h, j) { return v.hasOwnProperty(h) ? v[h] : String(old[j] == null ? '' : old[j]); }); }
    }
    if (!gotLock && target < 0) {
      // ' นำหน้า = เก็บเป็นข้อความ (THP/เบอร์/เลขศูนย์นำหน้าไม่หาย) เหมือน setNumberFormat('@')
      sh.appendRow(rowVals.map(function (x) { x = String(x == null ? '' : x); return x ? "'" + x : ''; }));
      return { row: sh.getLastRow(), updated: false, noLock: true };
    }
    var row = target > 0 ? target : lastRow + 1;
    sh.getRange(row, 1, 1, lastCol).setNumberFormat('@').setValues([rowVals]);
    return { row: row, updated: target > 0, noLock: !gotLock };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'contractRegister_');
    return { error: e.toString() };
  } finally {
    try { lock.releaseLock(); } catch (e2) { }
  }
}

// ===== เพิ่มข้อมูลลูกค้า (เมนูย่อย admin เท่านั้น — ผู้ใช้ขอ 2026-11-19) =====
// ค้นจากทะเบียนสัญญา "ปี 2570" ด้วยเลขบัตรประชาชน (หรือ THP 8 หลัก) → บันทึกลงไฟล์ 1-avo…:
//   ชีต "การตอบแบบฟอร์ม 1" คอลัมน์ D ชื่อ-สกุล, H Post family, M รหัสไปรษณีย์ (+ A เวลา) — เพิ่มแถวใหม่ถ้ายังไม่มีลูกค้า
//   ชีต "รายชื่อ/สัญญา A1-A12" คอลัมน์ H L M Q R T U Z–AD AK–AP ของแถวลูกค้า (แถวมาจากแบบฟอร์มด้วยสูตรในชีต → หาแถวหลังเพิ่ม)
// ค่าว่างในทะเบียนไม่ลบค่าเดิมในชีต
var CUSTOMER_FORM_SHEET = 'การตอบแบบฟอร์ม 1';
// คอลัมน์ชีตรายชื่อ ← หัวคอลัมน์ทะเบียนปี 2570
var CUSTOMER_LIST_MAP = [
  ['H', 'รหัสบริการปัจจุบัน'], ['L', 'ค่าธรรมเนียม COD(%)'], ['M', 'วันที่เริ่มต้น'], ['O', 'วันที่สิ้นสุด'], ['Q', 'ชื่อโปรแกรมจ่าหน้าที่ใช้งาน'], // R = ไฟล์แนบ (ลิงก์สัญญาไปคอลัมน์ CONTRACT_LINK_COL แทน — 2026-11-23)
  ['T', 'เบอร์โทร'], ['U', 'เลขบัตรประชาชน'], ['Z', 'CUSTOMER_ADDRESS'], ['AA', 'CUSTOMER_SUBDISTRICT'], ['AB', 'CUSTOMER_DISTRICT'],
  ['AC', 'CUSTOMER_PROVINCE'], ['AD', 'CUSTOMER_POSTCODE'], ['AK', 'ประเภทสิ่งของที่ฝากส่ง'], ['AL', 'Email'], ['AM', 'เบอร์ Wallet@post'],
  ['AN', 'ชื่อเจ้าของ Wallet@post'], ['AO', 'อาคาร'], ['AP', 'ถนน'],
  // Wallet@post เบอร์ที่ 2 (ผู้ใช้ขอ 2026-12-08) — คอลัมน์ใหม่ท้ายชีต (หัวคอลัมน์สร้างอัตโนมัติตอนบันทึก: customerListEnsureHeaders_)
  ['AS', 'เบอร์ Wallet@post 2'], ['AT', 'ชื่อเจ้าของ Wallet@post 2']
];
var CUSTOMER_LIST_LAST_COL = 'AT'; // คอลัมน์สุดท้ายของ CUSTOMER_LIST_MAP (ความกว้างที่ต้องอ่าน)
// หัวคอลัมน์ที่ระบบเพิ่มเอง (AS/AT) ยังว่าง → เขียนชื่อหัวคอลัมน์ (ไม่ทับหัวคอลัมน์ที่มีอยู่แล้ว)
function customerListEnsureHeaders_(listSh) {
  var need = CUSTOMER_LIST_MAP.filter(function (m) { return colIndex_(m[0]) >= colIndex_('AS'); });
  var maxC = colIndex_(CUSTOMER_LIST_LAST_COL);
  if (listSh.getMaxColumns() < maxC) listSh.insertColumnsAfter(listSh.getMaxColumns(), maxC - listSh.getMaxColumns());
  need.forEach(function (m) {
    var c = listSh.getRange(1, colIndex_(m[0]));
    var cur = String(c.getDisplayValue() || '').trim();
    if (!cur) c.setValue(m[1]);
    else if (cur !== m[1]) throw new Error('คอลัมน์ ' + m[0] + ' ของชีตรายชื่อถูกใช้เป็น "' + cur + '" แล้ว — ไม่บันทึก ' + m[1] + ' ทับ');
  });
}
function colIndex_(letters) { var n = 0; for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64); return n; }
// ค้นทะเบียนปี 2570 → [{ rowNo, v: {หัวคอลัมน์: ค่า} }]
function customerRegistryFind_(q) {
  var key = String(q || '').replace(/\D/g, '');
  if (key.length !== 13 && key.length !== 8) return { error: 'กรอกเลขบัตรประชาชน 13 หลัก (หรือหมายเลข Post Family 8 หลัก)' };
  var sh = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID).getSheetByName(CONTRACT_REGISTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return { list: [] };
  var data = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues(), h = data[0];
  var col = h.indexOf(key.length === 13 ? 'เลขบัตรประชาชน' : 'หมายเลขสมาชิก THP-');
  var col2 = key.length === 13 ? h.indexOf('ทะเบียนนิติบุคคลเลขที่') : -1; // 13 หลัก = เลขบัตร หรือ ทะเบียนนิติบุคคล (ผู้ใช้ขอ 2026-12-18)
  var out = [];
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][col] || '').replace(/\D/g, '') !== key && !(col2 >= 0 && String(data[i][col2] || '').replace(/\D/g, '') === key)) continue;
    var v = {}; h.forEach(function (name, j) { if (name) v[name] = String(data[i][j] || '').trim(); });
    out.push({ rowNo: i + 1, v: v });
  }
  return { list: out };
}
// เขียนข้อมูลลูกค้าลงทะเบียน "ปี 2570": rowNo>0 = แถวทะเบียนเดิม, ไม่งั้นหาด้วย THP / ชื่อ+รหัส แล้วเพิ่มแถวใหม่ถ้าไม่พบ
// เขียนเฉพาะช่องที่มีค่า (ไม่ลบค่าเดิม) — เรียกภายใต้ lock ของ saveCustomerToSheets_
function customerRegisterUpsert_(v, rowNo, vMatch, listSh, listRow, actor, only) {
  var sh = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID).getSheetByName(CONTRACT_REGISTER_SHEET);
  if (!sh) throw new Error('ไม่พบชีตทะเบียน "' + CONTRACT_REGISTER_SHEET + '"');
  var lastCol = sh.getLastColumn(), header = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var lastRow = sh.getLastRow(), target = rowNo > 1 && rowNo <= lastRow ? rowNo : -1;
  if (target < 0 && lastRow > 1) {
    var data = sh.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
    var ci = header.indexOf('หมายเลขสมาชิก THP-'), ni = header.indexOf('ชื่อลูกค้า'), zi = header.indexOf('รหัสที่ทำการ');
    [vMatch, v].forEach(function (m) {
      if (!m || target > 0) return;
      var pf = String(m['หมายเลขสมาชิก THP-'] || '').replace(/\D/g, ''), nm = String(m['ชื่อลูกค้า'] || '').trim(), zp = String(m['รหัสที่ทำการ'] || '').trim();
      for (var i = 0; i < data.length; i++) {
        var same = pf.length === 8 ? String(data[i][ci] || '').replace(/\D/g, '') === pf : (nm && String(data[i][ni] || '').trim() === nm && String(data[i][zi] || '').trim() === zp);
        if (same) { target = i + 2; break; }
      }
    });
  }
  var keys = ['ชื่อลูกค้า', 'หมายเลขสมาชิก THP-', 'รหัสที่ทำการ'].concat(CUSTOMER_LIST_MAP.map(function (m) { return m[1]; }));
  var w = {}; keys.forEach(function (k) { var s = String(v[k] == null ? '' : v[k]).trim(); if (s && k !== 'ไฟล์สัญญา PDF') w[k] = s; });
  if (w['หมายเลขสมาชิก THP-']) w['หมายเลขสมาชิก THP-'] = w['หมายเลขสมาชิก THP-'].replace(/\D/g, '');
  var added = target < 0;
  if (added) {
    target = lastRow + 1;
    var office = '';
    try { office = String(listSh.getRange(listRow, 4).getDisplayValue() || '').trim(); } catch (eO) { } // ชีตรายชื่อคอลัมน์ D ที่ทำการรับฝาก
    w['ปน./ปข.'] = 'ปข.10'; if (office) w['ที่ทำการรับฝาก'] = office;
    w['ประเภทสัญญา'] = 'ลูกค้ารายใหม่ (เพิ่มข้อมูลลูกค้า)';
    w['สร้างโดย'] = actor.user + (actor.name ? ' (' + actor.name + ')' : '');
  }
  // แถวเดิม + ส่งรายการช่องที่แก้มา → เขียนเฉพาะช่องที่แก้ + ช่องที่ทะเบียนยังว่าง (2026-12-19)
  if (!added && only) {
    var curR = sh.getRange(target, 1, 1, lastCol).getDisplayValues()[0];
    Object.keys(w).forEach(function (k) { var j = header.indexOf(k); if (only.indexOf(k) === -1 && j !== -1 && String(curR[j] || '').trim()) delete w[k]; });
  }
  w['บันทึกเมื่อ'] = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
  // Wallet@post เบอร์ที่ 2 (2026-12-08): ทะเบียนยังไม่มีหัวคอลัมน์ → เพิ่มท้ายชีต
  var add = ['เบอร์ Wallet@post 2', 'ชื่อเจ้าของ Wallet@post 2'].filter(function (h) { return w[h] && header.indexOf(h) === -1; });
  if (add.length) {
    if (sh.getMaxColumns() < lastCol + add.length) sh.insertColumnsAfter(sh.getMaxColumns(), lastCol + add.length - sh.getMaxColumns());
    sh.getRange(1, lastCol + 1, 1, add.length).setValues([add]).setFontWeight('bold');
    header = header.concat(add); lastCol = header.length;
  }
  var n = 0;
  header.forEach(function (h, j) {
    if (!w.hasOwnProperty(h)) return;
    sh.getRange(target, j + 1).setNumberFormat('@').setValue(w[h]); n++;
  });
  return { row: target, added: added, written: n };
}
// คอลัมน์ "ไฟล์สัญญาจากระบบ" ในชีตรายชื่อ (สร้างท้ายชีตถ้ายังไม่มี) → เลขคอลัมน์ (1-based)
function contractLinkCol_(sh) {
  var lastCol = sh.getLastColumn(), header = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
  var j = header.indexOf(CONTRACT_LINK_COL); if (j >= 0) return j + 1;
  if (sh.getMaxColumns() < lastCol + 1) sh.insertColumnsAfter(sh.getMaxColumns(), 1);
  sh.getRange(1, lastCol + 1).setValue(CONTRACT_LINK_COL);
  return lastCol + 1;
}
/**
 * (Run ครั้งเดียวในหน้า Apps Script) ย้ายลิงก์ไฟล์สัญญาที่เคยถูกเขียนลงคอลัมน์ R "ไฟล์แนบ" ของชีตรายชื่อ
 * ไปคอลัมน์ "ไฟล์สัญญาจากระบบ" — จับเฉพาะไฟล์ที่ตรงกับ "ไฟล์สัญญา PDF" ในทะเบียนปี 2570; ไฟล์แนบอื่นใน R คงไว้
 * Log แสดงเฉพาะยอดนับ (ผู้ใช้ขอ 2026-11-23)
 */
function moveContractLinksFromAttachCol() {
  // อ่านชีตรายชื่อครั้งเดียว + เรียก Sheets API เฉพาะแถวที่คอลัมน์ R มีข้อมูล + เขียนคอลัมน์ลิงก์ครั้งเดียว (รุ่นแรกช้าเพราะอ่านทั้งชีตทุกแถว)
  // ความคืบหน้า (ผู้ใช้ขอ 2026-11-23): แสดงใน Execution log ทีละขั้น + % + เวลาที่คาดว่าเหลือ (ไม่แสดงชื่อ/เลขบัตรลูกค้า)
  // ใกล้หมดเวลา 6 นาทีของ Apps Script → บันทึกผลที่ทำแล้ว จำตำแหน่งไว้ แล้วหยุด — กด Run อีกครั้งเพื่อทำต่อ
  var t0 = Date.now(), LIMIT_MS = 4.5 * 60 * 1000, PROP = 'MOVE_CONTRACT_LINKS_RESUME';
  var props = PropertiesService.getScriptProperties();
  var sec = function () { return Math.round((Date.now() - t0) / 1000); };
  var log = function (msg) { console.log('[' + sec() + ' วิ] ' + msg); };
  var resume = JSON.parse(props.getProperty(PROP) || 'null');
  log(resume ? '▶ ทำต่อจากครั้งก่อน (เริ่มที่แถวทะเบียน ' + resume.next + ')' : '▶ เริ่มย้ายลิงก์สัญญาจากคอลัมน์ R → "' + CONTRACT_LINK_COL + '"');
  log('ขั้น 1/4: อ่านชีตรายชื่อ...');
  var listSh = renewalSheet_(); if (!listSh) { log('✖ ไม่พบชีตรายชื่อ'); return; }
  log('ขั้น 2/4: อ่านทะเบียนสัญญา...');
  var reg = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID).getSheetByName(CONTRACT_REGISTER_SHEET);
  if (!reg || reg.getLastRow() < 2) { log('✖ ไม่พบทะเบียน'); return; }
  var rd = reg.getDataRange().getDisplayValues(), h = rd[0], iu = h.indexOf('ไฟล์สัญญา PDF');
  var iT = h.indexOf('หมายเลขสมาชิก THP-'), iN = h.indexOf('ชื่อลูกค้า'), iZ = h.indexOf('รหัสที่ทำการ');
  var idOf = function (u) { var m = /\/d\/([\w-]{10,})|[?&]id=([\w-]{10,})/.exec(u); return m ? (m[1] || m[2]) : ''; };
  var total = 0; for (var k = 1; k < rd.length; k++) if (idOf(String(rd[k][iu] || '').trim())) total++;
  log('   ทะเบียน ' + (rd.length - 1) + ' แถว · มีลิงก์ไฟล์สัญญา ' + total + ' แถว');
  var lcol = contractLinkCol_(listSh);
  var data = listSh.getRange(1, 1, listSh.getLastRow(), Math.max(listSh.getLastColumn(), lcol)).getDisplayValues();
  var c = renewalCols_(data[0]), rIdx = colIndex_('R') - 1;
  log('   ชีตรายชื่อ ' + (data.length - 1) + ' แถว · คอลัมน์ลิงก์สัญญา = คอลัมน์ที่ ' + lcol);
  var links = data.slice(1).map(function (r) { return [r[lcol - 1]]; }), changed = false;
  var st = (resume && resume.st) || { registryWithPdf: 0, noListRow: 0, moved: 0, linkSet: 0, linkSame: 0, rewriteErr: 0, apiChecked: 0 };
  var start = (resume && resume.next) || 1, done = st.registryWithPdf, doneAtStart = done, tLoop = Date.now(), lastLog = 0;
  log('ขั้น 3/4: ตรวจ/ย้ายลิงก์ทีละแถว (แถวที่คอลัมน์ R มีข้อมูลจะเปิดอ่านชิปไฟล์ ใช้เวลาแถวละประมาณ 1 วินาที)');
  var stopAt = 0;
  for (var i = start; i < rd.length; i++) {
    if (Date.now() - t0 > LIMIT_MS) { stopAt = i; break; }
    var url = String(rd[i][iu] || '').trim(), id = idOf(url);
    if (!id) continue;
    st.registryWithPdf++; done++;
    var idx = renewalFindRow_(data, c, String(rd[i][iT] || '').replace(/\D/g, ''), String(rd[i][iN] || '').trim(), String(rd[i][iZ] || '').trim());
    if (idx < 1) { st.noListRow++; }
    else {
      var row = idx + 1, skip = false;
      if (String(data[idx][rIdx] || '').trim()) { // R มีข้อมูล → ตรวจว่ามีลิงก์สัญญานี้ไหม
        st.apiChecked++;
        var files = customerListAttachments_(listSh, row);
        if (files.some(function (f) { return f.id === id; })) {
          var keep = files.filter(function (f) { return f.id !== id; }).map(function (f) { return f.url; }), err = '';
          if (keep.length) err = customerListWriteChips_(listSh, row, keep.map(function () { return '@'; }).join(String.fromCharCode(10)), keep.map(function (u, q) { return { startIndex: q * 2, chip: { richLinkProperties: { uri: u } } }; }));
          else listSh.getRange(row, rIdx + 1).clearContent();
          if (err) { st.rewriteErr++; skip = true; log('   ⚠ แถว ' + row + ' ในชีตรายชื่อ: เขียนคอลัมน์ R ไม่ได้ (ข้ามแถวนี้)'); }
          else { st.moved++; log('   ✔ แถว ' + row + ': ย้ายลิงก์สัญญาออกจากคอลัมน์ R แล้ว (ไฟล์แนบอื่นคงไว้ ' + keep.length + ' ไฟล์)'); }
        }
      }
      if (!skip) {
        if (String(links[idx - 1][0] || '').trim() === url) st.linkSame++;
        else { links[idx - 1][0] = url; changed = true; st.linkSet++; }
      }
    }
    if (done === total || Date.now() - lastLog > 10000 || done % 50 === 0) {
      lastLog = Date.now();
      var rate = (Date.now() - tLoop) / Math.max(1, done - doneAtStart), left = Math.round(rate * (total - done) / 1000);
      log('   ความคืบหน้า ' + done + '/' + total + ' (' + Math.round(done * 100 / Math.max(1, total)) + '%) · ย้ายออกจาก R ' + st.moved +
        ' · ใส่ลิงก์ใหม่ ' + st.linkSet + ' · ไม่พบในชีตรายชื่อ ' + st.noListRow + (done < total ? ' · คาดว่าเหลือ ~' + left + ' วิ' : ''));
    }
  }
  log('ขั้น 4/4: บันทึกคอลัมน์ "' + CONTRACT_LINK_COL + '"' + (changed ? ' (' + st.linkSet + ' แถว)...' : ' — ไม่มีอะไรเปลี่ยน'));
  if (changed) listSh.getRange(2, lcol, links.length, 1).setValues(links);
  SpreadsheetApp.flush();
  if (stopAt) {
    props.setProperty(PROP, JSON.stringify({ next: stopAt, st: st }));
    log('⏸ หยุดชั่วคราวก่อนหมดเวลา — ทำแล้ว ' + done + '/' + total + ' (' + Math.round(done * 100 / Math.max(1, total)) + '%) บันทึกผลส่วนที่ทำแล้วเรียบร้อย');
    log('👉 กด Run ฟังก์ชันนี้อีกครั้งเพื่อทำต่อ');
    return;
  }
  props.deleteProperty(PROP);
  log('✅ เสร็จสิ้น — มีลิงก์สัญญาในทะเบียน ' + st.registryWithPdf + ' · ย้ายออกจากคอลัมน์ R ' + st.moved + ' · ใส่ลิงก์ในคอลัมน์ใหม่ ' + st.linkSet +
    ' · มีอยู่แล้ว ' + st.linkSame + ' · ไม่พบในชีตรายชื่อ ' + st.noListRow + ' · เขียน R ไม่ได้ ' + st.rewriteErr + ' · ใช้เวลารอบนี้ ' + sec() + ' วิ');
}
// ค้นในชีตรายชื่อด้วยเลขบัตร (U) / THP (G) → [{ listRow, v }] (คีย์เดียวกับทะเบียน)
function customerListFind_(listSh, q, data) {
  var key = String(q || '').replace(/\D/g, ''), out = [];
  if (key.length !== 13 && key.length !== 8) return out;
  if (!data) { var last = listSh.getLastRow(); if (last < 2) return out; data = listSh.getRange(1, 1, last, Math.max(listSh.getLastColumn(), colIndex_(CUSTOMER_LIST_LAST_COL))).getDisplayValues(); }
  if (data.length < 2) return out;
  var kc = colIndex_(key.length === 13 ? 'U' : 'G') - 1, lc = data[0].map(function (h) { return String(h).trim(); }).indexOf(CONTRACT_LINK_COL);
  var map = [['C', 'รหัสที่ทำการ'], ['D', 'ที่ทำการรับฝาก'], ['F', 'ชื่อลูกค้า'], ['G', 'หมายเลขสมาชิก THP-']].concat(CUSTOMER_LIST_MAP);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][kc] || '').replace(/\D/g, '') !== key) continue;
    if (isCancelledSvc_(data[i][colIndex_('H') - 1])) continue; // ไม่แสดงแถวที่ยกเลิกสัญญา
    var v = {}; map.forEach(function (m) { v[m[1]] = String(data[i][colIndex_(m[0]) - 1] || '').trim(); });
    if (!v['ชื่อลูกค้า']) continue;
    v['ไฟล์สัญญา PDF'] = lc >= 0 ? String(data[i][lc] || '').trim() : ''; // คอลัมน์ ไฟล์สัญญาจากระบบ
    out.push({ listRow: i + 1, v: v });
  }
  return out;
}
// แถวลูกค้าในชีตรายชื่อ (THP หรือ ชื่อ+รหัสที่ทำการ) / ในแบบฟอร์ม (Post family หรือ ชื่อ)
function customerListRow_(listSh, v) { return customerListMatch_(listSh, v).row; }
// หาแถวลูกค้าในชีตรายชื่อแบบไล่ลำดับ (ผู้ใช้ขอ 2026-12-04 — ไฟล์แนบ "หาย" เพราะหมายเลข Post Family ในชีตไม่ตรง/ว่าง):
// 1) วิธีเดิม (Post Family 8 หลัก หรือ ชื่อตรง+รหัสที่ทำการ) → by 'main'
// 2) เลขบัตรประชาชน 13 หลัก + รหัสที่ทำการตรง → by 'idcard'
// 3) ชื่อ (ตัดคำนำหน้า/เว้นวรรค) + รหัสที่ทำการตรง → by 'name'
// เจอหลายแถว → เลือกแถวที่ยังไม่ยกเลิกบริการ · คืน { row, by }
// ชื่อลูกค้าสำหรับเทียบ: ตัดคำนำหน้าบุคคล + ช่องว่าง · นิติบุคคลเขียนเต็ม/ย่อถือว่าเหมือนกัน (ผู้ใช้ขอ 2026-12-18)
// "ห้างหุ้นส่วนจำกัด X" = "หจก. X" · "บริษัท X จำกัด" = "บจก. X" · "บริษัท X จำกัด (มหาชน)" = "บมจ. X"
function customerNameKey_(s) {
  s = String(s || '').trim().replace(/^(นางสาว|น\.ส\.|นาย|นาง|คุณ)\s*/, '').replace(/\s+/g, '');
  if (/^(บริษัท|บมจ\.?)(.+?)จำกัด\(มหาชน\)$/.test(s) || /^บมจ\.?/.test(s)) return 'บมจ:' + s.replace(/^(บริษัท|บมจ\.?)/, '').replace(/จำกัด\(มหาชน\)$/, '');
  if (/^(ห้างหุ้นส่วนจำกัด|หจก\.?)/.test(s)) return 'หจก:' + s.replace(/^(ห้างหุ้นส่วนจำกัด|หจก\.?)/, '');
  if (/^(บริษัท.+จำกัด|บจก\.?.+)$/.test(s)) return 'บจก:' + s.replace(/^(บริษัท|บจก\.?)/, '').replace(/จำกัด$/, '');
  return s;
}
function customerListMatch_(listSh, v, data) {
  data = data || listSh.getDataRange().getDisplayValues(); // ส่ง data มาได้ → ไม่ต้องอ่านทั้งชีตซ้ำ (ค้นหาช้า 2026-12-08)
  var c = renewalCols_(data[0]);
  var idx = renewalFindRow_(data, c, String(v['หมายเลขสมาชิก THP-'] || '').replace(/\D/g, ''), v['ชื่อลูกค้า'], v['รหัสที่ทำการ']);
  var z0 = String(v['รหัสที่ทำการ'] || '').trim(), other = null;
  // ลูกค้าหลายที่ทำการ (ผู้ใช้ขอ 2026-12-09): Post Family ตรงแต่เป็นแถวของที่ทำการอื่น → ไม่ใช้แถวนั้นแทน (เดิมการ์ด 34000 ชี้แถวของ 34190)
  // คืน other = แถวของที่ทำการอื่น ให้หน้าเว็บแจ้ง "ยังไม่มีแถวของที่ทำการนี้" · ไม่ระบุรหัสที่ทำการ = ใช้แถวที่พบตามเดิม
  if (idx > 0 && z0 && c.zip >= 0 && String(data[idx][c.zip] || '').trim() !== z0) { other = { row: idx + 1, zip: String(data[idx][c.zip] || '').trim(), office: c.office >= 0 ? String(data[idx][c.office] || '').trim() : '' }; idx = -1; }
  if (idx > 0) return { row: idx + 1, by: 'main' };
  if (!z0 || c.zip < 0) return { row: -1, by: '', other: other };
  var pick = function (test) {
    var hit = -1, best = -1;
    for (var i = 1; i < data.length; i++) {
      var r = data[i]; if (String(r[c.zip] || '').trim() !== z0 || !test(r)) continue;
      var sc = isCancelledSvc_(r[c.svc]) ? 0 : 1; if (sc > best) { best = sc; hit = i; }
    }
    return hit;
  };
  var idc = String(v['เลขบัตรประชาชน'] || '').replace(/\D/g, '');
  if (idc.length === 13 && c.idcard >= 0) { var j = pick(function (r) { return String(r[c.idcard] || '').replace(/\D/g, '') === idc; }); if (j > 0) return { row: j + 1, by: 'idcard' }; }
  var norm = customerNameKey_, n0 = norm(v['ชื่อลูกค้า']);
  if (n0.length >= 3 && c.name >= 0) { var k = pick(function (r) { return norm(r[c.name]) === n0; }); if (k > 0) return { row: k + 1, by: 'name' }; }
  return { row: -1, by: '', other: other };
}
function customerFormRow_(formSh, v) {
  var last = formSh.getLastRow(); if (last < 2) return -1;
  var vals = formSh.getRange(2, 4, last - 1, 10).getDisplayValues(); // D..M (M = รหัสที่ทำการ)
  var thp = String(v['หมายเลขสมาชิก THP-'] || '').replace(/\D/g, ''), name = v['ชื่อลูกค้า'], z0 = String(v['รหัสที่ทำการ'] || '').trim();
  for (var i = vals.length - 1; i >= 0; i--) {
    var t = String(vals[i][4] || '').replace(/\D/g, '');
    // ลูกค้าหลายที่ทำการ (2026-12-09): แถวแบบฟอร์มที่ระบุรหัสที่ทำการอื่น = ไม่ใช่แถวของการ์ดนี้ (แถวไม่มีรหัส = ใช้ได้ตามเดิม)
    var fz = String(vals[i][9] || '').trim();
    if (z0 && fz && fz !== z0) continue;
    if ((thp.length === 8 && t === thp) || (String(vals[i][0] || '').trim() === name && name)) return i + 2;
  }
  return -1;
}
// ไฟล์สัญญาจากทะเบียน (ลิงก์ Drive) → { name, url, id, size, created, updated } หรือ null — แสดงในกล่องไฟล์แนบ (ผู้ใช้ขอ 2026-11-23)
function customerDriveFileMeta_(url) {
  url = String(url || '').trim();
  var m = /\/d\/([\w-]{10,})|[?&]id=([\w-]{10,})/.exec(url), id = m ? (m[1] || m[2]) : '';
  if (!id) return null;
  var o = { name: 'ไฟล์สัญญา PDF', url: url, id: id, size: -1, created: '', updated: '' };
  try {
    var f = DriveApp.getFileById(id), fmt = function (d) { return d ? Utilities.formatDate(d, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') : ''; };
    o.name = f.getName(); o.size = f.getSize(); o.created = fmt(f.getDateCreated()); o.updated = fmt(f.getLastUpdated());
    try { var ow = f.getOwner(); o.owner = ow ? String(ow.getEmail() || '') : ''; } catch (eO) { } // เจ้าของไฟล์ (2026-11-30)
  } catch (e) { }
  return o;
}
// ไฟล์แนบในคอลัมน์ R (ชิปไฟล์/ลิงก์ Drive หลายไฟล์ในช่องเดียว) → [{ name, url, id }]
function customerListAttachments_(listSh, row) {
  var out = [], seen = {};
  if (!listSh || !(row > 1)) return out;
  var add = function (url, name, chipText) {
    if (!url) return;
    var m = /\/d\/([\w-]{10,})|[?&]id=([\w-]{10,})/.exec(url), id = m ? (m[1] || m[2]) : '';
    var key = id || url; if (seen[key]) return; seen[key] = true;
    name = String(name || '').replace(/\s+/g, ' ').trim();
    var size = -1, created = '', updated = '', folder = '', owner = '', split = null;
    if (id) { // ขนาด + วันเวลาไฟล์ (ผู้ใช้ขอ 2026-11-23)
      try {
        var f = DriveApp.getFileById(id), fmt = function (d) { return d ? Utilities.formatDate(d, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') : ''; };
        if (!name || name.length < 3) name = f.getName();
        size = f.getSize(); created = fmt(f.getDateCreated()); updated = fmt(f.getLastUpdated());
        // โฟลเดอร์ที่เก็บไฟล์ (เช่น "ปี 2570") — ผู้ใช้ขอ 2026-11-30
        try { var pit = f.getParents(); if (pit.hasNext()) folder = String(pit.next().getName() || ''); } catch (eP) { }
        // เจ้าของไฟล์ใน Drive (อีเมล) — ผู้ใช้ขอ 2026-11-30 (ไฟล์ของคนอื่นอาจย้าย/ลบไม่ได้)
        try { var ow = f.getOwner(); owner = ow ? String(ow.getEmail() || '') : ''; } catch (eO) { }
        // ไฟล์ที่ตัดจากไฟล์รวมหลายราย (2026-12-03): { src, n, p } จากคำอธิบายไฟล์
        try { var mS = /\[SPLIT\](\{[^\n]*\})/.exec(String(f.getDescription() || '')); if (mS) split = JSON.parse(mS[1]); } catch (eS) { }
      } catch (e) { }
    }
    if ((!name || name.length < 3) && chipText) name = chipText;
    out.push({ name: name || 'ไฟล์แนบ', url: url, id: id, size: size, created: created, updated: updated, folder: folder, owner: owner, split: split });
  };
  // 1) ชิปไฟล์ (smart chip) อ่านได้ผ่าน Sheets API เท่านั้น: values.chipRuns[].chip.richLinkProperties.uri
  var errs = [], val = customerListCell_(listSh, row, errs);
  if (val) {
    var fv = String(val.formattedValue || ''), runs = val.chipRuns || [];
    runs.forEach(function (r, i) {
      var p = r.chip && r.chip.richLinkProperties; if (!p || !p.uri) return;
      var end = i + 1 < runs.length ? runs[i + 1].startIndex : fv.length;
      var txt = fv.substring(r.startIndex || 0, end).replace(/\s+/g, ' ').trim(); // ชื่อที่แสดงบนชิป (ใช้เมื่อเปิดไฟล์ใน Drive ไม่ได้)
      add(p.uri, '', txt.length >= 3 ? txt : '');
    });
    (val.textFormatRuns || []).forEach(function (r) { var l = r.format && r.format.link; if (l && l.uri) add(l.uri, ''); });
    if (val.hyperlink) add(val.hyperlink, '');
  }
  // 2) ลิงก์ข้อความธรรมดา (สำรอง)
  if (!out.length) {
    try {
      var rich = listSh.getRange(row, colIndex_('R')).getRichTextValue();
      if (rich) rich.getRuns().forEach(function (run) { add(run.getLinkUrl(), run.getText()); });
    } catch (eRt) { }
  }
  if (!out.length && errs.length) out.err = errs.join(' | ');
  return out;
}
// อ่านช่อง R ของแถวผ่าน Sheets API (บริการเสริมก่อน แล้วสำรอง UrlFetch) — คืน CellData หรือ null (สาเหตุใส่ใน errs)
function customerListCell_(listSh, row, errs) {
  var range = "'" + listSh.getName().replace(/'/g, "''") + "'!R" + row, ssId = listSh.getParent().getId();
  var FIELDS = 'sheets.data.rowData.values(chipRuns,hyperlink,textFormatRuns,formattedValue,userEnteredValue)', data = null;
  try {
    if (typeof Sheets !== 'undefined') data = Sheets.Spreadsheets.get(ssId, { ranges: [range], includeGridData: true, fields: FIELDS });
  } catch (eAdv) { errs.push('Sheets: ' + String(eAdv && eAdv.message || eAdv).slice(0, 160)); }
  if (!data) {
    try {
      var resp = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + ssId + '?includeGridData=true&ranges=' + encodeURIComponent(range) + '&fields=' + encodeURIComponent(FIELDS),
        { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) data = JSON.parse(resp.getContentText());
      else errs.push('HTTP ' + resp.getResponseCode() + ': ' + resp.getContentText().replace(/\s+/g, ' ').slice(0, 160));
    } catch (eApi) { errs.push('Fetch: ' + String(eApi && eApi.message || eApi).slice(0, 160)); }
  }
  if (!data) return null;
  var rd = ((((data.sheets || [])[0] || {}).data || [])[0] || {}).rowData || [];
  return (((rd[0] || {}).values) || [])[0] || {};
}
// เขียนช่อง R เป็นชิปไฟล์ (ข้อความ "@" = ตำแหน่งชิป) ผ่าน batchUpdate — คืน '' เมื่อสำเร็จ หรือข้อความ error
function customerListWriteChips_(listSh, row, text, chipRuns) {
  var ssId = listSh.getParent().getId();
  var req = { requests: [{ updateCells: {
    range: { sheetId: listSh.getSheetId(), startRowIndex: row - 1, endRowIndex: row, startColumnIndex: colIndex_('R') - 1, endColumnIndex: colIndex_('R') },
    // ล้าง textFormatRuns เดิมด้วย (2026-12-08): รูปแบบลิงก์/ข้อความเดิมของช่องค้างอยู่แล้วขัดกับชิปใหม่ → "chip run start index must be a placeholder character"
    rows: [{ values: [{ userEnteredValue: { stringValue: text }, chipRuns: chipRuns, textFormatRuns: [] }] }], fields: 'userEnteredValue,chipRuns,textFormatRuns' } }] };
  var err = '';
  try { if (typeof Sheets !== 'undefined') { Sheets.Spreadsheets.batchUpdate(req, ssId); return ''; } } catch (e) { err = String(e && e.message || e).slice(0, 200); }
  var resp = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + ssId + ':batchUpdate', { method: 'post', contentType: 'application/json',
    payload: JSON.stringify(req), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (resp.getResponseCode() === 200) return '';
  return (err ? err + ' | ' : '') + 'HTTP ' + resp.getResponseCode() + ': ' + resp.getContentText().replace(/\s+/g, ' ').slice(0, 200);
}
// เขียนรายการไฟล์ลงคอลัมน์ R แบบทนทาน (2026-12-08 — ผู้ใช้เจอ "Error fetching chip data" + "placeholder character" ไฟล์ขึ้น Drive แต่ไม่ลงชีต)
// 1) ชิปไฟล์ทุกไฟล์ → 2) ไฟล์ใหม่ดึงข้อมูลชิปไม่ทัน: รอ 3 วินาทีแล้วลองใหม่ → 3) สำรอง: ข้อความชื่อไฟล์ทีละบรรทัดพร้อมลิงก์ (rich text)
// customerListAttachments_ อ่านลิงก์แบบ rich text ได้อยู่แล้ว ระบบจึงแสดง/ลบ/แทนไฟล์ได้ตามปกติ · คืน '' = สำเร็จ, ไม่งั้นข้อความ error
function customerListHasTextLinks_(val) {
  return !!(val && (val.hyperlink || (val.textFormatRuns || []).some(function (r) { return r.format && r.format.link && r.format.link.uri; })));
}
function customerListWriteFiles_(listSh, row, uris) {
  uris = (uris || []).filter(Boolean);
  if (!uris.length) { listSh.getRange(row, colIndex_('R')).clearContent(); return ''; }
  var chips = function () { return customerListWriteChips_(listSh, row, uris.map(function () { return '@'; }).join('\n'), uris.map(function (u, i) { return { startIndex: i * 2, chip: { richLinkProperties: { uri: u } } }; })); };
  var e1 = chips(); if (!e1) return '';
  if (/fetching chip/i.test(e1)) { Utilities.sleep(3000); var e2 = chips(); if (!e2) return ''; e1 = e2; }
  try {
    var names = uris.map(function (u) {
      var m = /\/d\/([\w-]{10,})|[?&]id=([\w-]{10,})/.exec(u), id = m ? (m[1] || m[2]) : '';
      try { if (id) return String(DriveApp.getFileById(id).getName() || '').replace(/\s+/g, ' ').trim() || 'ไฟล์แนบ'; } catch (eN) { }
      return 'ไฟล์แนบ';
    });
    var txt = names.join('\n'), b = SpreadsheetApp.newRichTextValue().setText(txt), pos = 0;
    names.forEach(function (n, i) { b.setLinkUrl(pos, pos + n.length, uris[i]); pos += n.length + 1; });
    listSh.getRange(row, colIndex_('R')).setRichTextValue(b.build());
    SpreadsheetApp.flush();
    return '';
  } catch (eR) { return e1 + ' | ลิงก์สำรอง: ' + String(eR && eR.message || eR).slice(0, 160); }
}
var CUSTOMER_ATTACH_FOLDER_NAME = 'ไฟล์แนบรายชื่อลูกค้า (จากระบบ)'; // เดิม (ไม่ใช้แล้ว)
var CUSTOMER_ATTACH_BASE_ID = '1XoEJSWWdFP0GT-nWrpuL2ZOPA7PUWMxj'; // โฟลเดอร์ "สัญญาขนส่ง"
// ปี พ.ศ. ของลูกค้า: วันที่เริ่มต้น (ชีตรายชื่อ) → วันที่เริ่มต้นที่ส่งมา → วันที่สิ้นสุด → ปีปัจจุบัน
function customerAttachYear_(listSh, row, v) {
  var toBE = function (x) {
    if (x instanceof Date && !isNaN(x)) return x.getFullYear() + 543;
    var m = /(\d{4})/.exec(String(x || '')); if (!m) return 0;
    var y = Number(m[1]); return y > 2400 ? y : (y > 1900 ? y + 543 : 0);
  };
  try {
    var head = listSh.getRange(1, 1, 1, listSh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
    var cols = ['วันที่เริ่มต้น', 'วันที่สิ้นสุด'];
    for (var k = 0; k < cols.length; k++) {
      var c = head.indexOf(cols[k]);
      if (c >= 0) { var y = toBE(listSh.getRange(row, c + 1).getValue()); if (y) return y; }
      var y2 = toBE(v[cols[k]]); if (y2) return y2;
    }
  } catch (e) { }
  return new Date().getFullYear() + 543;
}
var CUSTOMER_ATTACH_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
// เพิ่มไฟล์แนบ (ผู้ใช้ขอ 2026-11-21): อัปโหลดไป Drive แล้วต่อท้ายชิปไฟล์ในคอลัมน์ R ของแถวลูกค้า — admin เท่านั้น
// payload = { listRow, v (ข้อมูลลูกค้าที่ค้นได้ ใช้ยืนยันแถว), fileName, mime, data (base64) }
function uploadCustomerAttachment_(payload, actor) {
  var lock = { releaseLock: function () { } }; // custLock_ (2026-12-09)
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var listSh = renewalSheet_(); if (!listSh) return { status: 'error', message: 'ไม่พบชีตรายชื่อ' };
    var row = Number(payload.listRow);
    if (!(row > 1) || customerListRow_(listSh, payload.v || {}) !== row) return { status: 'error', message: 'แถวลูกค้าในชีตไม่ตรงกับข้อมูลที่ค้นได้ — กรุณาค้นหาใหม่' };
    var mime = String(payload.mime || '');
    if (CUSTOMER_ATTACH_MIME.indexOf(mime) === -1) return { status: 'error', message: 'รองรับเฉพาะ PDF, รูปภาพ (JPG/PNG/WEBP), Word, Excel' };
    var bytes = Utilities.base64Decode(String(payload.data || ''));
    if (!bytes.length || bytes.length > 25 * 1024 * 1024) return { status: 'error', message: 'ไฟล์ว่างหรือใหญ่เกิน 25 MB' }; // ผู้ใช้ขอ 2026-12-03 (เดิม 10 MB)
    var fileName = String(payload.fileName || 'ไฟล์แนบ').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) || 'ไฟล์แนบ';
    // ตั้งชื่อไฟล์ใหม่: รหัสไปรษณีย์_Package_ชื่อนามสกุล_วันเดือนปี.นามสกุลไฟล์เดิม (ผู้ใช้ขอ 2026-12-03)
    // Package = คอลัมน์ H, วันเดือนปี = วันที่เริ่ม (M) ถึง วันที่สิ้นสุดสัญญา (O) รูปแบบ dd-mm-yyyy พ.ศ.
    // เช่น 01-12-2569 ถึง 30-11-2570 · ไม่มีทั้งสองวัน → ใช้วันที่อัปโหลด
    try {
      var cleanPart = function (s) { return String(s || '').replace(/[\\/:*?"<>|_\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim(); };
      var vv = payload.v || {};
      var ext = (/\.([A-Za-z0-9]{1,5})$/.exec(fileName) || [])[1] || '';
      var pkg = cleanPart(listSh.getRange(row, colIndex_('H')).getDisplayValue()).slice(0, 40);
      var thD = function (col) {
        var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(listSh.getRange(row, colIndex_(col)).getDisplayValue() || '').trim());
        if (!m) return '';
        var y = +m[3]; if (y < 2400) y += 543;
        return ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-' + y;
      };
      // วันที่จากฟอร์มหน้าเว็บก่อน (ผู้ใช้แจ้ง 2026-12-04: ชื่อไฟล์ใช้วันที่ 2569 ในชีต ไม่ตรงกับที่ระบุในฟอร์ม) — รับ d/m/yyyy หรือ yyyy-mm-dd
      var thP = function (s) {
        s = String(s || '').trim(); var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s), y;
        if (m) { y = +m[3]; if (y < 2400) y += 543; return ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-' + y; }
        m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) { y = +m[1]; if (y < 2400) y += 543; return m[3] + '-' + m[2] + '-' + y; }
        return '';
      };
      var pd = payload.dates || {}, dS = thP(pd.s) || thD('M'), dE = thP(pd.e) || thD('O'), dStr = dS && dE ? dS + ' ถึง ' + dE : (dS || dE);
      if (!dStr) { var nd = new Date(); dStr = Utilities.formatDate(nd, 'Asia/Bangkok', 'dd-MM-') + (Number(Utilities.formatDate(nd, 'Asia/Bangkok', 'yyyy')) + 543); }
      var parts = [cleanPart(vv['รหัสที่ทำการ']).replace(/\D/g, ''), pkg, cleanPart(vv['ชื่อลูกค้า']).slice(0, 80), dStr].filter(function (x) { return x; });
      if (parts.length >= 2) fileName = parts.join('_') + (ext ? '.' + ext.toLowerCase() : '');
    } catch (eN) { /* ตั้งชื่อไม่ได้ → ใช้ชื่อไฟล์เดิม */ }
    // รอล็อกก่อนสร้างไฟล์ (แก้ 2026-12-01): เดิมสร้างไฟล์ใน Drive ก่อนแล้วรอล็อก 20 วินาที — งานนำเข้ารายได้ของส่วนขยายถือล็อกนาน
    // → "หมดเวลาการล็อก" ไฟล์ค้างใน Drive แต่ไม่มีในชีต · ตอนนี้รอได้ถึง 90 วินาที และไม่สร้างไฟล์ถ้าได้ล็อกไม่ทัน
    // 2026-12-09: ใช้ล็อกเฉพาะชีตรายชื่อ (custLock_) แทน ScriptLock ของทั้งโปรเจกต์
    var lk = custLock_(90000);
    if (!lk) return { status: 'error', code: 'LOCK', message: 'ระบบกำลังบันทึกงานอื่นอยู่ (รอนานเกิน 90 วินาที) — ยังไม่ได้อัปโหลดไฟล์ กรุณากด "แนบอีกครั้ง"' };
    lock = { releaseLock: lk.release };
    // โฟลเดอร์เก็บไฟล์: โฟลเดอร์ "สัญญาขนส่ง" › "ปี <พ.ศ.>" ตามปีของลูกค้า (วันที่เริ่มต้นสัญญา) — ผู้ใช้ขอ 2026-11-23
    var base = DriveApp.getFolderById(CUSTOMER_ATTACH_BASE_ID);
    var py = Number(payload.year); // ปีที่ผู้ใช้เลือก (ค่าเริ่มต้นปีปัจจุบัน) — ผู้ใช้ขอ 2026-11-23
    var yName = 'ปี ' + (py >= 2500 && py <= 2700 ? py : customerAttachYear_(listSh, row, payload.v || {}));
    var fit = base.getFoldersByName(yName);
    var folder = fit.hasNext() ? fit.next() : base.createFolder(yName);
    // ไฟล์ที่ตัดจากไฟล์รวมหลายราย (ผู้ใช้ขอ 2026-12-03): จดต้นฉบับ+หน้าไว้ในคำอธิบายไฟล์ ใช้แสดงป้าย/แก้การแบ่งหน้าภายหลัง
    var sp = splitPayload_(payload.split);
    // กันหน้าซ้ำ (ผู้ใช้ขอ 2026-12-04 — ใช้ user เดียวกันหลายเครื่องพร้อมกัน): หน้าที่จะแนบต้องยังไม่ถูกรายอื่นใช้ในบันทึกแบ่งไฟล์
    // ยกเว้นไฟล์ที่กำลังแทน (replaceId) และไฟล์เดิมที่หน้าต่างแก้การแบ่งหน้ารอบนี้รู้จักอยู่แล้ว (payload.split.ex)
    if (sp) {
      var dupMsg = splitOverlap_(sp, [String(payload.replaceId || '')].concat((payload.split && payload.split.ex) || []));
      if (dupMsg) return { status: 'error', code: 'DUP_PAGES', message: dupMsg };
    }
    var file = folder.createFile(Utilities.newBlob(bytes, mime, fileName))
      .setDescription('แนบจากระบบ THP Sales Team Reg.10 (เพิ่มข้อมูลลูกค้า) โดย ' + actor.user + (actor.name ? ' (' + actor.name + ')' : '') +
        (sp ? '\n[SPLIT]' + JSON.stringify({ src: sp.src, n: sp.n, p: sp.p }) : ''));
    var uri = file.getUrl();
    var errs = [], val = customerListCell_(listSh, row, errs);
    if (!val) return { status: 'error', message: 'อัปโหลดไฟล์แล้ว แต่อ่านช่องไฟล์แนบไม่ได้: ' + errs.join(' | '), url: uri };
    // วิธีที่ 1: คงข้อความ/ชิปเดิมทั้งหมด แล้วต่อท้ายชิปใหม่ขึ้นบรรทัดใหม่
    var text = String((val.userEnteredValue && val.userEnteredValue.stringValue) || '');
    var runs = (val.chipRuns || []).filter(function (r) { return r.chip; }).map(function (r) { return { startIndex: r.startIndex || 0, chip: r.chip }; });
    var t1 = text ? text + '\n@' : '@';
    // ช่องมีลิงก์แบบข้อความ (ไม่ใช่ชิป) → ข้ามวิธีที่ 1 (ต่อท้ายแบบนี้จะล้างลิงก์เดิม) ไปวิธีที่ 2 ที่รวมทุกไฟล์
    var werr = customerListHasTextLinks_(val) ? 'มีลิงก์ข้อความเดิม' : customerListWriteChips_(listSh, row, t1, runs.concat([{ startIndex: t1.length - 1, chip: { richLinkProperties: { uri: uri } } }]));
    if (werr) {
      // วิธีที่ 2: สร้างช่องใหม่จากลิงก์ไฟล์ทั้งหมด (ชิปละบรรทัด)
      // วิธีที่ 2: เขียนใหม่ทั้งช่อง (ชิป → รอแล้วลองใหม่ → สำรองเป็นลิงก์ข้อความ) — customerListWriteFiles_
      var uris = customerListAttachments_(listSh, row).map(function (f) { return f.url; }).filter(function (u) { return u !== uri; }).concat([uri]);
      var werr2 = customerListWriteFiles_(listSh, row, uris);
      if (werr2) return { status: 'error', message: 'อัปโหลดไฟล์แล้ว แต่เขียนลงชีตไม่ได้: ' + werr2 + ' (ครั้งแรก: ' + werr + ')', url: uri };
    }
    // แก้การแบ่งหน้า: ไฟล์ใหม่แทนไฟล์เดิม → เอาชิปไฟล์เดิมออก + ย้ายไฟล์เดิมไปถังขยะ (กู้คืนได้ 30 วัน)
    var rid = String(payload.replaceId || '').trim(), replaced = null;
    if (/^[\w-]{10,}$/.test(rid) && rid !== file.getId()) {
      replaced = { id: rid, removed: false, trashed: false, err: '' };
      SpreadsheetApp.flush();
      var cur = customerListAttachments_(listSh, row);
      if (cur.some(function (f) { return f.id === rid; })) {
        var keep = cur.filter(function (f) { return f.id !== rid; }).map(function (f) { return f.url; });
        var werr3 = customerListWriteFiles_(listSh, row, keep);
        if (werr3) replaced.err = 'เอาไฟล์เดิมออกจากชีตไม่ได้: ' + werr3; else replaced.removed = true;
      } else replaced.removed = true; // ไม่มีในชีตแล้ว
      if (replaced.removed) { try { DriveApp.getFileById(rid).setTrashed(true); replaced.trashed = true; } catch (eT) { replaced.err = 'ย้ายไฟล์เดิมไปถังขยะไม่ได้: ' + String(eT && eT.message || eT).slice(0, 160); } }
    }
    if (sp) {
      try {
        var lg = splitLogSheet_(true), vv2 = payload.v || {};
        lg.appendRow([new Date(), actor.user, sp.src, sp.n, row, String(vv2['ชื่อลูกค้า'] || ''), String(vv2['รหัสที่ทำการ'] || ''), String(vv2['หมายเลขสมาชิก THP-'] || '').replace(/\D/g, ''), "'" + sp.p, file.getId(), fileName, 'ใช้งาน']);
        if (replaced && replaced.removed) splitLogMark_(rid, 'แทนที่แล้ว');
      } catch (eLg) { }
      // ไฟล์ต้นฉบับที่อัปโหลดก่อนเก็บจำนวนหน้า: เติม pages=N จากหน้าเว็บ (ใช้นับหน้าที่เหลือ)
      var tp = Math.floor(Number(payload.split && payload.split.t) || 0);
      if (tp > 0 && tp < 5000) {
        try { var sf = DriveApp.getFileById(sp.src), sd = String(sf.getDescription() || ''); if (sd.indexOf('[SPLITSRC]') === 0 && !/pages=\d+/.test(sd)) sf.setDescription(sd + ' pages=' + tp + splitBlankTag_(payload.split.b)); } catch (eSd) { }
      }
    }
    SpreadsheetApp.flush();
    lock.releaseLock(); // เขียนชีตเสร็จแล้ว — ปล่อยล็อกก่อนอ่านรายการไฟล์ (เรียก Drive ทีละไฟล์ ช้า) ให้งานถัดไปเริ่มได้
    var files = customerListAttachments_(listSh, row);
    return { status: 'success', fileName: fileName, url: uri, id: file.getId(), folder: yName, replaced: replaced, files: files.slice(), filesErr: files.err || '' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'uploadCustomerAttachment_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// ลบไฟล์แนบ 1 ไฟล์: เอาชิปออกจากคอลัมน์ R แล้วย้ายไฟล์ไปถังขยะ Drive (กู้คืนได้ 30 วัน) — admin เท่านั้น (ผู้ใช้ขอ 2026-11-23)
function deleteCustomerAttachment_(payload, actor) {
  var lock = { releaseLock: function () { } }; // custLock_ (2026-12-09)
  try {
    // admin ลบได้ทุกไฟล์ · ผู้คีย์ข้อมูลลบได้เฉพาะไฟล์ที่ระบบแบ่งจากไฟล์ต้นฉบับ ([SPLIT]) — ผู้ใช้ขอ 2026-12-22 (ยกเลิกหน้าสัญญาจนหมดแล้วบันทึกไม่ได้)
    var isAdm = renewalIsAdmin_(actor);
    if (!isAdm && !custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var listSh = renewalSheet_(); if (!listSh) return { status: 'error', message: 'ไม่พบชีตรายชื่อ' };
    var row = Number(payload.listRow), id = String(payload.id || '').trim();
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่ทราบไฟล์ที่จะลบ' };
    if (!isAdm) {
      var isSplit = false;
      try { isSplit = /\[SPLIT\]\{/.test(String(DriveApp.getFileById(id).getDescription() || '')); } catch (eSp) { }
      if (!isSplit) return { status: 'error', message: 'ผู้คีย์ข้อมูลลบได้เฉพาะไฟล์ที่แบ่งจากไฟล์ต้นฉบับ — ไฟล์แนบอื่นให้ผู้ดูแลระบบ (admin) ลบ' };
    }
    if (!(row > 1) || customerListRow_(listSh, payload.v || {}) !== row) return { status: 'error', message: 'แถวลูกค้าในชีตไม่ตรงกับข้อมูลที่ค้นได้ — กรุณาค้นหาใหม่' };
    var lk = custLock_(60000); if (!lk) return { status: 'error', code: 'LOCK', message: CUST_LOCK_MSG }; lock = { releaseLock: lk.release };
    var files = customerListAttachments_(listSh, row);
    if (!files.some(function (f) { return f.id === id; })) return { status: 'error', message: 'ไม่พบไฟล์นี้ในคอลัมน์ "ไฟล์แนบ" (อาจถูกลบไปแล้ว) — กรุณาค้นหาใหม่' };
    var keep = files.filter(function (f) { return f.id !== id; }).map(function (f) { return f.url; });
    if (keep.length) {
      var werr = customerListWriteFiles_(listSh, row, keep);
      if (werr) return { status: 'error', message: 'เขียนช่องไฟล์แนบไม่ได้: ' + werr };
    } else listSh.getRange(row, colIndex_('R')).clearContent();
    var trashed = false, trashErr = '';
    try {
      var f = DriveApp.getFileById(id);
      f.setTrashed(true); trashed = true;
    } catch (eT) { trashErr = String(eT && eT.message || eT).slice(0, 160); }
    try { splitLogMark_(id, 'ลบแล้ว'); } catch (eLg) { }
    SpreadsheetApp.flush();
    var after = customerListAttachments_(listSh, row);
    return { status: 'success', trashed: trashed, trashErr: trashErr, files: after.slice(), filesErr: after.err || '' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'deleteCustomerAttachment_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// ย้ายไฟล์แนบไปโฟลเดอร์ สัญญาขนส่ง › ปี xxxx (ผู้ใช้ขอ 2026-11-30 — แนบผิดปี) — ลิงก์/ชิปในชีตไม่เปลี่ยน (รหัสไฟล์เดิม)
function moveCustomerAttachmentYear_(payload, actor) {
  var lock = { releaseLock: function () { } }; // custLock_ (2026-12-09)
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var listSh = renewalSheet_(); if (!listSh) return { status: 'error', message: 'ไม่พบชีตรายชื่อ' };
    var row = Number(payload.listRow), id = String(payload.id || '').trim(), py = Number(payload.year);
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่ทราบไฟล์ที่จะย้าย' };
    if (!(py >= 2500 && py <= 2700)) return { status: 'error', message: 'ปีไม่ถูกต้อง' };
    if (!(row > 1) || customerListRow_(listSh, payload.v || {}) !== row) return { status: 'error', message: 'แถวลูกค้าในชีตไม่ตรงกับข้อมูลที่ค้นได้ — กรุณาค้นหาใหม่' };
    var lk = custLock_(60000); if (!lk) return { status: 'error', code: 'LOCK', message: CUST_LOCK_MSG }; lock = { releaseLock: lk.release };
    if (!customerListAttachments_(listSh, row).some(function (f) { return f.id === id; })) return { status: 'error', message: 'ไม่พบไฟล์นี้ในคอลัมน์ "ไฟล์แนบ" — กรุณาค้นหาใหม่' };
    var base = DriveApp.getFolderById(CUSTOMER_ATTACH_BASE_ID), yName = 'ปี ' + py;
    var fit = base.getFoldersByName(yName), folder = null;
    while (fit.hasNext()) { var fo = fit.next(); if (!fo.isTrashed()) { folder = fo; break; } }
    if (!folder) folder = base.createFolder(yName);
    var file = DriveApp.getFileById(id);
    try { file.moveTo(folder); }
    catch (eM) { return { status: 'error', message: 'ย้ายไฟล์ไม่ได้ (ระบบอาจไม่มีสิทธิ์จัดการไฟล์นี้ใน Drive): ' + String(eM && eM.message || eM).slice(0, 160) }; }
    var after = customerListAttachments_(listSh, row);
    return { status: 'success', folder: yName, files: after.slice(), filesErr: after.err || '' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'moveCustomerAttachmentYear_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// เปลี่ยนชื่อไฟล์แนบ (ผู้ใช้ขอ 2026-12-04) — admin เท่านั้น เหมือนย้าย/ลบ · ชิปในชีตอ้างรหัสไฟล์ ไม่ต้องแก้ · คงนามสกุลเดิม
function renameCustomerAttachment_(payload, actor) {
  var lock = { releaseLock: function () { } }; // custLock_ (2026-12-09)
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var listSh = renewalSheet_(); if (!listSh) return { status: 'error', message: 'ไม่พบชีตรายชื่อ' };
    var row = Number(payload.listRow), id = String(payload.id || '').trim();
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่ทราบไฟล์ที่จะเปลี่ยนชื่อ' };
    var nm = String(payload.name || '').replace(/[\\\/:*?"<>|\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!nm) return { status: 'error', message: 'กรุณากรอกชื่อไฟล์' };
    if (nm.length > 180) return { status: 'error', message: 'ชื่อไฟล์ยาวเกินไป (ไม่เกิน 180 ตัวอักษร)' };
    if (!(row > 1) || customerListRow_(listSh, payload.v || {}) !== row) return { status: 'error', message: 'แถวลูกค้าในชีตไม่ตรงกับข้อมูลที่ค้นได้ — กรุณาค้นหาใหม่' };
    var lk = custLock_(60000); if (!lk) return { status: 'error', code: 'LOCK', message: CUST_LOCK_MSG }; lock = { releaseLock: lk.release };
    if (!customerListAttachments_(listSh, row).some(function (f) { return f.id === id; })) return { status: 'error', message: 'ไม่พบไฟล์นี้ในคอลัมน์ "ไฟล์แนบ" — กรุณาค้นหาใหม่' };
    var file = DriveApp.getFileById(id), old = file.getName();
    var ext = (/(\.[A-Za-z0-9]{1,5})$/.exec(old) || [])[1] || '';
    if (ext && nm.toLowerCase().slice(-ext.length) !== ext.toLowerCase()) nm += ext;
    try { file.setName(nm); }
    catch (eR) { return { status: 'error', message: 'เปลี่ยนชื่อไม่ได้ (ระบบอาจไม่มีสิทธิ์จัดการไฟล์นี้ใน Drive): ' + String(eR && eR.message || eR).slice(0, 160) }; }
    try { contractFileLogSheet_(true).appendRow(["'" + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), id, nm, 'เปลี่ยนชื่อไฟล์แนบ (เดิม ' + old + ')', String(actor.user), String(actor.name || '')]); } catch (eLog) { }
    SpreadsheetApp.flush();
    var after = customerListAttachments_(listSh, row);
    return { status: 'success', name: nm, old: old, files: after.slice(), filesErr: after.err || '' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'renameCustomerAttachment_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// ===== แนบไฟล์สัญญารวมหลายราย (ผู้ใช้ขอ 2026-12-03) =====
// PDF 1 ไฟล์มีสัญญาหลายลูกค้า → หน้าเว็บตัดเป็นไฟล์ละ 1 ลูกค้า (uploadCustomerAttachment + split)
// เก็บไฟล์ต้นฉบับไว้ใน สัญญาขนส่ง › ปี xxxx › ไฟล์ต้นฉบับ + จดหน้าที่แบ่งในชีต "บันทึกแบ่งไฟล์สัญญา" → กลับมาแก้การแบ่งหน้าได้
var SPLIT_LOG_SHEET = 'บันทึกแบ่งไฟล์สัญญา';
var SPLIT_SRC_FOLDER = 'ไฟล์ต้นฉบับ';
var SPLIT_LOG_HEAD = ['เวลา', 'ผู้ทำ', 'รหัสไฟล์ต้นฉบับ', 'ชื่อไฟล์ต้นฉบับ', 'แถวชีตรายชื่อ', 'ชื่อลูกค้า', 'รหัสที่ทำการ', 'หมายเลขสมาชิก THP-', 'หน้า', 'รหัสไฟล์', 'ชื่อไฟล์', 'สถานะ'];
function splitPayload_(s) {
  if (!s || !/^[\w-]{10,}$/.test(String(s.src || ''))) return null;
  var p = String(s.p || '').replace(/[–—]/g, '-').replace(/\s+/g, '');
  if (!/^[\d,\-]{1,300}$/.test(p)) return null;
  return { src: String(s.src), n: String(s.n || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 150), p: p };
}
// หน้าว่างของไฟล์ต้นฉบับ (เช่น "2-3,7") → " blank=2-3,7" ในคำอธิบายไฟล์ (นับเป็นหน้าที่จัดการแล้ว)
function splitBlankTag_(b) { b = String(b || '').replace(/\s+/g, ''); return /^[\d,\-]{1,300}$/.test(b) ? ' blank=' + b : ''; }
function splitRangeSet_(s, set) {
  String(s || '').replace(/[–—]/g, '-').split(',').forEach(function (t) {
    var mm = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(t); if (!mm) return;
    for (var i = +mm[1]; i <= (mm[2] ? +mm[2] : +mm[1]) && i - mm[1] < 2000; i++) set[i] = 1;
  });
  return set;
}
// หน้าซ้ำกับรายอื่นที่ยังใช้งานในไฟล์ต้นฉบับเดียวกัน → ข้อความแจ้ง ('' = ไม่ซ้ำ)
function splitOverlap_(sp, exIds) {
  var sh = splitLogSheet_(false); if (!sh || sh.getLastRow() < 2) return '';
  var ex = {}; (exIds || []).forEach(function (x) { x = String(x || ''); if (x) ex[x] = 1; });
  var mine = splitRangeSet_(sp.p, {}), vals = sh.getRange(2, 1, sh.getLastRow() - 1, SPLIT_LOG_HEAD.length).getDisplayValues(), hit = [];
  vals.forEach(function (r) {
    if (r[2] !== sp.src || r[11] !== 'ใช้งาน' || ex[r[9]]) return;
    var pg = Object.keys(splitRangeSet_(String(r[8] || '').replace(/^'/, ''), {})).filter(function (k) { return mine[k]; }).map(Number).sort(function (a, b) { return a - b; });
    if (pg.length) hit.push('หน้า ' + pg.join(', ') + ' เป็นของ ' + (r[5] || 'ลูกค้ารายอื่น') + (r[1] ? ' (แนบโดย ' + r[1] + ' ' + r[0] + ')' : ''));
  });
  return hit.length ? 'หน้าที่เลือกถูกแนบให้ลูกค้ารายอื่นไปแล้ว (อาจแนบจากเครื่องอื่น): ' + hit.join(' · ') + ' — ปิดหน้าต่างแล้วเปิดเลือกหน้าใหม่ ระบบจะแสดงหน้าที่ใช้ไปแล้ว' : '';
}
function splitLogSheet_(create) {
  var ss = SpreadsheetApp.openById(RENEWAL_SS_ID), sh = ss.getSheetByName(SPLIT_LOG_SHEET);
  if (!sh && create) {
    sh = ss.insertSheet(SPLIT_LOG_SHEET);
    sh.getRange(1, 1, 1, SPLIT_LOG_HEAD.length).setValues([SPLIT_LOG_HEAD]).setFontWeight('bold').setBackground('#0b3d2e').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
// เปลี่ยนสถานะแถวบันทึกของไฟล์ (คอลัมน์ J = รหัสไฟล์) ที่ยัง "ใช้งาน"
function splitLogMark_(fileId, status) {
  var sh = splitLogSheet_(false); if (!sh || sh.getLastRow() < 2) return;
  var n = sh.getLastRow() - 1, vals = sh.getRange(2, 10, n, 3).getValues();
  for (var i = 0; i < n; i++) if (String(vals[i][0]) === fileId && String(vals[i][2]) === 'ใช้งาน') sh.getRange(i + 2, 12).setValue(status);
}
// อัปโหลดไฟล์ต้นฉบับ (ย่อแล้ว) → { id, name, url } — admin เท่านั้น · payload = { year, fileName, data (base64 PDF) }
function uploadSplitSource_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var bytes = Utilities.base64Decode(String(payload.data || ''));
    if (!bytes.length || bytes.length > 25 * 1024 * 1024) return { status: 'error', message: 'ไฟล์ต้นฉบับว่างหรือใหญ่เกิน 25 MB' };
    var py = Number(payload.year); if (!(py >= 2500 && py <= 2700)) py = new Date().getFullYear() + 543;
    var base = DriveApp.getFolderById(CUSTOMER_ATTACH_BASE_ID), yName = 'ปี ' + py;
    var pick = function (parent, name) { var it = parent.getFoldersByName(name); while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; } return parent.createFolder(name); };
    var folder = pick(pick(base, yName), SPLIT_SRC_FOLDER);
    var nm = String(payload.fileName || 'ไฟล์รวม.pdf').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!/\.pdf$/i.test(nm)) nm += '.pdf';
    var now = new Date();
    nm = 'ต้นฉบับ_' + Utilities.formatDate(now, 'Asia/Bangkok', 'dd-MM-') + (Number(Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy')) + 543) + ' ' + Utilities.formatDate(now, 'Asia/Bangkok', 'HHmm') + '_' + nm;
    var file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', nm))
      .setDescription('[SPLITSRC] ไฟล์ต้นฉบับสำหรับแบ่งไฟล์สัญญาหลายราย — THP Sales Team Reg.10 โดย ' + actor.user + (Number(payload.pages) > 0 ? ' pages=' + Math.floor(Number(payload.pages)) : '') + splitBlankTag_(payload.blank));
    return { status: 'success', id: file.getId(), name: nm, url: file.getUrl(), folder: yName + ' › ' + SPLIT_SRC_FOLDER };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'uploadSplitSource_');
    return { status: 'error', message: e.toString() };
  }
}
// ===== ไฟล์ต้นฉบับใหญ่เกิน 25 MB (ผู้ใช้ขอ 2026-12-08): อัปโหลดเป็นช่วงผ่าน Drive API แบบ resumable =====
// หน้าเว็บ: Start { year, fileName, pages, blank, size } → { token, chunk } แล้วส่ง Chunk { token, offset, data } ทีละ SPLIT_CHUNK ไบต์ตามลำดับ
// ช่วงสุดท้ายคืน { status, id, name, url, folder } เหมือน uploadSplitSource_ · session เก็บใน CacheService 6 ชม. (เฉพาะผู้เริ่ม)
var SPLIT_CHUNK = 4 * 1024 * 1024;       // ต้องเป็นทวีคูณของ 256 KB (กติกา Drive resumable) — 4 MB: คำขอเล็ก หลุดแล้วส่งซ้ำได้เร็ว (2026-12-08 "Failed to fetch")
// สถานะ session: Drive รับถึงไบต์ไหนแล้ว → { next } หรือ { done, id } (ใช้ต่อจากจุดที่ค้างเมื่อการเชื่อมต่อหลุด)
function splitResumableStatus_(s) {
  var res = UrlFetchApp.fetch(s.loc, { method: 'put', payload: '', muteHttpExceptions: true, followRedirects: false,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'Content-Range': 'bytes */' + s.size } });
  var code = res.getResponseCode();
  if (code === 200 || code === 201) return { done: true, id: JSON.parse(res.getContentText()).id };
  if (code === 308) { var rg = res.getHeaders()['Range'] || res.getHeaders()['range'] || ''; var m = /bytes=0-(\d+)/.exec(rg); return { next: m ? Number(m[1]) + 1 : 0 }; }
  throw new Error('ตรวจสถานะการอัปโหลดไม่ได้ (Drive ' + code + ')');
}
var SPLIT_SRC_MAX = 100 * 1024 * 1024;   // เท่ากับขนาดไฟล์ที่หน้าเว็บรับ
function uploadSplitSourceStart_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var size = Math.floor(Number(payload.size) || 0);
    if (!(size > 0) || size > SPLIT_SRC_MAX) return { status: 'error', message: 'ไฟล์ต้นฉบับว่างหรือใหญ่เกิน 100 MB' };
    var py = Number(payload.year); if (!(py >= 2500 && py <= 2700)) py = new Date().getFullYear() + 543;
    var base = DriveApp.getFolderById(CUSTOMER_ATTACH_BASE_ID), yName = 'ปี ' + py;
    var pick = function (parent, name) { var it = parent.getFoldersByName(name); while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f; } return parent.createFolder(name); };
    var folder = pick(pick(base, yName), SPLIT_SRC_FOLDER);
    var nm = String(payload.fileName || 'ไฟล์รวม.pdf').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!/\.pdf$/i.test(nm)) nm += '.pdf';
    var now = new Date();
    nm = 'ต้นฉบับ_' + Utilities.formatDate(now, 'Asia/Bangkok', 'dd-MM-') + (Number(Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy')) + 543) + ' ' + Utilities.formatDate(now, 'Asia/Bangkok', 'HHmm') + '_' + nm;
    var desc = '[SPLITSRC] ไฟล์ต้นฉบับสำหรับแบ่งไฟล์สัญญาหลายราย — THP Sales Team Reg.10 โดย ' + actor.user + (Number(payload.pages) > 0 ? ' pages=' + Math.floor(Number(payload.pages)) : '') + splitBlankTag_(payload.blank);
    var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
      method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': 'application/pdf', 'X-Upload-Content-Length': String(size) },
      payload: JSON.stringify({ name: nm, mimeType: 'application/pdf', parents: [folder.getId()], description: desc })
    });
    var loc = res.getHeaders()['Location'] || res.getHeaders()['location'];
    if (res.getResponseCode() !== 200 || !loc) return { status: 'error', message: 'เริ่มอัปโหลดไม่ได้ (Drive ' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 200) };
    var token = Utilities.getUuid();
    CacheService.getScriptCache().put('sss_' + token, JSON.stringify({ loc: loc, size: size, user: actor.user, nm: nm, folder: yName + ' › ' + SPLIT_SRC_FOLDER }), 21600);
    return { status: 'success', token: token, chunk: SPLIT_CHUNK };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'uploadSplitSourceStart_');
    return { status: 'error', message: e.toString() };
  }
}
function uploadSplitSourceChunk_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var token = String(payload.token || '').replace(/[^\w-]/g, '');
    var raw = token ? CacheService.getScriptCache().get('sss_' + token) : null;
    if (!raw) return { status: 'error', message: 'หมดเวลาการอัปโหลด กรุณาเริ่มใหม่' };
    var s = JSON.parse(raw);
    if (s.user !== actor.user) return { status: 'error', message: 'ไม่ใช่การอัปโหลดของผู้ใช้นี้' };
    var finish = function (id) {
      CacheService.getScriptCache().remove('sss_' + token);
      return { status: 'success', done: true, id: id, name: s.nm, url: DriveApp.getFileById(id).getUrl(), folder: s.folder };
    };
    // ถามสถานะอย่างเดียว (หน้าเว็บส่งช่วงแล้วการเชื่อมต่อหลุด ไม่รู้ว่า Drive รับหรือยัง)
    if (payload.status) { var q = splitResumableStatus_(s); return q.done ? finish(q.id) : { status: 'success', done: false, next: q.next }; }
    var off = Math.floor(Number(payload.offset) || 0), bytes = Utilities.base64Decode(String(payload.data || ''));
    var end = off + bytes.length - 1, last = end === s.size - 1;
    if (!bytes.length || off < 0 || end >= s.size || (!last && bytes.length % (256 * 1024))) return { status: 'error', message: 'ช่วงข้อมูลไม่ถูกต้อง (offset ' + off + ')' };
    var res = UrlFetchApp.fetch(s.loc, {
      method: 'put', contentType: 'application/pdf', payload: bytes, muteHttpExceptions: true, followRedirects: false,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'Content-Range': 'bytes ' + off + '-' + end + '/' + s.size }
    });
    var code = res.getResponseCode();
    if (code === 308) { // รับแล้ว — ใช้ Range ที่ Drive ตอบ (อาจรับไม่ครบช่วง)
      var rg = res.getHeaders()['Range'] || res.getHeaders()['range'] || '', m = /bytes=0-(\d+)/.exec(rg);
      return { status: 'success', done: false, next: m ? Number(m[1]) + 1 : end + 1 };
    }
    if (code !== 200 && code !== 201) {
      // ช่วงไม่ตรงกับที่ Drive มี (เช่น ส่งซ้ำช่วงที่รับไปแล้ว) → บอกตำแหน่งที่ถูกต้องให้ส่งต่อ
      try { var st = splitResumableStatus_(s); if (st.done) return finish(st.id); if (st.next !== off) return { status: 'success', done: false, next: st.next }; } catch (eS) { }
      return { status: 'error', message: 'อัปโหลดช่วงข้อมูลไม่สำเร็จ (Drive ' + code + '): ' + res.getContentText().slice(0, 200) };
    }
    return finish(JSON.parse(res.getContentText()).id);
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'uploadSplitSourceChunk_');
    return { status: 'error', message: e.toString() };
  }
}
// อ่านไฟล์ต้นฉบับใหญ่ทีละช่วง (getSplitSource_ ไม่ส่ง data เมื่อไฟล์ใหญ่กว่า SPLIT_INLINE_MAX) — admin เท่านั้น · payload = { src, offset }
var SPLIT_INLINE_MAX = 20 * 1024 * 1024;
function getSplitSourceChunk_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    var src = String((payload && payload.src) || '').trim(), off = Math.floor(Number(payload && payload.offset) || 0);
    if (!/^[\w-]{10,}$/.test(src) || off < 0) return { status: 'error', message: 'ไม่ทราบไฟล์ต้นฉบับ' };
    var f = DriveApp.getFileById(src);
    if (String(f.getDescription() || '').indexOf('[SPLITSRC]') !== 0) return { status: 'error', message: 'ไฟล์นี้ไม่ใช่ไฟล์ต้นฉบับของระบบ' };
    var size = f.getSize(), end = Math.min(size, off + SPLIT_CHUNK) - 1;
    if (off >= size) return { status: 'error', message: 'ช่วงข้อมูลเกินขนาดไฟล์' };
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + src + '?alt=media&supportsAllDrives=true', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + off + '-' + end }
    });
    var code = res.getResponseCode();
    if (code !== 206 && code !== 200) return { status: 'error', message: 'อ่านไฟล์ไม่สำเร็จ (Drive ' + code + ')' };
    var b = res.getContent();
    if (code === 200 && b.length > end - off + 1) b = b.slice(off, end + 1); // เซิร์ฟเวอร์ไม่รองรับ Range → ตัดเอง
    return { status: 'success', size: size, offset: off, data: Utilities.base64Encode(b) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getSplitSourceChunk_');
    return { status: 'error', message: e.toString() };
  }
}
// รายการไฟล์ต้นฉบับล่าสุด + จำนวนหน้าที่แบ่งแล้ว (ปุ่ม "เลือกหน้าจากไฟล์รวม" ของลูกค้าแต่ละราย — ผู้ใช้ขอ 2026-12-03) — admin เท่านั้น
function listSplitSources_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    var sh = splitLogSheet_(false); if (!sh || sh.getLastRow() < 2) return { status: 'success', items: [] };
    var vals = sh.getRange(2, 1, sh.getLastRow() - 1, SPLIT_LOG_HEAD.length).getValues(), m = {};
    vals.forEach(function (r) {
      var src = String(r[2] || ''); if (!/^[\w-]{10,}$/.test(src)) return;
      var o = m[src] || (m[src] = { src: src, name: String(r[3] || ''), at: 0, used: {}, n: 0, list: [] });
      var tm = r[0] instanceof Date ? r[0].getTime() : 0; if (tm > o.at) o.at = tm;
      if (String(r[11]) !== 'ใช้งาน') return;
      o.n++;
      // รายที่แนบแล้ว (แสดงในกล่องไฟล์แนบ — ผู้ใช้ขอ 2026-12-03): ชื่อ + ที่ทำการ + หน้า + THP (ใช้ดูว่าเป็นลูกค้าที่เปิดอยู่ไหม)
      o.list.push({ name: String(r[5] || ''), zip: String(r[6] || ''), thp: String(r[7] || '').replace(/\D/g, ''), row: Number(r[4]) || 0, p: String(r[8] || '').replace(/^'/, '') });
      splitRangeSet_(r[8], o.used);
    });
    var items = Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.at - a.at; }).slice(0, 10).map(function (o) {
      var total = 0;
      try { var f = DriveApp.getFileById(o.src); if (f.isTrashed()) return null; var ds = String(f.getDescription() || ''), mp = /pages=(\d+)/.exec(ds), mb = /blank=([\d,\-]+)/.exec(ds), mc = /closed=(\d{12}):(\S+)/.exec(ds); if (mp) total = Number(mp[1]); } catch (eF) { return null; }
      var blank = mb ? Object.keys(splitRangeSet_(mb[1], {})).filter(function (k) { return !o.used[k]; }).length : 0; // หน้าว่างที่ไม่ได้แนบให้ใคร
      // ปิดไฟล์แล้ว (ไม่แบ่งหน้าต่อ — ผู้ใช้ขอ 2026-12-15): "dd/MM/yyyy HH:mm โดย user"
      var closed = mc ? mc[1].slice(6, 8) + '/' + mc[1].slice(4, 6) + '/' + mc[1].slice(0, 4) + ' ' + mc[1].slice(8, 10) + ':' + mc[1].slice(10, 12) + ' โดย ' + mc[2] : '';
      return { src: o.src, name: o.name, at: o.at ? Utilities.formatDate(new Date(o.at), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') : '', customers: o.n, used: Object.keys(o.used).length, blank: blank, total: total, list: o.list, closed: closed };
    }).filter(Boolean);
    return { status: 'success', items: items };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'listSplitSources_');
    return { status: 'error', message: e.toString() };
  }
}
// ปิด/เปิดไฟล์ต้นฉบับที่ไม่แบ่งหน้าต่อ (ผู้ใช้ขอ 2026-12-15) · payload = { src, reopen }
// เก็บ " closed=yyyyMMddHHmm:user" ในคำอธิบายไฟล์ (แบบเดียวกับ pages=/blank=) → listSplitSources_ ส่ง closed → หน้าเว็บถือว่าแบ่งครบแล้ว
function closeSplitSource_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    var src = String((payload && payload.src) || '').trim();
    if (!/^[\w-]{10,}$/.test(src)) return { status: 'error', message: 'ไม่ทราบไฟล์ต้นฉบับ' };
    var f;
    try { f = DriveApp.getFileById(src); } catch (eF) { return { status: 'error', message: 'เปิดไฟล์ต้นฉบับไม่ได้ (อาจถูกลบ)' }; }
    var ds = String(f.getDescription() || '');
    if (ds.indexOf('[SPLITSRC]') !== 0) return { status: 'error', message: 'ไฟล์นี้ไม่ใช่ไฟล์ต้นฉบับสำหรับแบ่งหน้า' };
    ds = ds.replace(/\s*closed=\S+/g, '');
    if (!(payload && payload.reopen)) ds += ' closed=' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMddHHmm') + ':' + String(actor.user || '-').replace(/\s+/g, '');
    f.setDescription(ds);
    return { status: 'success', closed: !(payload && payload.reopen) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'closeSplitSource_');
    return { status: 'error', message: e.toString() };
  }
}
// เปิดไฟล์ต้นฉบับ + การแบ่งหน้าที่ยังใช้งาน (สำหรับ "แก้การแบ่งหน้า") — admin เท่านั้น · payload = { src }
function getSplitSource_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    var src = String((payload && payload.src) || '').trim();
    if (!/^[\w-]{10,}$/.test(src)) return { status: 'error', message: 'ไม่ทราบไฟล์ต้นฉบับ' };
    var f;
    try { f = DriveApp.getFileById(src); } catch (eF) { return { status: 'error', message: 'เปิดไฟล์ต้นฉบับไม่ได้ (อาจถูกลบ): ' + String(eF && eF.message || eF).slice(0, 120) }; }
    if (f.isTrashed()) return { status: 'error', message: 'ไฟล์ต้นฉบับอยู่ในถังขยะ — กู้คืนใน Drive ก่อน' };
    if (String(f.getDescription() || '').indexOf('[SPLITSRC]') !== 0) return { status: 'error', message: 'ไฟล์นี้ไม่ใช่ไฟล์ต้นฉบับของระบบ' };
    var year = 0;
    try { var p1 = f.getParents(); if (p1.hasNext()) { var p2 = p1.next().getParents(); if (p2.hasNext()) { var m = /(\d{4})/.exec(p2.next().getName()); if (m) year = Number(m[1]); } } } catch (eY) { }
    var rows = [], sh = splitLogSheet_(false), listSh = renewalSheet_();
    if (sh && sh.getLastRow() > 1) {
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, SPLIT_LOG_HEAD.length).getDisplayValues();
      var data = listSh ? listSh.getDataRange().getDisplayValues() : null, c = data ? renewalCols_(data[0]) : null;
      vals.forEach(function (r) {
        if (r[2] !== src || r[11] !== 'ใช้งาน') return;
        var v = { 'ชื่อลูกค้า': r[5], 'รหัสที่ทำการ': r[6], 'หมายเลขสมาชิก THP-': r[7] };
        // จับคู่แบบเดียวกับการ์ดลูกค้า (ต้องตรงรหัสที่ทำการ — 2026-12-09 ลูกค้าหลายที่ทำการ) · ใช้ข้อมูลชีตที่อ่านไว้แล้ว
        var lr = listSh ? customerListMatch_(listSh, v, data || undefined).row : -1;
        if (lr > 0) { // ข้อมูลเต็มของแถว (ใช้ตั้งชื่อไฟล์/แสดงผล)
          v['รหัสบริการปัจจุบัน'] = data[lr - 1][colIndex_('H') - 1] || '';
          v['วันที่เริ่มต้น'] = data[lr - 1][colIndex_('M') - 1] || '';
          v['วันที่สิ้นสุด'] = data[lr - 1][colIndex_('O') - 1] || '';
        }
        rows.push({ listRow: lr, v: v, pages: String(r[8] || ''), fileId: r[9], fileName: r[10], at: r[0], by: r[1] });
      });
    }
    // ไฟล์ใหญ่ (> 20 MB) ไม่ส่งในครั้งเดียว → หน้าเว็บดึงทีละช่วงด้วย getSplitSourceChunk (2026-12-08)
    var fsz = f.getSize();
    // หน้าเว็บมีไฟล์นี้ในหน่วยความจำอยู่แล้ว (noData) → ส่งเฉพาะข้อมูลการแบ่งหน้า ไม่ส่งตัวไฟล์ (ผู้ใช้ขอ 2026-12-08)
    if (payload && payload.noData) return { status: 'success', name: f.getName(), size: fsz, year: year, url: f.getUrl(), data: '', noData: true, rows: rows };
    if (fsz > SPLIT_INLINE_MAX) return { status: 'success', name: f.getName(), size: fsz, year: year, url: f.getUrl(), data: '', chunked: true, rows: rows };
    var bytes = f.getBlob().getBytes();
    return { status: 'success', name: f.getName(), size: bytes.length, year: year, url: f.getUrl(), data: Utilities.base64Encode(bytes), rows: rows };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getSplitSource_');
    return { status: 'error', message: e.toString() };
  }
}
function findCustomerForSheet_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    // จับเวลาแต่ละขั้น (ผู้ใช้แจ้งค้นหาช้า >2 นาที 2026-12-08) → ส่งกลับใน timing + log เมื่อเกิน 20 วินาที
    var t0 = Date.now(), tm = {};
    var tPrev = t0, mark = function (k) { var n = Date.now(); tm[k] = (tm[k] || 0) + (n - tPrev); tPrev = n; };
    var r = customerRegistryFind_(payload && payload.q);
    mark('registry');
    if (r.error) return { status: 'error', message: r.error };
    var ss = SpreadsheetApp.openById(RENEWAL_SS_ID), listSh = renewalSheet_(), formSh = ss.getSheetByName(CUSTOMER_FORM_SHEET);
    // อ่านชีตรายชื่อครั้งเดียว ใช้ทั้งจับคู่แถว + ค้นแถวเพิ่ม (เดิมอ่านทั้งชีตทุกการ์ด + อีกรอบตอนค้นแถวเพิ่ม)
    var listData = null;
    if (listSh) { var lastR = listSh.getLastRow(); listData = lastR >= 1 ? listSh.getRange(1, 1, lastR, Math.max(listSh.getLastColumn(), colIndex_(CUSTOMER_LIST_LAST_COL))).getDisplayValues() : [[]]; }
    mark('listRead');
    var items = r.list.map(function (it) {
      var mt = listSh ? customerListMatch_(listSh, it.v, listData) : { row: -1, by: '' }, lr = mt.row, files = [];
      var filesErr = '';
      try { files = customerListAttachments_(listSh, lr); filesErr = files.err || ''; } catch (eF) { filesErr = String(eF && eF.message || eF).slice(0, 200); }
      return { rowNo: it.rowNo, v: it.v, listRow: lr, listBy: mt.by, listOther: mt.other || null, formRow: formSh ? customerFormRow_(formSh, it.v) : -1, files: files.slice ? files.slice() : [], filesErr: filesErr,
        contract: customerDriveFileMeta_(it.v['ไฟล์สัญญา PDF']) };
    });
    mark('cards');
    // ชีตรายชื่อ: แถวของลูกค้าที่ทะเบียนยังไม่ครอบคลุม (ลูกค้าที่เพิ่มเอง หรือมีหลายที่ทำการ) → การ์ดแยกทุกที่ทำการ (ผู้ใช้ขอ 2026-11-23, 2026-11-29)
    var covered = {}; items.forEach(function (it) { if (it.listRow > 0) covered[it.listRow] = 1; });
    if (listSh) items = items.concat(customerListFind_(listSh, payload && payload.q, listData).filter(function (x) { return !covered[x.listRow]; }).map(function (x) {
      var files = [], filesErr = '';
      try { files = customerListAttachments_(listSh, x.listRow); filesErr = files.err || ''; } catch (eF) { filesErr = String(eF && eF.message || eF).slice(0, 200); }
      return { rowNo: 0, src: 'list', v: x.v, listRow: x.listRow, formRow: formSh ? customerFormRow_(formSh, x.v) : -1, files: files.slice ? files.slice() : [], filesErr: filesErr,
        contract: customerDriveFileMeta_(x.v['ไฟล์สัญญา PDF']) };
    }));
    mark('extra');
    tm.total = Date.now() - t0; tm.cards = items.length;
    if (tm.total > 20000) console.warn('findCustomerForSheet_ ช้า: ' + JSON.stringify(tm)); // ดูได้ใน Executions ของ Apps Script (ไม่มีข้อมูลลูกค้า)
    return { status: 'success', items: items, formSheet: !!formSh, timing: tm };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'findCustomerForSheet_');
    return { status: 'error', message: e.toString() };
  }
}
// ===== ล็อกเฉพาะงานชีตรายชื่อลูกค้า (แก้ 2026-12-09) =====
// เดิมใช้ ScriptLock ซึ่งใช้ร่วมกันทั้งโปรเจกต์ → งานนำเข้า Tableau / งานอื่นที่ถือล็อกนาน ทำให้ "บันทึกข้อมูลลูกค้า" หมดเวลาการล็อก
// ล็อกนี้กันเฉพาะงานที่เขียนชีตรายชื่อ/ไฟล์แนบด้วยกันเอง (บันทึกข้อมูล, แนบ/ลบ/ย้าย/เปลี่ยนชื่อไฟล์, ย้ายไฟล์ฉบับใหม่)
// ใช้ CacheService: put แล้วอ่านกลับยืนยันว่าเป็นของเรา (ชนกันพร้อมกัน = คนเขียนทีหลังได้ อีกคนรอต่อ) · ค้างได้ไม่เกิน 5 นาทีถ้างานล้มกลางทาง
function custLock_(waitMs) {
  var c = CacheService.getScriptCache(), key = 'lk_custList', me = Utilities.getUuid(), end = Date.now() + (waitMs || 60000);
  while (true) {
    if (!c.get(key)) {
      c.put(key, me, 300);
      Utilities.sleep(150);
      if (c.get(key) === me) return { release: function () { try { if (c.get(key) === me) c.remove(key); } catch (e) { } } };
    }
    if (Date.now() > end) return null;
    Utilities.sleep(400);
  }
}
var CUST_LOCK_MSG = 'ระบบกำลังบันทึกงานของลูกค้ารายอื่นอยู่ (เช่น อัปโหลดไฟล์แนบเบื้องหลัง) — รอสักครู่แล้วกดอีกครั้ง';
function saveCustomerToSheets_(payload, actor) {
  var lock = { releaseLock: function () { } };
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    // ข้อมูลที่ admin กรอกเพิ่ม (ผู้ใช้ขอ 2026-11-21): ใช้เฉพาะคีย์ที่กำหนด, ตัดยาว/อักขระควบคุม
    var allowKeys = ['ชื่อลูกค้า', 'หมายเลขสมาชิก THP-', 'รหัสที่ทำการ'].concat(CUSTOMER_LIST_MAP.map(function (m) { return m[1]; }));
    var extra = {};
    Object.keys(payload.extra || {}).forEach(function (k) {
      if (allowKeys.indexOf(k) === -1) return;
      var s = String(payload.extra[k] == null ? '' : payload.extra[k]).replace(/[\u0000-\u001F]/g, ' ').trim().substring(0, 200);
      if (s) extra[k] = s;
    });
    // บันทึกเฉพาะช่องที่แก้ (ผู้ใช้ขอ 2026-12-19 ให้เร็วขึ้น): payload.changed = คีย์ที่ผู้ใช้แก้ในฟอร์ม
    // แถวที่มีอยู่แล้ว → เขียนเฉพาะช่องที่แก้ + ช่องที่ในชีตยังว่าง (ไม่เขียนทับค่าเดิมที่ไม่ได้แก้) · ไม่ส่ง changed = เขียนทุกช่องที่มีค่าเหมือนเดิม
    var only = Array.isArray(payload.changed) ? payload.changed.map(String) : null;
    var v, vMatch = null;
    if (payload.manual) {
      // ไม่มีในทะเบียน → ใช้ข้อมูลที่กรอกเองทั้งหมด
      v = extra;
      if (!v['ชื่อลูกค้า']) return { status: 'error', message: 'กรุณากรอกชื่อลูกค้า' };
      if (!/^\d{5}$/.test(v['รหัสที่ทำการ'] || '')) return { status: 'error', message: 'กรุณากรอกรหัสที่ทำการ (รหัสไปรษณีย์ 5 หลัก)' };
      if (v['หมายเลขสมาชิก THP-'] && !/^\d{8}$/.test(String(v['หมายเลขสมาชิก THP-']).replace(/\D/g, ''))) return { status: 'error', message: 'หมายเลข Post Family ต้องเป็นตัวเลข 8 หลัก' };
    } else {
      var r = customerRegistryFind_(payload.q);
      if (r.error) return { status: 'error', message: r.error };
      var it = r.list.filter(function (x) { return x.rowNo === Number(payload.rowNo); })[0]; // ข้อมูลจากทะเบียน (ไม่เชื่อค่าจากหน้าเว็บ)
      if (!it) return { status: 'error', message: 'ไม่พบข้อมูลในทะเบียนปี 2570 (อาจถูกแก้ไขแล้ว กรุณาค้นหาใหม่)' };
      v = it.v;
      // เติมเฉพาะช่องที่ทะเบียนว่าง (ไม่ทับค่าจากทะเบียน)
      // แก้ไขได้ทุกช่อง (ผู้ใช้ขอ 2026-11-21) — จับคู่แถวลูกค้าด้วยข้อมูลเดิมจากทะเบียน (vMatch) เขียนด้วยค่าที่แก้ (v)
      vMatch = JSON.parse(JSON.stringify(v));
      Object.keys(extra).forEach(function (k) { v[k] = extra[k]; });
    }
    if (!v['ชื่อลูกค้า']) return { status: 'error', message: 'ข้อมูลในทะเบียนไม่มีชื่อลูกค้า' };
    var lk = custLock_(90000); // แก้ 2026-12-09: เดิม ScriptLock 30 วิ หมดเวลาเพราะงานอื่นทั้งโปรเจกต์ถือล็อก
    if (!lk) return { status: 'error', code: 'LOCK', message: CUST_LOCK_MSG };
    lock = { releaseLock: lk.release };
    var ss = SpreadsheetApp.openById(RENEWAL_SS_ID), listSh = renewalSheet_(), formSh = ss.getSheetByName(CUSTOMER_FORM_SHEET);
    if (!listSh) return { status: 'error', message: 'ไม่พบชีต "' + RENEWAL_SHEET_NAME + '"' };
    if (!formSh) return { status: 'error', message: 'ไม่พบชีต "' + CUSTOMER_FORM_SHEET + '"' };
    var res = { formAdded: false };
    var findList = function () { var r = vMatch ? customerListRow_(listSh, vMatch) : -1; return r > 0 ? r : customerListRow_(listSh, v); };
    var listRow = findList(), existed = listRow > 0;
    if (listRow < 0) {
      // ยังไม่มีลูกค้า → เพิ่มแถวในแบบฟอร์ม (แถวถัดจากแถวสุดท้ายที่มีชื่อในคอลัมน์ D — คอลัมน์สูตรอาจยาวกว่า)
      var formRow = vMatch ? customerFormRow_(formSh, vMatch) : -1; if (formRow < 0) formRow = customerFormRow_(formSh, v);
      if (formRow < 0) {
        var last = formSh.getLastRow(), names = last > 1 ? formSh.getRange(2, 4, last - 1, 1).getDisplayValues() : [];
        var n = names.length; while (n > 0 && !String(names[n - 1][0]).trim()) n--;
        formRow = n + 2;
        formSh.getRange(formRow, 1).setValue(new Date());
        formSh.getRange(formRow, 4).setValue(v['ชื่อลูกค้า']);
        formSh.getRange(formRow, 8).setValue(String(v['หมายเลขสมาชิก THP-'] || '').replace(/\D/g, ''));
        formSh.getRange(formRow, 13).setValue(v['รหัสที่ทำการ']);
        res.formAdded = true;
      }
      res.formRow = formRow;
      // รอสูตรในชีตรายชื่อดึงแถวใหม่
      for (var k = 0; k < 4 && listRow < 0; k++) { SpreadsheetApp.flush(); if (k) Utilities.sleep(1500); listRow = findList(); }
      if (listRow < 0) return { status: 'error', message: 'เพิ่มแถวในชีต "' + CUSTOMER_FORM_SHEET + '" แล้ว (แถว ' + formRow + ') แต่ยังไม่พบลูกค้าในชีต "' + RENEWAL_SHEET_NAME + '" — ตรวจสูตรที่ดึงข้อมูลจากแบบฟอร์ม แล้วกดบันทึกอีกครั้ง', formRow: formRow };
    }
    // เขียนคอลัมน์ที่กำหนดในแถวลูกค้า (ค่าว่างข้าม)
    var written = 0;
    var cur = only && existed ? listSh.getRange(listRow, 1, 1, listSh.getLastColumn()).getDisplayValues()[0] : null; // ค่าปัจจุบันของแถว (อ่านครั้งเดียว)
    if (v['เบอร์ Wallet@post 2'] || v['ชื่อเจ้าของ Wallet@post 2']) customerListEnsureHeaders_(listSh); // หัวคอลัมน์ AS/AT (ครั้งแรก)
    CUSTOMER_LIST_MAP.forEach(function (m) {
      var val = String(v[m[1]] || '').trim(); if (!val) return;
      if (cur && only.indexOf(m[1]) === -1 && String(cur[colIndex_(m[0]) - 1] || '').trim()) return; // ไม่ได้แก้ + ชีตมีค่าแล้ว = ข้าม
      var cell = listSh.getRange(listRow, colIndex_(m[0]));
      var toSet = val;
      if (m[0] === 'M' || m[0] === 'O') { // วันที่เริ่มต้น/สิ้นสุด เก็บเป็นวันที่จริง (สูตรเช็คเดือน/ปีใช้)
        var dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(val);
        if (dm) toSet = new Date(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1]));
      }
      // เซลล์ที่ตั้ง Data Validation แบบปฏิเสธข้อมูลอื่น (เช่น คอลัมน์ Q โปรแกรมจ่าหน้า) และค่าที่กรอกไม่อยู่ในรายการ
      // → ผ่อนเฉพาะเซลล์นี้เป็น "แสดงคำเตือน" ก่อนเขียน (คง Dropdown ไว้)
      // ต้องตรวจก่อน setValue: Apps Script แจ้ง error ของ Data Validation ตอน flush ไม่ใช่ตอน setValue จึง try/catch ไม่ได้ (บั๊ก 2026-12-08)
      try {
        var dv = cell.getDataValidation();
        if (dv && !dv.getAllowInvalid()) {
          var ok = false, ct = dv.getCriteriaType(), cv = dv.getCriteriaValues();
          if (ct === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) ok = (cv[0] || []).map(String).indexOf(String(toSet)) !== -1;
          else if (ct === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE && cv[0]) ok = [].concat.apply([], cv[0].getDisplayValues()).indexOf(String(toSet)) !== -1;
          if (!ok) cell.setDataValidation(dv.copy().setAllowInvalid(true).build());
        }
      } catch (eDv) { }
      if (m[0] === 'AS') cell.setNumberFormat('@'); // เบอร์ Wallet 2: เก็บเป็นข้อความ (0 นำหน้าไม่หาย)
      cell.setValue(toSet);
      written++;
    });
    // ลิงก์ไฟล์สัญญาจากทะเบียน → คอลัมน์ "ไฟล์สัญญาจากระบบ" (ไม่ใช่ R ไฟล์แนบ)
    var ctUrl = String(v['ไฟล์สัญญา PDF'] || '').trim();
    if (/^https:\/\/drive\.google\.com\//.test(ctUrl)) { var ctCol = contractLinkCol_(listSh); if (!cur || String(cur[ctCol - 1] || '').trim() !== ctUrl) { listSh.getRange(listRow, ctCol).setValue(ctUrl); written++; } }
    res.listRow = listRow; res.written = written;
    // เขียนชีตรายชื่อเสร็จ → ปล่อยล็อกก่อนเขียนทะเบียน (คนละไฟล์) ให้งานแนบไฟล์ที่รอคิวทำต่อได้ (แก้ 2026-12-09: งานนี้ถือล็อกเกือบ 90 วิ)
    SpreadsheetApp.flush(); lock.releaseLock();
    // อัปเดตทะเบียนสัญญา "ปี 2570" ด้วย (ผู้ใช้ขอ 2026-11-23) — ไม่ทำให้การบันทึกหลักล้มถ้าผิดพลาด
    try {
      var rg = customerRegisterUpsert_(v, payload.manual ? 0 : Number(payload.rowNo), vMatch, listSh, listRow, actor, only);
      res.regRow = rg.row; res.regAdded = rg.added;
    } catch (eR) { res.regErr = String(eR && eR.message || eR).slice(0, 200); }
    res.status = 'success';
    return res;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveCustomerToSheets_');
    return { status: 'error', message: e.toString() };
  } finally {
    try { lock.releaseLock(); } catch (e2) { }
  }
}

// payload = ข้อมูลฟอร์ม + pdf (base64 ที่หน้าเว็บสร้าง) → ตรวจข้อมูล, สร้าง Word, เก็บ PDF + Word ใน Drive, คืน Word (base64)
// กันการตอบกลับขาดหาย (ผู้ใช้แจ้ง 2026-12-04: ขึ้น "Failed to fetch" แต่ไฟล์สัญญาถูกสร้างใน Drive แล้ว ทำให้กดซ้ำได้ไฟล์ซ้ำ)
// หน้าเว็บส่ง reqId ทุกครั้ง → เก็บผลไว้ 15 นาที · หน้าเว็บส่งซ้ำด้วย reqId เดิมเมื่อการเชื่อมต่อขาด = คืนผลเดิม ไม่สร้างไฟล์ใหม่
function generateTransportContract_(payload, actor) {
  var rid = String((payload && payload.reqId) || '').replace(/[^\w-]/g, '').substring(0, 60);
  var cache = rid ? CacheService.getScriptCache() : null, ck = rid ? 'gtc_' + rid : '';
  if (cache) {
    var c = cache.get(ck);
    for (var w = 0; c === 'running' && w < 25; w++) { Utilities.sleep(2000); c = cache.get(ck); } // ครั้งแรกยังทำงานอยู่ → รอผล
    if (c === 'running') return { status: 'error', message: 'ระบบกำลังสร้างสัญญานี้อยู่ — รอสักครู่แล้วตรวจที่เมนู "ไฟล์สัญญา" (ไม่ต้องกดสร้างซ้ำ)' };
    if (c) { try { var prev = JSON.parse(c); prev.recovered = true; return prev; } catch (eC) { } }
    cache.put(ck, 'running', 900);
  }
  var out = generateTransportContractRun_(payload, actor);
  if (cache) { try { var keep = {}; Object.keys(out || {}).forEach(function (k) { if (k !== 'docx') keep[k] = out[k]; }); cache.put(ck, JSON.stringify(keep), 900); } catch (eP) { cache.remove(ck); } }
  return out;
}
function contractTrashOldDup_(folder, keepFile, customerName, actor) {
  var want = signKeyName_(contractSafeName_(customerName)), keepId = keepFile.getId(), gone = [];
  var at = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), log = null;
  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getId() === keepId || f.isTrashed() || f.getMimeType() !== MimeType.PDF || !CONTRACT_SELF_FILE_RE.test(f.getName())) continue;
    var nm = String(f.getName()).replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, '');
    if (signKeyName_(nm) !== want) continue;
    var name = f.getName();
    f.setTrashed(true);
    gone.push(name);
    try { if (!log) log = contractFileLogSheet_(true); log.appendRow(["'" + at, f.getId(), name, 'ลบอัตโนมัติ (สร้างสัญญาใหม่แทน ' + keepFile.getName() + ')', String(actor.user), String(actor.name || '')]); } catch (eLog) { }
  }
  return gone;
}
// สถานะของคำขอสร้างสัญญา (reqId) — หน้าเว็บใช้ตรวจหลังการเชื่อมต่อขาดซ้ำหลายครั้ง (คืนข้อมูลเล็ก)
function getContractReqStatus_(payload, actor) {
  if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
  var rid = String((payload && payload.reqId) || '').replace(/[^\w-]/g, '').substring(0, 60);
  if (!rid) return { status: 'none' };
  var c = CacheService.getScriptCache().get('gtc_' + rid);
  if (!c) return { status: 'none' };
  if (c === 'running') return { status: 'running' };
  try { var r = JSON.parse(c); return { status: r.status === 'success' ? 'done' : 'failed', fileName: r.fileName || '', message: r.message || '' }; } catch (e) { return { status: 'none' }; }
}
function generateTransportContractRun_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    payload = payload || {};
    payload.__actorIsAdmin = String(actor.user || '').toLowerCase() === 'admin';
    var built = buildContractValues_(payload);
    if (built.error) return { status: 'error', message: built.error };
    var tpl = findContractFile_(CONTRACT_TEMPLATE_BASE_NAME + '.docx');
    if (!tpl) return { status: 'error', message: 'ไม่พบไฟล์ต้นฉบับ "' + CONTRACT_TEMPLATE_BASE_NAME + '.docx" ในโฟลเดอร์ "' + CONTRACT_TEMPLATE_FOLDER_NAME + '"' };
    var pdfBytes = null;
    if (payload.pdf) {
      pdfBytes = Utilities.base64Decode(String(payload.pdf));
      if (pdfBytes.length > 8 * 1024 * 1024) return { status: 'error', message: 'ไฟล์ PDF ใหญ่เกินไป' };
      if (String.fromCharCode(pdfBytes[0], pdfBytes[1], pdfBytes[2], pdfBytes[3]) !== '%PDF') return { status: 'error', message: 'ไฟล์ PDF ไม่ถูกต้อง' };
    }
    var stamp = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd_HHmm');
    var safeName = built.customer.replace(/[\\\/:*?"<>|]/g, ' ').substring(0, 80).trim();
    var desc = 'สร้างจากระบบ THP Sales Team Reg.10 โดย ' + actor.user + (actor.name ? ' (' + actor.name + ')' : '');
    // เก็บแยก จังหวัด / ที่ทำการ (รหัสไปรษณีย์) (ผู้ใช้ขอ 2026-11-20): รหัสจากลูกค้าเดิม → เลขที่หนังสือช่อง 2 → รหัสของผู้ล็อกอิน; ไม่มี = โฟลเดอร์หลัก
    var bZip = String((payload.renewal || {}).zip || '').trim();
    if (!/^\d{5}$/.test(bZip)) bZip = /^\d{5}$/.test(String(payload.no_b || '').trim()) ? String(payload.no_b).trim() : String(actor.zipcode || '').trim();
    // ชื่อไฟล์ขึ้นต้นด้วยรหัสไปรษณีย์ที่ทำการ (ผู้ใช้ขอ 2026-11-20)
    var fileName = (/^\d{5}$/.test(bZip) ? bZip + '_' : '') + 'สัญญาขนส่ง_' + safeName + '_' + stamp;
    var folder = contractOfficeFolder_(getContractOutputFolder_(tpl), bZip, payload.office);
    // ผู้ใช้กำหนด 2026-11-18: ดาวน์โหลดได้เฉพาะ PDF — ไม่สร้าง/ไม่ส่งไฟล์ Word (เปิดได้ด้วย payload.wantDocx ถ้าจะกลับมาใช้)
    if (!pdfBytes) return { status: 'error', message: 'ไม่มีไฟล์ PDF ที่สร้างจากหน้าเว็บ' };
    var pdfFile = folder.createFile(Utilities.newBlob(pdfBytes, MimeType.PDF, fileName + '.pdf')).setDescription(desc);
    var out = { status: 'success', fileName: fileName };
    // สร้างซ้ำ (ผู้ใช้ขอ 2026-12-04): เก็บเฉพาะไฟล์ล่าสุด — ย้ายไฟล์ที่ "สร้างจากเมนู" ของลูกค้าชื่อเดียวกันในโฟลเดอร์ที่ทำการเดียวกันไปถังขยะ (กู้คืนได้ 30 วัน)
    // ไม่ลบไฟล์สัญญาต้นฉบับ/สแกน (ชื่อไม่ตรง CONTRACT_SELF_FILE_RE) — ล้มเหลวไม่กระทบการสร้างสัญญา
    try { out.replaced = contractTrashOldDup_(folder, pdfFile, safeName, actor); } catch (eDup) { out.replaced = []; }
    // ทะเบียนสัญญาปี 2570 (ทุกสัญญา) — ล้มเหลวไม่กระทบการสร้างสัญญา
    out.register = contractRegister_(payload, actor, pdfFile.getUrl());
    // ต่อ/เปลี่ยนสัญญาลูกค้าเดิม: เติมข้อมูลที่ขาดกลับลงชีตต้นทาง + สำเนา (ล้มเหลวไม่กระทบการสร้างสัญญา)
    if (payload.renewal && payload.renewal.name) out.writeBack = renewalWriteBack_(payload, actor, pdfFile.getUrl());
    if (payload.wantDocx) {
      var docx = fillContractDocx_(tpl.getBlob(), built.values, fileName + '.docx');
      folder.createFile(docx).setDescription(desc);
      out.docx = Utilities.base64Encode(docx.getBytes());
    }
    return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'generateTransportContract_');
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 🔁 ต่อสัญญาขนส่ง ปี 2570 (ผู้ใช้ขอ 2026-11-19): เลือกลูกค้าที่ใช้งานอยู่จากชีต "รายชื่อ/สัญญา A1-A12" แล้วเติมข้อมูลในหน้าสร้างสัญญา
// ==========================================
// ลูกค้าที่ใช้งานอยู่ = มีรหัสที่ทำการ และ "รหัสบริการปัจจุบัน" ไม่ว่าง/ไม่ใช่ "ยกเลิกสัญญา"
// สิทธิ์: admin เห็นทั้งหมด, ผู้ใช้ที่ทำการเห็นเฉพาะรหัสที่ทำการตรงกับรหัสไปรษณีย์ของตน, viewer/prepost ไม่มีสิทธิ์
// รายชื่อ (getRenewalCustomers) ส่งเฉพาะชื่อ/ที่ทำการ/บริการ — ข้อมูลส่วนบุคคล (เลขบัตร ที่อยู่ เบอร์) ส่งเฉพาะลูกค้าที่เลือก (getRenewalCustomer)
var RENEWAL_SS_ID = '1-avo189b2ReVHbRRs3kUVK9ylCp8t8h9d-Z9zv8UaKk';
var RENEWAL_SHEET_NAME = 'รายชื่อ/สัญญา A1-A12';
var RENEWAL_SHEET_GID = 1308320501;

function renewalSheet_() {
  var ss = SpreadsheetApp.openById(RENEWAL_SS_ID);
  var sh = ss.getSheetByName(RENEWAL_SHEET_NAME);
  if (!sh) sh = ss.getSheets().filter(function (s) { return s.getSheetId() === RENEWAL_SHEET_GID; })[0] || null;
  return sh;
}

// หาคอลัมน์จากข้อความหัวตาราง (ขึ้นต้นด้วย) — ทนต่อการแทรก/ย้ายคอลัมน์
function renewalCols_(header) {
  var find = function (prefix) {
    for (var i = 0; i < header.length; i++) if (String(header[i]).trim().indexOf(prefix) === 0) return i;
    return -1;
  };
  return {
    zip: find('รหัสที่ทำการ'), office: find('ที่ทำการรับฝาก'), province: find('จังหวัด'), name: find('ชื่อลูกค้า'),
    thp: find('หมายเลขสมาชิก'), svc: find('รหัสบริการปัจจุบัน'), cod: find('ค่าธรรมเนียม COD'), end: find('วันที่สิ้นสุด'),
    label: find('ชื่อโปรแกรมจ่าหน้า'), tel: find('เบอร์โทร'), idcard: find('เลขบัตรประชาชน'),
    addr: find('CUSTOMER_ADDRESS'), sub: find('CUSTOMER_SUBDISTRICT'), dist: find('CUSTOMER_DISTRICT'),
    prov: find('CUSTOMER_PROVINCE'), post: find('CUSTOMER_POSTCODE'), contact: find('customer_contact')
  };
}

function renewalCanUse_(actor) {
  var u = String((actor && actor.user) || '').toLowerCase();
  return !!u && u !== 'viewer' && u !== 'prepost';
}
function renewalInScope_(actor, zip) {
  if (String(actor.user || '').toLowerCase() === 'admin') return true;
  return !!zip && String(zip).trim() === String(actor.zipcode || actor.user || '').trim();
}
// รหัสบริการที่เป็นการยกเลิก — รับทุกรูปแบบที่มีคำว่า "ยกเลิก" (เช่น "ยกเลิกสัญญา", "ยกเลิกสัญญาแล้ว") (ผู้ใช้ขอ 2026-11-24)
function isCancelledSvc_(svc) { return /ยกเลิก/.test(String(svc || '')); }
function renewalActive_(svc, zip) {
  var s = String(svc || '').trim();
  return !!String(zip || '').trim() && !!s && !isCancelledSvc_(s);
}
// "A12" / "A13 (EMS ECOM 5013)" → "Package A12" / "Package A13"; อัตราพิเศษอื่น → ''
function renewalPackage_(svc) {
  var m = /^A(\d{1,2})\b/.exec(String(svc || '').trim());
  return m && Number(m[1]) >= 1 && Number(m[1]) <= 14 ? 'Package A' + Number(m[1]) : '';
}

// สวิตช์เปิด/ปิดฟังก์ชันต่อสัญญา (ผู้ใช้กำหนด 2026-11-19: admin เปิดปิดได้) — Script Property RENEWAL_ENABLED ('true' = เปิด, ค่าเริ่มต้นปิด)
// ปิดอยู่: ผู้ใช้ทั่วไปไม่เห็นกล่องต่อสัญญาและเรียกข้อมูลไม่ได้, admin ยังใช้/ทดสอบได้เสมอ
function renewalEnabled_() {
  return PropertiesService.getScriptProperties().getProperty('RENEWAL_ENABLED') === 'true';
}
function renewalIsAdmin_(actor) { return String((actor && actor.user) || '').toLowerCase() === 'admin'; }
// หน้าเพิ่มข้อมูลลูกค้า: admin หรือผู้ใช้สถานะ dataentry (คีย์ข้อมูลลูกค้า — ผู้ใช้ขอ 2026-12-11) · role มาจากเซสชันฝั่งหลังบ้าน (dispatchApiCall_) ผู้ใช้แก้เองไม่ได้
function custEntryOk_(actor) { return renewalIsAdmin_(actor) || String((actor && actor.role) || '').toLowerCase() === 'dataentry'; }
function setRenewalEnabled_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var on = !!(payload && payload.enabled === true);
    PropertiesService.getScriptProperties().setProperty('RENEWAL_ENABLED', on ? 'true' : 'false');
    return { status: 'success', enabled: on };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'setRenewalEnabled_');
    return { status: 'error', message: e.toString() };
  }
}

// ===== สำเนาถาวรข้อมูลลูกค้าปี 2569 (ผู้ใช้ขอ 2026-11-19: เก็บข้อมูลเดิมไว้ดู แม้ชีตต้นทางถูกแก้เป็นปี 2570) =====
// admin กดสร้างครั้งเดียวจากหน้าต่อสัญญา → ไฟล์ Google Sheets ใหม่ใน My Drive ของเจ้าของสคริปต์ (ไม่แชร์ — มีเลขบัตรประชาชน)
// เก็บทุกแถวทุกคอลัมน์ของชีตต้นทางเป็นข้อความ (getDisplayValues) — ID ไฟล์/เวลาอยู่ใน Script Properties RENEWAL_ARCHIVE_SS_ID / RENEWAL_ARCHIVE_AT
var RENEWAL_ARCHIVE_NAME = 'สำเนาข้อมูลลูกค้า สัญญา A1-A12 ปี 2569 (ระบบ THP Sales Team Reg.10)';
var RENEWAL_ARCHIVE_SHEET = 'ปี 2569';
function renewalArchiveInfo_() {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty('RENEWAL_ARCHIVE_SS_ID');
  return id ? { id: id, at: p.getProperty('RENEWAL_ARCHIVE_AT') || '', rows: Number(p.getProperty('RENEWAL_ARCHIVE_ROWS') || 0) } : null;
}
// อัปเดตสำเนาจนสิ้นปี 2569 (ผู้ใช้กำหนด 2026-11-19: ยังมีลูกค้าเพิ่มได้ก่อนสิ้นปี) — ทริกเกอร์รายวัน + ปุ่ม admin
//   เพิ่ม/อัปเดตตามคีย์ (THP 8 หลัก หรือ ชื่อ+รหัสที่ทำการ) ไม่ลบแถวที่หายจากชีตต้นทาง
//   ข้ามแถวที่วันที่เริ่มต้น/สิ้นสุดเป็นปี ค.ศ. 2027 ขึ้นไป (ต่อสัญญาปี 2570 แล้ว) → ข้อมูลปี 2569 เดิมไม่ถูกเขียนทับ
//   ตั้งแต่ 1 ม.ค. 2570 (เวลาไทย) ล็อกถาวร ไม่อัปเดต/ไม่สร้างใหม่ และลบทริกเกอร์
var RENEWAL_ARCHIVE_FREEZE = '20270101'; // yyyyMMdd เวลาไทย
var RENEWAL_ARCHIVE_TRIGGER_FN = 'renewalArchiveDaily';
function renewalArchiveFrozen_() {
  return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd') >= RENEWAL_ARCHIVE_FREEZE;
}
function renewalYear_(v) { var m = /(\d{4})\s*$/.exec(String(v || '').trim()); return m ? Number(m[1]) : 0; }
// คีย์ลูกค้า: THP + รหัสที่ทำการ — ลูกค้าคนเดียวใช้หลายที่ทำการ = คนละสัญญา (ผู้ใช้กำหนด 2026-11-30; เดิม THP อย่างเดียวทำให้ที่ทำการอื่นหาย)
function renewalKey_(thp, name, zip) {
  var t = String(thp || '').replace(/\D/g, '');
  if (t.length === 8) return 'T' + t + '|' + String(zip || '').trim();
  name = String(name || '').trim();
  return name ? 'N' + name + '|' + String(zip || '').trim() : '';
}
function renewalArchiveTrigger_(on) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === RENEWAL_ARCHIVE_TRIGGER_FN) ScriptApp.deleteTrigger(t); });
  if (on) ScriptApp.newTrigger(RENEWAL_ARCHIVE_TRIGGER_FN).timeBased().everyDays(1).atHour(1).inTimezone('Asia/Bangkok').create();
}
// ทริกเกอร์รายวัน (ไม่มีผู้ใช้) — อัปเดตสำเนา หรือหลังสิ้นปีลบทริกเกอร์ตัวเอง
function renewalArchiveDaily() {
  if (renewalArchiveFrozen_()) { renewalArchiveTrigger_(false); return; }
  var r = syncRenewalArchiveCore_();
  if (r.status !== 'success' && typeof sendErrorToLine_ === 'function') sendErrorToLine_(new Error(r.message), 'renewalArchiveDaily');
}
// เริ่มเก็บสำเนาอัตโนมัติ (ผู้ใช้ขอ 2026-11-19: ไม่ต้องกดปุ่ม) — เรียกจาก getRenewalCustomers_ ครั้งแรกที่มีคนเปิดหน้า
// ยังไม่มีสำเนา + ยังไม่ถึงสิ้นปี → สร้าง + ตั้งทริกเกอร์รายวัน; มีสำเนาแล้ว → ตรวจว่าทริกเกอร์ยังอยู่ (ตรวจวันละครั้ง)
// ล้มเหลวแล้วเว้น 10 นาทีก่อนลองใหม่ (RENEWAL_ARCHIVE_AUTO_TRY) ไม่ให้ทุกคำขอช้า
function renewalArchiveAuto_() {
  try {
    if (renewalArchiveFrozen_()) return;
    var props = PropertiesService.getScriptProperties();
    var today = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd');
    if (renewalArchiveInfo_()) {
      if (props.getProperty('RENEWAL_ARCHIVE_TRIGGER_CHECK') === today) return;
      var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === RENEWAL_ARCHIVE_TRIGGER_FN; });
      if (!has) renewalArchiveTrigger_(true);
      props.setProperty('RENEWAL_ARCHIVE_TRIGGER_CHECK', today);
      return;
    }
    var last = Number(props.getProperty('RENEWAL_ARCHIVE_AUTO_TRY') || 0);
    if (Date.now() - last < 10 * 60 * 1000) return;
    props.setProperty('RENEWAL_ARCHIVE_AUTO_TRY', String(Date.now()));
    var r = syncRenewalArchiveCore_();
    if (r.status === 'success') { renewalArchiveTrigger_(true); props.setProperty('RENEWAL_ARCHIVE_TRIGGER_CHECK', today); }
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'renewalArchiveAuto_');
  }
}
function createRenewalArchive_(payload, actor) {
  if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
  var had = !!renewalArchiveInfo_();
  var r = syncRenewalArchiveCore_();
  if (r.status === 'success' && !r.frozen) { try { renewalArchiveTrigger_(true); } catch (e) { r.triggerError = e.toString(); } }
  r.existed = had;
  return r;
}
function syncRenewalArchiveCore_() {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    var info = renewalArchiveInfo_();
    if (renewalArchiveFrozen_()) {
      return info ? { status: 'success', frozen: true, archive: { at: info.at, rows: info.rows, frozen: true, url: 'https://docs.google.com/spreadsheets/d/' + info.id + '/edit' } }
        : { status: 'error', message: 'เลยวันที่ 31 ธ.ค. 2569 แล้ว สร้างสำเนาข้อมูลปี 2569 ไม่ได้ (ชีตต้นทางอาจเป็นข้อมูลปี 2570)' };
    }
    var src = renewalSheet_();
    if (!src) return { status: 'error', message: 'ไม่พบชีต "' + RENEWAL_SHEET_NAME + '"' };
    var S = src.getDataRange().getDisplayValues(), Hs = S[0], cs = renewalCols_(Hs);
    var startCol = -1; for (var h = 0; h < Hs.length; h++) if (String(Hs[h]).trim().indexOf('วันที่เริ่มต้น') === 0) { startCol = h; break; }
    var ss, out;
    if (info) { ss = SpreadsheetApp.openById(info.id); out = ss.getSheetByName(RENEWAL_ARCHIVE_SHEET); }
    if (!out) {
      ss = ss || SpreadsheetApp.create(RENEWAL_ARCHIVE_NAME);
      out = ss.getSheetByName(RENEWAL_ARCHIVE_SHEET) || ss.getSheets()[0].setName(RENEWAL_ARCHIVE_SHEET);
      out.clear();
      var hdr = Hs.concat(['_key', '_อัปเดตล่าสุด']);
      out.getRange(1, 1, 1, hdr.length).setNumberFormat('@').setValues([hdr]);
      out.setFrozenRows(1);
    }
    var A = out.getDataRange().getDisplayValues(), Ha = A[0];
    var kCol = Ha.indexOf('_key'), uCol = Ha.indexOf('_อัปเดตล่าสุด');
    // คอลัมน์สำเนา ← คอลัมน์ต้นทาง (ตามชื่อหัวตาราง)
    var map = Ha.map(function (name) { return name === '_key' || name === '_อัปเดตล่าสุด' ? -1 : Hs.indexOf(name); });
    // คำนวณคีย์ของแถวในสำเนาใหม่จากข้อมูลในแถว (คีย์รูปแบบเก่าไม่มีรหัสที่ทำการ — 2026-11-30) แถวเดิมจึงถูกอัปเดต ไม่เพิ่มซ้ำ
    var idx = {}, ca = renewalCols_(Ha);
    for (var i = 1; i < A.length; i++) {
      var k0 = ca.name >= 0 ? renewalKey_(ca.thp >= 0 ? A[i][ca.thp] : '', A[i][ca.name], ca.zip >= 0 ? A[i][ca.zip] : '') : '';
      k0 = k0 ? k0 + '|' + String(ca.svc >= 0 ? A[i][ca.svc] : '').trim() : A[i][kCol];
      if (!k0) continue;
      A[i][kCol] = k0; idx[k0] = i;
    }
    var now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
    var added = 0, updated = 0, skipped2570 = 0;
    for (var r = 1; r < S.length; r++) {
      var row = S[r];
      // คีย์รวมรหัสบริการ: ลูกค้าคนเดียวมีได้หลายแถว (เช่น ยกเลิกแล้ว + ใช้งานอยู่) ไม่ให้ทับกันเอง
      var key = renewalKey_(cs.thp >= 0 ? row[cs.thp] : '', row[cs.name], row[cs.zip]);
      if (!key) continue;
      key += '|' + String(row[cs.svc] || '').trim();
      if ((startCol >= 0 && renewalYear_(row[startCol]) >= 2027) || (cs.end >= 0 && renewalYear_(row[cs.end]) >= 2027 && renewalYear_(row[cs.end]) < 2099)) { skipped2570++; continue; }
      var rec = map.map(function (j) { return j >= 0 ? row[j] : ''; });
      rec[kCol] = key;
      if (idx.hasOwnProperty(key)) {
        var cur = A[idx[key]], same = true;
        for (var c = 0; c < rec.length; c++) if (c !== uCol && String(cur[c]) !== String(rec[c])) { same = false; break; }
        if (!same) { rec[uCol] = now; A[idx[key]] = rec; updated++; }
      } else { rec[uCol] = now; idx[key] = A.length; A.push(rec); added++; }
    }
    if (added || updated || !info) {
      if (out.getMaxRows() < A.length) out.insertRowsAfter(out.getMaxRows(), A.length - out.getMaxRows());
      out.getRange(1, 1, A.length, Ha.length).setNumberFormat('@').setValues(A); // ข้อความล้วน เลขบัตร/เบอร์ไม่ถูกแปลง
    }
    PropertiesService.getScriptProperties().setProperties({ RENEWAL_ARCHIVE_SS_ID: ss.getId(), RENEWAL_ARCHIVE_AT: now, RENEWAL_ARCHIVE_ROWS: String(A.length - 1) });
    return { status: 'success', archive: { at: now, rows: A.length - 1, url: 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit' }, added: added, updated: updated, skipped2570: skipped2570 };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'syncRenewalArchiveCore_');
    return { status: 'error', message: e.toString() };
  } finally {
    try { lock.releaseLock(); } catch (e2) { }
  }
}
// หาข้อมูลเดิมปี 2569 ของลูกค้า: หมายเลข THP ตรงกัน (ถ้ามี) ไม่งั้นชื่อ + รหัสที่ทำการตรงกัน
function renewalArchiveRecord_(thpDigits, name, zip) {
  var info = renewalArchiveInfo_();
  if (!info) return null;
  var sh = SpreadsheetApp.openById(info.id).getSheetByName(RENEWAL_ARCHIVE_SHEET);
  if (!sh) return null;
  var data = sh.getDataRange().getDisplayValues();
  var c = renewalCols_(data[0]);
  // หลายแถวตรงกัน → เลือกแถวที่ไม่ใช่ "ยกเลิกสัญญา" ก่อน
  var hit = null;
  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    var t = c.thp >= 0 ? String(r[c.thp] || '').replace(/\D/g, '') : '';
    if (!(thpDigits && thpDigits.length === 8 ? t === thpDigits : (String(r[c.name] || '').trim() === name && String(r[c.zip] || '').trim() === zip))) continue;
    // ลูกค้าหลายที่ทำการ: แถวของที่ทำการเดียวกันก่อน แล้วจึงแถวที่ไม่ยกเลิก (2026-11-30)
    var sc = (String(r[c.zip] || '').trim() === String(zip || '').trim() ? 2 : 0) + (isCancelledSvc_(r[c.svc]) ? 0 : 1);
    var hs = hit ? (String(hit[c.zip] || '').trim() === String(zip || '').trim() ? 2 : 0) + (isCancelledSvc_(hit[c.svc]) ? 0 : 1) : -1;
    if (sc > hs) hit = r;
  }
  if (!hit) return { archivedAt: info.at, found: false };
  var g = function (k) { return c[k] >= 0 ? String(hit[c[k]] || '').replace(/\s+/g, ' ').trim() : ''; };
  var hdr = function (prefix) { for (var j = 0; j < data[0].length; j++) if (String(data[0][j]).trim().indexOf(prefix) === 0) return String(hit[j] || '').trim(); return ''; };
  // เลขบัตรประชาชนไม่ส่งซ้ำ (อยู่ในฟอร์มแล้ว)
  return {
    archivedAt: info.at, found: true, name: g('name'), office: g('office'), zip: g('zip'), thp: g('thp'), svc: g('svc'),
    priceStart: hdr('ค่าบริการปัจจุบันเริ่มต้น'), cod: g('cod'), start: hdr('วันที่เริ่มต้น'), end: g('end'), label: g('label'), tel: g('tel'),
    addr: [g('addr'), g('sub'), g('dist'), g('prov'), g('post')].filter(function (x) { return x && x !== '-'; }).join(' '), contact: g('contact')
  };
}

// แหล่งข้อมูลต่อสัญญา (ผู้ใช้กำหนด 2026-11-19): ถึง 31 ธ.ค. 2569 ใช้ชีตต้นทาง; ตั้งแต่ 1 ม.ค. 2570 ใช้ไฟล์สำเนาปี 2569
// Script Property RENEWAL_SOURCE = 'archive' / 'live' บังคับแหล่งได้ (ใช้ทดสอบ/แก้ปัญหา) — ไม่มีสำเนา → ใช้ชีตต้นทาง
function renewalSource_() {
  var force = PropertiesService.getScriptProperties().getProperty('RENEWAL_SOURCE');
  var useArchive = force === 'archive' || (force !== 'live' && renewalArchiveFrozen_());
  var info = useArchive ? renewalArchiveInfo_() : null;
  if (info) {
    var sh = SpreadsheetApp.openById(info.id).getSheetByName(RENEWAL_ARCHIVE_SHEET);
    if (sh) return { sheet: sh, archive: true, at: info.at };
  }
  return { sheet: renewalSheet_(), archive: false };
}

function getRenewalCustomers_(actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var enabled = renewalEnabled_(), isAdmin = renewalIsAdmin_(actor);
    if (!enabled && !isAdmin) return { status: 'success', enabled: false, isAdmin: false, data: [] };
    if (!renewalCanUse_(actor)) return { status: 'success', enabled: false, isAdmin: false, data: [] };
    var src = renewalSource_(), sh = src.sheet; // หลังสิ้นปี 2569 = ไฟล์สำเนา (ผู้ใช้กำหนด 2026-11-19)
    if (!sh) return { status: 'error', message: 'ไม่พบชีต "' + RENEWAL_SHEET_NAME + '"' };
    var data = sh.getDataRange().getDisplayValues();
    if (data.length <= 1) return { status: 'success', enabled: enabled, isAdmin: isAdmin, data: [], source: src.archive ? 'archive' : 'live' };
    var c = renewalCols_(data[0]);
    if (c.zip < 0 || c.name < 0 || c.svc < 0) return { status: 'error', message: 'หัวตารางในชีต "' + RENEWAL_SHEET_NAME + '" ไม่ตรงรูปแบบ (รหัสที่ทำการ/ชื่อลูกค้า/รหัสบริการปัจจุบัน)' };
    var out = [], seen = {};
    for (var i = 1; i < data.length; i++) {
      var r = data[i], zip = String(r[c.zip] || '').trim(), name = String(r[c.name] || '').trim();
      if (!name || !renewalActive_(r[c.svc], zip) || !renewalInScope_(actor, zip)) continue;
      var item = {
        row: i + 1, name: name, zip: zip, office: c.office >= 0 ? String(r[c.office] || '').trim() : '',
        svc: String(r[c.svc] || '').trim(), pkg: renewalPackage_(r[c.svc]), end: c.end >= 0 ? String(r[c.end] || '').trim() : ''
      };
      // สำเนาเก็บแยกตามบริการ (ลูกค้าเปลี่ยนบริการระหว่างปีมีหลายแถว) → ใช้แถวล่าสุด (อยู่ล่างกว่า) รายเดียว
      // ชีตจริง: ลูกค้ารหัส|ชื่อ เดียวกันหลายแถวที่ใช้งาน (เช่นเปลี่ยนบริการ) = รายเดียว ใช้แถวล่าสุด ตรงกับไฟล์สัญญา 1 ไฟล์ (ผู้ใช้เลือก 2026-11-24)
      var k = src.archive ? renewalKey_(c.thp >= 0 ? r[c.thp] : '', name, zip) : 'n|' + zip + '|' + name.replace(/\s+/g, ' ');
      if (k && seen.hasOwnProperty(k)) { out[seen[k]] = item; continue; }
      if (k) seen[k] = out.length;
      out.push(item);
    }
    out.sort(function (a, b) { return a.name.localeCompare(b.name, 'th'); });
    renewalArchiveAuto_(); // เริ่มเก็บ/ดูแลสำเนาปี 2569 อัตโนมัติ
    var arc = isAdmin ? renewalArchiveInfo_() : null;
    // url ส่งเฉพาะ admin (ผู้ใช้ขอ 2026-11-19: มีช่องทางเปิดดูสำเนา เฉพาะ admin) — ไฟล์ไม่แชร์ เปิดได้เฉพาะบัญชี Google ที่มีสิทธิ์
    return { status: 'success', enabled: enabled, isAdmin: isAdmin, data: out, source: src.archive ? 'archive' : 'live', sourceAt: src.archive ? src.at : '', archive: arc ? { at: arc.at, rows: arc.rows, frozen: renewalArchiveFrozen_(), url: 'https://docs.google.com/spreadsheets/d/' + arc.id + '/edit' } : null };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getRenewalCustomers_');
    return { status: 'error', message: e.toString() };
  }
}

function getRenewalCustomer_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    if (!renewalCanUse_(actor)) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์ต่อสัญญา' };
    if (!renewalEnabled_() && !renewalIsAdmin_(actor)) return { status: 'error', message: 'ฟังก์ชันต่อสัญญาปิดอยู่ (ผู้ดูแลระบบปิดไว้)' };
    var row = Number(payload && payload.row);
    var src = renewalSource_(), sh = src.sheet; // หลังสิ้นปี 2569 = ไฟล์สำเนา (เลขแถวอ้างอิงแหล่งเดียวกับรายชื่อ)
    if (!sh) return { status: 'error', message: 'ไม่พบชีต "' + RENEWAL_SHEET_NAME + '"' };
    if (!(row >= 2 && row <= sh.getLastRow() && Math.floor(row) === row)) return { status: 'error', message: 'ไม่พบข้อมูลลูกค้า' };
    var lastCol = sh.getLastColumn();
    var header = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    var r = sh.getRange(row, 1, 1, lastCol).getDisplayValues()[0];
    var c = renewalCols_(header);
    var get = function (k) { return c[k] >= 0 ? String(r[c[k]] || '').replace(/\s+/g, ' ').trim() : ''; };
    var name = get('name'), zip = get('zip');
    // ป้องกันแถวเลื่อน (มีคนแทรก/ลบแถวระหว่างเลือก): ชื่อต้องตรงกับที่เลือก
    if (payload.name && String(payload.name).trim() !== name) return { status: 'error', message: 'ข้อมูลในชีตเปลี่ยนไปแล้ว กรุณาโหลดรายชื่อใหม่' };
    if (!renewalActive_(get('svc'), zip)) return { status: 'error', message: 'ลูกค้ารายนี้ไม่ได้ใช้งานอยู่ (ยกเลิกสัญญา)' };
    if (!renewalInScope_(actor, zip)) return { status: 'error', message: 'ไม่มีสิทธิ์ดูข้อมูลลูกค้าของที่ทำการอื่น' };
    var data = renewalRowData_(c, r);
    // คอลัมน์ที่ระบบเขียนกลับหลังสร้างสัญญา (RENEWAL_EXTRA_COLS) — ดึงมาเติมฟอร์มด้วย (ผู้ใช้ขอ 2026-12-04: ดึงข้อมูลมาทั้งหมด)
    var hx = function (h) { var j = header.indexOf(h); var v = j >= 0 ? String(r[j] || '').replace(/\s+/g, ' ').trim() : ''; return v === '-' ? '' : v; };
    data.goods = hx('ประเภทสิ่งของที่ฝากส่ง'); data.email = hx('Email'); data.walletTel = hx('เบอร์ Wallet@post').replace(/\D/g, '');
    data.walletName = hx('ชื่อเจ้าของ Wallet@post'); data.building = hx('อาคาร'); data.road = hx('ถนน');
    // สัญญาที่เคยสร้างในระบบ (ทะเบียนปี 2570): ปริมาณขั้นต่ำ + อัตรา 30 ช่วง (อัตราพิเศษ) + ข้อมูลที่ชีตรายชื่อไม่มี — ล้มเหลวไม่กระทบ
    try { data.reg = contractRegisterPrev_(data.thp.replace(/\D/g, ''), name, zip); } catch (eReg) { data.reg = null; }
    data.prev = renewalArchiveRecord_(data.thp.replace(/\D/g, ''), name, zip); // ข้อมูลเดิมปี 2569 จากสำเนาถาวร (null = ยังไม่มีสำเนา)
    return { status: 'success', data: data };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getRenewalCustomer_');
    return { status: 'error', message: e.toString() };
  }
}

// แถวลูกค้าในชีตรายชื่อ → ข้อมูลสำหรับเติมสัญญา (ใช้ทั้งเลือกรายเดียวและสร้างทั้งที่ทำการ)
function renewalRowData_(c, r) {
    var get = function (k) { return c[k] >= 0 ? String(r[c[k]] || '').replace(/\s+/g, ' ').trim() : ''; };
    var name = get('name'), zip = get('zip');
    var clean = function (v) { return v === '-' ? '' : v; };
    var strip = function (v, re) { return clean(v).replace(re, '').trim(); };
    // customer_contact = "ชื่อ สกุล 0xx-xxx-xxxx" → แยกชื่อกับเบอร์
    var contact = clean(get('contact')), cTel = '', cName = contact;
    var tm = /(0[\d\- ]{7,13}\d)\s*$/.exec(contact);
    if (tm) { cTel = tm[1].replace(/\D/g, ''); cName = contact.slice(0, tm.index).trim(); }
    var thp = get('thp').replace(/\D/g, '');
    var cod = (/^(\d+(?:\.\d+)?)\s*%?$/.exec(get('cod')) || [])[1] || '';
    return {
        name: name, zip: zip, office: get('office'), svc: get('svc'), pkg: renewalPackage_(get('svc')),
        thp: thp.length === 8 ? 'THP-' + thp : '', cod: cod ? String(Number(cod)) : '',
        label: clean(get('label')), tel: clean(get('tel')).replace(/\D/g, ''), idcard: get('idcard').replace(/\D/g, ''),
        addr: clean(get('addr')), subdistrict: strip(get('sub'), /^(ต\.|ตำบล|แขวง)\s*/), district: strip(get('dist'), /^(อ\.|อำเภอ|เขต)\s*/),
        province: strip(get('prov'), /^(จ\.|จังหวัด)\s*/), postcode: get('post').replace(/\D/g, '').slice(0, 5),
        contactName: cName, contactTel: cTel
    };
}

// ==========================================
// 📦 สร้างสัญญาทั้งที่ทำการ (admin เท่านั้น — ผู้ใช้ขอ 2026-11-20)
// ==========================================
// หน้าเว็บ: getRenewalBulk(zip) → สร้าง PDF ทีละราย (เลขที่หนังสือ ช่อง 2 = รหัสไปรษณีย์, ช่อง 3 ว่าง, ที่ทำการตามรหัสไปรษณีย์, ข้อมูลอื่นตามชีต ว่าง = ว่าง)
//          → generateContractBulk ทีละราย: เก็บ PDF + บันทึก/อัปเดตทะเบียน "ปี 2570"
// ไฟล์เก็บที่ "สัญญาที่สร้างจากระบบ / จังหวัด / ที่ทำการ (รหัสไปรษณีย์)" (ใช้กับสัญญาที่สร้างรายเดียวด้วย)
var CONTRACT_PROVINCE_BY_ZIP2 = {
  '10': 'กรุงเทพมหานคร', '11': 'นนทบุรี', '12': 'ปทุมธานี', '13': 'พระนครศรีอยุธยา', '14': 'อ่างทอง', '15': 'ลพบุรี', '16': 'สิงห์บุรี', '17': 'ชัยนาท', '18': 'สระบุรี',
  '20': 'ชลบุรี', '21': 'ระยอง', '22': 'จันทบุรี', '23': 'ตราด', '24': 'ฉะเชิงเทรา', '25': 'ปราจีนบุรี', '26': 'นครนายก', '27': 'สระแก้ว',
  '30': 'นครราชสีมา', '31': 'บุรีรัมย์', '32': 'สุรินทร์', '33': 'ศรีสะเกษ', '34': 'อุบลราชธานี', '35': 'ยโสธร', '36': 'ชัยภูมิ', '37': 'อำนาจเจริญ', '38': 'บึงกาฬ', '39': 'หนองบัวลำภู',
  '40': 'ขอนแก่น', '41': 'อุดรธานี', '42': 'เลย', '43': 'หนองคาย', '44': 'มหาสารคาม', '45': 'ร้อยเอ็ด', '46': 'กาฬสินธุ์', '47': 'สกลนคร', '48': 'นครพนม', '49': 'มุกดาหาร',
  '50': 'เชียงใหม่', '51': 'ลำพูน', '52': 'ลำปาง', '53': 'อุตรดิตถ์', '54': 'แพร่', '55': 'น่าน', '56': 'พะเยา', '57': 'เชียงราย', '58': 'แม่ฮ่องสอน',
  '60': 'นครสวรรค์', '61': 'อุทัยธานี', '62': 'กำแพงเพชร', '63': 'ตาก', '64': 'สุโขทัย', '65': 'พิษณุโลก', '66': 'พิจิตร', '67': 'เพชรบูรณ์',
  '70': 'ราชบุรี', '71': 'กาญจนบุรี', '72': 'สุพรรณบุรี', '73': 'นครปฐม', '74': 'สมุทรสาคร', '75': 'สมุทรสงคราม', '76': 'เพชรบุรี', '77': 'ประจวบคีรีขันธ์',
  '80': 'นครศรีธรรมราช', '81': 'กระบี่', '82': 'พังงา', '83': 'ภูเก็ต', '84': 'สุราษฎร์ธานี', '85': 'ระนอง', '86': 'ชุมพร',
  '90': 'สงขลา', '91': 'สตูล', '92': 'ตรัง', '93': 'พัทลุง', '94': 'ปัตตานี', '95': 'ยะลา', '96': 'นราธิวาส'
};
// รหัสที่ทำการพิเศษ (ไม่ใช่รหัสไปรษณีย์ปกติ เลข 2 หลักแรกไม่ใช่จังหวัด) — ผู้ใช้กำหนด 2026-11-20
var CONTRACT_PROVINCE_BY_ZIP_EXACT = {
  '00074': 'อุบลราชธานี', '00086': 'อุบลราชธานี', '00129': 'อุบลราชธานี', '00166': 'มุกดาหาร', '00181': 'มุกดาหาร',
  '00320': 'อุบลราชธานี', '00343': 'นครพนม', '00361': 'อุบลราชธานี', '09096': 'อุบลราชธานี', '09237': 'อุบลราชธานี'
};
function contractProvinceOfZip_(zip) {
  zip = String(zip || '').trim();
  return CONTRACT_PROVINCE_BY_ZIP_EXACT[zip] || CONTRACT_PROVINCE_BY_ZIP2[zip.substring(0, 2)] || '';
}
function contractSafeName_(s) { return String(s || '').replace(/[\\\/:*?"<>|\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 80); }
// โฟลเดอร์ จังหวัด / ที่ทำการ (รหัสไปรษณีย์) ใต้ base — หาโฟลเดอร์ที่ทำการจาก "(รหัส)" ท้ายชื่อ (ชื่อที่ทำการเขียนต่างกันได้) ไม่มีรหัสที่ถูกต้อง = base
function contractOfficeFolder_(base, zip, office) {
  zip = String(zip || '').trim();
  if (!/^\d{5}$/.test(zip)) return base;
  var prov = contractProvinceOfZip_(zip) || 'จังหวัดอื่น';
  var pit = base.getFoldersByName(prov), pf = null;
  while (pit.hasNext()) { var f0 = pit.next(); if (!f0.isTrashed()) { pf = f0; break; } }
  if (!pf) pf = base.createFolder(prov);
  var tail = '(' + zip + ')';
  var nm = contractSafeName_(office).replace(/\(\d{5}\)$/, '').trim();
  if (zip.charAt(0) === '0') nm = nm.replace(/^ปณ\.\s*/, ''); // รหัสขึ้นต้นด้วย 0 ไม่ใส่ ปณ. (ผู้ใช้กำหนด 2026-11-20)
  var want = (nm ? nm + ' ' : '') + tail;
  var it = pf.getFolders();
  while (it.hasNext()) {
    var f = it.next();
    if (f.isTrashed() || f.getName().slice(-tail.length) !== tail) continue;
    if (zip.charAt(0) === '0' && /^ปณ\./.test(f.getName())) f.setName(f.getName().replace(/^ปณ\.\s*/, '')); // โฟลเดอร์เดิมที่มี ปณ. → เอาออก
    return f;
  }
  return pf.createFolder(want);
}

function getRenewalBulk_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var zip = String(payload && payload.zip || '').trim(), all = !!(payload && payload.all === true); // all = ทุกที่ทำการ (ผู้ใช้ขอ 2026-11-20)
    if (!all && !/^\d{5}$/.test(zip)) return { status: 'error', message: 'กรุณาเลือกรหัสไปรษณีย์ที่ทำการ' };
    var src = renewalSource_(), sh = src.sheet;
    if (!sh) return { status: 'error', message: 'ไม่พบชีต "' + RENEWAL_SHEET_NAME + '"' };
    var data = sh.getDataRange().getDisplayValues();
    var c = renewalCols_(data[0]);
    var out = [], seen = {};
    for (var i = 1; i < data.length; i++) {
      var r = data[i], z = String(r[c.zip] || '').trim(), name = String(r[c.name] || '').trim();
      if ((all ? !/^\d{5}$/.test(z) : z !== zip) || !name || !renewalActive_(r[c.svc], z)) continue;
      var item = renewalRowData_(c, r); item.row = i + 1;
      // เหมือนรายชื่อ: สำเนามีหลายแถวต่อลูกค้า → ใช้แถวล่าสุด
      var k = src.archive ? renewalKey_(c.thp >= 0 ? r[c.thp] : '', name, z) : 'n|' + z + '|' + name.replace(/\s+/g, ' '); // เหมือนรายชื่อ: แถวซ้ำ = รายเดียว ใช้แถวล่าสุด
      if (k && seen.hasOwnProperty(k)) { out[seen[k]] = item; continue; }
      if (k) seen[k] = out.length;
      out.push(item);
    }
    out.sort(function (a, b) { return a.zip === b.zip ? a.name.localeCompare(b.name, 'th') : a.zip.localeCompare(b.zip); });
    return { status: 'success', data: out };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getRenewalBulk_');
    return { status: 'error', message: e.toString() };
  }
}

// ก่อนสร้างทั้งที่ทำการ: ลูกค้ารายไหนมีไฟล์สัญญาอยู่แล้ว (ผู้ใช้ขอ 2026-11-20 — ให้เลือกข้าม/สร้างทับ)
// payload.items = [{zip, name}] → { existing: [{zip, name, at, file}] } — ดูจากโฟลเดอร์ จังหวัด/ที่ทำการ (รหัส) ชื่อไฟล์ "[รหัส_]สัญญาขนส่ง_<ชื่อ>[_วันที่_เวลา].pdf"
function checkContractExisting_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var items = (payload && Array.isArray(payload.items)) ? payload.items : [];
    var base = contractOutputBase_(); if (!base) return { status: 'success', existing: [] };
    var byZip = {}; // zip → { ชื่อลูกค้า(safe): {at, file} }
    var pit = base.getFolders();
    while (pit.hasNext()) {
      var pf = pit.next(); if (pf.isTrashed()) continue;
      var oit = pf.getFolders();
      while (oit.hasNext()) {
        var of = oit.next(); if (of.isTrashed()) continue;
        var z = contractFolderZip_(of.getName()); if (!z) continue;
        var m = byZip[z] || (byZip[z] = {}), fit = of.getFiles();
        while (fit.hasNext()) {
          var f = fit.next(); if (f.isTrashed()) continue;
          var mm = /^(?:\d{5}_)?สัญญาขนส่ง_(.+?)(?:_\d{8}_\d{4})?\.pdf$/i.exec(f.getName()); if (!mm) continue;
          var at = Utilities.formatDate(f.getLastUpdated(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
          if (!m[mm[1]] || at > m[mm[1]].at) m[mm[1]] = { at: at, file: f.getName() };
        }
      }
    }
    var out = [];
    items.forEach(function (it) {
      var z = String(it && it.zip || ''), n = String(it && it.name || '');
      var hit = (byZip[z] || {})[contractSafeName_(n)];
      if (hit) out.push({ zip: z, name: n, at: hit.at, file: hit.file });
    });
    return { status: 'success', existing: out };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'checkContractExisting_');
    return { status: 'error', message: e.toString() };
  }
}

// payload = ข้อมูลสัญญา (เหมือนหน้าสร้างสัญญา) + pdf + renewal {name, zip, thp} — ไม่บังคับช่องตามฟอร์ม (ข้อมูลอ้างอิงว่าง = ว่าง)
// สร้างซ้ำ = แทนไฟล์ชื่อเดิมในโฟลเดอร์ที่ทำการ (ย้ายไฟล์เก่าไปถังขยะ) + อัปเดตแถวเดิมในทะเบียน
function generateContractBulk_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    payload = payload || {};
    var rn = payload.renewal || {}, zip = String(rn.zip || '').trim();
    var name = String((payload.customerType === 'corp' ? payload.corp_name : payload.person_name) || '').trim();
    if (!name) return { status: 'error', message: 'ไม่มีชื่อลูกค้า' };
    if (!/^\d{5}$/.test(zip)) return { status: 'error', message: 'รหัสไปรษณีย์ที่ทำการไม่ถูกต้อง' };
    var bytes = Utilities.base64Decode(String(payload.pdf || ''));
    if (!bytes.length || bytes.length > 8 * 1024 * 1024 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') return { status: 'error', message: 'ไฟล์ PDF ไม่ถูกต้อง' };
    var tpl = findContractFile_(CONTRACT_TEMPLATE_PDF_NAME);
    if (!tpl) return { status: 'error', message: 'ไม่พบไฟล์ต้นฉบับ "' + CONTRACT_TEMPLATE_PDF_NAME + '"' };
    var folder = contractOfficeFolder_(getContractOutputFolder_(tpl), zip, payload.office);
    // ชื่อไฟล์ขึ้นต้นด้วยรหัสไปรษณีย์ (ผู้ใช้ขอ 2026-11-20) — ไฟล์เดิมทั้งชื่อใหม่และชื่อแบบเก่า (ไม่มีรหัส) ย้ายไปถังขยะ
    var fileName = zip + '_สัญญาขนส่ง_' + contractSafeName_(name) + '.pdf';
    [fileName, 'สัญญาขนส่ง_' + contractSafeName_(name) + '.pdf'].forEach(function (fn) {
      var old = folder.getFilesByName(fn);
      while (old.hasNext()) { var of = old.next(); if (!of.isTrashed()) of.setTrashed(true); }
    });
    var file = folder.createFile(Utilities.newBlob(bytes, MimeType.PDF, fileName))
      .setDescription('สร้างจากระบบ THP Sales Team Reg.10 (สร้างทั้งที่ทำการ) โดย ' + actor.user + (actor.name ? ' (' + actor.name + ')' : ''));
    var reg = contractRegister_(payload, actor, file.getUrl());
    return { status: 'success', fileName: fileName, url: file.getUrl(), folderUrl: folder.getUrl(), register: reg };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'generateContractBulk_');
    return { status: 'error', message: e.toString() };
  }
}

// ==========================================
// 🗂️ ไฟล์สัญญา (เมนู "ไฟล์สัญญา" — ผู้ใช้ขอ 2026-11-20)
// ==========================================
// สิทธิ์: admin ทุกไฟล์ / ที่ทำการจังหวัด (CONTRACT_PROVINCE_HQ_ZIPS) ทั้งจังหวัดของตน / ที่ทำการอื่นเฉพาะโฟลเดอร์ (รหัสของตน)
// อ่านจากโครงสร้าง "สัญญาที่สร้างจากระบบ / จังหวัด / ที่ทำการ (รหัส)" — ไฟล์เก่าที่อยู่ชั้นบนสุด (ก่อนแยกโฟลเดอร์) เห็นเฉพาะ admin
// ไฟล์ใน Drive ไม่แชร์ให้ผู้ใช้ — หน้าเว็บขอเนื้อไฟล์ผ่าน getContractFileData (ตรวจสิทธิ์จากโฟลเดอร์ของไฟล์ทุกครั้ง)
var CONTRACT_PROVINCE_HQ_ZIPS = ['33000', '34000', '35000', '37000', '47000', '48000', '49000'];
function contractFileScope_(actor) {
  if (renewalIsAdmin_(actor)) return { all: true };
  if (!renewalCanUse_(actor)) return null;
  var zip = String(actor.zipcode || actor.user || '').trim();
  if (!/^\d{5}$/.test(zip)) return null;
  if (CONTRACT_PROVINCE_HQ_ZIPS.indexOf(zip) !== -1) return { prov: contractProvinceOfZip_(zip), zip: zip };
  return { zip: zip, only: true };
}
// กติกาเดียวกับหน้ารายได้ (ผู้ใช้กำหนด 2026-12-28): ปจ. = ทั้งจังหวัด ยกเว้น 34010 / 47010 ซึ่งเห็นเฉพาะของตนเอง
function contractZipInScope_(scope, zip) {
  if (!scope) return false;
  return !!scope.all || revInScope_(scope.zip, zip);
}
function contractOutputBase_() {
  var tpl = findContractFile_(CONTRACT_TEMPLATE_PDF_NAME);
  return tpl ? getContractOutputFolder_(tpl) : null;
}
// โฟลเดอร์ที่ทำการ → รหัสจาก "(12345)" ท้ายชื่อ
function contractFolderZip_(name) { var m = /\((\d{5})\)\s*$/.exec(String(name || '')); return m ? m[1] : ''; }
function contractFolderAllowed_(scope, provName, zip) {
  if (!scope) return false;
  if (scope.all) return true;
  if (scope.only) return zip === scope.zip;
  return provName === scope.prov && contractZipInScope_(scope, zip);
}
// ประวัติเปิดดู/ดาวน์โหลดไฟล์สัญญา (ผู้ใช้ขอ 2026-11-20) → แท็บ "ประวัติไฟล์สัญญา" ในไฟล์ทะเบียน 1Z0qQ… (สร้างอัตโนมัติ)
var CONTRACT_FILE_LOG_SHEET = 'ประวัติไฟล์สัญญา';
function contractFileLogSheet_(create) {
  var ss = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID);
  var sh = ss.getSheetByName(CONTRACT_FILE_LOG_SHEET);
  if (!sh && create) {
    sh = ss.insertSheet(CONTRACT_FILE_LOG_SHEET);
    sh.getRange(1, 1, 1, 6).setValues([['วันเวลา', 'รหัสไฟล์', 'ชื่อไฟล์', 'การใช้งาน', 'ผู้ใช้', 'ชื่อผู้ใช้']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
// { fileId: { view: {at, by}, dl: {at, by} } } — ล่าสุดของแต่ละแบบ
function contractFileLogMap_() {
  var sh = contractFileLogSheet_(false), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  var data = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getDisplayValues();
  data.forEach(function (r) {
    var id = r[1], k = r[3] === 'ดาวน์โหลด' ? 'dl' : 'view';
    if (!id || r[3] === 'ลบไฟล์') return;
    var e = out[id] || (out[id] = { nView: 0, nDl: 0 });
    if (k === 'dl') e.nDl++; else e.nView++; // จำนวนครั้ง (แดชบอร์ด — ผู้ใช้ขอ 2026-11-23)
    if (!e[k] || r[0] > e[k].at) e[k] = { at: r[0], by: r[4] };
  });
  return out;
}
// Package ของไฟล์สัญญา จากทะเบียน (CONTRACT_REGISTER_SHEET): จับด้วย id ไฟล์ในลิงก์ "ไฟล์สัญญา PDF" ก่อน ไม่พบใช้ รหัสที่ทำการ+ชื่อลูกค้า (แถวล่าสุดชนะ)
function contractFilePkgMap_() {
  var out = { byId: {}, byKey: {} };
  var sh = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID).getSheetByName(CONTRACT_REGISTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return out;
  var data = sh.getDataRange().getValues(), h = data[0].map(function (x) { return String(x).trim(); });
  var iSvc = h.indexOf('รหัสบริการปัจจุบัน'), iUrl = h.indexOf('ไฟล์สัญญา PDF'), iZip = h.indexOf('รหัสที่ทำการ'), iName = h.indexOf('ชื่อลูกค้า');
  if (iSvc < 0) return out;
  for (var r = 1; r < data.length; r++) {
    var svc = String(data[r][iSvc] || '').trim(); if (!svc) continue;
    var m = iUrl >= 0 ? /\/d\/([\w-]{10,})/.exec(String(data[r][iUrl] || '')) : null;
    if (m) out.byId[m[1]] = svc;
    if (iZip >= 0 && iName >= 0) out.byKey[String(data[r][iZip] || '').trim() + '|' + contractSafeName_(data[r][iName])] = svc;
  }
  return out;
}

// ==========================================
// 📦 ลูกค้าแต่ละ Package (เมนูย่อยใต้ สัญญาขนส่ง — ผู้ใช้ขอ 2026-11-23)
// ลูกค้า = ชีตรายชื่อ "รายชื่อ/สัญญา A1-A12" (C รหัส, D ที่ทำการ, E จังหวัด, F ชื่อ, G THP, H Package, M เริ่ม, O สิ้นสุด)
// ทีม = ชีตเป้าหมายรายได้ (รหัสที่ทำการ → ทีม) · ฝากส่ง = ชีต Tableau รายลูกค้า (จับด้วยหมายเลข THP 8 หลัก) ชิ้นงาน/รายได้ รายเดือน
// สิทธิ์เหมือนหน้าไฟล์สัญญา (contractFileScope_): admin ทั้งหมด / ที่ทำการจังหวัด ทั้งจังหวัด / ที่ทำการอื่น เฉพาะของตน
// ==========================================
var PKG_TABLEAU_SS_ID = '1k_YWc5TYbeiviinIJCJt4Aj94jAbuf4MB9qYMKsuVLs';
var PKG_TABLEAU_SHEET = 'Tableau(2.ประมาณการรายได้ แยกรายลูกค้า)';
var PKG_THAI_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
function getPackageDashboard_(actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var scope = contractFileScope_(actor);
    if (!scope) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์ดูข้อมูลลูกค้าตาม Package' };
    var listSh = renewalSheet_(); if (!listSh) return { status: 'error', message: 'ไม่พบชีตรายชื่อลูกค้า' };
    var last = listSh.getLastRow();
    var rows = last > 1 ? listSh.getRange(2, 1, last - 1, colIndex_('O')).getDisplayValues() : [];
    var thpOf = function (v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 8 ? d : ''; };
    // ทีมของที่ทำการ (ปีล่าสุดในชีตเป้าหมาย)
    var zipTeam = {}, zipTeamYear = {};
    try {
      var tg = getRevenueTargets_();
      if (tg && tg.status === 'success') tg.data.slice(1).forEach(function (t) {
        var y = parseInt(t[0], 10) || 0, z = String(t[2] || '').trim(), tm = String(t[6] || '').trim();
        if (/^\d{5}$/.test(z) && tm && (!zipTeamYear[z] || y >= zipTeamYear[z])) { zipTeam[z] = tm; zipTeamYear[z] = y; }
      });
    } catch (eT) { }
    var statCol = {}; try { statCol = pkgStatColOf_(listSh.getParent()); } catch (eSc) { }
    var customers = [], want = {}, cancelled = 0, seenCust = {};
    rows.forEach(function (r, i) {
      var zip = String(r[2] || '').replace(/\D/g, '').slice(0, 5), name = String(r[5] || '').trim();
      if (!name || !/^\d{5}$/.test(zip)) return;
      var isCancel = isCancelledSvc_(r[7]); // ไม่รวมลูกค้าที่ยกเลิกสัญญา (ผู้ใช้ขอ 2026-11-23)
      if (!contractZipInScope_(scope, zip)) return;
      if (isCancel) { cancelled++; return; }
      var thp = thpOf(r[6]);
      if (thp) want[thp] = true;
      // รายเดียวกัน = รหัส|ชื่อ|Package (ลูกค้าที่มี 2 Package เช่น A12+A13 นับทั้ง 2 สัญญา — ผู้ใช้ขอ 2026-11-24)
      var ck = zip + '|' + name.replace(/\s+/g, ' ') + '|' + String(r[7] || '').trim(), item = ({ row: i + 2, zip: zip, office: String(r[3] || '').trim(), prov: String(r[4] || '').trim() || contractProvinceOfZip_(zip), name: name, thp: thp,
        pkg: String(r[7] || '').trim(), start: String(r[12] || '').trim(), end: String(r[14] || '').trim(), team: zipTeam[zip] || '',
        sc: statCol[String(r[7] || '').trim()], ym: pkgStatYm_(r[13]), sprov: String(r[4] || '').trim() }); // sc/ym/sprov = คลิกตารางสถิติเพื่อดูรายชื่อ (2026-11-24)
      // แถวซ้ำ (รหัส|ชื่อ เดียวกัน) = รายเดียว ใช้แถวล่าสุด (ผู้ใช้เลือก 2026-11-24)
      if (seenCust.hasOwnProperty(ck)) customers[seenCust[ck]] = item; else { seenCust[ck] = customers.length; customers.push(item); }
    });
    // ข้อมูลฝากส่งรายเดือน: ship[thp][ปี ค.ศ.] = [ชิ้น ม.ค., รายได้ ม.ค., ชิ้น ก.พ., ...] (24 ค่า)
    var ship = {}, years = {}, shipErr = '';
    try {
      var tsh = SpreadsheetApp.openById(PKG_TABLEAU_SS_ID).getSheetByName(PKG_TABLEAU_SHEET);
      var tl = tsh ? tsh.getLastRow() : 0;
      if (tl > 1) {
        var td = tsh.getRange(2, 5, tl - 1, 6).getDisplayValues(); // E รหัสสมาชิก, F ระดับ, G เดือน, H ชื่อการวัดผล, I ค่า, J ปี
        td.forEach(function (r) {
          var thp = thpOf(r[0]); if (!thp || !want[thp]) return;
          var mi = PKG_THAI_MONTHS.indexOf(String(r[2] || '').trim()); if (mi < 0) return;
          var y = parseInt(r[5], 10); if (!y) return; if (y > 2500) y -= 543;
          var metric = String(r[3] || '').trim(), k = metric === 'จำนวนชิ้นงาน' ? 0 : metric === 'รายได้รวม' ? 1 : -1; if (k < 0) return;
          var v = parseFloat(String(r[4] || '').replace(/,/g, '')) || 0;
          var a = (ship[thp] || (ship[thp] = {}))[y] || (ship[thp][y] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
          a[mi * 2 + k] += v; years[y] = true;
        });
        Object.keys(ship).forEach(function (t) { Object.keys(ship[t]).forEach(function (y) { ship[t][y] = ship[t][y].map(function (v) { return Math.round(v * 100) / 100; }); }); });
      } else shipErr = 'ไม่พบข้อมูลในชีตรายได้รายลูกค้า';
    } catch (eS) { shipErr = 'อ่านข้อมูลฝากส่งไม่ได้: ' + String(eS && eS.message || eS).slice(0, 160); }
    var stat = null; try { stat = pkgContractStats_(listSh, rows, scope, statCol); } catch (eSt) { }
    return { status: 'success', customers: customers, cancelled: cancelled, stat: stat, ship: ship, years: Object.keys(years).map(Number).sort(function (a, b) { return b - a; }), shipErr: shipErr,
      scope: scope.all ? 'all' : (scope.only ? 'office' : 'province'), prov: scope.prov || '', zip: scope.zip || '',
      updatedAt: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getPackageDashboard_');
    return { status: 'error', message: e.toString() };
  }
}

// สถิติการขออนุญาตใช้ Package — นับแบบเดียวกับชีต "A1-A12 อัตราค่าบริการพิเศษเฉพาะราย" (ผู้ใช้ขอ 2026-11-24)
// นับทุกแถวของชีตรายชื่อที่ H ตรงกับ Package (A14…A1) หรือบริการพิเศษในชีต "บริการ"!A1:A5 (รวมเป็นคอลัมน์ อัตราค่าบริการพิเศษเฉพาะราย)
// รายเดือนใช้ N (เดือน/ปี ค.ศ. ของวันเริ่มสัญญา), จังหวัดใช้ E, ที่ทำการใช้ C — ลำดับ/ชื่อจังหวัดและที่ทำการตามชีตสถิติ
var PKG_STAT_COLS = ['A14 (EMS ECOM 5014)', 'A13 (EMS ECOM 5013)', 'A12', 'A11', 'A10', 'A9', 'A8', 'A7', 'A6', 'A5', 'A4', 'A3', 'A2', 'A1', 'อัตราค่าบริการพิเศษเฉพาะราย'];
// ค่าในคอลัมน์ H → ลำดับคอลัมน์สถิติ (A14…A1 / บริการพิเศษใน "บริการ"!A1:A5 → คอลัมน์สุดท้าย)
function pkgStatColOf_(ss) {
  var SPECIAL = PKG_STAT_COLS.length - 1, colOf = {};
  PKG_STAT_COLS.slice(0, SPECIAL).forEach(function (p, i) { colOf[p] = i; });
  var svc = ss.getSheetByName('บริการ');
  if (svc) svc.getRange(1, 1, 5, 1).getDisplayValues().forEach(function (r) { var s = String(r[0] || '').trim(); if (s) colOf[s] = SPECIAL; });
  colOf['อัตราค่าบริการพิเศษเฉพาะราย'] = SPECIAL;
  return colOf;
}
// N "เดือน/ปี" → "ปี ค.ศ.-เดือน" (ปี พ.ศ. แปลงให้, ปีผิด = '')
function pkgStatYm_(v) {
  var mm = /^(\d{1,2})\/(\d{4})$/.exec(String(v || '').trim()), yy = mm ? +mm[2] : 0;
  if (yy > 2400) yy -= 543;
  return mm && +mm[1] >= 1 && +mm[1] <= 12 && yy >= 2000 && yy <= 2100 ? yy + '-' + (+mm[1]) : '';
}
function pkgContractStats_(listSh, rows, scope, colOf) {
  var ss = listSh.getParent();
  colOf = colOf || pkgStatColOf_(ss);
  var zero = function () { return PKG_STAT_COLS.map(function () { return 0; }); };
  var month = {}, prov = {}, zip = {}, badDate = [];
  rows.forEach(function (r, ri) {
    var ci = colOf[String(r[7] || '').trim()]; if (ci == null) return;
    var z = String(r[2] || '').replace(/\D/g, ''); if (!z) return; z = ('00000' + z).slice(-5);
    if (!contractZipInScope_(scope, z)) return;
    // N = เดือน/ปี — บางแถวกรอกปี พ.ศ. (เช่น 6/2569) → แปลงเป็น ค.ศ.; ปีที่ไม่สมเหตุผล (พิมพ์ผิด) ไม่นับรายเดือน + แจ้งเลขแถว (แก้ 2026-11-24)
    var ym = pkgStatYm_(r[13]);
    if (ym) { var yy = ym.split('-')[0], mo = +ym.split('-')[1], y = month[yy] || (month[yy] = []); for (var k = y.length; k < 12; k++) y.push(zero()); y[mo - 1][ci]++; }
    else badDate.push(ri + 2);
    var pv = String(r[4] || '').trim(); if (pv) (prov[pv] || (prov[pv] = zero()))[ci]++;
    var zo = zip[z] || (zip[z] = { office: String(r[3] || '').trim(), c: zero() }); zo.c[ci]++;
  });
  // ลำดับ + ชื่อตามชีตสถิติ (ถ้าอ่านได้)
  var provOrder = [], zipOrder = [], zipName = {};
  var stSh = ss.getSheetByName('A1-A12 อัตราค่าบริการพิเศษเฉพาะราย');
  if (stSh && stSh.getLastRow() > 0) {
    var mode = '';
    stSh.getRange(1, 1, stSh.getLastRow(), 2).getDisplayValues().forEach(function (r) {
      var a = String(r[0] || '').trim(), b = String(r[1] || '').trim();
      if (b === 'จังหวัด') { mode = 'p'; return; }
      if (a === 'รหัสไปรษณีย์') { mode = 'z'; return; }
      if (a === 'รวม' || /^สถิติ/.test(a)) { mode = ''; return; }
      if (mode === 'p' && b) provOrder.push(b);
      if (mode === 'z' && /^\d{1,5}$/.test(a)) { var zz = ('00000' + a).slice(-5); zipOrder.push(zz); if (b) zipName[zz] = b; }
    });
  }
  // ชื่อที่ทำการให้ครบ (ผู้ใช้ขอ 2026-11-24): ชีตสถิติ → ชีตรายชื่อ (D) → ชีตอ้างอิง "ที่ทำการ" (A รหัส, C ชื่อ ปณ.)
  Object.keys(zip).forEach(function (z) { if (!zipName[z] && zip[z].office) zipName[z] = zip[z].office; });
  var missing = zipOrder.concat(Object.keys(zip)).filter(function (z) { return !zipName[z]; });
  if (missing.length) {
    try {
      var ref = SpreadsheetApp.openById('1uo2vKwNI--USPCLg_jZNmWWxbcV8aHheem4ZAfobIg4').getSheetByName('ที่ทำการ');
      if (ref && ref.getLastRow() > 1) ref.getRange(2, 1, ref.getLastRow() - 1, 3).getDisplayValues().forEach(function (r) {
        var d = String(r[0] || '').replace(/\D/g, ''), n = String(r[2] || '').trim().replace(/^(ปณ|ปจ)\./, ''); // ชีตสถิติไม่ใส่ ปณ./ปจ. นำหน้า
        if (d && n) { d = ('00000' + d).slice(-5); if (!zipName[d]) zipName[d] = n; }
      });
    } catch (eRef) { }
  }
  Object.keys(zip).forEach(function (z) { if (zipName[z]) zip[z].office = zipName[z]; });
  Object.keys(prov).sort().forEach(function (p) { if (provOrder.indexOf(p) < 0) provOrder.push(p); });
  Object.keys(zip).sort().forEach(function (z) { if (zipOrder.indexOf(z) < 0) zipOrder.push(z); });
  if (!scope.all) { provOrder = provOrder.filter(function (p) { return prov[p]; }); zipOrder = zipOrder.filter(function (z) { return zip[z]; }); }
  return { cols: PKG_STAT_COLS, month: month, badDate: badDate, prov: prov, zip: zip, zipName: zipName, provOrder: provOrder, zipOrder: zipOrder };
}

// ลูกค้าที่ยกเลิกสัญญา (ชีตรายชื่อ H = "ยกเลิกสัญญา") → { byId: {fileId:1}, byKey: {"zip|ชื่อ":1} } ใช้ตัดออกจากตัวเลขสรุป (ผู้ใช้ขอ 2026-11-23)
function contractCancelledMap_() {
  // active = ลูกค้า (รหัส|ชื่อ) ที่ยังมีแถวใช้งานอยู่ — ลูกค้าที่เปลี่ยนบริการมีแถวเก่า "ยกเลิกสัญญา" + แถวใหม่ที่ใช้งาน ต้องไม่นับเป็นยกเลิก (แก้ 2026-11-24)
  // pkgById/pkgByKey = Package (H) ของแถวที่ใช้งาน — สำรองเมื่อทะเบียนไม่มี "รหัสบริการปัจจุบัน" (ผู้ใช้ถาม 2026-11-26 ทำไมบางรายการไม่มีป้าย)
  var out = { byId: {}, byKey: {}, active: {}, pkgById: {}, pkgByKey: {} };
  var sh = renewalSheet_(); if (!sh || sh.getLastRow() < 2) return out;
  var lastCol = sh.getLastColumn(), data = sh.getRange(1, 1, sh.getLastRow(), lastCol).getDisplayValues();
  var lc = data[0].map(function (h) { return String(h).trim(); }).indexOf(CONTRACT_LINK_COL);
  var idOf = function (v) { var m = lc >= 0 ? /\/d\/([\w-]{10,})|[?&]id=([\w-]{10,})/.exec(String(v || '')) : null; return m ? (m[1] || m[2]) : ''; };
  var activeIds = {};
  for (var i = 1; i < data.length; i++) {
    var zip = String(data[i][2] || '').replace(/\D/g, '').slice(0, 5), name = String(data[i][5] || '').trim();
    if (!zip || !name) continue;
    var key = zip + '|' + contractSafeName_(name), id = lc >= 0 ? idOf(data[i][lc]) : '';
    if (isCancelledSvc_(data[i][7])) { out.byKey[key] = 1; if (id) out.byId[id] = 1; }
    else {
      out.active[key] = 1; if (id) activeIds[id] = 1;
      var pk = String(data[i][7] || '').trim();
      if (pk) { out.pkgByKey[key] = pk; if (id) out.pkgById[id] = pk; }
    }
  }
  Object.keys(out.active).forEach(function (k) { delete out.byKey[k]; });
  Object.keys(activeIds).forEach(function (k) { delete out.byId[k]; });
  return out;
}
// ส่งสัญญาฉบับใหม่ปี 2570 แล้วหรือยัง (ผู้ใช้ขอ 2026-11-26): ลูกค้าที่คอลัมน์ R (ไฟล์แนบ) ของชีตรายชื่อมีไฟล์ที่อยู่ในโฟลเดอร์
// "สัญญาขนส่ง › ปี 2570" (อัปโหลดจากหน้าเพิ่มข้อมูลลูกค้า) → { byId: {idไฟล์สัญญา: info}, byKey: {"zip|ชื่อ": info} } info = { n จำนวนไฟล์, at วันเวลาล่าสุด }
// ปีสัญญาที่ตรวจ (ผู้ใช้กำหนด 2026-12-03): ตรวจต่อสัญญาปีถัดไปช่วง พ.ย.–ธ.ค. → พ.ย.–ธ.ค. ใช้ ปี พ.ศ. ปัจจุบัน + 1, ม.ค.–ต.ค. ใช้ปี พ.ศ. ปัจจุบัน
// เช่น ธ.ค. 2569 → 2570 · ม.ค.–ต.ค. 2570 → 2570 · พ.ย. 2570 → 2571 (เวลาไทย)
var CONTRACT_SIGN_YEAR = (function () {
  var d = new Date(), y = Number(Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy')), m = Number(Utilities.formatDate(d, 'Asia/Bangkok', 'M'));
  return y + 543 + (m >= 11 ? 1 : 0);
})();
// เปิด/ดาวน์โหลดไฟล์สัญญาฉบับใหม่ที่แนบ (ผู้ใช้ขอ 2026-11-29) — ไฟล์ต้องอยู่ในโฟลเดอร์ ปี 2570 และแนบอยู่ในแถวลูกค้า
// สิทธิ์: admin ทั้งหมด / ที่ทำการจังหวัด = แถวในจังหวัด / ที่ทำการ = แถวของตน (เหมือนไฟล์สัญญา)
function getSignedFileData_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var scope = contractFileScope_(actor);
    if (!scope) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์ดูไฟล์สัญญา' };
    var id = String(payload && payload.id || '');
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่พบไฟล์' };
    var zips = Object.keys((contractSignedMap_().zipsById || {})[id] || {});
    if (!zips.length) return { status: 'error', message: 'ไม่พบไฟล์แนบนี้ในโฟลเดอร์ ปี ' + CONTRACT_SIGN_YEAR };
    var ok = !!scope.all || zips.some(function (z) { return contractZipInScope_(scope, z); });
    if (!ok) return { status: 'error', message: 'ไม่มีสิทธิ์ดูไฟล์นี้' };
    var f = DriveApp.getFileById(id);
    if (f.isTrashed()) return { status: 'error', message: 'ไฟล์ถูกลบแล้ว' };
    if (f.getSize() > 20 * 1024 * 1024) return { status: 'error', message: 'ไฟล์ใหญ่เกิน 20 MB เปิดผ่านระบบไม่ได้' };
    var blob = f.getBlob();
    return { status: 'success', name: f.getName(), mime: blob.getContentType() || f.getMimeType(), data: Utilities.base64Encode(blob.getBytes()) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getSignedFileData_');
    return { status: 'error', message: e.toString() };
  }
}
// ชื่อสำหรับจับคู่ไฟล์สัญญากับแถวลูกค้า: ตัดคำนำหน้าชื่อ และวันเวลาที่ต่อท้ายชื่อไฟล์ (เช่น "นางสาวนิภา ด้วงโต้ด_20261125_1633" → "นิภา ด้วงโต้ด")
function signKeyName_(name) {
  return contractSafeName_(String(name || '').replace(/_\d{8}_\d{4,6}$/, '').replace(/^\s*(นางสาว|นาง|นาย|น\.ส\.|ด\.ช\.|ด\.ญ\.)\s*/, ''));
}
// ===== ย้ายไฟล์ฉบับใหม่ที่แนบผิดที่ทำการ (ผู้ใช้ขอ 2026-11-29) =====
// ต่อท้ายชิปไฟล์ในคอลัมน์ R ของแถว (คงชิป/ข้อความเดิม ไม่ได้ → สร้างช่องใหม่จากลิงก์ทั้งหมด) — คืน '' เมื่อสำเร็จ
function customerListAppendChip_(listSh, row, uri) {
  var errs = [], val = customerListCell_(listSh, row, errs);
  if (!val) return 'อ่านช่องไฟล์แนบไม่ได้: ' + errs.join(' | ');
  var text = String((val.userEnteredValue && val.userEnteredValue.stringValue) || '');
  var runs = (val.chipRuns || []).filter(function (r) { return r.chip; }).map(function (r) { return { startIndex: r.startIndex || 0, chip: r.chip }; });
  var t1 = text ? text + '\n@' : '@';
  var err = customerListHasTextLinks_(val) ? 'มีลิงก์ข้อความเดิม' : customerListWriteChips_(listSh, row, t1, runs.concat([{ startIndex: t1.length - 1, chip: { richLinkProperties: { uri: uri } } }]));
  if (!err) return '';
  var uris = customerListAttachments_(listSh, row).map(function (f) { return f.url; }).filter(function (u) { return u !== uri; }).concat([uri]);
  return customerListWriteFiles_(listSh, row, uris);
}
// เอาไฟล์ id ออกจากช่อง R ของแถว (ไฟล์อื่นคงไว้ เป็นชิปละบรรทัด)
function customerListRemoveChip_(listSh, row, id) {
  var keep = customerListAttachments_(listSh, row).filter(function (f) { return f.id !== id; }).map(function (f) { return f.url; });
  return customerListWriteFiles_(listSh, row, keep);
}
// payload = { id: ไฟล์แนบ, toZip: รหัสที่ทำการปลายทาง, toName: ชื่อลูกค้า (จากไฟล์สัญญาปลายทาง) }
function moveSignedAttachment_(payload, actor) {
  var lock = { releaseLock: function () { } }; // custLock_ (2026-12-09)
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin) หรือผู้คีย์ข้อมูลลูกค้า' };
    payload = payload || {};
    var id = String(payload.id || ''), toZip = String(payload.toZip || '').trim(), toKey = signKeyName_(payload.toName);
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่พบไฟล์' };
    if (!/^\d{5}$/.test(toZip) || !toKey) return { status: 'error', message: 'กรุณาระบุรหัสที่ทำการ 5 หลักและชื่อลูกค้า' };
    var lk = custLock_(60000); if (!lk) return { status: 'error', code: 'LOCK', message: CUST_LOCK_MSG }; lock = { releaseLock: lk.release };
    var map = contractSignedMap_(), from = (map.rowsById || {})[id] || [];
    if (!from.length) return { status: 'error', message: 'ไม่พบไฟล์นี้ในคอลัมน์ไฟล์แนบของชีตรายชื่อ' };
    var listSh = renewalSheet_(), data = listSh.getRange(1, 1, listSh.getLastRow(), 8).getDisplayValues();
    var to = -1, toLive = false;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][2] || '').replace(/\D/g, '').slice(0, 5) !== toZip || signKeyName_(data[i][5]) !== toKey) continue;
      var live = !isCancelledSvc_(data[i][7]);
      if (to < 0 || live || !toLive) { to = i + 1; toLive = live; }
    }
    if (to < 0) return { status: 'error', message: 'ไม่พบแถวลูกค้า "' + payload.toName + '" ของที่ทำการ ' + toZip + ' ในชีตรายชื่อ' };
    if (from.indexOf(to) !== -1 && from.length === 1) return { status: 'error', message: 'ไฟล์อยู่ที่แถวของที่ทำการ ' + toZip + ' อยู่แล้ว' };
    var err = customerListAppendChip_(listSh, to, 'https://drive.google.com/file/d/' + id + '/view');
    if (err) return { status: 'error', message: 'เพิ่มไฟล์ในแถวปลายทางไม่ได้: ' + err };
    var moved = [];
    from.forEach(function (r) { if (r === to) return; var e = customerListRemoveChip_(listSh, r, id); if (!e) moved.push(r); else err = e; });
    SpreadsheetApp.flush();
    if (err) return { status: 'error', message: 'เพิ่มที่แถวปลายทางแล้ว แต่ลบออกจากแถวเดิมไม่ได้: ' + err + ' — กรุณาลบชิปในคอลัมน์ R ของแถวเดิมเอง' };
    return { status: 'success', toRow: to, fromRows: moved };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'moveSignedAttachment_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
function contractSignedMap_() {
  var out = { byId: {}, byKey: {}, files: 0, zipsById: {}, rowsById: {}, info: {} }; // rowsById: ไฟล์แนบ → แถวในชีตรายชื่อที่แนบ (ใช้ย้ายที่ทำการ) // zipsById: ไฟล์แนบ → รหัสที่ทำการของแถวที่แนบ (ใช้ตรวจสิทธิ์เปิดไฟล์)
  var yFiles = {}, fit = DriveApp.getFolderById(CUSTOMER_ATTACH_BASE_ID).getFoldersByName('ปี ' + CONTRACT_SIGN_YEAR);
  while (fit.hasNext()) {
    var fo = fit.next(); if (fo.isTrashed()) continue;
    var it = fo.getFiles();
    while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) { yFiles[f.getId()] = { at: Utilities.formatDate(f.getDateCreated(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), name: f.getName(), mime: f.getMimeType() }; out.files++; } }
  }
  if (!out.files) return out;
  var sh = renewalSheet_(); if (!sh || sh.getLastRow() < 2) return out;
  var last = sh.getLastRow(), data = sh.getRange(1, 1, last, sh.getLastColumn()).getDisplayValues();
  var lc = data[0].map(function (h) { return String(h).trim(); }).indexOf(CONTRACT_LINK_COL);
  var idRe = /\/d\/([\w-]{10,})|[?&]id=([\w-]{10,})/;
  var idOf = function (v) { var m = idRe.exec(String(v || '')); return m ? (m[1] || m[2]) : ''; };
  // คอลัมน์ R ทั้งคอลัมน์ผ่าน Sheets API (ชิปไฟล์อ่านด้วย SpreadsheetApp ไม่ได้)
  var range = "'" + sh.getName().replace(/'/g, "''") + "'!R2:R" + last, ssId = sh.getParent().getId();
  var FIELDS = 'sheets.data.rowData.values(chipRuns.chip.richLinkProperties.uri,hyperlink,textFormatRuns.format.link.uri)', api = null;
  try { if (typeof Sheets !== 'undefined') api = Sheets.Spreadsheets.get(ssId, { ranges: [range], includeGridData: true, fields: FIELDS }); } catch (eA) { }
  if (!api) {
    var resp = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + ssId + '?includeGridData=true&ranges=' + encodeURIComponent(range) + '&fields=' + encodeURIComponent(FIELDS),
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) throw new Error('อ่านคอลัมน์ไฟล์แนบไม่ได้ HTTP ' + resp.getResponseCode());
    api = JSON.parse(resp.getContentText());
  }
  var rd = ((((api.sheets || [])[0] || {}).data || [])[0] || {}).rowData || [];
  rd.forEach(function (r, i) {
    var cell = ((r || {}).values || [])[0] || {}, ids = {};
    (cell.chipRuns || []).forEach(function (c) { var u = c.chip && c.chip.richLinkProperties && c.chip.richLinkProperties.uri; if (u) ids[idOf(u)] = 1; });
    (cell.textFormatRuns || []).forEach(function (t) { var u = t.format && t.format.link && t.format.link.uri; if (u) ids[idOf(u)] = 1; });
    if (cell.hyperlink) ids[idOf(cell.hyperlink)] = 1;
    var hit = Object.keys(ids).filter(function (id) { return id && yFiles[id]; });
    if (!hit.length) return;
    var row = data[i + 1] || [], zip = String(row[2] || '').replace(/\D/g, '').slice(0, 5), name = String(row[5] || '').trim();
    var info = { n: hit.length, at: hit.map(function (id) { return yFiles[id].at; }).sort().pop(),
      files: hit.map(function (id) { return { id: id, name: yFiles[id].name, at: yFiles[id].at, mime: yFiles[id].mime }; }) };
    hit.forEach(function (id) { (out.zipsById[id] || (out.zipsById[id] = {}))[zip] = 1; (out.rowsById[id] || (out.rowsById[id] = [])).push(i + 2); out.info[id] = { id: id, name: yFiles[id].name, at: yFiles[id].at, mime: yFiles[id].mime }; });
    var put = function (map, k) {
      var o = map[k]; if (!o) { map[k] = { n: info.n, at: info.at, files: info.files.slice() }; return; }
      info.files.forEach(function (x) { if (!o.files.some(function (y) { return y.id === x.id; })) { o.files.push(x); o.n++; } });
      if (info.at > o.at) o.at = info.at;
    };
    var sk = signKeyName_(name);
    // ลิงก์ไฟล์สัญญาในแถว: จำรหัสที่ทำการของแถวไว้ — นับให้ไฟล์สัญญาได้เฉพาะที่ทำการเดียวกัน (ผู้ใช้แจ้ง 2026-11-29 ไฟล์ของ 48170 ไปโผล่ที่ 48160)
    var cid = lc >= 0 ? idOf(row[lc]) : ''; if (cid) { put(out.byId, cid); (out.byId[cid].zips || (out.byId[cid].zips = {}))[zip] = 1; }
    // byKey (ชื่อ+รหัส) เป็นทางสำรอง: จำลิงก์สัญญาของแถวไว้ (cids) — ถ้าไฟล์สัญญานั้นอยู่ในรายการแล้ว จะไม่ใช้ชื่อจับกับไฟล์สัญญาอื่น (แก้ 2026-11-30: ไฟล์แนบเดียวโผล่ 2 สัญญาชื่อเดียวกัน)
    if (zip && sk) { var kk = zip + '|' + sk; put(out.byKey, kk); if (cid) (out.byKey[kk].cids || (out.byKey[kk].cids = {}))[cid] = 1; }
  });
  return out;
}
// ===== สรุปภาพรวม ปข.10 สำหรับ popup สัญญาปี 2570 (ผู้ใช้ขอ 2026-11-30: ข้อมูลเดียวกันทุกผู้ใช้ แสดงทันทีจากค่าที่บันทึกไว้) =====
// เก็บแค่ตัวเลขรวม (ไม่มีชื่อลูกค้า) ใน Script Properties — อัปเดตทุกครั้งที่ admin โหลดรายการไฟล์สัญญา หรือเมื่อค่าเก่าเกิน 20 นาที
var CONTRACT_PROMO_SUM_KEY = 'PROMO_SUM_2570';
function contractPromoSumFrom_(data) {
  var o = { n: 0, s: 0, nr: 0, d: 0, at: Date.now(), z: {} }; // z = รายที่ทำการ { zip: [ทั้งหมด, ดำเนินการแล้ว] } → Dashboard รายทีม (2026-12-08)
  (data || []).forEach(function (f) {
    if (f.cancelled || f.superseded) return; o.n++; if (f.signed) o.s++; else if (f.noRenew) o.nr++;
    var z = String(f.zip || ''); if (/^\d{5}$/.test(z)) { var a = o.z[z] || (o.z[z] = [0, 0]); a[0]++; if (f.signed || f.noRenew) a[1]++; }
  });
  o.d = o.s + o.nr; return o;
}
function getContractPromoSummary_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var props = PropertiesService.getScriptProperties(), sum = null;
    try { sum = JSON.parse(props.getProperty(CONTRACT_PROMO_SUM_KEY) || 'null'); } catch (eP) { }
    if (!sum || !(Date.now() - sum.at < 20 * 60 * 1000) || (payload && payload.force)) {
      var r = listContractFiles_({ user: 'admin', name: 'popup summary' }); // คำนวณทั้ง ปข.10 (บันทึกค่าใน listContractFiles_)
      if (r && r.status === 'success') { try { sum = JSON.parse(props.getProperty(CONTRACT_PROMO_SUM_KEY) || 'null'); } catch (eP2) { } }
    }
    if (!sum) return { status: 'error', message: 'ยังไม่มีข้อมูลสรุป' };
    return { status: 'success', sum: sum };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getContractPromoSummary_');
    return { status: 'error', message: e.toString() };
  }
}
// ===== แจ้ง "ไม่ต่อสัญญาปี 2570" (ผู้ใช้ขอ 2026-11-30) =====
// เก็บเป็นประวัติในแท็บ "ไม่ต่อสัญญา" ไฟล์ทะเบียน (เพิ่มแถวทุกครั้ง แถวล่าสุดของลูกค้าเป็นสถานะปัจจุบัน — กดยกเลิกได้)
// คีย์ = รหัสที่ทำการ|ชื่อลูกค้า (signKeyName_) → ใช้ได้แม้สร้างไฟล์สัญญาใหม่
var CONTRACT_NORENEW_SHEET = 'ไม่ต่อสัญญา';
function contractNoRenewSheet_(create) {
  var ss = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID);
  var sh = ss.getSheetByName(CONTRACT_NORENEW_SHEET);
  if (!sh && create) {
    sh = ss.insertSheet(CONTRACT_NORENEW_SHEET);
    sh.getRange(1, 1, 1, 8).setValues([['วันเวลา', 'คีย์ลูกค้า', 'รหัสไฟล์', 'ชื่อไฟล์', 'สถานะ', 'ปีสัญญา', 'ผู้ใช้', 'ชื่อผู้ใช้']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function contractNoRenewKey_(zip, fileName) {
  return String(zip || '') + '|' + signKeyName_(String(fileName || '').replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, ''));
}
// { คีย์: { at, by } } เฉพาะลูกค้าที่สถานะล่าสุด = ไม่ต่อสัญญา
function contractNoRenewMap_() {
  var sh = contractNoRenewSheet_(false), last = {}, out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().forEach(function (r) {
    if (!r[1] || String(r[5]) !== String(CONTRACT_SIGN_YEAR)) return;
    if (!last[r[1]] || r[0] >= last[r[1]].at) last[r[1]] = { at: r[0], on: r[4] === 'ไม่ต่อสัญญา', by: r[6] };
  });
  Object.keys(last).forEach(function (k) { if (last[k].on) out[k] = { at: last[k].at, by: last[k].by }; });
  return out;
}
// payload = { id: ไฟล์สัญญา, on: true = ไม่ต่อสัญญา / false = ยกเลิก } — ทุกคนที่มีสิทธิ์เห็นไฟล์นั้น (ที่ทำการของตน / ปจ. ในจังหวัด / admin)
function setContractNoRenew_(payload, actor) {
  var lock = LockService.getScriptLock();
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var scope = contractFileScope_(actor);
    if (!scope) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์' };
    var id = String(payload && payload.id || ''), on = !!(payload && payload.on);
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่พบไฟล์' };
    var f; try { f = DriveApp.getFileById(id); } catch (e0) { return { status: 'error', message: 'ไม่พบไฟล์' }; }
    if (f.isTrashed() || f.getMimeType() !== MimeType.PDF) return { status: 'error', message: 'ไม่พบไฟล์' };
    var par = f.getParents(), zip = par.hasNext() ? contractFolderZip_(par.next().getName()) : '';
    if (!/^\d{5}$/.test(zip)) return { status: 'error', message: 'ไม่พบที่ทำการของไฟล์นี้' };
    if (!contractFolderAllowed_(scope, contractProvinceOfZip_(zip), zip)) return { status: 'error', message: 'ไม่มีสิทธิ์แก้ไขไฟล์นี้' };
    var key = contractNoRenewKey_(zip, f.getName());
    // ไม่รอ Script Lock รวม (บั๊ก 2026-12-08: "หมดเวลาการล็อก" เพราะงานบันทึกลงชีต/สร้างสัญญาถือล็อกนาน)
    // appendRow เป็นการเขียนแบบ atomic อยู่แล้ว — ลองล็อกสั้น ๆ เพื่อกันสร้างแท็บซ้ำครั้งแรกเท่านั้น ได้หรือไม่ได้ก็บันทึกต่อ
    try { lock.tryLock(3000); } catch (eTL) { }
    var at =Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
    contractNoRenewSheet_(true).appendRow(["'" + at, key, id, f.getName(), on ? 'ไม่ต่อสัญญา' : 'ยกเลิก', CONTRACT_SIGN_YEAR, String(actor.user), String(actor.name || '')]);
    return { status: 'success', key: key, on: on, at: at, by: String(actor.user) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'setContractNoRenew_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// ไฟล์สัญญาที่เห็นได้เฉพาะ admin (ผู้ใช้ขอ 2026-11-26): Package A1–A10 และอัตราพิเศษเฉพาะราย/บริการพิเศษอื่น
// = มี Package ในทะเบียนแต่ไม่ใช่ A11–A14 · ไม่มี Package ในทะเบียน = เห็นตามสิทธิ์ปกติ
// 2026-12-04 ผู้ใช้ขอ "ทุก user เห็นเอกสารทุก Package" → ไม่จำกัดตาม Package แล้ว (ยังเห็นตามขอบเขตที่ทำการ/จังหวัดของผู้ใช้เหมือนเดิม)
function contractPkgAdminOnly_(pkg) {
  return false;
}
function listContractFiles_(actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var scope = contractFileScope_(actor);
    if (!scope) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์ดูไฟล์สัญญา' };
    var base = contractOutputBase_();
    if (!base) return { status: 'error', message: 'ไม่พบโฟลเดอร์เก็บสัญญา' };
    var out = [], me = String(actor.user).trim().toLowerCase();
    var add = function (f, prov, office, zip) {
      if (f.isTrashed() || f.getMimeType() !== MimeType.PDF) return;
      var o = { id: f.getId(), name: f.getName(), prov: prov, office: office, zip: zip, at: Utilities.formatDate(f.getLastUpdated(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), size: f.getSize() };
      // ไฟล์ที่สร้างเองจากเมนูสร้างสัญญา: ผู้สร้าง (หรือ admin) ลบได้ (ผู้ใช้ขอ 2026-12-01) — อ่านคำอธิบายเฉพาะไฟล์ชื่อแบบสร้างเอง
      if (CONTRACT_SELF_FILE_RE.test(o.name)) o.canDel = !!scope.all || contractFileCreator_(f) === me;
      out.push(o);
    };
    var pit = base.getFolders();
    while (pit.hasNext()) {
      var pf = pit.next(); if (pf.isTrashed()) continue;
      var prov = pf.getName();
      if (scope.prov && prov !== scope.prov) continue;
      var oit = pf.getFolders();
      while (oit.hasNext()) {
        var of = oit.next(); if (of.isTrashed()) continue;
        var zip = contractFolderZip_(of.getName());
        if (!contractFolderAllowed_(scope, prov, zip)) continue;
        var fit = of.getFiles();
        while (fit.hasNext()) add(fit.next(), prov, of.getName(), zip);
      }
    }
    if (scope.all) { var rit = base.getFiles(); while (rit.hasNext()) add(rit.next(), '', 'ไฟล์ก่อนแยกโฟลเดอร์', ''); }
    var logMap = {}; try { logMap = contractFileLogMap_(); } catch (eLog) { }
    out.forEach(function (f) { var e = logMap[f.id] || {}; f.view = e.view || null; f.dl = e.dl || null; f.nView = e.nView || 0; f.nDl = e.nDl || 0; });
    var pkgMap = { byId: {}, byKey: {} }; try { pkgMap = contractFilePkgMap_(); } catch (ePkg) { }
    var cancelMap = { byId: {}, byKey: {}, active: {}, pkgById: {}, pkgByKey: {} }; try { cancelMap = contractCancelledMap_(); } catch (eC) { }
    var signMap = { byId: {}, byKey: {} }, signErr = ''; try { signMap = contractSignedMap_(); } catch (eSg) { signErr = String(eSg && eSg.message || eSg).slice(0, 160); } var ctLink = signedCtLinkGet_();
    // ไฟล์แนบ 1 แถว = นับให้ไฟล์สัญญาเดียว (แก้ 2026-11-30): ไฟล์สัญญาที่ลิงก์ในแถวมาก่อน; ใช้ชื่อจับเฉพาะเมื่อแถวไม่มีลิงก์สัญญาที่อยู่ในที่ทำการนี้
    // และในที่ทำการนั้นมีไฟล์สัญญาชื่อนี้ไฟล์เดียว (เช่น สร้างรายตัว "..._20261125_1633" ซ้ำกับไฟล์จากสร้างทั้งหมด จะไม่นับทั้งคู่)
    var signNm = function (f) { return signKeyName_(String(f.name || '').replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, '')); };
    var idZip = {}, keyCount = {}, keyNewest = {};
    out.forEach(function (f) {
      idZip[f.id] = f.zip || ''; var k = (f.zip || '') + '|' + signNm(f); keyCount[k] = (keyCount[k] || 0) + 1;
      if (!keyNewest[k] || f.at > keyNewest[k].at) keyNewest[k] = f;
    });
    out.forEach(function (f) {
      var nm = String(f.name || '').replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, '');
      var key = (f.zip || '') + '|' + contractSafeName_(nm);
      f.pkg = pkgMap.byId[f.id] || pkgMap.byKey[key] || cancelMap.pkgById[f.id] || cancelMap.pkgByKey[key] || '';
      // ส่งสัญญาฉบับใหม่ปี 2570 แล้ว (ไฟล์แนบในโฟลเดอร์ ปี 2570) — แถวที่แนบต้องเป็นที่ทำการเดียวกับไฟล์สัญญา (แก้ 2026-11-29)
      var sById = signMap.byId[f.id]; if (sById && sById.zips && !sById.zips[f.zip]) sById = null;
      var sk = (f.zip || '') + '|' + signNm(f), sByKey = signMap.byKey[sk] || null;
      if (sByKey && Object.keys(sByKey.cids || {}).some(function (c) { return c !== f.id && idZip[c] === (f.zip || ''); })) sByKey = null; // แถวลิงก์กับไฟล์สัญญาอื่นในที่ทำการเดียวกัน
      if (sByKey && keyCount[sk] > 1 && !(sByKey.cids || {})[f.id] && keyNewest[sk] !== f) sByKey = null; // ชื่อซ้ำหลายไฟล์ในที่ทำการ ไม่มีลิงก์ → นับให้ไฟล์ล่าสุดไฟล์เดียว
      f.signed = sById || sByKey || null;
      if (!f.signed && ctLink[f.id]) { // อัปโหลดฉบับลงนามจากไฟล์นี้โดยตรง (ไฟล์แนบยังอยู่ในชีต)
        var lf = ctLink[f.id].map(function (id) { return (signMap.info || {})[id]; }).filter(Boolean);
        if (lf.length) f.signed = { n: lf.length, at: lf.map(function (x) { return x.at; }).sort().pop(), files: lf };
      }
      if (!cancelMap.active[key] && (cancelMap.byId[f.id] || cancelMap.byKey[key])) f.cancelled = true; // ยกเลิกสัญญาจริง (ไม่มีแถวใช้งานอยู่) — ไม่นับในสรุป
    });
    var nCancelled = out.filter(function (f) { return f.cancelled; }).length;
    out = out.filter(function (f) { return !f.cancelled; }); // ไม่แสดงไฟล์ของลูกค้าที่ยกเลิกสัญญา (ผู้ใช้ขอ 2026-11-24)
    if (!scope.all) out = out.filter(function (f) { return !contractPkgAdminOnly_(f.pkg); }); // A1–A10 เห็นเฉพาะ admin (ผู้ใช้ขอ 2026-11-26)
    // แยกลูกค้าเดิม / ลูกค้ารายใหม่ (สร้างเอง) + ไฟล์ซ้ำ (ผู้ใช้ขอ 2026-11-30):
    // self = สร้างจากเมนูสร้างสัญญาขนส่ง (ชื่อลงท้าย _ปปปปดดวว_ชชนน) · existing = มีลูกค้าในชีตรายชื่อที่ใช้งาน (รหัส|ชื่อไม่รวมคำนำหน้า)
    // superseded = ลูกค้าเดียวกันในที่ทำการเดียวกันมีหลายไฟล์ → นับไฟล์เดียว (ส่งฉบับใหม่แล้วก่อน แล้วไฟล์ล่าสุด) ที่เหลือเป็นฉบับเก่า ไม่นับในสรุป
    var actSign = {};
    Object.keys(cancelMap.active || {}).forEach(function (k) { var p = k.indexOf('|'); actSign[k.slice(0, p) + '|' + signKeyName_(k.slice(p + 1))] = 1; });
    var keepOf = {};
    out.forEach(function (f) {
      f.self = CONTRACT_SELF_FILE_RE.test(String(f.name || ''));
      var k = (f.zip || '') + '|' + signNm(f); f.existing = !!actSign[k];
      var cur = keepOf[k];
      if (!cur || (!!f.signed !== !!cur.signed ? !!f.signed : f.at > cur.at)) keepOf[k] = f;
    });
    out.forEach(function (f) { if (keepOf[(f.zip || '') + '|' + signNm(f)] !== f) f.superseded = true; });
    // ไม่ต่อสัญญาปี 2570 (ผู้ใช้ขอ 2026-11-30) — ส่งฉบับใหม่แล้วถือว่าต่อสัญญา ไม่นับเป็นไม่ต่อ
    var nrMap = {}; try { nrMap = contractNoRenewMap_(); } catch (eNr) { }
    out.forEach(function (f) { f.nrKey = (f.zip || '') + '|' + signNm(f); var nr = nrMap[f.nrKey]; if (nr) f.noRenew = nr; });
    out.sort(function (a, b) { return a.zip === b.zip ? a.name.localeCompare(b.name, 'th') : (a.zip || '99999').localeCompare(b.zip || '99999'); });
    if (scope.all) { try { PropertiesService.getScriptProperties().setProperty(CONTRACT_PROMO_SUM_KEY, JSON.stringify(contractPromoSumFrom_(out))); } catch (eSum) { } } // สรุปสำหรับ popup (2026-11-30)
    return { status: 'success', data: out, cancelled: nCancelled, signYear: CONTRACT_SIGN_YEAR, signErr: signErr, scope: scope.all ? 'all' : (scope.only ? 'office' : 'province'), prov: scope.prov || '', zip: scope.zip || '' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'listContractFiles_');
    return { status: 'error', message: e.toString() };
  }
}
function getContractFileData_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    // ผู้คีย์ข้อมูลลูกค้า (dataentry) เปิดไฟล์สัญญาจากหน้าเพิ่มข้อมูลลูกค้าได้ทุกที่ทำการ (2026-12-11) — ยังไม่เห็นเมนู/รายการไฟล์สัญญา
    var scope = custEntryOk_(actor) ? { all: true } : contractFileScope_(actor);
    if (!scope) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์ดูไฟล์สัญญา' };
    var id = String(payload && payload.id || '');
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่พบไฟล์' };
    var base = contractOutputBase_(); if (!base) return { status: 'error', message: 'ไม่พบโฟลเดอร์เก็บสัญญา' };
    var f; try { f = DriveApp.getFileById(id); } catch (e0) { return { status: 'error', message: 'ไม่พบไฟล์' }; }
    if (f.isTrashed() || f.getMimeType() !== MimeType.PDF) return { status: 'error', message: 'ไม่พบไฟล์' };
    // ตรวจตำแหน่ง: base/จังหวัด/ที่ทำการ/ไฟล์ (หรือ base/ไฟล์ สำหรับ admin)
    var baseId = base.getId(), ok = false, parents = f.getParents();
    while (parents.hasNext() && !ok) {
      var of = parents.next();
      if (of.getId() === baseId) { ok = !!scope.all; continue; }
      var pp = of.getParents();
      while (pp.hasNext() && !ok) {
        var pf = pp.next(), bp = pf.getParents();
        while (bp.hasNext() && !ok) { if (bp.next().getId() === baseId) ok = contractFolderAllowed_(scope, pf.getName(), contractFolderZip_(of.getName())); }
      }
    }
    if (!ok) return { status: 'error', message: 'ไม่มีสิทธิ์ดูไฟล์นี้' };
    // A1–A10 เปิด/ดาวน์โหลดได้เฉพาะ admin (ผู้ใช้ขอ 2026-11-26)
    if (!scope.all) {
      var pm = { byId: {}, byKey: {} }; try { pm = contractFilePkgMap_(); } catch (ePm) { }
      var fz = '', fpar = f.getParents(); if (fpar.hasNext()) fz = contractFolderZip_(fpar.next().getName());
      var fnm = String(f.getName() || '').replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, '');
      var fkey = fz + '|' + contractSafeName_(fnm), cm = { pkgById: {}, pkgByKey: {} }; try { cm = contractCancelledMap_(); } catch (eCm) { }
      if (contractPkgAdminOnly_(pm.byId[id] || pm.byKey[fkey] || cm.pkgById[id] || cm.pkgByKey[fkey])) return { status: 'error', message: 'ไม่มีสิทธิ์ดูไฟล์นี้' };
    }
    // บันทึกประวัติ (ล้มเหลวไม่กระทบการเปิดไฟล์)
    var mode = payload.mode === 'download' ? 'ดาวน์โหลด' : 'เปิดดู';
    var at = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
    // admin เปิดดู/ดาวน์โหลด ไม่บันทึกประวัติ (ผู้ใช้กำหนด 2026-11-20)
    if (scope.all) return { status: 'success', name: f.getName(), data: Utilities.base64Encode(f.getBlob().getBytes()) };
    // "'" นำหน้า = เก็บวันเวลาเป็นข้อความ (ชีตไม่แปลงเป็นวันที่ — อ่านกลับเทียบลำดับได้)
    try { contractFileLogSheet_(true).appendRow(["'" + at, id, f.getName(), mode, String(actor.user), String(actor.name || '')]); } catch (eLog) { }
    return { status: 'success', name: f.getName(), data: Utilities.base64Encode(f.getBlob().getBytes()), log: { kind: mode === 'ดาวน์โหลด' ? 'dl' : 'view', at: at, by: String(actor.user) } };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getContractFileData_');
    return { status: 'error', message: e.toString() };
  }
}

// ===== ข้อมูลลูกค้าจากหน้าไฟล์สัญญา (ผู้ใช้ขอ 2026-12-09) — คลิกชื่อลูกค้า → ดูข้อมูล; ไม่ใช่ admin = ดูอย่างเดียว + ปิดเลขบัตร/เบอร์บางส่วน =====
// ไฟล์สัญญา id → { f, zip, name, listSh, row } หรือ { err } — ตรวจสิทธิ์ตามโฟลเดอร์ base/จังหวัด/ที่ทำการ (เหมือน getContractFileData_)
function contractCustomerRow_(id, actor) {
  if (!actor || !actor.user) return { err: 'กรุณาเข้าสู่ระบบใหม่' };
  var scope = contractFileScope_(actor);
  if (!scope) return { err: 'บัญชีนี้ไม่มีสิทธิ์ดูไฟล์สัญญา' };
  id = String(id || '');
  if (!/^[\w-]{10,}$/.test(id)) return { err: 'ไม่พบไฟล์' };
  var base = contractOutputBase_(); if (!base) return { err: 'ไม่พบโฟลเดอร์เก็บสัญญา' };
  var f; try { f = DriveApp.getFileById(id); } catch (e0) { return { err: 'ไม่พบไฟล์' }; }
  if (f.isTrashed() || f.getMimeType() !== MimeType.PDF) return { err: 'ไม่พบไฟล์' };
  var baseId = base.getId(), zip = '', parents = f.getParents();
  while (parents.hasNext() && !zip) {
    var of = parents.next(), pp = of.getParents();
    while (pp.hasNext() && !zip) {
      var pf = pp.next(), bp = pf.getParents();
      while (bp.hasNext() && !zip) {
        if (bp.next().getId() !== baseId) continue;
        var z = contractFolderZip_(of.getName());
        if (z && contractFolderAllowed_(scope, pf.getName(), z)) zip = z;
      }
    }
  }
  if (!zip) return { err: 'ไม่มีสิทธิ์ดูข้อมูลลูกค้ารายนี้' };
  var name = String(f.getName() || '').replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, '').replace(/_\d{8}_\d{4,6}$/, '').trim();
  var listSh = renewalSheet_(); if (!listSh) return { err: 'ไม่พบชีตรายชื่อลูกค้า' };
  // หาแถวด้วยเลขของลูกค้าจากทะเบียน "ปี 2570" ก่อน (ผู้ใช้ขอ 2026-12-18): Post Family → เลขบัตร/ทะเบียนนิติบุคคล (+รหัสที่ทำการ) → ชื่อ
  var ids = { thp: '', id13: '', jur: '' }; try { ids = contractRegIds_(id, zip, name); } catch (eR) { }
  var mv = { 'ชื่อลูกค้า': name, 'รหัสที่ทำการ': zip, 'หมายเลขสมาชิก THP-': ids.thp, 'เลขบัตรประชาชน': ids.id13 || ids.jur };
  var m = customerListMatch_(listSh, mv);
  if (!(m.row > 1) && ids.id13 && ids.jur) { var mv2 = { 'ชื่อลูกค้า': name, 'รหัสที่ทำการ': zip, 'หมายเลขสมาชิก THP-': ids.thp, 'เลขบัตรประชาชน': ids.jur }, m2 = customerListMatch_(listSh, mv2); if (m2.row > 1) { m = m2; mv = mv2; } }
  return { f: f, zip: zip, name: name, listSh: listSh, row: m.row, admin: !!scope.all, mv: mv, ids: ids };
}
// ไฟล์สัญญา → เลขของลูกค้าในทะเบียน "ปี 2570" (แถวที่ช่อง "ไฟล์สัญญา PDF" ชี้ไฟล์นี้ · ไม่พบ = ชื่อ+รหัสที่ทำการ) — ใช้ในหลังบ้านเท่านั้น
function contractRegIds_(fileId, zip, name) {
  var out = { thp: '', id13: '', jur: '' };
  var sh = SpreadsheetApp.openById(CONTRACT_REGISTER_SS_ID).getSheetByName(CONTRACT_REGISTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return out;
  var data = sh.getDataRange().getDisplayValues(), h = data[0].map(function (x) { return String(x).trim(); });
  var iUrl = h.indexOf('ไฟล์สัญญา PDF'), iZip = h.indexOf('รหัสที่ทำการ'), iName = h.indexOf('ชื่อลูกค้า'), iThp = h.indexOf('หมายเลขสมาชิก THP-'), iId = h.indexOf('เลขบัตรประชาชน'), iJur = h.indexOf('ทะเบียนนิติบุคคลเลขที่');
  var key = customerNameKey_(name), hit = -1;
  for (var r = 1; r < data.length && hit < 0; r++) if (iUrl >= 0 && fileId && String(data[r][iUrl] || '').indexOf(fileId) >= 0) hit = r;
  for (var r2 = data.length - 1; r2 >= 1 && hit < 0; r2--) if (iZip >= 0 && iName >= 0 && String(data[r2][iZip] || '').trim() === zip && customerNameKey_(contractSafeName_(data[r2][iName])) === key) hit = r2;
  if (hit < 0) return out;
  var d = function (i, n) { var x = i >= 0 ? String(data[hit][i] || '').replace(/\D/g, '') : ''; return x.length === n ? x : ''; };
  out.thp = d(iThp, 8); out.id13 = d(iId, 13); out.jur = d(iJur, 13);
  return out;
}
function contractMaskTel_(s) { var d = String(s || '').replace(/\D/g, ''); return d.length < 4 ? (d ? 'xxx' : '') : 'xxx-xxx-' + d.slice(-4); }
function contractMaskId_(s) { var d = String(s || '').replace(/\D/g, ''); return d.length < 3 ? (d ? 'x-xxxx-xxxxx-xx-x' : '') : 'x-xxxx-xxxxx-' + d.slice(-3, -1) + '-' + d.slice(-1); }
// payload = { id: ไฟล์สัญญา } → ข้อมูลลูกค้าจากชีตรายชื่อ + ไฟล์แนบ (คอลัมน์ R)
function getContractCustomerInfo_(payload, actor) {
  try {
    var r = contractCustomerRow_(payload && payload.id, actor);
    if (r.err) return { status: 'error', message: r.err };
    var out = { status: 'success', admin: r.admin, zip: r.zip, name: r.name, found: r.row > 1, v: {}, files: [] };
    // admin: เลขจากทะเบียน (Post Family → เลขบัตร → ทะเบียนนิติบุคคล) ใช้ค้นในหน้าเพิ่มข้อมูลลูกค้า แม้ยังไม่มีแถวในชีตรายชื่อ (2026-12-18)
    if (r.admin) out.q = r.ids.thp || r.ids.id13 || r.ids.jur || '';
    if (!(r.row > 1)) return out;
    var lastC = Math.min(r.listSh.getLastColumn(), colIndex_(CUSTOMER_LIST_LAST_COL));
    var row = r.listSh.getRange(r.row, 1, 1, lastC).getDisplayValues()[0];
    var cell = function (L) { var i = colIndex_(L) - 1; return i < row.length ? String(row[i] || '').trim() : ''; };
    var v = { 'รหัสที่ทำการ': cell('C'), 'ที่ทำการรับฝาก': cell('D'), 'ชื่อลูกค้า': cell('F'), 'หมายเลขสมาชิก THP-': cell('G') };
    CUSTOMER_LIST_MAP.forEach(function (mp) { v[mp[1]] = cell(mp[0]); });
    var id13 = String(v['เลขบัตรประชาชน'] || '').replace(/\D/g, ''), thp = String(v['หมายเลขสมาชิก THP-'] || '').replace(/\D/g, '');
    if (!r.admin) { // ไม่ใช่ admin: ปิดเลขบัตร (เหลือ 3 หลักท้าย) และเบอร์ (เหลือ 4 หลักท้าย) — ผู้ใช้เลือก 2026-12-09
      v['เลขบัตรประชาชน'] = contractMaskId_(v['เลขบัตรประชาชน']);
      ['เบอร์โทร', 'เบอร์ Wallet@post', 'เบอร์ Wallet@post 2'].forEach(function (k) { v[k] = contractMaskTel_(v[k]); });
    } else { out.q = thp.length === 8 ? thp : (id13.length === 13 ? id13 : out.q); out.row = r.row; } // admin: ค้นในหน้าเพิ่มข้อมูลลูกค้า + แถวในชีต
    out.v = v;
    out.files = customerListAttachments_(r.listSh, r.row).filter(function (x) { return x.id; }).map(function (x) {
      var o = { id: x.id, name: x.name, size: x.size, created: x.created, updated: x.updated, folder: x.folder };
      if (r.admin) { o.url = x.url; o.owner = x.owner; }
      return o;
    });
    return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getContractCustomerInfo_');
    return { status: 'error', message: e.toString() };
  }
}
// อัปโหลดไฟล์สัญญาลงนามรายบุคคลจากหน้าไฟล์สัญญา (ผู้ใช้ขอ 2026-12-18) — admin เท่านั้น
// payload = { id: ไฟล์สัญญา, fileName, mime, data(base64 — หน้าเว็บตัดเฉพาะหน้าที่เลือกแล้ว), pages: "5-8" }
// หาแถวลูกค้าเองจากไฟล์สัญญา (ไม่เชื่อแถวจากหน้าเว็บ) แล้วใช้ uploadCustomerAttachment_ เดิม (ตั้งชื่อไฟล์/ปีโฟลเดอร์/เขียนคอลัมน์ R)
// { ไฟล์สัญญา: [ไฟล์แนบฉบับลงนาม] } ใน Script Properties (เก็บแค่รหัสไฟล์ ไม่มีข้อมูลลูกค้า)
var SIGNED_CT_LINK_KEY = 'SIGNED_CT_LINK_2570';
function signedCtLinkGet_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(SIGNED_CT_LINK_KEY) || '{}') || {}; } catch (e) { return {}; } }
function signedCtLinkAdd_(ctId, attId) {
  if (!/^[\w-]{10,}$/.test(ctId) || !/^[\w-]{10,}$/.test(attId)) return;
  var lock = LockService.getScriptLock(); try { lock.waitLock(10000); } catch (e) { }
  try {
    var m = signedCtLinkGet_(), a = m[ctId] || (m[ctId] = []); if (a.indexOf(attId) === -1) a.push(attId);
    var js = JSON.stringify(m); if (js.length < 8500) PropertiesService.getScriptProperties().setProperty(SIGNED_CT_LINK_KEY, js); // ขีดจำกัด 9 KB ต่อค่า
  } finally { try { lock.releaseLock(); } catch (e2) { } }
}
function uploadContractSigned_(payload, actor) {
  try {
    if (!custEntryOk_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var r = contractCustomerRow_(payload && payload.id, actor);
    if (r.err) return { status: 'error', message: r.err };
    if (!r.admin) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    if (!(r.row > 1)) return { status: 'error', code: 'NO_ROW', message: 'ไม่พบแถวของลูกค้ารายนี้ในชีตรายชื่อ' };
    // v เดียวกับที่ contractCustomerRow_ ใช้หาแถว → uploadCustomerAttachment_ ตรวจซ้ำได้แถวเดียวกัน
    var v = r.mv;
    // ปีโฟลเดอร์ = ปีสัญญาที่ลงนาม (CONTRACT_SIGN_YEAR) → หน้าไฟล์สัญญานับเป็น "ส่งแล้ว" (contractSignedMap_)
    var res = uploadCustomerAttachment_({ listRow: r.row, v: v, fileName: payload.fileName, mime: payload.mime, data: payload.data, year: CONTRACT_SIGN_YEAR }, actor);
    // จำว่าไฟล์ฉบับลงนามนี้อัปโหลดจากไฟล์สัญญาไหน (2026-12-19): แถวในชีตอาจลิงก์กับไฟล์สัญญาอื่น / ชื่อสะกดต่างกัน
    // → listContractFiles_ นับไฟล์สัญญาที่กดอัปโหลดเป็น "ส่งแล้ว" ได้แน่นอน
    if (res && res.status === 'success' && res.id) { try { signedCtLinkAdd_(String(payload.id), res.id); } catch (eL) { } }
    return res;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'uploadContractSigned_');
    return { status: 'error', message: e.toString() };
  }
}
// payload = { id: ไฟล์สัญญา, att: ไฟล์แนบ } → เปิดไฟล์แนบของลูกค้า (ต้องอยู่ในคอลัมน์ R ของแถวลูกค้ารายนั้นเท่านั้น)
function getContractCustomerFile_(payload, actor) {
  try {
    var r = contractCustomerRow_(payload && payload.id, actor);
    if (r.err) return { status: 'error', message: r.err };
    var att = String(payload && payload.att || '');
    if (!(r.row > 1) || !/^[\w-]{10,}$/.test(att)) return { status: 'error', message: 'ไม่พบไฟล์' };
    var ok = customerListAttachments_(r.listSh, r.row).some(function (x) { return x.id === att; });
    if (!ok) return { status: 'error', message: 'ไฟล์นี้ไม่ใช่ไฟล์ของลูกค้ารายนี้' };
    var f = DriveApp.getFileById(att);
    if (f.isTrashed()) return { status: 'error', message: 'ไฟล์ถูกลบแล้ว' };
    if (f.getSize() > 20 * 1024 * 1024) return { status: 'error', message: 'ไฟล์ใหญ่เกิน 20 MB เปิดผ่านระบบไม่ได้' + (r.admin ? ' — เปิดจาก Google Drive แทน' : '') };
    var blob = f.getBlob();
    return { status: 'success', name: f.getName(), mime: blob.getContentType() || f.getMimeType(), data: Utilities.base64Encode(blob.getBytes()) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getContractCustomerFile_');
    return { status: 'error', message: e.toString() };
  }
}

// ===== ลบไฟล์สัญญาที่สร้างเอง + เตือนสร้างซ้ำ (ผู้ใช้ขอ 2026-12-01) =====
// ไฟล์จากเมนูสร้างสัญญาขนส่ง = ชื่อลงท้าย _ปปปปดดวว_ชชนน · ผู้สร้างอยู่ในคำอธิบายไฟล์ "... โดย <ผู้ใช้> (<ชื่อ>)"
var CONTRACT_SELF_FILE_RE = /_\d{8}_\d{4,6}\.pdf$/i;
function contractFileCreator_(f) {
  var m = /โดย\s+(\S+)/.exec(String(f.getDescription() || ''));
  return m ? m[1].trim().toLowerCase() : '';
}
// ไฟล์ต้องอยู่ base/จังหวัด/ที่ทำการ (รหัส)/ → { zip, prov } หรือ null
function contractFileLocate_(f, base) {
  var baseId = base.getId(), par = f.getParents();
  while (par.hasNext()) {
    var of = par.next(), zip = contractFolderZip_(of.getName()); if (!zip) continue;
    var pp = of.getParents();
    while (pp.hasNext()) {
      var pf = pp.next(), bp = pf.getParents();
      while (bp.hasNext()) if (bp.next().getId() === baseId) return { zip: zip, prov: pf.getName() };
    }
  }
  return null;
}
// payload = { id } — ลบ (ย้ายไปถังขยะ Drive กู้คืนได้ 30 วัน) เฉพาะไฟล์ที่สร้างเอง: ผู้สร้างไฟล์ หรือ admin
function deleteContractFile_(payload, actor) {
  var lock = LockService.getScriptLock();
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var scope = contractFileScope_(actor);
    if (!scope) return { status: 'error', message: 'บัญชีนี้ไม่มีสิทธิ์' };
    var id = String(payload && payload.id || '');
    if (!/^[\w-]{10,}$/.test(id)) return { status: 'error', message: 'ไม่พบไฟล์' };
    var base = contractOutputBase_(); if (!base) return { status: 'error', message: 'ไม่พบโฟลเดอร์เก็บสัญญา' };
    var f; try { f = DriveApp.getFileById(id); } catch (e0) { return { status: 'error', message: 'ไม่พบไฟล์ (อาจถูกลบไปแล้ว)' }; }
    if (f.isTrashed()) return { status: 'error', message: 'ไฟล์นี้ถูกลบไปแล้ว' };
    if (f.getMimeType() !== MimeType.PDF || !CONTRACT_SELF_FILE_RE.test(f.getName())) return { status: 'error', message: 'ลบได้เฉพาะไฟล์ที่สร้างเองจากเมนูสร้างสัญญาขนส่ง' };
    var loc = contractFileLocate_(f, base);
    if (!loc || !contractFolderAllowed_(scope, loc.prov, loc.zip)) return { status: 'error', message: 'ไม่มีสิทธิ์ลบไฟล์นี้' };
    var by = contractFileCreator_(f);
    if (!scope.all && by !== String(actor.user).trim().toLowerCase()) return { status: 'error', message: 'ลบได้เฉพาะไฟล์ที่คุณสร้างเอง' + (by ? ' (ไฟล์นี้สร้างโดย ' + by + ')' : '') };
    lock.waitLock(15000);
    var name = f.getName();
    f.setTrashed(true);
    var at = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
    try { contractFileLogSheet_(true).appendRow(["'" + at, id, name, 'ลบไฟล์', String(actor.user), String(actor.name || '')]); } catch (eLog) { }
    return { status: 'success', id: id, name: name };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'deleteContractFile_');
    return { status: 'error', message: e.toString() };
  } finally { try { lock.releaseLock(); } catch (eL) { } }
}
// ก่อนสร้างสัญญา (เมนูสร้างสัญญาขนส่ง): ลูกค้าชื่อนี้มีไฟล์สัญญาในที่ทำการเดียวกันแล้วหรือยัง
// payload = ข้อมูลฟอร์ม (ไม่ต้องมี pdf) — หารหัสที่ทำการแบบเดียวกับ generateTransportContract_ → { existing: [{name, at, mine}] }
function checkContractDuplicate_(payload, actor) {
  try {
    if (!actor || !actor.user) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    payload = payload || {};
    var name = String((payload.customerType === 'corp' ? payload.corp_name : payload.person_name) || '').replace(/\s+/g, ' ').trim();
    var zip = String((payload.renewal || {}).zip || '').trim();
    if (!/^\d{5}$/.test(zip)) zip = /^\d{5}$/.test(String(payload.no_b || '').trim()) ? String(payload.no_b).trim() : String(actor.zipcode || '').trim();
    if (!name || !/^\d{5}$/.test(zip)) return { status: 'success', existing: [], zip: zip };
    var base = contractOutputBase_(); if (!base) return { status: 'success', existing: [], zip: zip };
    var want = signKeyName_(contractSafeName_(name)), tail = '(' + zip + ')', me = String(actor.user).trim().toLowerCase(), out = [];
    var pit = base.getFoldersByName(contractProvinceOfZip_(zip) || 'จังหวัดอื่น');
    while (pit.hasNext()) {
      var pf = pit.next(); if (pf.isTrashed()) continue;
      var oit = pf.getFolders();
      while (oit.hasNext()) {
        var of = oit.next(); if (of.isTrashed() || of.getName().slice(-tail.length) !== tail) continue;
        var fit = of.getFiles();
        while (fit.hasNext()) {
          var f = fit.next(); if (f.isTrashed() || f.getMimeType() !== MimeType.PDF) continue;
          var nm = String(f.getName()).replace(/^(\d{5}_)?สัญญาขนส่ง_/, '').replace(/\.pdf$/i, '');
          if (signKeyName_(nm) !== want) continue;
          var self = CONTRACT_SELF_FILE_RE.test(f.getName());
          out.push({ name: f.getName(), at: Utilities.formatDate(f.getLastUpdated(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), self: self, mine: self && contractFileCreator_(f) === me });
        }
      }
    }
    out.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    return { status: 'success', existing: out, zip: zip };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'checkContractDuplicate_');
    return { status: 'error', message: e.toString() };
  }
}

// ใช้ครั้งเดียว (ผู้ใช้ขอ 2026-11-23): Google Sheet "รายชื่อลูกค้า Package A1-A12 ปี 2570" ชีต "ปข.10"
// แถวลูกค้าอ้างอิงจากที่ทำการข้างเคียง (หมายเหตุมี "อ้างอิงลูกค้าจาก") → "ช่องทางการรับฝาก" = CAPOS — กด Run ในหน้า Apps Script
function setA12RefChannelCapos() {
  var it = DriveApp.getFilesByName('รายชื่อลูกค้า Package A1-A12 ปี 2570'), file = null;
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_SHEETS) { file = f; break; } }
  if (!file) { Logger.log('ไม่พบ Google Sheet "รายชื่อลูกค้า Package A1-A12 ปี 2570"'); return; }
  var sh = SpreadsheetApp.open(file).getSheetByName('ปข.10');
  if (!sh) { Logger.log('ไม่พบชีต ปข.10'); return; }
  var HDR = 5, last = sh.getLastRow(), lastCol = sh.getLastColumn();
  var head = sh.getRange(HDR, 1, 1, lastCol).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
  var find = function (p) { for (var j = 0; j < head.length; j++) if (head[j].indexOf(p) === 0) return j + 1; return -1; };
  var cCh = find('ช่องทางการรับฝาก'), cNote = find('หมายเหตุ');
  if (cCh < 0 || cNote < 0) { Logger.log('ไม่พบคอลัมน์ ช่องทางการรับฝาก/หมายเหตุ'); return; }
  var notes = sh.getRange(HDR + 1, cNote, last - HDR, 1).getDisplayValues(), n = 0;
  for (var i = 0; i < notes.length; i++) {
    if (String(notes[i][0]).indexOf('อ้างอิงลูกค้าจาก') === -1) continue;
    sh.getRange(HDR + 1 + i, cCh).setValue('CAPOS'); n++;
  }
  Logger.log('ตั้งช่องทางการรับฝาก = CAPOS ให้แถวลูกค้าอ้างอิง ' + n + ' แถว (ไฟล์ ' + file.getUrl() + ')');
}

/**
 * (Run ครั้งเดียวในหน้า Apps Script) อัปเดต เบอร์โทรศัพท์ + เลขบัตรประชาชน ในชีต ปข.10
 * ของ Google Sheet "รายชื่อลูกค้า Package A1-A12 ปี 2570" จาก Google Sheet "รายชื่อ/สัญญา A1-A12"
 * จับคู่ด้วยรหัสสมาชิก THP (8 หลัก) — แถวที่ไม่ใช่ลูกค้าอ้างอิงใช้ ชื่อ+รหัสไปรษณีย์ สำรอง
 * เขียนเฉพาะเมื่อต้นทางมีค่า (ไม่ลบค่าเดิม) — Log แสดงเฉพาะยอดนับ
 */
function updateA12PhoneIdFromContracts() {
  var dig = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };
  var nk = function (v) { return String(v || '').replace(/\s+/g, '').replace(/^(นางสาว|นาง|นาย|น\.ส\.|คุณ)/, ''); };
  var fmtId = function (d) { return d.length === 13 ? d[0] + '-' + d.substr(1, 4) + '-' + d.substr(5, 5) + '-' + d.substr(10, 2) + '-' + d[12] : ''; };
  var fmtPhone = function (v) {
    var s = String(v || '').trim(), d = dig(s);
    if (!s || s === '-') return '';
    if (d.length === 9 && d[0] !== '0') return '0' + d;
    if (d.length === 10 && d[0] === '0') return d;
    return d.length >= 9 ? s : '';
  };
  // ต้นทาง
  var src = SpreadsheetApp.openById('1-avo189b2ReVHbRRs3kUVK9ylCp8t8h9d-Z9zv8UaKk').getSheetByName('รายชื่อ/สัญญา A1-A12');
  if (!src) { Logger.log('ไม่พบชีต รายชื่อ/สัญญา A1-A12'); return; }
  var sv = src.getDataRange().getDisplayValues(), sh0 = sv[0].map(function (h) { return String(h).trim(); });
  var sc = function (p) { for (var j = 0; j < sh0.length; j++) if (sh0[j].indexOf(p) === 0) return j; return -1; };
  var cZ = sc('รหัสที่ทำการ'), cN = sc('ชื่อลูกค้า'), cT = sc('หมายเลขสมาชิก'), cP = sc('เบอร์โทร'), cI = sc('เลขบัตรประชาชน');
  if ([cZ, cN, cT, cP, cI].indexOf(-1) !== -1) { Logger.log('ต้นทาง: ไม่พบคอลัมน์ที่ต้องใช้'); return; }
  var byT = {}, byNZ = {};
  var put = function (m, k, ph, id) { if (!k) return; var o = m[k] || (m[k] = {}); if (ph) o.ph = ph; if (id) o.id = id; };
  for (var i = 1; i < sv.length; i++) {
    var r = sv[i], ph = fmtPhone(r[cP]), id = fmtId(dig(r[cI]));
    if (!ph && !id) continue;
    var t = dig(r[cT]); if (t.length === 8) put(byT, t, ph, id);
    put(byNZ, nk(r[cN]) + '|' + ('00000' + dig(r[cZ])).slice(-5), ph, id);
  }
  // ปลายทาง
  var it = DriveApp.getFilesByName('รายชื่อลูกค้า Package A1-A12 ปี 2570'), file = null;
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_SHEETS) { file = f; break; } }
  if (!file) { Logger.log('ไม่พบ Google Sheet "รายชื่อลูกค้า Package A1-A12 ปี 2570"'); return; }
  var sh = SpreadsheetApp.open(file).getSheetByName('ปข.10');
  if (!sh) { Logger.log('ไม่พบชีต ปข.10'); return; }
  var HDR = 5, last = sh.getLastRow(), n = last - HDR;
  var head = sh.getRange(HDR, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
  var find = function (p) { for (var j = 0; j < head.length; j++) if (head[j].indexOf(p) === 0) return j + 1; return -1; };
  var dName = find('ชื่อ-สกุล'), dZip = find('รหัสไปรษณีย์'), dThp = find('รหัสสมาชิก'), dPh = find('เบอร์โทรศัพท์'), dId = find('เลขบัตรประชาชน'), dNote = find('หมายเหตุ');
  if ([dName, dZip, dThp, dPh, dId, dNote].indexOf(-1) !== -1) { Logger.log('ปลายทาง: ไม่พบคอลัมน์ที่ต้องใช้'); return; }
  var get = function (c) { return sh.getRange(HDR + 1, c, n, 1).getDisplayValues(); };
  var names = get(dName), zips = get(dZip), thps = get(dThp), notes = get(dNote), phs = get(dPh), ids = get(dId);
  var st = { rows: 0, matched: 0, noMatch: 0, phoneChanged: 0, phoneSame: 0, idChanged: 0, idSame: 0, noPhoneInSource: 0, noIdInSource: 0 };
  for (var k = 0; k < n; k++) {
    if (!String(names[k][0]).trim()) continue;
    st.rows++;
    var isRef = String(notes[k][0]).indexOf('อ้างอิงลูกค้าจาก') !== -1, t2 = dig(thps[k][0]);
    var o = (t2.length === 8 && byT[t2]) || (!isRef && byNZ[nk(names[k][0]) + '|' + ('00000' + dig(zips[k][0])).slice(-5)]);
    if (!o) { st.noMatch++; continue; }
    st.matched++;
    if (o.ph) { if (dig(phs[k][0]) !== dig(o.ph)) { phs[k][0] = o.ph; st.phoneChanged++; } else st.phoneSame++; } else st.noPhoneInSource++;
    if (o.id) { if (dig(ids[k][0]) !== dig(o.id)) { ids[k][0] = o.id; st.idChanged++; } else st.idSame++; } else st.noIdInSource++;
  }
  [[dPh, phs], [dId, ids]].forEach(function (p) {
    var rg = sh.getRange(HDR + 1, p[0], n, 1); rg.setNumberFormat('@'); rg.setValues(p[1]);
  });
  Logger.log('อัปเดตเบอร์โทร/เลขบัตร ปข.10: ' + JSON.stringify(st));
}

// ==========================================
// 📅 SECTION: แผนเข้าพบลูกค้ารายวัน + แจ้งประชุม (ผู้ใช้ขอ 2026-12-29)
// ==========================================
// แผน = ชีตแยก ไม่ปนกับ 'ข้อมูลการเข้าพบ' → นับเป็น Lead เท่านั้น (getVisitPlanLeads_) เมื่อรายงานผลผ่าน saveData_ จึงนับเป็นเข้าพบ
// ขอบเขต: admin ทั้งหมด · viewer ทั้งหมดแบบปิดบัง · ปจ. ดูทั้งจังหวัด (revInScope_) แต่แก้ได้เฉพาะของ ปจ. เองหรือที่ ปจ. สร้าง · ที่ทำการ เฉพาะของตน
// ทุกช่องเก็บเป็นข้อความ: วันที่ yyyy-MM-dd (ค.ศ.) เวลา HH:mm
var VP_SHEET = 'แผนเข้าพบลูกค้า';
var VP_HEADERS = ['รหัสแผน', 'สร้างเมื่อ', 'ผู้สร้าง', 'วันที่เข้าพบ', 'เวลาเริ่ม', 'เวลาสิ้นสุด', 'รหัสไปรษณีย์', 'ที่ทำการ', 'ผู้รับผิดชอบ', 'ชื่อลูกค้า', 'เลขสมาชิก', 'เบอร์โทร',
  'กลุ่มลูกค้า', 'กิจกรรม', 'สิ่งที่จะคุย', 'แจ้งเตือนล่วงหน้า (วัน)', 'สถานะ', 'เหตุผลที่ยกเลิก', 'ประวัติ', 'บันทึกผลเมื่อ', 'ที่มา', 'แก้ไขล่าสุด'];
var VP_KEYS = ['id', 'made', 'by', 'date', 's', 'e', 'zip', 'office', 'team', 'name', 'member', 'phone', 'group', 'acts', 'note', 'remind', 'status', 'reason', 'hist', 'doneAt', 'src', 'rev'];
var VP_GROUPS = ['ระหว่างประเทศ (ขร.)', 'ไปรษณียภัณฑ์/การเงิน/ค้าปลีก (ขป.)', 'e-Commerce (ขล.)', 'Fuze Post'];
var VP_ACTS = ['เข้าพบที่ร้าน', 'โทรนัดหมาย', 'เสนอราคา / Package', 'ติดตามลูกค้าที่หายไป', 'ต่อสัญญาขนส่ง'];
var VM_SHEET = 'ประชุมทีมขาย';
var VM_HEADERS = ['รหัสประชุม', 'สร้างเมื่อ', 'ผู้แจ้ง', 'หัวข้อ', 'วันที่ประชุม', 'เวลาเริ่ม', 'เวลาสิ้นสุด', 'รูปแบบ', 'สถานที่/ลิงก์', 'ผู้เข้าร่วม', 'รหัสที่ทำการที่เข้าร่วม', 'รายละเอียด', 'สถานะ', 'รับทราบ', 'แก้ไขล่าสุด'];
var VM_KEYS = ['id', 'made', 'by', 'title', 'date', 's', 'e', 'mode', 'place', 'aud', 'zips', 'note', 'status', 'acks', 'rev'];
var VP_BUSY_MSG = 'ระบบกำลังบันทึกรายการอื่นอยู่ กรุณาลองใหม่';
var VP_STALE_MSG = 'รายการนี้ถูกแก้ไขไปแล้ว กรุณารีเฟรชแล้วลองใหม่';

function vpNow_(f) { return Utilities.formatDate(new Date(), 'Asia/Bangkok', f || 'yyyy-MM-dd'); }
function vpAdd_(ymd, n) { return new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function vpIsDate_(s) { return /^20\d{2}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && vpAdd_(s, 0) === s; }
function vpIsTime_(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
function vpText_(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function vpHit_(a, b) { return a.date === b.date && a.s < b.e && b.s < a.e; }
function vpLogin_(actor) { return String((actor && actor.user) || '').trim().toLowerCase(); }
function vpRole_(actor) {
  var u = vpLogin_(actor);
  if (u === 'admin' || u === 'viewer') return u;
  return revisitBellAllowed_(actor) ? 'user' : '';
}
function vpZip_(actor) { return String((actor && actor.zipcode) || '').trim(); }
function vpSee_(actor, p) { var r = vpRole_(actor); return r === 'admin' || r === 'viewer' || (r === 'user' && (revInScope_(vpZip_(actor), p.zip) || p.by === vpLogin_(actor))); }
function vpEdit_(actor, p) { var r = vpRole_(actor); return r === 'admin' || (r === 'user' && (p.zip === vpZip_(actor) || p.by === vpLogin_(actor))); }

// ---------- อ่าน/เขียนชีต ----------
function vpTable_(name, headers, create) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID), sh = ss.getSheetByName(name);
  if (!sh && create) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function vpLoad_(name, headers, keys) {
  var sh = vpTable_(name, headers, false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getDisplayValues().map(function (r, i) {
    var o = { row: i + 2 };
    keys.forEach(function (k, j) { o[k] = String(r[j] || ''); });
    return o;
  }).filter(function (o) { return o.id; });
}
function vpPlans_() { return vpLoad_(VP_SHEET, VP_HEADERS, VP_KEYS); }
function vpMeets_() { return vpLoad_(VM_SHEET, VM_HEADERS, VM_KEYS); }
function vpWrite_(name, headers, keys, o) {
  var sh = vpTable_(name, headers, true), row = o.row;
  if (!row) { row = sh.getLastRow() + 1; if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200); }
  o.rev = String(Date.now());
  sh.getRange(row, 1, 1, headers.length).setNumberFormat('@').setValues([keys.map(function (k) { return String(o[k] == null ? '' : o[k]); })]);
  SpreadsheetApp.flush();
  o.row = row;
  return o;
}
function vpSavePlan_(o) { return vpWrite_(VP_SHEET, VP_HEADERS, VP_KEYS, o); }
function vpSaveMeet_(o) { return vpWrite_(VM_SHEET, VM_HEADERS, VM_KEYS, o); }
function vpHist_(o, actor, text) { o.hist = (o.hist ? o.hist + '\n' : '') + vpNow_('dd/MM/yyyy HH:mm') + ' ' + text + ' (' + vpLogin_(actor) + ')'; }
function vpById_(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

function vpOffices_() {
  var us = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('user');
  if (!us || us.getLastRow() < 2) return [];
  return us.getRange(2, 1, us.getLastRow() - 1, 7).getDisplayValues().filter(function (u) {
    var z = String(u[0]).trim();
    return /^\d{5}$/.test(z) && EXCLUDED_ZIPCODES.indexOf(z) === -1 && String(u[3]).trim().toLowerCase() !== 'dataentry';
  }).map(function (u) {
    var z = String(u[0]).trim();
    return { zip: z, name: String(u[2]).trim(), team: String(u[6]).trim(), prov: contractProvinceOfZip_(z) || 'อื่นๆ', off: String(u[3]).trim().toLowerCase() === 'inactive' };
  }).sort(function (a, b) { return a.zip < b.zip ? -1 : 1; });
}
function vmHas_(m, zip) { var z = String(zip || ''); return !!z && (m.zips === 'ALL' ? /^\d{5}$/.test(z) : m.zips.split(',').indexOf(z) !== -1); }
function vmAcks_(m) { try { return JSON.parse(m.acks || '{}') || {}; } catch (e) { return {}; } }

// แผนรายเดือนเดิม (ฟอร์มข้อ 13 และหน้าสรุปการใช้บริการ) ที่กำหนดวันแล้ว = ไม่ต้องแสดง/เตือนซ้ำ
function vpSrcKey_(zip, month, name) { return 'm|' + zip + '|' + month + '|' + revisitNormName_(name); }
function vpScheduled_() {
  var o = {};
  vpPlans_().forEach(function (p) { if (p.src && p.status !== 'cancel') o[p.src] = 1; });
  return o;
}

function vpOut_(p, actor) {
  var v = vpRole_(actor) === 'viewer';
  return {
    id: p.id, date: p.date, s: p.s, e: p.e, zip: p.zip, office: p.office, team: p.team, group: p.group, acts: p.acts, remind: p.remind, status: p.status, reason: p.reason, rev: p.rev,
    name: v ? revMaskName_(p.name) : p.name, member: v ? revMaskMember_(p.member) : p.member, phone: v ? visitMaskPhone_(p.phone) : p.phone,
    note: v ? '' : p.note, hist: v ? '' : p.hist, by: p.by, can: vpEdit_(actor, p)
  };
}
function vmOut_(m, actor) {
  return { id: m.id, title: m.title, date: m.date, s: m.s, e: m.e, mode: m.mode, place: vpRole_(actor) === 'viewer' ? '' : m.place, aud: m.aud, note: m.note, status: m.status, rev: m.rev, zips: m.zips };
}
function vmSee_(actor, m, offices) {
  var r = vpRole_(actor), z = vpZip_(actor);
  if (r !== 'user') return !!r;
  return vmHas_(m, z) || (!!PROVINCIAL_HUBS[z] && offices.some(function (o) { return revInScope_(z, o.zip) && vmHas_(m, o.zip); }));
}

// ---------- หน้าแผน ----------
// วันหยุดราชการจากปฏิทิน Google (รวมวันพระใหญ่และวันชดเชย ซึ่งวันที่เปลี่ยนทุกปี) คืน { 'yyyy-MM-dd': ชื่อย่อ } ปีก่อนถึงปีหน้า
// โหลดไม่ได้ = ใช้ชุดล่าสุดที่เก็บไว้ ไม่มีเลย = {} แล้วหน้าเว็บใช้วันหยุดที่วันที่คงเดิมทุกปีแทน
function vpHolidays_() {
  var KEY = 'VP_HOLIDAYS_V1', cache = null, raw = null, props = PropertiesService.getScriptProperties();
  try { cache = CacheService.getScriptCache(); raw = cache.get(KEY); if (raw) return JSON.parse(raw); } catch (e0) { }
  try {
    var res = UrlFetchApp.fetch('https://calendar.google.com/calendar/ical/' + encodeURIComponent('th.th.official#holiday@group.v.calendar.google.com') + '/public/basic.ics', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
    var out = vpParseHolidays_(res.getContentText('UTF-8'), Number(vpNow_().slice(0, 4)));
    if (!Object.keys(out).length) throw new Error('ไม่มีข้อมูล');
    raw = JSON.stringify(out);
    try { props.setProperty(KEY, raw); } catch (e1) { }
    if (cache) try { cache.put(KEY, raw, 21600); } catch (e2) { }
    return out;
  } catch (e) {
    raw = props.getProperty(KEY) || '{}';
    if (cache) try { cache.put(KEY, raw, 1800); } catch (e3) { } // ไม่ยิงซ้ำทุกครั้งระหว่างที่ปฏิทินมีปัญหา
    try { return JSON.parse(raw); } catch (e4) { return {}; }
  }
}
function vpParseHolidays_(ics, year) {
  var SHORT = [[/สวรรคต/, 'วันนวมินทรมหาราช'], [/วันพ่อแห่งชาติ/, 'วันพ่อแห่งชาติ'], [/วันแม่แห่งชาติ/, 'วันแม่แห่งชาติ'], [/สุทิดา/, 'วันเฉลิมฯ พระราชินี'], [/วชิราลงกรณ/, 'วันเฉลิมฯ ร.10'], [/ฌาปนกิจ/, 'พระราชพิธีถวายพระเพลิงฯ'], [/ขื้นปีใหม่|ขึ้นปีใหม่/, 'วันขึ้นปีใหม่'], [/^นักขัตฤกษ์$|วันหยุดราชการ/, 'วันหยุดพิเศษ']], out = {};
  String(ics || '').replace(/\r/g, '').replace(/\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).forEach(function (ev) {
    var d = /DTSTART[^:\n]*:(\d{4})(\d{2})(\d{2})/.exec(ev), n = /\nSUMMARY:(.*)/.exec(ev);
    if (!d || !n || Math.abs(Number(d[1]) - year) > 1) return;
    var t = n[1].replace(/[\u200b\ufeff]/g, '').replace(/\\(.)/g, '$1').trim(), sub = /ชดเชย/.test(t);
    t = t.replace(/^(วันหยุด)?ชดเชย/, '');
    for (var i = 0; i < SHORT.length; i++) if (SHORT[i][0].test(t)) { t = SHORT[i][1]; break; }
    out[d[1] + '-' + d[2] + '-' + d[3]] = (sub ? 'ชดเชย' : '') + t.slice(0, 60);
  });
  return out;
}

// payload = { from, to, base } · base = ส่งรายชื่อที่ทำการ แผนที่ยังไม่กำหนดวัน และวันหยุดราชการด้วย
function getVisitPlans_(payload, actor) {
  try {
    var role = vpRole_(actor); if (!role) return { status: 'error', message: 'บัญชีนี้ใช้แผนเข้าพบไม่ได้' };
    var from = String((payload || {}).from || ''), to = String((payload || {}).to || '');
    if (!vpIsDate_(from) || !vpIsDate_(to) || to < from) return { status: 'error', message: 'ช่วงวันที่ไม่ถูกต้อง' };
    var offices = vpOffices_(), all = vpPlans_(), out = {
      status: 'success', role: role, today: vpNow_(), hub: !!PROVINCIAL_HUBS[vpZip_(actor)],
      plans: all.filter(function (p) { return p.date >= from && p.date <= to && vpSee_(actor, p); }).map(function (p) { return vpOut_(p, actor); }),
      meets: vpMeets_().filter(function (m) { return m.status === 'on' && m.date >= from && m.date <= to && vmSee_(actor, m, offices); }).map(function (m) { return vmOut_(m, actor); })
    };
    if ((payload || {}).base) {
      out.offices = offices.filter(function (o) { return !o.off && (role !== 'user' || revInScope_(vpZip_(actor), o.zip)); });
      out.todo = role === 'viewer' ? [] : vpTodo_(actor, all);
      out.hol = vpHolidays_();
    }
    return out;
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getVisitPlans_');
    return { status: 'error', message: e.toString() };
  }
}
function vpTodo_(actor, all) {
  var u = vpLogin_(actor), z = vpZip_(actor), done = {};
  all.forEach(function (p) { if (p.src && p.status !== 'cancel') done[p.src] = 1; });
  var seen = {};
  return readRevisitPlans_(u === 'admin' ? {} : { user: u, zip: z }).filter(function (p) {
    var k = vpSrcKey_(p.zip, p.month, p.name);
    if ((p.status !== 'due' && p.status !== 'wait') || done[k] || seen[k]) return false;
    return (seen[k] = true);
  }).sort(function (a, b) { return a.month < b.month ? -1 : a.month > b.month ? 1 : 0; }).map(function (p) {
    return { src: vpSrcKey_(p.zip, p.month, p.name), month: p.month, late: p.late, zip: p.zip, office: p.office, name: p.name, member: p.member || '', phone: p.phone, group: p.group,
      from: p.src === 'rev' ? 'ลูกค้าที่ควรติดตาม' : 'แผนเข้าพบอีกครั้ง', why: p.src === 'rev' ? p.reason : 'ปิดไม่ได้เมื่อ ' + String(p.date).split(/[ ,]/)[0] };
  });
}

function vpCleanPlan_(p, actor, offices) {
  var role = vpRole_(actor), bad = [], o = {
    date: vpText_(p.date, 10), s: vpText_(p.s, 5), e: vpText_(p.e, 5), zip: vpText_(p.zip, 5), team: vpText_(p.team, 80), name: vpText_(p.name, 200).replace(/^[=+@]+/, ''),
    member: vpText_(p.member, 20), phone: String(p.phone || '').replace(/\D/g, ''), group: vpText_(p.group, 60), note: vpText_(p.note, 500)
  };
  var off = offices.filter(function (x) { return x.zip === o.zip; })[0];
  if (!o.name) bad.push(['name', 'กรุณาระบุชื่อลูกค้า']);
  if (!off || (role !== 'admin' && !revInScope_(vpZip_(actor), o.zip))) bad.push(['zip', 'กรุณาเลือกที่ทำการในพื้นที่ของคุณ']);
  if (!o.team) bad.push(['team', 'กรุณาระบุผู้รับผิดชอบ']);
  if (!vpIsDate_(o.date)) bad.push(['date', 'กรุณาเลือกวันที่เข้าพบ']);
  if (!vpIsTime_(o.s)) bad.push(['s', 'กรุณาเลือกเวลาเริ่ม']);
  if (!vpIsTime_(o.e)) bad.push(['e', 'กรุณาเลือกเวลาสิ้นสุด']); else if (vpIsTime_(o.s) && o.e <= o.s) bad.push(['e', 'ต้องหลังเวลาเริ่ม']);
  if (VP_GROUPS.indexOf(o.group) === -1) bad.push(['group', 'กรุณาเลือกกลุ่มลูกค้า']);
  var acts = (Array.isArray(p.acts) ? p.acts : []).map(function (a) { return vpText_(a, 120); }).filter(function (a) { return VP_ACTS.indexOf(a) !== -1 || /^อื่นๆ: ./.test(a); });
  if (!acts.length) bad.push(['acts', 'กรุณาเลือกกิจกรรม']);
  if (o.phone && !/^0\d{8,9}$/.test(o.phone)) bad.push(['phone', 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9 หรือ 10 หลัก']);
  o.acts = acts.join('\n').replace(/\n/g, ', ');
  o.office = off ? off.name : '';
  o.remind = (Array.isArray(p.remind) ? p.remind : []).map(Number).filter(function (n) { return n === 0 || n === 1 || n === 3; }).join(',');
  return { o: o, bad: bad };
}
// payload = ข้อมูลฟอร์ม + { id, isNew, rev, src, force } · คืน busy = ชนประชุม (บันทึกไม่ได้), warn = ซ้ำ (ส่ง force ซ้ำเพื่อยืนยัน), invalid = ช่องไม่ครบ
function saveVisitPlan_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    var role = vpRole_(actor), p = payload || {};
    if (role !== 'admin' && role !== 'user') return { status: 'error', message: 'บัญชีนี้วางแผนเข้าพบไม่ได้' };
    if (!/^P[\w-]{6,40}$/.test(String(p.id || ''))) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    var offices = vpOffices_(), c = vpCleanPlan_(p, actor, offices);
    if (c.bad.length) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: c.bad };
    var hol = p.force ? '' : vpHolidays_()[c.o.date] || ''; // เตือนเมื่อวางแผนตรงวันหยุดราชการ (โหลดก่อนล็อก)
    locked = lock.tryLock(20000);
    if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var all = vpPlans_(), old = vpById_(all, p.id), n = c.o, today = vpNow_();
    if (p.isNew && old) return old.by === vpLogin_(actor) ? { status: 'success', plan: vpOut_(old, actor) } : { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' }; // ส่งซ้ำเพราะเน็ตหลุด
    if (!p.isNew) {
      if (!old) return { status: 'error', message: 'ไม่พบแผนนี้ กรุณารีเฟรช' };
      if (!vpEdit_(actor, old)) return { status: 'error', message: 'แก้ไขได้เฉพาะแผนของตนเอง' };
      if (old.status !== 'plan') return { status: 'error', message: old.status === 'done' ? 'แผนนี้รายงานผลแล้ว แก้ได้ที่หน้าข้อมูลการเข้าพบลูกค้า' : 'แผนนี้ถูกยกเลิกแล้ว' };
      if (String(p.rev || '') !== old.rev) return { status: 'error', message: VP_STALE_MSG };
    }
    var moved = !old || old.date !== n.date || old.s !== n.s || old.e !== n.e, placed = moved || old.zip !== n.zip;
    if (n.date < today && (!old || old.date !== n.date)) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: [['date', 'เลือกวันนี้หรือวันข้างหน้า']] };
    var others = all.filter(function (x) { return x.id !== p.id && x.status !== 'cancel' && x.date === n.date; });
    if (placed) {
      var mt = vpMeets_().filter(function (m) { return m.status === 'on' && m.date === n.date && vmHas_(m, n.zip); }), hit = mt.filter(function (m) { return vpHit_(m, n); });
      if (hit.length) return {
        status: 'busy', message: 'มีประชุม ' + hit.map(function (m) { return m.s.replace(':', '.') + ' – ' + m.e.replace(':', '.') + ' น.'; }).join(', '), title: hit[0].title,
        busy: mt.concat(others.filter(function (x) { return x.team === n.team; })).map(function (x) { return [x.s, x.e]; })
      };
    }
    if (!p.force && placed) {
      var w = [], nm = revisitNormName_(n.name), show = function (x) { return x.s.replace(':', '.') + ' น. ' + x.name; };
      var same = others.filter(function (x) { return x.zip === n.zip && revisitNormName_(x.name) === nm; }), over = others.filter(function (x) { return x.team === n.team && vpHit_(x, n) && same.indexOf(x) === -1; });
      if (hol && (!old || old.date !== n.date)) w.push('วันที่เลือกเป็นวันหยุดราชการ (' + hol + ') ตรวจสอบว่าลูกค้าสะดวกและที่ทำการเปิดบริการ');
      if (same.length) w.push('ลูกค้ารายนี้มีแผนในวันเดียวกันแล้ว (' + same[0].s.replace(':', '.') + ' น.)');
      if (over.length) w.push(n.team + ' มีนัดเวลาทับกัน: ' + over.slice(0, 3).map(function (x) { return vpSee_(actor, x) ? show(x) : x.s.replace(':', '.') + ' น.'; }).join(', '));
      if (w.length) return { status: 'warn', warnings: w };
    }
    var o = old || { id: p.id, made: vpNow_('yyyy-MM-dd HH:mm:ss'), by: vpLogin_(actor), status: 'plan', reason: '', hist: '', doneAt: '', src: /^(m\||follow$)/.test(String(p.src || '')) ? vpText_(p.src, 300) : '' };
    if (!old) vpHist_(o, actor, 'สร้างแผน');
    else if (moved) vpHist_(o, actor, 'เลื่อนจาก ' + old.date.split('-').reverse().join('/') + ' ' + old.s.replace(':', '.') + ' น. เป็น ' + n.date.split('-').reverse().join('/') + ' ' + n.s.replace(':', '.') + ' น.');
    else vpHist_(o, actor, 'แก้ไขข้อมูล');
    for (var k in n) o[k] = n[k];
    return { status: 'success', plan: vpOut_(vpSavePlan_(o), actor) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveVisitPlan_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
}
function cancelVisitPlan_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    var p = payload || {}, reason = vpText_(p.reason, 200);
    if (!reason) return { status: 'error', message: 'กรุณาเลือกเหตุผลที่ยกเลิก' };
    locked = lock.tryLock(20000);
    if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var o = vpById_(vpPlans_(), String(p.id || ''));
    if (!o) return { status: 'error', message: 'ไม่พบแผนนี้ กรุณารีเฟรช' };
    if (!vpEdit_(actor, o)) return { status: 'error', message: 'ยกเลิกได้เฉพาะแผนของตนเอง' };
    if (o.status === 'cancel') return { status: 'success' };
    if (o.status !== 'plan') return { status: 'error', message: 'แผนนี้รายงานผลแล้ว ยกเลิกไม่ได้' };
    if (String(p.rev || '') !== o.rev) return { status: 'error', message: VP_STALE_MSG };
    o.status = 'cancel'; o.reason = reason; vpHist_(o, actor, 'ยกเลิก: ' + reason);
    vpSavePlan_(o);
    return { status: 'success' };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'cancelVisitPlan_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
}
// เรียกจาก saveData_ หลังบันทึกการเข้าพบ: ปิดแผนที่กดรายงานผล (data.planId) หรือแผนของลูกค้ารายเดียวกันที่ถึงวันแล้ว
function vpLinkVisit_(data, actor, at) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    if (!vpTable_(VP_SHEET, VP_HEADERS, false)) return;
    locked = lock.tryLock(10000);
    if (!locked) throw new Error(VP_BUSY_MSG);
    var all = vpPlans_().filter(function (p) { return p.status === 'plan'; }), today = vpNow_(), hit = null;
    if (data.planId) { hit = vpById_(all, String(data.planId)); if (hit && !vpEdit_(actor, hit)) hit = null; }
    else {
      var nm = revisitNormName_(data.entrepreneurName), ph = revisitNormPhone_(data.entrepreneurPhone), z = String(data.zipCode || '').trim();
      hit = all.filter(function (p) { return p.zip === z && p.date <= today && (revisitNormName_(p.name) === nm || (ph && p.phone === ph)); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    }
    if (!hit) return;
    hit.status = 'done'; hit.doneAt = String(at.getTime()); vpHist_(hit, actor || { user: data.zipCode }, 'รายงานผล: ' + vpText_(data.offerResult || 'เข้าพบแล้ว', 40));
    vpSavePlan_(hit);
  } finally { if (locked) lock.releaseLock(); }
}

// ---------- Lead ----------
function vpVisitTime_(v) {
  if (v instanceof Date || (v && typeof v.getTime === 'function')) return v.getTime();
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v || '')); if (!m) return 0;
  var y = Number(m[3]) > 2400 ? Number(m[3]) - 543 : Number(m[3]), z = function (n) { return ('0' + (n || 0)).slice(-2); };
  return Date.parse(y + '-' + z(m[2]) + '-' + z(m[1]) + 'T' + z(m[4]) + ':' + z(m[5]) + ':' + z(m[6]) + '+07:00') || 0;
}
// จับคู่แผนที่รายงานผลแล้วกับแถวการเข้าพบ (เวลาบันทึกตรงกันในหน่วยวินาที) → { id แผน: ลำดับแถว }
function vpMatch_(plans, times) {
  var by = {}, out = {};
  times.forEach(function (t, i) { if (t) { var k = Math.floor(t / 1000); (by[k] = by[k] || []).push(i); } });
  plans.forEach(function (p) {
    var t = Number(p.doneAt); if (p.status !== 'done' || !t) return;
    var k = Math.floor(t / 1000), c = (by[k] || []).concat(by[k - 1] || [], by[k + 1] || []).filter(function (i) { return Math.abs(times[i] - t) < 1100; });
    c.sort(function (a, b) { return Math.abs(times[a] - t) - Math.abs(times[b] - t); });
    if (c.length) out[p.id] = c[0];
  });
  return out;
}
// ตัวเลขรวมสำหรับตารางสรุป Lead/เข้าพบ (ไม่มีชื่อลูกค้า): [วันที่วางแผน, รหัสไปรษณีย์, กลุ่มลูกค้า, 'วันที่ในตารางการเข้าพบ|รหัส' ถ้าเข้าพบแล้ว]
function getVisitPlanLeads_(actor) {
  try {
    if (!vpLogin_(actor)) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
    var since = vpAdd_(vpNow_(), -45), ms = Date.parse(since + 'T00:00:00+07:00');
    var ps = vpPlans_().filter(function (p) { return p.status !== 'cancel' && (p.made.slice(0, 10) >= since || Number(p.doneAt) >= ms); }), key = {};
    if (ps.some(function (p) { return p.status === 'done'; })) {
      var sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('ข้อมูลการเข้าพบ'), n = sh ? sh.getLastRow() - 1 : 0;
      if (n > 0) {
        var a = sh.getRange(2, 1, n, 6), v = a.getValues(), d = a.getDisplayValues(), hit = vpMatch_(ps, v.map(function (r) { return vpVisitTime_(r[0]); }));
        for (var id in hit) key[id] = d[hit[id]][0] + '|' + normVisitCell_(d[hit[id]][5]);
      }
    }
    var off = {}; vpOffices_().forEach(function (o) { off[o.zip] = o; });
    return { status: 'success', items: ps.map(function (p) { var o = off[p.zip] || {}; return [p.made.slice(0, 10), p.zip, p.group, key[p.id] || '', o.name || p.office, o.team || p.team]; }) };
  } catch (e) { return { status: 'error', message: e.toString() }; }
}

// ---------- รายงานแผนและการเข้าพบ ----------
function vpVisitRows_() {
  var sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('ข้อมูลการเข้าพบ'), n = sh ? sh.getLastRow() - 1 : 0;
  if (n < 1) return [];
  var g = sh.getRange(2, 1, n, 21), v = g.getValues(), d = g.getDisplayValues();
  return v.map(function (r, i) {
    var x = d[i], t = vpVisitTime_(r[0]);
    return { t: t, date: t ? Utilities.formatDate(new Date(t), 'Asia/Bangkok', 'yyyy-MM-dd') : '', time: t ? Utilities.formatDate(new Date(t), 'Asia/Bangkok', 'HH:mm') : '', at: x[0], subject: x[1], group: x[2], office: x[4], zip: normVisitCell_(x[5]), team: x[6],
      name: normVisitCell_(x[7]), phone: normVisitCell_(x[8]), member: normVisitCell_(x[17]), result: normVisitCell_(x[19]), service: normVisitCell_(x[20]) };
  });
}
function vpRange_(p) {
  var f = String((p || {}).from || ''), t = String((p || {}).to || '');
  if (!vpIsDate_(f) || !vpIsDate_(t) || t < f) throw new Error('ช่วงวันที่ไม่ถูกต้อง');
  if (vpAdd_(f, 370) < t) throw new Error('เลือกช่วงเวลาได้ไม่เกิน 1 ปี');
  return [f, t];
}
function getVisitPlanReport_(payload, actor) {
  try {
    var role = vpRole_(actor); if (!role) return { status: 'error', message: 'บัญชีนี้ใช้แผนเข้าพบไม่ได้' };
    var r = vpRange_(payload), all = vpPlans_(), vis = vpVisitRows_(), hit = vpMatch_(all, vis.map(function (x) { return x.t; })), used = {}, id;
    for (id in hit) used[hit[id]] = 1;
    var plans = all.filter(function (p) { return p.date >= r[0] && p.date <= r[1] && vpSee_(actor, p); }).map(function (p) {
      var o = vpOut_(p, actor), v = vis[hit[p.id]];
      if (p.status === 'done') { o.result = v ? v.result || 'เข้าพบแล้ว' : 'ไม่พบบันทึกการเข้าพบ'; o.service = v ? v.service : ''; o.visited = v ? v.date : ''; }
      return o;
    });
    var extra = vis.filter(function (v, i) {
      return !used[i] && v.date >= r[0] && v.date <= r[1] && EXCLUDED_ZIPCODES.indexOf(v.zip) === -1 && (role !== 'user' || revInScope_(vpZip_(actor), v.zip));
    }).map(function (v) {
      return { date: v.date, s: v.time, zip: v.zip, office: v.office, team: v.team, name: role === 'viewer' ? revMaskName_(v.name) : v.name, acts: v.subject, result: v.result, service: v.service, status: 'extra' };
    });
    return { status: 'success', today: vpNow_(), plans: plans, extra: extra };
  } catch (e) {
    return { status: 'error', message: e && e.message ? e.message : String(e) };
  }
}

// ---------- ลูกค้าที่ปิดการขายได้ + การใช้บริการของเดือนที่ปิดได้ ----------
// จับคู่ด้วยเลขสมาชิก Post Family เท่านั้น (ชื่อซ้ำกันได้) · ข้อมูลรายได้เป็นรายเดือน จึงเป็นยอดทั้งเดือน · ปิดได้หลายครั้งในเดือนเดียวกัน = นับชิ้นงานครั้งเดียว
function vpMember_(s) { var d = String(s || '').replace(/\D/g, ''); return d.length >= 7 ? d : ''; }
function vpUsage_(members, months, zip) { // zip = ขอบเขตของผู้ใช้ ('' = ทั้งหมด) → { latest, m: { 'สมาชิก|yyyy-MM': { บริการ: [ชิ้น, บาท] } } }
  var want = {}, mw = {}, src = members.slice().sort().join() + '#' + months.slice().sort().join() + '#' + zip, h = 5381;
  for (var i = 0; i < src.length; i++) h = ((h * 33) ^ src.charCodeAt(i)) >>> 0;
  var ck = 'vp_usage_' + h + '_' + src.length, c = getChunkedCache_(ck);
  if (c) return JSON.parse(c);
  members.forEach(function (m) { want[m] = 1; }); months.forEach(function (m) { mw[m] = 1; });
  var TH = { 'มกราคม': 1, 'กุมภาพันธ์': 2, 'มีนาคม': 3, 'เมษายน': 4, 'พฤษภาคม': 5, 'มิถุนายน': 6, 'กรกฎาคม': 7, 'สิงหาคม': 8, 'กันยายน': 9, 'ตุลาคม': 10, 'พฤศจิกายน': 11, 'ธันวาคม': 12 };
  var full = revenueReportFull_(), out = { latest: '', m: {} };
  if (full.status !== 'success') throw new Error(full.message);
  full.data.forEach(function (r) {
    var mi = TH[String(r[5]).trim()], y = parseInt(r[6], 10); if (!mi || !y) return;
    var ym = (y > 2400 ? y - 543 : y) + '-' + ('0' + mi).slice(-2), mem = vpMember_(r[2]);
    if (Number(r[8]) > 0 && ym > out.latest) out.latest = ym;
    if (!mem || !want[mem] || !mw[ym] || (zip && !revInScope_(zip, r[0]))) return;
    var o = out.m[mem + '|' + ym] || (out.m[mem + '|' + ym] = {}), s = o[r[4]] || (o[r[4]] = [0, 0]);
    s[0] += Number(r[7]) || 0; s[1] += Number(r[8]) || 0;
  });
  putChunkedCache_(ck, JSON.stringify(out), 1800);
  return out;
}
function getClosedSales_(payload, actor) {
  try {
    var role = vpRole_(actor); if (!role) return { status: 'error', message: 'บัญชีนี้ดูข้อมูลนี้ไม่ได้' };
    var r = vpRange_(payload), zip = vpZip_(actor), by = {}, list = [];
    vpVisitRows_().forEach(function (v) {
      if (!/^(ปิดได้|จัดได้)$/.test(v.result) || v.date < r[0] || v.date > r[1] || EXCLUDED_ZIPCODES.indexOf(v.zip) !== -1 || (role === 'user' && !revInScope_(zip, v.zip))) return;
      var ym = v.date.slice(0, 7), mem = vpMember_(v.member), k = ym + '|' + (mem || v.zip + revisitNormName_(v.name)), o = by[k];
      if (o) { o.times++; if (v.service && o.service.indexOf(v.service) === -1) o.service += (o.service ? ', ' : '') + v.service; return; }
      var can = canEditVisitRow_(actor, [0, 0, 0, 0, 0, v.zip]);
      o = by[k] = { date: v.date, ym: ym, zip: v.zip, office: v.office, team: v.team, name: v.name, member: mem ? v.member : '', mem: mem, service: v.service, times: 1, sig: can && !mem ? [v.at, v.zip, v.name, v.phone] : null };
      list.push(o);
    });
    var prev = function (ym) { return vpAdd_(ym + '-01', -1).slice(0, 7); }, ms = {}, mo = {}, U = { latest: '', m: {} };
    list.forEach(function (o) { if (o.mem) { ms[o.mem] = 1; mo[o.ym] = 1; mo[prev(o.ym)] = 1; } });
    if (Object.keys(ms).length) U = vpUsage_(Object.keys(ms), Object.keys(mo), role === 'user' ? zip : '');
    list.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.zip < b.zip ? -1 : 1; });
    return {
      status: 'success', latest: U.latest, items: list.map(function (o) {
        var u = U.m[o.mem + '|' + o.ym] || {}, pv = U.m[o.mem + '|' + prev(o.ym)] || {}, v = role === 'viewer', pq = 0;
        for (var s in pv) pq += pv[s][0];
        return { date: o.date, ym: o.ym, zip: o.zip, office: o.office, team: o.team, service: o.service, times: o.times, sig: o.sig, name: v ? revMaskName_(o.name) : o.name, member: v ? revMaskMember_(o.member) : o.member,
          state: !o.mem ? 'nomember' : o.ym > U.latest ? 'wait' : Object.keys(u).length ? 'ok' : 'none', prev: pq,
          used: Object.keys(u).map(function (n) { return [n, u[n][0], Math.round(u[n][1] * 100) / 100]; }).sort(function (a, b) { return b[2] - a[2]; }) };
      })
    };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getClosedSales_');
    return { status: 'error', message: e && e.message ? e.message : String(e) };
  }
}
// เติมเลขสมาชิกในแถวการเข้าพบที่ยังไม่มี · payload = { sig: [วันที่, รหัส, ชื่อ, เบอร์], member }
function saveVisitMember_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    var m = String((payload || {}).member || '').trim().toUpperCase();
    if (!/^THP-\d{8}$/.test(m)) return { status: 'error', message: 'เลขสมาชิกต้องเป็น THP- ตามด้วยตัวเลข 8 หลัก' };
    locked = lock.tryLock(20000);
    if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('ข้อมูลการเข้าพบ'), f = resolveVisitRow_(sh, 0, (payload || {}).sig);
    if (f.error) return { status: 'error', message: f.error };
    if (!canEditVisitRow_(actor, f.values)) return { status: 'error', message: 'แก้ไขได้เฉพาะข้อมูลของที่ทำการตนเอง' };
    var g = sh.getRange(f.row, 17, 1, 2);
    if (vpMember_(g.getDisplayValues()[0][1])) return { status: 'error', message: 'รายการนี้มีเลขสมาชิกแล้ว กรุณารีเฟรช' };
    g.setValues([['เป็นสมาชิก', m]]);
    return { status: 'success' };
  } catch (e) { return { status: 'error', message: e.toString() }; } finally { if (locked) lock.releaseLock(); }
}

// ---------- ประชุม (admin) ----------
function vmZips_(aud, offices) { // aud = { t: all|prov|team|office, v: [] } → { zips, label }
  var t = String((aud || {}).t || ''), v = (Array.isArray((aud || {}).v) ? aud.v : []).map(String);
  if (t === 'all') return { zips: 'ALL', label: 'ทุกที่ทำการ' };
  var hit = offices.filter(function (o) { return v.indexOf(t === 'prov' ? o.prov : t === 'team' ? o.team : t === 'office' ? o.zip : '\u0000') !== -1; });
  if (!hit.length) return null;
  var names = t === 'office' ? hit.map(function (o) { return o.zip + ' ' + o.name; }) : v.filter(function (x) { return hit.some(function (o) { return x === (t === 'prov' ? o.prov : o.team); }); });
  return { zips: hit.map(function (o) { return o.zip; }).join(','), label: (t === 'prov' ? 'จังหวัด' : t === 'team' ? 'ทีม' : 'ที่ทำการ') + ': ' + names.join(', ') };
}
function vmClean_(p, offices) {
  var o = { title: vpText_(p.title, 200), date: vpText_(p.date, 10), s: vpText_(p.s, 5), e: vpText_(p.e, 5), mode: p.mode === 'online' ? 'ออนไลน์' : p.mode === 'room' ? 'ห้องประชุม' : '', place: vpText_(p.place, 500), note: vpText_(p.note, 1000) }, bad = [], z = vmZips_(p.aud, offices);
  if (!o.title) bad.push(['title', 'กรุณาระบุหัวข้อประชุม']);
  if (!vpIsDate_(o.date) || o.date < vpNow_()) bad.push(['date', 'เลือกวันนี้หรือวันข้างหน้า']);
  if (!vpIsTime_(o.s)) bad.push(['s', 'กรุณาเลือกเวลาเริ่ม']);
  if (!vpIsTime_(o.e)) bad.push(['e', 'กรุณาเลือกเวลาสิ้นสุด']); else if (o.e <= o.s) bad.push(['e', 'ต้องหลังเวลาเริ่ม']);
  if (!o.mode) bad.push(['mode', 'กรุณาเลือกรูปแบบ']);
  if (!o.place) bad.push(['place', o.mode === 'ออนไลน์' ? 'กรุณาระบุลิงก์ประชุม' : 'กรุณาระบุสถานที่']);
  else if (o.mode === 'ออนไลน์' && !/^https?:\/\/\S+$/i.test(o.place)) bad.push(['place', 'ลิงก์ต้องขึ้นต้นด้วย https://']);
  if (!z) bad.push(['aud', 'กรุณาเลือกผู้เข้าร่วม']); else { o.zips = z.zips; o.aud = z.label; }
  return { o: o, bad: bad };
}
function vmClash_(m, plans, actor) { return plans.filter(function (p) { return p.status === 'plan' && vmHas_(m, p.zip) && vpHit_(p, m); }).map(function (p) { return vpOut_(p, actor); }); }
function checkMeetingClash_(payload, actor) {
  try {
    if (vpRole_(actor) !== 'admin') return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var p = payload || {}, z = vmZips_(p.aud, vpOffices_());
    if (!z || !vpIsDate_(String(p.date)) || !vpIsTime_(String(p.s)) || !vpIsTime_(String(p.e)) || p.e <= p.s) return { status: 'success', items: [] };
    return { status: 'success', items: vmClash_({ date: p.date, s: p.s, e: p.e, zips: z.zips }, vpPlans_(), actor) };
  } catch (e) { return { status: 'error', message: e.toString() }; }
}
var VP_TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
function vpThai_(ymd) { var p = ymd.split('-'); return 'วัน' + ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][new Date(ymd + 'T00:00:00Z').getUTCDay()] + 'ที่ ' + Number(p[2]) + ' ' + VP_TH_MONTHS[Number(p[1]) - 1] + ' ' + (Number(p[0]) + 543); }
function vmLine_(head, m, tail) { // ส่งไปปลายทาง LINE เดิมของระบบ (ไม่มีชื่อลูกค้า) → ข้อความผลลัพธ์
  try {
    var t = head + '\n' + m.title + '\n' + vpThai_(m.date) + '\nเวลา ' + m.s.replace(':', '.') + ' – ' + m.e.replace(':', '.') + ' น.\n' + m.mode + ': ' + m.place + '\nผู้เข้าร่วม ' + m.aud + (tail ? '\n' + tail : '') + '\n\nดูรายละเอียดและกดรับทราบที่ https://salesreg10.vercel.app';
    var r = sendLinePushWithFailover_({ to: getLineDestinationId_(0), messages: [{ type: 'text', text: t.slice(0, 4900) }] });
    return r.success ? 'ok' : r.quotaMessage || 'ส่ง LINE ไม่สำเร็จ (' + r.responseCode + ')';
  } catch (e) { return 'ส่ง LINE ไม่สำเร็จ: ' + (e && e.message ? e.message : e); }
}
// payload = { id, isNew, rev, title, date, s, e, mode: room|online, place, aud: {t, v}, note, line }
function saveSalesMeeting_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false, o, clash, isNew;
  try {
    if (vpRole_(actor) !== 'admin') return { status: 'error', message: 'แจ้งประชุมได้เฉพาะผู้ดูแลระบบ (admin)' };
    var p = payload || {}; if (!/^M[\w-]{6,40}$/.test(String(p.id || ''))) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    var c = vmClean_(p, vpOffices_()); if (c.bad.length) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: c.bad };
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var old = vpById_(vpMeets_(), p.id); isNew = !old;
    if (p.isNew && old) return { status: 'success', id: old.id, clash: [] }; // ส่งซ้ำเพราะเน็ตหลุด (ไม่ส่ง LINE ซ้ำ)
    if (!p.isNew && (!old || old.status !== 'on')) return { status: 'error', message: 'ไม่พบประชุมนี้ หรือถูกยกเลิกแล้ว' };
    if (old && String(p.rev || '') !== old.rev) return { status: 'error', message: VP_STALE_MSG };
    o = old || { id: p.id, made: vpNow_('yyyy-MM-dd HH:mm:ss'), by: vpLogin_(actor), status: 'on' };
    if (old && old.zips !== 'ALL' && c.o.zips !== 'ALL') { // ที่ทำการที่ถูกเอาออก ต้องรู้ว่าไม่ต้องประชุมแล้ว: เก็บเป็นรายการยกเลิกแยก
      var gone = old.zips.split(',').filter(function (z) { return !vmHas_(c.o, z); });
      if (gone.length) { var g = {}; VM_KEYS.forEach(function (k) { g[k] = old[k]; }); g.id = 'MX' + Date.now().toString(36) + 'cancel'; g.zips = gone.join(','); g.status = 'cancel'; g.acks = '{}'; vpSaveMeet_(g); }
    }
    for (var k in c.o) o[k] = c.o[k];
    o.acks = '{}'; // เปลี่ยนรายละเอียด = ทุกที่ทำการต้องรับทราบใหม่
    vpSaveMeet_(o);
    clash = vmClash_(o, vpPlans_(), actor);
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveSalesMeeting_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
  return { status: 'success', id: o.id, clash: clash, line: payload.line ? vmLine_(isNew ? '📅 แจ้งกำหนดการประชุม' : '📅 เปลี่ยนแปลงกำหนดการประชุม', o, o.note) : '' };
}
function cancelSalesMeeting_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false, o;
  try {
    if (vpRole_(actor) !== 'admin') return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    o = vpById_(vpMeets_(), String((payload || {}).id || ''));
    if (!o) return { status: 'error', message: 'ไม่พบประชุมนี้ กรุณารีเฟรช' };
    if (o.status === 'cancel') return { status: 'success' };
    o.status = 'cancel'; o.acks = '{}'; vpSaveMeet_(o);
  } catch (e) { return { status: 'error', message: e.toString() }; } finally { if (locked) lock.releaseLock(); }
  return { status: 'success', line: payload.line ? vmLine_('❌ ยกเลิกการประชุม', o) : '' };
}
function ackSalesMeeting_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var o = vpById_(vpMeets_(), String((payload || {}).id || '')), z = vpZip_(actor);
    if (vpRole_(actor) !== 'user' || !o || !vmHas_(o, z)) return { status: 'error', message: 'ไม่พบประชุมนี้' };
    if (String((payload || {}).rev || '') !== o.rev && !vmAcks_(o)[z]) { if (Number((payload || {}).rev) < Number(o.rev) && !(payload || {}).seen) return { status: 'error', code: 'STALE', message: 'รายละเอียดประชุมเปลี่ยนแปลง กรุณาอ่านอีกครั้ง' }; }
    var a = vmAcks_(o), rev = o.rev; a[z] = vpNow_('dd/MM/yyyy HH:mm');
    var sh = vpTable_(VM_SHEET, VM_HEADERS, false);
    sh.getRange(o.row, VM_KEYS.indexOf('acks') + 1).setValue(JSON.stringify(a)); // ไม่เปลี่ยน rev: ที่ทำการอื่นยังกดรับทราบได้
    return { status: 'success', rev: rev };
  } catch (e) { return { status: 'error', message: e.toString() }; } finally { if (locked) lock.releaseLock(); }
}
function getSalesMeetings_(actor) {
  try {
    if (vpRole_(actor) !== 'admin') return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var offices = vpOffices_().filter(function (o) { return !o.off; }), plans = vpPlans_(), since = vpAdd_(vpNow_(), -60);
    return {
      status: 'success', today: vpNow_(), items: vpMeets_().filter(function (m) { return m.date >= since && m.id.indexOf('MX') !== 0; }).sort(function (a, b) { return a.date + a.s < b.date + b.s ? 1 : -1; }).map(function (m) {
        var o = vmOut_(m, actor), a = vmAcks_(m);
        o.offices = offices.filter(function (x) { return vmHas_(m, x.zip); }).map(function (x) { return { zip: x.zip, name: x.name, team: x.team, prov: x.prov, ack: a[x.zip] || '' }; });
        o.clash = m.status === 'on' ? vmClash_(m, plans, actor) : [];
        return o;
      })
    };
  } catch (e) { return { status: 'error', message: e.toString() }; }
}
function remindSalesMeeting_(payload, actor) {
  try {
    if (vpRole_(actor) !== 'admin') return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var m = vpById_(vpMeets_(), String((payload || {}).id || '')); if (!m || m.status !== 'on') return { status: 'error', message: 'ไม่พบประชุมนี้' };
    var a = vmAcks_(m), left = vpOffices_().filter(function (o) { return !o.off && vmHas_(m, o.zip) && !a[o.zip]; });
    if (!left.length) return { status: 'error', message: 'ทุกที่ทำการรับทราบแล้ว' };
    var r = vmLine_('🔔 ขอให้กดรับทราบการประชุม', m, 'ยังไม่รับทราบ ' + left.length + ' แห่ง: ' + left.map(function (o) { return o.zip + ' ' + o.name; }).join(', '));
    return r === 'ok' ? { status: 'success', n: left.length } : { status: 'error', message: r };
  } catch (e) { return { status: 'error', message: e.toString() }; }
}

// ---------- กล่องข้อความ ----------
// rem = แผนของตนที่ถึงเวลาเตือน/เลยกำหนด · meets = ประชุมที่ต้องเข้าร่วม · week = รายงานแผนรายสัปดาห์ (ปจ./admin: วันศุกร์เป็นต้นไป = สัปดาห์หน้า) · adds = แผนที่ที่ทำการในสังกัดเพิ่ม (ปจ.)
function getVisitPlanInbox_(actor) {
  try {
    var role = vpRole_(actor), out = { status: 'success', today: vpNow_(), now: vpNow_('HH:mm'), rem: [], meets: [], week: null, adds: [], iss: null };
    if (role !== 'admin' && role !== 'user') return out;
    try { out.iss = issueInbox_(actor); } catch (eIs) { console.error(eIs); }
    var u = vpLogin_(actor), z = vpZip_(actor), today = out.today, all = vpPlans_(), props = PropertiesService.getScriptProperties(), hub = !!PROVINCIAL_HUBS[z];
    var mine = all.filter(function (p) { return p.status === 'plan' && (p.zip === z || p.by === u); });
    out.rem = mine.filter(function (p) {
      if (p.date < today) return true;
      return p.remind !== '' && p.date <= vpAdd_(today, Math.max.apply(null, p.remind.split(',').map(Number)));
    }).sort(function (a, b) { return a.date + a.s < b.date + b.s ? -1 : 1; }).slice(-100).map(function (p) { return vpOut_(p, actor); });
    if (role === 'user') out.meets = vpMeets_().filter(function (m) { return vmHas_(m, z) && (m.date > today || (m.date === today && m.e >= out.now)); }).sort(function (a, b) { return a.date + a.s < b.date + b.s ? -1 : 1; }).map(function (m) {
      var o = vmOut_(m, actor); delete o.zips; o.ack = !!vmAcks_(m)[z];
      o.clash = m.status === 'on' ? mine.filter(function (p) { return vmHas_(m, p.zip) && vpHit_(p, m); }).map(function (p) { return vpOut_(p, actor); }) : [];
      return o;
    }).filter(function (m) { return m.status === 'on' || !m.ack; });
    if (hub || role === 'admin') {
      var dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7, from = vpAdd_(today, (dow >= 4 ? 7 : 0) - dow), to = vpAdd_(from, 6), ofs = {};
      var wk = all.filter(function (p) { return p.status !== 'cancel' && p.date >= from && p.date <= to && vpSee_(actor, p); });
      wk.forEach(function (p) { ofs[p.zip] = 1; });
      if (wk.length) out.week = { from: from, to: to, n: wk.length, offices: Object.keys(ofs).length, next: dow >= 4, prov: hub ? PROVINCIAL_HUBS[z].province : '', isNew: (props.getProperty('VP_WEEK_' + u) || '') < from };
    }
    if (hub) {
      var seen = props.getProperty('VP_SEEN_' + u) || vpAdd_(today, -7) + ' 00:00:00', g = {};
      all.forEach(function (p) {
        if (p.status !== 'plan' || p.made <= seen || p.by === u || p.zip === z || !revInScope_(z, p.zip)) return;
        var o = g[p.zip] || (g[p.zip] = { zip: p.zip, office: p.office, n: 0, first: '', name: '' });
        o.n++; if (!o.first || p.date < o.first) { o.first = p.date; o.name = p.name; }
      });
      out.adds = Object.keys(g).sort().map(function (k) { return g[k]; });
      out.seen = vpNow_('yyyy-MM-dd HH:mm:ss');
    }
    return out;
  } catch (e) { return { status: 'error', message: e.toString() }; }
}
function markVisitPlanInbox_(payload, actor) {
  var u = vpLogin_(actor), p = payload || {}, props = PropertiesService.getScriptProperties();
  if (!u) return { status: 'error', message: 'กรุณาเข้าสู่ระบบใหม่' };
  if (vpIsDate_(String(p.week || ''))) props.setProperty('VP_WEEK_' + u, String(p.week));
  if (/^20\d{2}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(p.seen || ''))) props.setProperty('VP_SEEN_' + u, String(p.seen));
  return { status: 'success' };
}

// ==========================================
// 🌱 SECTION: สำรวจสวนทุเรียน (ผู้ใช้อนุมัติ 2026-12-29)
// ==========================================
// 1 แถว = 1 ครั้งที่สำรวจ สวนเดิมสำรวจซ้ำได้ ยอดรวมใช้ครั้งล่าสุด (last) · ขอบเขตเดียวกับแผนเข้าพบ (vpSee_/vpEdit_)
// ไปที่สวน → saveData_ (นับเป็นการเข้าพบ) · โทรศัพท์/ออนไลน์ → saveVisitPlan_ (นับเป็น Lead จนกว่าจะรายงานผล)
var DR_SHEET = 'สำรวจสวนทุเรียน';
var DR_BOX = ['กล่องผลไม้ S', 'กล่องผลไม้ M', 'กล่องผลไม้ M+', 'กล่องผลไม้ L', 'ตะกร้าผลไม้ 5 กก.'];
var DR_HEADERS = ['รหัสสำรวจ', 'สำรวจเมื่อ', 'ผู้บันทึก', 'วิธีสำรวจ', 'ชื่อสวน/ร้านค้า', 'เลขสมาชิก Post Family', 'เบอร์โทร', 'รหัสไปรษณีย์', 'ที่ทำการ', 'ทีม', 'ชิ้นงาน/เดือน']
  .concat(DR_BOX.map(function (b) { return b + ' (ใบ/เดือน)'; }), ['ต้องการสำรองที่สวน'], DR_BOX.map(function (b) { return 'สำรอง ' + b; }), ['ชนิดสินค้า', 'ช่องทางจำหน่าย', 'เดือนที่เก็บเกี่ยว', 'หมายเหตุ', 'รหัสแผนเข้าพบ', 'การส่งต่อ', 'สถานะ', 'แก้ไขล่าสุด']);
var DR_KEYS = ['id', 'made', 'by', 'how', 'name', 'member', 'phone', 'zip', 'office', 'team', 'qty', 'b0', 'b1', 'b2', 'b3', 'b4', 'keep', 'k0', 'k1', 'k2', 'k3', 'k4', 'goods', 'chan', 'months', 'note', 'plan', 'link', 'status', 'rev'];
var DR_GOODS = ['ทุเรียนสดทั้งลูก', 'ทุเรียนแกะเนื้อ', 'ทุเรียนแปรรูป', 'ต้นพันธุ์', 'ผลไม้อื่น'];
var DR_CHAN = ['Facebook', 'TikTok', 'LINE Shop', 'Shopee', 'Lazada'];

function drAll_() { return vpLoad_(DR_SHEET, DR_HEADERS, DR_KEYS); }
function drSave_(o) { return vpWrite_(DR_SHEET, DR_HEADERS, DR_KEYS, o); }
function drOk_(o) { return o.status !== 'void' && (o.link === 'visit' || o.link === 'plan'); } // link ว่าง/fail = บันทึกการเข้าพบไม่สำเร็จ ยังไม่นับ
function drSame_(a, b) { return a.zip === b.zip && ((!!a.member && a.member === b.member) || revisitNormName_(a.name) === revisitNormName_(b.name)); }
function drOut_(o, actor, plans) {
  var v = vpRole_(actor) === 'viewer', p = plans[o.plan], nm = v ? revMaskName_(o.name) : o.name, tx = function (s) { return v ? issueMask_(s, o.name, nm) : s; };
  return {
    id: o.id, made: o.made, by: o.by, how: o.how, name: nm, member: v ? revMaskMember_(o.member) : o.member, phone: v ? visitMaskPhone_(o.phone) : o.phone, zip: o.zip, office: o.office, team: o.team, qty: Number(o.qty) || 0,
    box: [0, 1, 2, 3, 4].map(function (i) { return Number(o['b' + i]) || 0; }), keep: o.keep === 'ต้องการ', spare: [0, 1, 2, 3, 4].map(function (i) { return Number(o['k' + i]) || 0; }),
    goods: tx(o.goods), chan: tx(o.chan), months: o.months, note: tx(o.note), st: o.link === 'visit' ? 'done' : p ? p.status : 'cancel', date: o.link === 'plan' && p ? p.date : '', last: !!o.last, rev: o.rev, can: vpEdit_(actor, o)
  };
}
function drPlans_() { var m = {}; vpPlans_().forEach(function (p) { m[p.id] = p; }); return m; }
function getDurianSurveys_(payload, actor) {
  try {
    var role = vpRole_(actor); if (!role) return { status: 'error', message: 'บัญชีนี้ใช้หน้าสำรวจสวนทุเรียนไม่ได้' };
    var all = drAll_().filter(function (o) { return drOk_(o) && vpSee_(actor, o); }), seen = {}, plans = all.length ? drPlans_() : {};
    all.sort(function (a, b) { return a.made === b.made ? b.row - a.row : a.made < b.made ? 1 : -1; });
    all.forEach(function (o) { // ล่าสุดของแต่ละสวน (เลขสมาชิกหรือชื่อตรงกัน ที่ทำการเดียวกัน)
      var ks = [o.zip + '|' + revisitNormName_(o.name)].concat(o.member ? [o.zip + '|' + o.member] : []);
      o.last = !ks.some(function (k) { return seen[k]; }); var root = ks.map(function (k) { return seen[k]; }).filter(Boolean)[0] || o.id;
      ks.forEach(function (k) { seen[k] = root; }); o.root = root;
    });
    return { status: 'success', role: role, today: vpNow_(), offices: vpOffices_().filter(function (o) { return !o.off && (role !== 'user' || revInScope_(vpZip_(actor), o.zip)); }),
      items: all.map(function (o) { var x = drOut_(o, actor, plans); x.root = o.root; return x; }) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getDurianSurveys_');
    return { status: 'error', message: e.toString() };
  }
}

function drText_(s, n) { return vpText_(s, n).replace(/^[=+@\-\s]+/, ''); } // กันสูตรในชีต
function drNum_(x) { var s = String(x == null ? '' : x).trim(); return s === '' ? 0 : /^\d{1,6}$/.test(s) ? Number(s) : -1; }
function drPick_(l, ok) { // ตัวเลือก + "อื่นๆ: ข้อความ"
  return (Array.isArray(l) ? l : []).map(function (a) { return vpText_(a, 100); }).filter(function (a, i, all) { return (ok.indexOf(a) !== -1 || /^อื่นๆ: ./.test(a)) && all.indexOf(a) === i; }).join(', ');
}
// ส่วนที่แก้ภายหลังได้ (ใช้ทั้งสร้างและแก้ไข)
function drClean_(p, o, bad) {
  o.phone = String(p.phone || '').replace(/\D/g, ''); o.member = vpText_(p.member, 20).toUpperCase(); o.qty = String(drNum_(p.qty)); o.note = drText_(p.note, 500);
  var box = Array.isArray(p.box) ? p.box : [], spare = Array.isArray(p.spare) ? p.spare : [], any = false, sum = 0;
  for (var i = 0; i < DR_BOX.length; i++) {
    var b = drNum_(box[i]), k = p.keep === true ? drNum_(spare[i]) : 0; if (String(box[i] == null ? '' : box[i]).trim() !== '') any = true;
    if (b < 0 || k < 0) bad.push(['box', 'จำนวนกล่องต้องเป็นตัวเลขไม่เกิน 6 หลัก']);
    o['b' + i] = String(b); o['k' + i] = String(k); sum += k;
  }
  if (!any) bad.push(['box', 'ใส่จำนวนอย่างน้อย 1 ชนิด ถ้าไม่ต้องการกล่องให้ใส่ 0']);
  if (p.keep !== true && p.keep !== false) bad.push(['keep', 'เลือกว่าต้องการสำรองกล่องไว้ที่สวนหรือไม่']); else if (p.keep && sum <= 0) bad.push(['box', 'ใส่จำนวนที่ต้องการสำรองอย่างน้อย 1 ชนิด']);
  o.keep = p.keep === true ? 'ต้องการ' : 'ไม่ต้องการ';
  o.goods = drPick_(p.goods, DR_GOODS); o.chan = drPick_(p.chan, DR_CHAN);
  o.months = (Array.isArray(p.months) ? p.months : []).map(Number).filter(function (m, i, l) { return m >= 1 && m <= 12 && m % 1 === 0 && l.indexOf(m) === i; }).sort(function (a, b) { return a - b; }).join(',');
  if (!/^0\d{8,9}$/.test(o.phone)) bad.push(['phone', 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9 หรือ 10 หลัก']);
  if (o.member && !/^THP-\d{8}$/.test(o.member)) bad.push(['member', 'รูปแบบเลขสมาชิกคือ THP- ตามด้วยตัวเลข 8 หลัก']);
  if (Number(o.qty) < 1) bad.push(['qty', 'ใส่จำนวนชิ้นงานต่อเดือนโดยประมาณ']);
  if (!o.goods) bad.push(['goods', 'เลือกชนิดสินค้าอย่างน้อย 1 อย่าง']); if (!o.chan) bad.push(['chan', 'เลือกช่องทางจำหน่ายอย่างน้อย 1 ช่องทาง']);
}
function drBoxText_(o, k) { return DR_BOX.map(function (b, i) { return Number(o[k + i]) ? b + ' ' + o[k + i] + ' ใบ' : ''; }).filter(Boolean).join(', '); }
function drNeeds_(o) { var b = drBoxText_(o, 'b'), k = drBoxText_(o, 'k'); return 'วัสดุหุ้มห่อ/กล่อง/ซอง: ' + (b ? b + ' ต่อเดือน' : 'ไม่ต้องการกล่อง') + (k ? ' · สำรองที่สวน ' + k : ''); }
function drRange_(n) { // ช่วงเดียวกับข้อ 7 ในฟอร์มเข้าพบ
  return [[49, '0 - 49'], [99, '50 - 99'], [199, '100 - 199'], [999, '200 - 999'], [3999, '1,000 - 3,999'], [5999, '4,000 - 5,999'], [7999, '6,000 - 7,999'], [9999, '8,000 - 9,999']].filter(function (r) { return n <= r[0]; }).map(function (r) { return r[1]; })[0] || '10,000 ขึ้นไป';
}

// payload = { id:'D…', how:'site'|'phone', name, zip, phone, member, qty, box[5], keep, spare[5], goods[], chan[], months[], note,
//   site: carrier, service, result, fileData, fileName · phone: date, s, e, force }
function saveDurianSurvey_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false, o, dup = null;
  try {
    var role = vpRole_(actor), p = payload || {}, bad = [], site = p.how === 'site';
    if (role !== 'admin' && role !== 'user') return { status: 'error', message: 'บัญชีนี้บันทึกการสำรวจไม่ได้' };
    if (!/^D[\w-]{6,38}$/.test(String(p.id || '')) || (!site && p.how !== 'phone')) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    o = { id: String(p.id), made: vpNow_('yyyy-MM-dd HH:mm'), by: vpLogin_(actor), how: site ? 'ไปที่สวน' : 'โทรศัพท์หรือออนไลน์', name: drText_(p.name, 200), zip: vpText_(p.zip, 5), plan: '', link: '', status: 'on' };
    var of = vpOffices_().filter(function (x) { return x.zip === o.zip && !x.off && (role === 'admin' || revInScope_(vpZip_(actor), x.zip)); })[0];
    if (!o.name) bad.push(['name', 'ระบุชื่อสวนหรือร้านค้า']); if (!of) bad.push(['zip', 'เลือกที่ทำการที่ใช้บริการ']);
    drClean_(p, o, bad);
    var carrier = drText_(p.carrier, 200), service = drText_(p.service, 200);
    if (site) {
      if (!carrier) bad.push(['carrier', 'ระบุผู้ขนส่งที่ใช้ปัจจุบัน']); if (!service) bad.push(['service', 'เลือกบริการที่แนะนำ']);
      if (p.result !== 'ปิดได้' && p.result !== 'ปิดไม่ได้') bad.push(['result', 'เลือกผลการนำเสนอ']);
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(String(p.fileData || ''))) bad.push(['photo', 'แนบรูปภาพสวน']);
    }
    if (bad.length) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: bad };
    o.office = of.name; o.team = of.team;
    if (!site) { // สร้างแผนก่อน (รหัสเดิมส่งซ้ำได้ ไม่เกิดแผนซ้ำ) ชนประชุม/วันซ้ำ → ส่งคำตอบของแผนกลับไปให้แก้
      o.plan = 'P' + o.id;
      var r = saveVisitPlan_({ id: o.plan, isNew: true, force: p.force === true, date: p.date, s: p.s, e: p.e, zip: o.zip, team: o.team || String((actor && actor.name) || o.by), name: o.name, member: o.member, phone: o.phone, group: 'e-Commerce (ขล.)', acts: ['เข้าพบที่ร้าน'], note: 'สำรวจสวนทุเรียน: ' + drNeeds_(o), remind: [1, 0] }, actor);
      if (r.status !== 'success') return r;
      o.link = 'plan';
    }
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var all = drAll_(), old = vpById_(all, o.id);
    if (old) {
      if (old.by !== o.by) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
      if (drOk_(old)) return { status: 'success', id: old.id, how: p.how }; // ส่งซ้ำเพราะเน็ตหลุด
      if (old.link !== 'fail' && Date.now() - Number(old.rev) < 120000) return { status: 'error', message: 'ระบบกำลังบันทึกรายการนี้อยู่ รอสักครู่แล้วเปิดหน้านี้ใหม่' };
      o.row = old.row;
    }
    if (site) { // นัดที่ค้างจากการสำรวจครั้งก่อนของสวนนี้ → ปิดด้วยการเข้าพบครั้งนี้ (ไม่นับ Lead ซ้ำ)
      var plans = drPlans_(); all.forEach(function (x) { if (x.link === 'plan' && x.status !== 'void' && plans[x.plan] && plans[x.plan].status === 'plan' && drSame_(x, o)) dup = x.plan; });
    }
    drSave_(o); lock.releaseLock(); locked = false;
    if (site) {
      var v = saveData_({
        subject: o.member ? 'เข้าพบลูกค้ารายเดือน' : 'ติดตามลูกค้าใหม่', customerGroup: 'e-Commerce (ขล.)', officeRegion: 'ปข.10', officeName: o.office, zipCode: o.zip, salesName: o.team, entrepreneurName: o.name, entrepreneurPhone: o.phone,
        productType: o.goods, salesChannel: o.chan, shippingVolume: drRange_(Number(o.qty)), currentCarrier: carrier, needs: drNeeds_(o), problems: '', suggestions: '', postFamilyStatus: o.member ? 'เป็นสมาชิก' : 'ไม่เป็นสมาชิก', postFamilyID: o.member,
        fileData: String(p.fileData), fileName: 'สวนทุเรียน_' + o.id + '.jpg', offerResult: p.result, recommendedService: service, lostReason: '', planId: dup || ''
      }, actor);
      o.link = v.status === 'success' ? 'visit' : 'fail'; drSave_(o);
      if (o.link === 'fail') return { status: 'error', message: 'บันทึกการเข้าพบไม่สำเร็จ: ' + (v.message || '') };
    }
    return { status: 'success', id: o.id, how: p.how };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveDurianSurvey_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
}
// payload = { id, rev, act:'edit'|'void', …ข้อมูลสำรวจ } · แก้เฉพาะข้อมูลสำรวจ ไม่กระทบข้อมูลการเข้าพบ/แผนที่ส่งต่อไปแล้ว
function updateDurianSurvey_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false;
  try {
    var p = payload || {}, n = {}, bad = [];
    if (p.act !== 'edit' && p.act !== 'void') return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    if (p.act === 'edit') { drClean_(p, n, bad); if (bad.length) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: bad }; }
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var o = vpById_(drAll_(), String(p.id || '')); if (!o || !drOk_(o)) return { status: 'error', message: 'ไม่พบรายการนี้ กรุณารีเฟรช' };
    if (!vpEdit_(actor, o)) return { status: 'error', message: 'แก้ไขได้เฉพาะรายการของที่ทำการตนเอง' };
    if (o.rev !== String(p.rev || '')) return { status: 'error', message: VP_STALE_MSG };
    if (p.act === 'void') o.status = 'void'; else for (var k in n) o[k] = n[k];
    drSave_(o);
    return { status: 'success', id: o.id };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'updateDurianSurvey_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
}

// ==========================================
// 🚩 SECTION: ติดตามปัญหาลูกค้า (ผู้ใช้อนุมัติ 2026-12-29)
// ==========================================
// ที่มา: กดแจ้งเอง หรือข้อ 10 ในฟอร์มเข้าพบ (issueFromVisit_) · ขอบเขตเดียวกับแผนเข้าพบ (vpSee_/vpEdit_): ปจ. ดูทั้งจังหวัด แก้ของตน · viewer ดูแบบปิดบัง
// LINE: เรื่องใหม่ทุกเรื่อง + เมื่อแก้ไขแล้ว + สรุปเกินกำหนดเช้าวันทำการ (sendIssueOverdueLine) — ห้ามมีชื่อลูกค้า เบอร์โทร หมายเลขสิ่งของ หรือข้อความที่พิมพ์เอง
var IS_SHEET = 'ปัญหาลูกค้า';
var IS_HEADERS = ['เลขที่', 'รหัสส่งข้อมูล', 'แจ้งเมื่อ', 'ผู้แจ้ง', 'ชื่อลูกค้า', 'รหัสไปรษณีย์', 'ที่ทำการ', 'ทีม', 'ประเภทปัญหา', 'รายละเอียด', 'ความเร่งด่วน', 'กำหนดเสร็จ', 'ข้อเสนอแนะ', 'หมายเลขสิ่งของ',
  'เสนอผู้บริหาร', 'สถานะ', 'ผลล่าสุด', 'วันที่แก้ไขแล้ว', 'ความพอใจของลูกค้า', 'แนวทางป้องกัน', 'ความเห็นที่ปรึกษา', 'ไฟล์แนบ', 'ประวัติ', 'ที่มา', 'แก้ไขล่าสุด'];
var IS_KEYS = ['id', 'key', 'made', 'by', 'name', 'zip', 'office', 'team', 'type', 'detail', 'urg', 'due', 'suggest', 'track', 'exec', 'status', 'result', 'doneAt', 'happy', 'prevent', 'opinion', 'files', 'log', 'src', 'rev'];
var IS_TYPES = ['สินค้าเสียหาย', 'สินค้าสูญหาย', 'จัดส่งล่าช้า', 'พนักงานไม่เข้ารับสิ่งของตามนัดหมาย', 'ข้อมูลสถานะสิ่งของไม่ถูกต้อง/ไม่เป็นปัจจุบัน', 'ปัญหาการเคลมค่าเสียหาย', 'พนักงานไม่สุภาพ', 'ระบบขัดข้อง', 'ติดต่อ Call Center ยาก', 'อื่นๆ'];
var IS_DAYS = { 'ปกติ': 10, 'ด่วน': 5, 'ด่วนมาก': 1 }; // จำนวนวันที่ต้องแก้ให้เสร็จ (นับวันปฏิทิน)
var IS_HAPPY = ['พอใจ', 'ยังไม่พอใจ', 'ยังติดต่อไม่ได้'];
var IS_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
var IS_MAX_FILES = 5;

function issueAll_() { return vpLoad_(IS_SHEET, IS_HEADERS, IS_KEYS); }
function issueSave_(o) { return vpWrite_(IS_SHEET, IS_HEADERS, IS_KEYS, o); }
function issueJson_(s) { try { var a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function issueLog_(o, actor, k, x) {
  var l = issueJson_(o.log); l.push({ t: vpNow_('yyyy-MM-dd HH:mm'), u: vpLogin_(actor) || String(o.zip), k: k, x: x || '' });
  while (l.length > 2 && JSON.stringify(l).length > 40000) l.splice(1, 1); // ช่องในชีตเก็บได้ 50,000 ตัวอักษร
  o.log = JSON.stringify(l);
}
function issueLate_(o, today) { return (o.status === 'new' || o.status === 'work') && o.due < today; }
function issueDays_(a, b) { return Math.max(0, Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000)); }
// viewer: ปิดบังชื่อลูกค้า ทั้งในช่องชื่อและในข้อความที่พิมพ์เอง รวมถึงเลข 7 หลักขึ้นไป (เบอร์โทร เลขสมาชิก หมายเลขสิ่งของ)
function issueMask_(s, name, masked) {
  s = String(s || ''); if (name && name.length > 2) s = s.split(name).join(masked);
  return s.replace(/[A-Za-z]{2}\d{9}[A-Za-z]{2}/g, '*************').replace(/\d[\d -]{5,}\d/g, function (m) { return m.replace(/\D/g, '').length < 7 ? m : m.slice(0, 2) + '*****'; });
}
function issueOut_(o, actor) {
  var v = vpRole_(actor) === 'viewer', nm = v ? revMaskName_(o.name) : o.name, tx = function (s) { return v ? issueMask_(s, o.name, nm) : s; };
  return {
    id: o.id, made: o.made, by: o.by, name: nm, zip: o.zip, office: o.office, team: o.team, type: o.type, detail: tx(o.detail), urg: o.urg, due: o.due, suggest: tx(o.suggest), track: v ? '' : o.track, exec: o.exec === '1', status: o.status,
    result: tx(o.result), doneAt: o.doneAt, happy: o.happy, prevent: tx(o.prevent), opinion: tx(o.opinion), files: v ? [] : issueJson_(o.files), log: issueJson_(o.log).map(function (l) { return { t: l.t, u: l.u, k: l.k, x: tx(l.x) }; }),
    src: o.src, rev: o.rev, can: vpEdit_(actor, o)
  };
}
function issueLineSend_(text) {
  try { var r = sendLinePushWithFailover_({ to: getLineDestinationId_(0), messages: [{ type: 'text', text: text.slice(0, 4900) }] }); return r.success ? 'ok' : r.quotaMessage || 'ส่ง LINE ไม่สำเร็จ (' + r.responseCode + ')'; }
  catch (e) { return 'ส่ง LINE ไม่สำเร็จ: ' + (e && e.message ? e.message : e); }
}
function issueDate_(ymd) { return Number(ymd.slice(8, 10)) + ' ' + VP_TH_MONTHS[Number(ymd.slice(5, 7)) - 1] + ' ' + (Number(ymd.slice(0, 4)) + 543); }
function issueLineNew_(o) {
  return issueLineSend_('🔔 แจ้งปัญหาใหม่ (' + o.urg + ')\nเลขที่ ' + o.id + '\nประเภท: ' + o.type + '\nที่ทำการ: ' + o.zip + ' ' + o.office + '\nต้องเสร็จภายใน: ' + issueDate_(o.due) + '\nเสนอผู้บริหารและที่ปรึกษา: ' + (o.exec === '1' ? 'ใช่' : 'ไม่') + '\n\nดูรายละเอียดที่ https://salesreg10.vercel.app');
}
function issueLineDone_(o) {
  var d = issueDays_(o.made, o.doneAt);
  return issueLineSend_('✅ แก้ไขปัญหาแล้ว\nเลขที่ ' + o.id + '\nประเภท: ' + o.type + '\nที่ทำการ: ' + o.zip + ' ' + o.office + '\n' + (d ? 'ใช้เวลา ' + d + ' วัน' : 'แก้ไขเสร็จภายในวันที่แจ้ง') + ' · ' + (o.happy === 'ยังติดต่อไม่ได้' ? 'ยังติดต่อลูกค้าไม่ได้' : 'ลูกค้า' + o.happy));
}

// ---------- งานอัตโนมัติ: สรุปเรื่องเกินกำหนด 08:00–09:00 น. ของวันทำการ (ไม่มีเรื่องค้าง = ไม่ส่ง) ----------
function sendIssueOverdueLine() {
  try {
    var today = vpNow_(), w = new Date(today + 'T00:00:00Z').getUTCDay(), props = PropertiesService.getScriptProperties();
    if (w === 0 || w === 6 || props.getProperty('ISSUE_LINE_DAY') === today || vpHolidays_()[today]) return;
    var late = issueAll_().filter(function (o) { return issueLate_(o, today); }), by = {}; if (!late.length) return;
    late.forEach(function (o) { var k = o.zip + ' ' + o.office; by[k] = (by[k] || 0) + 1; });
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a] || (a < b ? -1 : 1); });
    var r = issueLineSend_('⏰ ปัญหาลูกค้าเกินกำหนด ' + late.length + ' เรื่อง\n' + ks.slice(0, 30).map(function (k) { return '• ' + k + ' ' + by[k] + ' เรื่อง'; }).join('\n') + (ks.length > 30 ? '\nและอีก ' + (ks.length - 30) + ' ที่ทำการ' : '') + '\n\nดูรายละเอียดที่ https://salesreg10.vercel.app');
    if (r === 'ok') props.setProperty('ISSUE_LINE_DAY', today); else console.warn(r);
  } catch (e) { if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'sendIssueOverdueLine'); }
}
function issueTrigger_() {
  try {
    if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendIssueOverdueLine'; })) return;
    ScriptApp.newTrigger('sendIssueOverdueLine').timeBased().everyDays(1).atHour(8).inTimezone('Asia/Bangkok').create();
  } catch (e) { if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'issueTrigger_'); }
}

// ---------- อ่าน ----------
// payload = { from, to } → เรื่องที่แจ้งหรือแก้ไขแล้วในช่วง + เรื่องค้างจากก่อนหน้า
function getIssues_(payload, actor) {
  try {
    var role = vpRole_(actor); if (!role) return { status: 'error', message: 'บัญชีนี้ใช้หน้าติดตามปัญหาไม่ได้' };
    var r = vpRange_(payload), offices = vpOffices_();
    return {
      status: 'success', role: role, today: vpNow_(), offices: offices.filter(function (o) { return !o.off && (role !== 'user' || revInScope_(vpZip_(actor), o.zip)); }),
      items: issueAll_().filter(function (o) {
        var d = o.made.slice(0, 10);
        return o.status !== 'void' && d <= r[1] && (d >= r[0] || o.status !== 'done' || o.doneAt >= r[0]) && vpSee_(actor, o);
      }).map(function (o) { return issueOut_(o, actor); })
    };
  } catch (e) { return { status: 'error', message: e && e.message ? e.message : String(e) }; }
}
// กระดิ่ง: admin = ทุกเรื่อง · ที่ทำการ/ปจ. = เรื่องที่ตนต้องแก้
function issueInbox_(actor) {
  var today = vpNow_(), admin = vpRole_(actor) === 'admin', out = { late: 0, nw: 0, op: 0 };
  issueAll_().forEach(function (o) {
    if ((o.status !== 'new' && o.status !== 'work') || !vpEdit_(actor, o)) return;
    var l = issueJson_(o.log), last = l[l.length - 1] || {};
    if (issueLate_(o, today)) out.late++; else if (o.status === 'new') out.nw++;
    if (!admin && last.k === 'op') out.op++;
  });
  return out;
}

// ---------- บันทึก ----------
// ต้องถือล็อกอยู่ก่อนเรียก
function issueCreate_(o, actor, all) {
  var y = Number(vpNow_('yyyy')) + 543, pre = 'PB-' + y + '-', n = 0;
  all.forEach(function (x) { if (x.id.indexOf(pre) === 0) n = Math.max(n, Number(x.id.slice(pre.length)) || 0); });
  o.id = pre + ('000' + (n + 1)).slice(-Math.max(4, String(n + 1).length)); o.made = vpNow_('yyyy-MM-dd HH:mm'); o.by = vpLogin_(actor); o.due = vpAdd_(vpNow_(), IS_DAYS[o.urg]); o.status = 'new'; o.files = '[]'; o.log = '';
  issueLog_(o, actor, 'new', o.exec === '1' ? 'เสนอผู้บริหารและที่ปรึกษา' : '');
  return issueSave_(o);
}
// payload = { key, name, zip, type, detail, urg, suggest, track, exec }
function saveIssue_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false, o;
  try {
    var role = vpRole_(actor); if (role !== 'admin' && role !== 'user') return { status: 'error', message: 'บัญชีนี้แจ้งปัญหาไม่ได้' };
    var p = payload || {}, bad = []; if (!/^I[\w-]{6,40}$/.test(String(p.key || ''))) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    o = { key: String(p.key), name: vpText_(p.name, 200), zip: String(p.zip || ''), type: String(p.type || ''), detail: vpText_(p.detail, 1000), urg: String(p.urg || ''), suggest: vpText_(p.suggest, 500), track: vpText_(p.track, 100), exec: p.exec === true ? '1' : '', src: '' };
    var of = vpOffices_().filter(function (x) { return x.zip === o.zip && !x.off && (role === 'admin' || revInScope_(vpZip_(actor), x.zip)); })[0];
    if (!o.name) bad.push(['name', 'เลือกลูกค้า หรือพิมพ์ชื่อลูกค้า']); if (!of) bad.push(['zip', 'เลือกที่ทำการ']);
    if (IS_TYPES.indexOf(o.type) === -1) bad.push(['type', 'เลือกประเภทปัญหา']); if (!o.detail) bad.push(['detail', 'ระบุรายละเอียด']); if (!IS_DAYS.hasOwnProperty(o.urg)) bad.push(['urg', 'เลือกความเร่งด่วน']);
    if (bad.length) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: bad };
    o.office = of.name; o.team = of.team;
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    var all = issueAll_(), old = all.filter(function (x) { return x.key === o.key; })[0];
    if (old) return { status: 'success', item: issueOut_(old, actor), line: 'ok' }; // ส่งซ้ำเพราะเน็ตหลุด (ไม่ส่ง LINE ซ้ำ)
    issueCreate_(o, actor, all);
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'saveIssue_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
  issueTrigger_();
  return { status: 'success', item: issueOut_(o, actor), line: issueLineNew_(o) };
}
// ข้อ 10 ในฟอร์มเข้าพบ → สร้างเรื่องให้ · ลูกค้าเดิม ประเภทเดิม ที่ยังไม่เสร็จ = เพิ่มในประวัติเรื่องเดิม (ไม่ส่ง LINE ซ้ำ)
function issueFromVisit_(data, actor) {
  var t = vpText_(data.problems, 1000), zip = String(data.zipCode || '').trim(), lock = LockService.getScriptLock(), locked = false, o;
  if (!t || /^[-–.\s]+$/.test(t) || /^(ไม่(มี|พบ)(ปัญหา.*|ข้อมูล|อะไร|ค่ะ|ครับ)?|ไม่ระบุ|ปกติ|none|no|n\/a)$/i.test(t) || !/^\d{5}$/.test(zip) || EXCLUDED_ZIPCODES.indexOf(zip) !== -1) return;
  var type = IS_TYPES.filter(function (x) { return t.indexOf(x) === 0; })[0] || 'อื่นๆ', name = vpText_(data.entrepreneurName, 200);
  try {
    locked = lock.tryLock(10000); if (!locked) throw new Error(VP_BUSY_MSG);
    var all = issueAll_(), nm = revisitNormName_(name);
    var old = all.filter(function (x) { return x.zip === zip && x.type === type && (x.status === 'new' || x.status === 'work') && revisitNormName_(x.name) === nm; })[0];
    if (old) { issueLog_(old, actor, 'again', t); issueSave_(old); return; }
    o = { key: '', name: name || '-', zip: zip, office: vpText_(data.officeName, 200), team: vpText_(data.salesName, 100), type: type, detail: t, urg: 'ปกติ', suggest: vpText_(data.suggestions, 500).replace(/^-+$/, ''), track: '', exec: '', src: 'visit' };
    var of = vpOffices_().filter(function (x) { return x.zip === zip; })[0]; if (of) { o.office = of.name; o.team = of.team || o.team; }
    issueCreate_(o, actor, all);
  } finally { if (locked) lock.releaseLock(); }
  issueTrigger_(); issueLineNew_(o);
}
// payload = { id, rev, act: take|work|done|op|exec|void, text, happy, prevent }
function updateIssue_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false, o, line = '';
  try {
    var p = payload || {}, act = String(p.act || ''), x = vpText_(p.text, 1000), role = vpRole_(actor), bad = [];
    if (['take', 'work', 'done', 'op', 'exec', 'void'].indexOf(act) === -1) return { status: 'error', message: 'ข้อมูลไม่ถูกต้อง' };
    if (act === 'op' && role !== 'admin') return { status: 'error', message: 'บันทึกความเห็นที่ปรึกษาได้เฉพาะผู้ดูแลระบบ (admin)' };
    if (act !== 'take' && act !== 'exec' && !x) bad.push(['text', act === 'void' ? 'ระบุเหตุผล' : 'ระบุผลการดำเนินการ']);
    if (act === 'done' && IS_HAPPY.indexOf(p.happy) === -1) bad.push(['happy', 'เลือกความพอใจของลูกค้า']);
    if (bad.length) return { status: 'invalid', message: 'ข้อมูลยังไม่ครบ', fields: bad };
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    o = vpById_(issueAll_(), String(p.id || '')); if (!o || o.status === 'void') return { status: 'error', message: 'ไม่พบเรื่องนี้' };
    if (!vpEdit_(actor, o)) return { status: 'error', message: 'เรื่องนี้เป็นของที่ทำการอื่น ดูได้อย่างเดียว' };
    if (o.rev !== String(p.rev || '')) return { status: 'error', code: 'STALE', message: VP_STALE_MSG };
    if (act === 'take') { if (o.status !== 'new') return { status: 'error', message: 'เรื่องนี้รับไว้แล้ว' }; o.status = 'work'; }
    if (act === 'work') { o.result = x; o.status = 'work'; o.doneAt = ''; o.happy = ''; o.prevent = ''; }
    if (act === 'done') { if (o.status === 'done') return { status: 'error', message: 'เรื่องนี้แก้ไขแล้ว' }; o.result = x; o.status = 'done'; o.doneAt = vpNow_(); o.happy = p.happy; o.prevent = vpText_(p.prevent, 500); }
    if (act === 'op') o.opinion = x;
    if (act === 'exec') { o.exec = o.exec === '1' ? '' : '1'; x = o.exec ? 'เสนอผู้บริหารและที่ปรึกษา' : 'ยกเลิกการเสนอผู้บริหาร'; }
    if (act === 'void') o.status = 'void';
    issueLog_(o, actor, act, x); issueSave_(o);
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'updateIssue_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); }
  if (act === 'done') line = issueLineDone_(o);
  return { status: 'success', item: issueOut_(o, actor), line: line };
}

// ---------- ไฟล์แนบ (โฟลเดอร์ส่วนตัวใน Drive ไม่เปิดลิงก์สาธารณะ เปิดผ่านระบบเท่านั้น) ----------
function issueFolder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('ISSUE_FOLDER_ID');
  if (id) try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { }
  var n = DriveApp.createFolder('ไฟล์แนบปัญหาลูกค้า (THP Sales Team Reg.10)'); props.setProperty('ISSUE_FOLDER_ID', n.getId()); return n;
}
// payload = { id, name, mime, data (base64) } ทีละไฟล์
function addIssueFile_(payload, actor) {
  var lock = LockService.getScriptLock(), locked = false, file = null, kept = false;
  try {
    var p = payload || {}, o = vpById_(issueAll_(), String(p.id || '')); if (!o || o.status === 'void') return { status: 'error', message: 'ไม่พบเรื่องนี้' };
    if (!vpEdit_(actor, o)) return { status: 'error', message: 'เรื่องนี้เป็นของที่ทำการอื่น ดูได้อย่างเดียว' };
    if (IS_MIME.indexOf(p.mime) === -1) return { status: 'error', message: 'แนบได้เฉพาะ PDF และรูป JPG, PNG, WEBP' };
    if (issueJson_(o.files).length >= IS_MAX_FILES) return { status: 'error', message: 'แนบได้ไม่เกิน ' + IS_MAX_FILES + ' ไฟล์ต่อเรื่อง' };
    if (String(p.data || '').length > 14 * 1024 * 1024) return { status: 'error', message: 'ไฟล์ใหญ่เกิน 10 MB' };
    var bytes = Utilities.base64Decode(String(p.data || '')); if (!bytes.length) return { status: 'error', message: 'ไฟล์ว่าง' };
    var name = vpText_(p.name, 100).replace(/[\\/:*?"<>|]/g, ' ') || 'ไฟล์แนบ';
    file = issueFolder_().createFile(Utilities.newBlob(bytes, p.mime, o.id + '_' + name));
    locked = lock.tryLock(20000); if (!locked) return { status: 'error', message: VP_BUSY_MSG };
    o = vpById_(issueAll_(), o.id); var l = issueJson_(o.files); if (l.length >= IS_MAX_FILES) return { status: 'error', message: 'แนบได้ไม่เกิน ' + IS_MAX_FILES + ' ไฟล์ต่อเรื่อง' };
    l.push({ id: file.getId(), n: name }); o.files = JSON.stringify(l); issueLog_(o, actor, 'file', name); issueSave_(o); kept = true;
    return { status: 'success', item: issueOut_(o, actor) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'addIssueFile_');
    return { status: 'error', message: e.toString() };
  } finally { if (locked) lock.releaseLock(); if (file && !kept) try { file.setTrashed(true); } catch (e2) { } }
}
function getIssueFile_(payload, actor) {
  try {
    var p = payload || {}, o = vpById_(issueAll_(), String(p.id || ''));
    if (!o || vpRole_(actor) === 'viewer' || !vpSee_(actor, o) || !issueJson_(o.files).some(function (f) { return f.id === p.file; })) return { status: 'error', message: 'ไม่พบไฟล์' };
    var f = DriveApp.getFileById(p.file), b = f.getBlob();
    return { status: 'success', name: f.getName(), mime: f.getMimeType(), data: Utilities.base64Encode(b.getBytes()) };
  } catch (e) { return { status: 'error', message: e.toString() }; }
}

var API_ALLOWED_FUNCTIONS = [
  'endSession',
  'getRevenueAnalysisReport',
  'getAiUsageStats',
  'getHomeRevenueSummary',
  'addMusicTrack', 'addPostNewsTemplate', 'addRecommendedService', 'checkDailyTriggerA1A14',
  'checkLineQuotaStatus', 'checkLogin', 'confirmPKCustomer', 'createBigLotProduct',
  'createDailyTriggerA1A14', 'deleteBigLotOrder', 'deleteBigLotProduct', 'deleteDailyTriggerA1A14',
  'deleteMultipleBigLotOrders', 'deleteMusicTrack', 'deletePostNewsTemplate', 'deleteRecommendedService',
  'deleteVisitData', 'editMusicTrack', 'editRecommendedService', 'extractA1A14Customers', 'getBigLotOrders',
  'getBigLotProducts', 'getDataForTable', 'getEvaluationOptions', 'getEvaluationQuestions',
  'getEvaluationSummary', 'getExpensesData', 'getFuzeAgentData', 'getInactiveCustomersPK',
  'getLastUpdateDateA1A14', 'getMusicPlaylist', 'getOfficesForSubstitute', 'getPKDashboardData',
  'getPostNewsTemplates', 'getRatePriceData', 'getRevenueReportData', 'getRevenueTargets', 'getServicesList',
  'getThaiHolidaysCalendar', 'getVisitTargets', 'getVolumeThresholds', 'incrementVisitorCount',
  'isOrderCreatedToday', 'logFrontendErrorToLine', 'processAddLogisticsBatch', 'processDropOffExcelData',
  'processEparcelBatch', 'processLogisticsBatch', 'processRevenueBatch', 'renamePostNewsTemplate',
  'reorderBigLotProducts', 'saveData', 'saveFullMusicPlaylist', 'saveFullServicesList',
  'searchFuzeAgentContractPdf', 'sendBugReportToLine', 'sendErrorToLine', 'sendSuccessToLine',
  'sendVisitSummaryImagesToLine', 'setPostNewsTemplateActive', 'submitBigLotOrders',
  'submitBulkBigLotOrders', 'submitEvaluationScores', 'undoPKCustomer', 'updateBigLotOrder',
  'updateBigLotProduct', 'updateBigLotProductStatus', 'updateFuzeAgentData', 'updateVisitData',
  'getAnnouncements', 'saveAnnouncements',
  'getTargetPlanIntlData', 'saveTargetPlanIntlData', 'saveNextYearTargets', 'saveVisitTargetsCopyYear',
  'generateTransportContract', 'getContractReqStatus', 'getContractTemplatePdf', 'getContractTemplateFile',
  'getRenewalCustomers', 'getRenewalCustomer', 'setRenewalEnabled', 'createRenewalArchive',
  'findCustomerForSheet', 'saveCustomerToSheets', 'getRenewalBulk', 'generateContractBulk',
  'listContractFiles', 'getContractFileData', 'getSignedFileData', 'getContractCustomerInfo', 'getContractCustomerFile','moveSignedAttachment', 'setContractNoRenew', 'getContractPromoSummary', 'checkContractExisting', 'deleteContractFile', 'checkContractDuplicate', 'getPackageDashboard', 'uploadCustomerAttachment', 'deleteCustomerAttachment', 'moveCustomerAttachmentYear', 'renameCustomerAttachment',
  'uploadSplitSource', 'getSplitSource', 'listSplitSources', 'uploadSplitSourceStart', 'uploadSplitSourceChunk', 'getSplitSourceChunk', 'closeSplitSource', 'uploadContractSigned', 'listExtensionPackages', 'getExtensionPackage',
  'listUsers', 'saveUser', 'deleteUser', 'bulkUpdateUsers', 'getAdminDashboard',
  'getMyRevisitAlerts', 'dismissRevisitAlert', 'getRevisitPlans',
  'saveCustomerGoods', 'saveRevenueVisitPlan', 'getMyFollowupDigest', 'markFollowupDigestRead',
  'getVisitPlans', 'saveVisitPlan', 'cancelVisitPlan', 'getVisitPlanLeads', 'getVisitPlanReport', 'getClosedSales', 'saveVisitMember', 'getVisitPlanInbox', 'markVisitPlanInbox',
  'getSalesMeetings', 'saveSalesMeeting', 'cancelSalesMeeting', 'remindSalesMeeting', 'checkMeetingClash', 'ackSalesMeeting',
  'getIssues', 'saveIssue', 'updateIssue', 'addIssueFile', 'getIssueFile',
  'getDurianSurveys', 'saveDurianSurvey', 'updateDurianSurvey'
];


// ==========================================
// 🔐 SECTION: Session & API Gateway (ตรวจการล็อกอินทุกคำขอ)
// ==========================================
// ฟังก์ชันที่หน้าเว็บเรียกได้ทั้งหมดเป็น private (ลงท้าย _) เรียกตรงจาก google.script.run ไม่ได้
// ต้องผ่าน api() (โหมด Apps Script) หรือ doPost executeFunction (โหมด Vercel) ซึ่งตรวจ session token ก่อน
// Script Property AUTH_ENFORCE = 'true' → บังคับต้องมี token (ปิดไว้ = ยอมให้เรียกได้แม้ไม่มี token ระหว่างทยอยเปลี่ยน)
var AUTH_PUBLIC_FUNCTIONS = ['checkLogin', 'incrementVisitorCount', 'logFrontendErrorToLine', 'sendBugReportToLine', 'getAiUsageStats'];
// คำสั่งของผู้ดูแลระบบ: หน้าเว็บซ่อนเมนูไว้ แต่หลังบ้านต้องตรวจซ้ำ (เดิมผู้ใช้ที่ล็อกอินเรียกตรงได้ทุกคน) — 2026-12-28
var AUTH_ADMIN_ONLY_FUNCTIONS = [
  'processRevenueBatch', 'processEparcelBatch', 'processLogisticsBatch', 'processAddLogisticsBatch', 'processDropOffExcelData',
  'extractA1A14Customers', 'createDailyTriggerA1A14', 'deleteDailyTriggerA1A14', 'checkDailyTriggerA1A14', 'sendSuccessToLine', 'sendErrorToLine',
  'addRecommendedService', 'editRecommendedService', 'deleteRecommendedService', 'saveFullServicesList',
  'addMusicTrack', 'editMusicTrack', 'deleteMusicTrack', 'saveFullMusicPlaylist',
  'addPostNewsTemplate', 'deletePostNewsTemplate', 'renamePostNewsTemplate', 'setPostNewsTemplateActive',
  'createBigLotProduct', 'updateBigLotProduct', 'updateBigLotProductStatus', 'deleteBigLotProduct', 'reorderBigLotProducts',
  'getPKDashboardData', 'confirmPKCustomer', 'undoPKCustomer', 'getFuzeAgentData', 'updateFuzeAgentData', 'searchFuzeAgentContractPdf'
];
var AUTH_USER_SCOPED_FUNCTIONS = ['getRevenueAnalysisReport', 'getHomeRevenueSummary', 'getRevenueReportData', 'getDataForTable'];
// ฟังก์ชันที่แก้/ลบข้อมูลและตัดสินสิทธิ์จากผู้ใช้: ต้องมี session เสมอ (แม้ AUTH_ENFORCE ยังปิด)
// และใส่ผู้ใช้จาก session ลงอาร์กิวเมนต์ตำแหน่งที่กำหนด แทนค่าที่หน้าเว็บส่งมา (ส่ง {user:'admin'} ปลอมไม่ได้)
var AUTH_SESSION_USER_ARG = {
  updateVisitData: 3,            // (rowIndex, data, expected, actor)
  deleteVisitData: 2,            // (rowIndex, expected, actor)
  updateBigLotOrder: 5,          // (rowIndex, qty, total, deliveryDate, remark, userInfo)
  deleteBigLotOrder: 1,          // (rowIndex, userInfo)
  deleteMultipleBigLotOrders: 1, // (rowIndices, userInfo)
  getAnnouncements: 0,           // (actor) — ทุกคนที่ล็อกอิน (admin ได้ทั้งหมดรวมที่หมดเวลา)
  saveAnnouncements: 1,          // (payload, actor) — admin เท่านั้น
  getTargetPlanIntlData: 0,      // (actor) — admin เท่านั้น
  saveTargetPlanIntlData: 1,     // (payload, actor) — admin เท่านั้น
  saveNextYearTargets: 1,        // (payload, actor) — admin เท่านั้น
  saveVisitTargetsCopyYear: 1,   // (payload, actor) — admin เท่านั้น
  generateTransportContract: 1,  // (payload, actor) — ผู้ใช้ที่ล็อกอินทุกคน
  getContractReqStatus: 1,       // (payload, actor) — ตรวจผลคำขอสร้างสัญญาหลังการเชื่อมต่อขาด
  getContractTemplatePdf: 0,     // (actor) — ผู้ใช้ที่ล็อกอินทุกคน
  getContractTemplateFile: 1,    // (payload, actor) — ผู้ใช้ที่ล็อกอินทุกคน
  getRenewalCustomers: 0,        // (actor) — admin ทั้งหมด / ที่ทำการ เฉพาะของตน
  getRenewalCustomer: 1,         // (payload, actor) — ตรวจสิทธิ์รายแถว
  setRenewalEnabled: 1,          // (payload, actor) — admin เท่านั้น
  createRenewalArchive: 1,       // (payload, actor) — admin เท่านั้น
  findCustomerForSheet: 1,       // (payload, actor) — admin เท่านั้น
  saveCustomerToSheets: 1,       // (payload, actor) — admin เท่านั้น
  uploadCustomerAttachment: 1,   // (payload, actor) — admin เท่านั้น
  deleteCustomerAttachment: 1,   // (payload, actor) — admin เท่านั้น
  moveCustomerAttachmentYear: 1, // (payload, actor) — admin เท่านั้น
  renameCustomerAttachment: 1, // (payload, actor) — admin เท่านั้น (2026-12-04)
  uploadSplitSource: 1,          // (payload, actor) — admin เท่านั้น (ไฟล์ต้นฉบับหลายราย)
  uploadSplitSourceStart: 1, uploadSplitSourceChunk: 1, getSplitSourceChunk: 1, // ไฟล์ต้นฉบับ > 25 MB ทีละช่วง (2026-12-08)
  getSplitSource: 1,             // (payload, actor) — admin เท่านั้น (แก้การแบ่งหน้า)
  listSplitSources: 1,           // (payload, actor) — admin เท่านั้น (เลือกหน้าจากไฟล์รวม)
  closeSplitSource: 1,           // (payload, actor) — ปิด/เปิดไฟล์ต้นฉบับที่ไม่แบ่งหน้าต่อ (2026-12-15)
  uploadContractSigned: 1,       // (payload, actor) — admin: อัปโหลดไฟล์ลงนามรายบุคคลจากหน้าไฟล์สัญญา (2026-12-18)
  listExtensionPackages: 0,      // (actor) — admin: ส่วนขยาย Chrome (2026-12-21)
  getExtensionPackage: 1,        // (payload, actor) — admin: ดาวน์โหลด zip ติดตั้งส่วนขยาย
  getRenewalBulk: 1,             // (payload, actor) — admin เท่านั้น (สร้างสัญญาทั้งที่ทำการ)
  generateContractBulk: 1,       // (payload, actor) — admin เท่านั้น
  listContractFiles: 0,          // (actor) — admin ทั้งหมด / ปจ. ทั้งจังหวัด / ที่ทำการ เฉพาะของตน
  getPackageDashboard: 0,        // (actor) — สิทธิ์เหมือน listContractFiles
  moveSignedAttachment: 1,       // (payload, actor) — admin เท่านั้น
  getContractPromoSummary: 1,    // (payload, actor) — ทุกคนที่ล็อกอิน (ตัวเลขรวม ปข.10 ไม่มีชื่อลูกค้า)
  setContractNoRenew: 1,         // (payload, actor) — สิทธิ์ตามโฟลเดอร์ที่ทำการของไฟล์ (เหมือนเปิดไฟล์)
  getSignedFileData: 1,          // (payload, actor) — สิทธิ์ตามที่ทำการของแถวที่แนบไฟล์
  getContractCustomerInfo: 1,    // (payload, actor) — ข้อมูลลูกค้าจากหน้าไฟล์สัญญา (ไม่ใช่ admin ปิดเลขบัตร/เบอร์บางส่วน)
  getContractCustomerFile: 1,    // (payload, actor) — ไฟล์แนบของลูกค้า (ตรวจว่าอยู่ในแถวลูกค้ารายนั้น)
  getContractFileData: 1,        // (payload, actor) — ตรวจสิทธิ์จากโฟลเดอร์ของไฟล์
  checkContractExisting: 1,      // (payload, actor) — admin เท่านั้น
  deleteContractFile: 1,         // (payload, actor) — ผู้สร้างไฟล์ (ไฟล์สร้างเอง) หรือ admin
  checkContractDuplicate: 1,     // (payload, actor) — ผู้ใช้ที่ล็อกอินทุกคน (ก่อนสร้างสัญญา)
  listUsers: 0,                  // (actor) — admin เท่านั้น (จัดการผู้ใช้ 2026-12-08)
  saveUser: 1,                   // (payload, actor) — admin เท่านั้น
  deleteUser: 1,                 // (payload, actor) — admin เท่านั้น
  bulkUpdateUsers: 1,            // (payload, actor) — admin เท่านั้น
  getAdminDashboard: 1,          // (payload, actor) — admin เท่านั้น (Dashboard หน้าตั้งค่า 2026-12-08)
  getMyRevisitAlerts: 0,         // (actor) — กระดิ่งแผนเข้าพบอีกครั้ง เฉพาะแผนของผู้ใช้เอง (2026-12-15)
  dismissRevisitAlert: 1,        // (payload, actor) — เจ้าของแผนหรือ admin
  getRevisitPlans: 1,            // (payload, actor) — admin เท่านั้น
  saveCustomerGoods: 1,          // (payload, actor) — admin เท่านั้น (เติมประเภทสินค้า 2026-12-27)
  saveRevenueVisitPlan: 1,       // (payload, actor) — admin หรือที่ทำการของลูกค้า
  getMyFollowupDigest: 0,        // (actor, fullYm) — สรุปลูกค้าติดตามทุกวันที่ 5 ตามสิทธิ์
  markFollowupDigestRead: 1,     // (payload, actor)
  getVisitPlans: 1, saveVisitPlan: 1, cancelVisitPlan: 1, // (payload, actor) — แผนเข้าพบรายวัน ตามขอบเขตพื้นที่ (2026-12-29)
  getVisitPlanLeads: 0, getVisitPlanInbox: 0, // (actor)
  getVisitPlanReport: 1, getClosedSales: 1, saveVisitMember: 1, markVisitPlanInbox: 1, // (payload, actor)
  getSalesMeetings: 0,           // (actor) — admin เท่านั้น
  saveSalesMeeting: 1, cancelSalesMeeting: 1, remindSalesMeeting: 1, checkMeetingClash: 1, // (payload, actor) — admin เท่านั้น
  getDurianSurveys: 1, saveDurianSurvey: 1, updateDurianSurvey: 1, // (payload, actor) — สำรวจสวนทุเรียน ตามขอบเขตพื้นที่ (2026-12-29)
  getIssues: 1, saveIssue: 1, updateIssue: 1, addIssueFile: 1, getIssueFile: 1, // (payload, actor) — ติดตามปัญหาลูกค้า ตามขอบเขตพื้นที่ (2026-12-29)
  ackSalesMeeting: 1             // (payload, actor) — ที่ทำการที่เข้าร่วม
};
// ฟังก์ชันที่ใช้ผู้ใช้จาก session ถ้ามี แต่ไม่บังคับ (ไม่มี session ก็ทำงานต่อแบบเดิม) — saveData: บันทึกผู้บันทึกแผนเข้าพบอีกครั้ง
var AUTH_OPTIONAL_ACTOR_ARG = { saveData: 1 };
var SESSION_TTL = 21600; // 6 ชั่วโมง (สูงสุดของ CacheService) ต่ออายุทุกครั้งที่ใช้งาน

function createSession_(info) {
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify({
    user: info.user, name: info.name, zipcode: info.zipcode, team: info.team, role: info.role || '', at: Date.now()
  }), SESSION_TTL);
  return token;
}

function getSession_(token) {
  if (!token || typeof token !== 'string' || token.length < 30) return null;
  var cache = CacheService.getScriptCache();
  var raw = cache.get('sess_' + token);
  if (!raw) return null;
  var sess = JSON.parse(raw);
  // admin ลบ/ระงับ/แก้ผู้ใช้ (2026-12-08) → session ที่สร้างก่อนเวลานั้นใช้ไม่ได้ ต้องล็อกอินใหม่
  var rev = Number(cache.get('urev_' + String(sess.user || '').trim().toLowerCase()) || 0);
  if (rev && Number(sess.at || 0) < rev) { cache.remove('sess_' + token); return null; }
  cache.put('sess_' + token, raw, SESSION_TTL);
  return sess;
}
// เพิกถอน session ทั้งหมดของผู้ใช้ — เก็บเวลาไว้นานเท่าอายุ session (session ที่ไม่ได้ใช้เกิน SESSION_TTL หมดอายุเองอยู่แล้ว)
function revokeUserSessions_(user) {
  var k = String(user || '').trim().toLowerCase(); if (!k) return;
  CacheService.getScriptCache().put('urev_' + k, String(Date.now()), SESSION_TTL);
}

function endSession(token) {
  if (token) CacheService.getScriptCache().remove('sess_' + token);
  return { status: 'success' };
}

// ตรวจสิทธิ์และเรียกฟังก์ชันจริง ใช้ร่วมกันทั้ง api() และ doPost
function dispatchApiCall_(token, funcName, args) {
  if (API_ALLOWED_FUNCTIONS.indexOf(funcName) === -1) throw new Error('Function not allowed: ' + funcName);
  args = Array.isArray(args) ? args : [];
  if (AUTH_PUBLIC_FUNCTIONS.indexOf(funcName) === -1) {
    var sess = getSession_(token);
    if (!sess && PropertiesService.getScriptProperties().getProperty('AUTH_ENFORCE') === 'true') {
      throw new Error('SESSION_EXPIRED');
    }
    if (AUTH_ADMIN_ONLY_FUNCTIONS.indexOf(funcName) !== -1) {
      if (!sess) throw new Error('SESSION_EXPIRED');
      if (!renewalIsAdmin_(sess)) throw new Error('คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (admin)');
    }
    // รายงาน BigLot: ใช้ผู้ใช้จาก session (เดิมเชื่อชื่อผู้ใช้ที่หน้าเว็บส่งมา ปลอมเป็น admin ได้)
    if (funcName === 'getBigLotOrders') {
      if (!sess) throw new Error('SESSION_EXPIRED');
      args = [sess.user, sess.zipcode, sess.name || args[2]];
    }
    // ฟังก์ชันที่ดูข้อมูลตามพื้นที่: ใช้ผู้ใช้จาก session เสมอ (ปลอม user จากหน้าเว็บไม่ได้)
    if (AUTH_USER_SCOPED_FUNCTIONS.indexOf(funcName) !== -1) {
      if (sess) {
        var u = (args[0] && typeof args[0] === 'object') ? args[0] : {};
        u.user = sess.user; u.zipcode = sess.zipcode;
        args[0] = u;
      } else if (funcName === 'getDataForTable') {
        // ไม่มี session ห้ามใช้ข้อมูลผู้ใช้ที่หน้าเว็บส่งมาเอง (ปลอมเป็น admin ได้)
        args[0] = {};
      }
    }
    if (AUTH_SESSION_USER_ARG.hasOwnProperty(funcName)) {
      if (!sess) throw new Error('SESSION_EXPIRED');
      var at = AUTH_SESSION_USER_ARG[funcName];
      while (args.length < at) args.push(null);
      args[at] = { user: sess.user, zipcode: sess.zipcode, name: sess.name, team: sess.team, role: sess.role || '' };
    } else if (AUTH_OPTIONAL_ACTOR_ARG.hasOwnProperty(funcName)) {
      var oa = AUTH_OPTIONAL_ACTOR_ARG[funcName];
      while (args.length < oa) args.push(null);
      args[oa] = sess ? { user: sess.user, zipcode: sess.zipcode, name: sess.name, team: sess.team, role: sess.role || '' } : null;
    }
  }
  var fn = globalThis[funcName + '_'] || globalThis[funcName];
  if (typeof fn !== 'function') throw new Error('Server function not found: ' + funcName);
  return fn.apply(null, args);
}

// ประตูเดียวสำหรับโหมด Apps Script (google.script.run.api(token, ชื่อฟังก์ชัน, args))
function api(token, funcName, args) {
  return dispatchApiCall_(token, funcName, args);
}

/**
 * LINE Webhook Handler
 * ใช้จับ Event เพื่อดึง Group ID อัตโนมัติเมื่อเชิญบอทเข้ากลุ่ม หรือเมื่อพิมพ์ .id
 */
function isValidTableauSecret_(value) {
  var secret = PropertiesService.getScriptProperties().getProperty('TABLEAU_UPLOAD_SECRET');
  return !!secret && value === secret;
}

// นำเข้าข้อมูลจากส่วนขยายเข้าชีตรายได้ ด้วยฟังก์ชันเดียวกับการ์ด "นำเข้าข้อมูลรายได้ (Tableau)"
// json.year เป็น ค.ศ. เหมือนค่าใน globalUploadYear; json.kind = 'logistics' ใช้การ์ดขนส่งและโลจิสติกส์
function importTableauCsvBatch_(json) {
  if (!isValidTableauSecret_(json.secret)) {
    return { status: 'error', message: 'รหัสลับไม่ถูกต้อง' };
  }
  ensureTargetReportSyncTrigger_();
  ensureDpostImportTrigger_();
  if (!/^20\d{2}$/.test(String(json.year))) {
    return { status: 'error', message: 'ปีไม่ถูกต้อง' };
  }
  if (typeof json.csvChunk !== 'string' || !json.csvChunk) {
    return { status: 'error', message: 'ไม่มีข้อมูล CSV' };
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) {
    return { status: 'error', message: 'ระบบกำลังทำงานอื่นอยู่ กรุณาลองใหม่' };
  }
  try {
    var res = json.kind === 'logistics' ? processLogisticsBatch_(json.csvChunk, String(json.year))
      : json.kind === 'addLogistics' ? processAddLogisticsBatch_(json.csvChunk)
      : processRevenueBatch_(json.csvChunk, String(json.year));
    // เวลานำเข้าล่าสุด → Dashboard หน้าตั้งค่า (2026-12-08)
    try { if (res && res.status !== 'error') PropertiesService.getScriptProperties().setProperty('ADM_LAST_IMPORT_' + (json.kind || 'revenue'), String(Date.now())); } catch (eT) { }
    return res;
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// 📦 นำเข้า E-PARCEL (D-POST รายเดือน) อัตโนมัติ (ผู้ใช้ขอ 2026-12-01)
// ส่วนขยาย Parcelflow_ (1.7.0+) ดึงรายงาน D-POST ทั้งเดือนแล้วบันทึกไฟล์สรุปยอด "Dpost-summary_r10_<ตั้งแต่>_<ถึง>.csv"
// (กลุ่ม รหัสไปรษณีย์+เขต+คู่ค้า+เดือน+ปี, BARCODE ไม่ซ้ำ, ผลรวม EMS_PRICE — คำนวณแบบเดียวกับการ์ด E-PARCEL (Tiktok))
// ลงโฟลเดอร์ downloads ของ Parcelflow_ → Trigger รายชั่วโมงนี้นำเข้าด้วย processDropOffExcelData_ เหมือนกดอัปโหลดที่การ์ด
// ไฟล์ละครั้ง (จำ id ไฟล์) · ดึงเดือนเดิมซ้ำ = ไฟล์ใหม่ → นำเข้าอีกรอบ (แถวเดิมอัปเดตเมื่อจำนวนชิ้น >= ของเดิม เหมือนการ์ด)
// ==========================================
var DPOST_FOLDER_ID = '11uewLEdwvfVppkwbZVVYUb18hCVmsal7';
var DPOST_SUMMARY_PREFIX = 'Dpost-summary_';
var DPOST_DONE_KEY = 'DPOST_IMPORTED';          // { fileId: 'yyyy-MM-dd HH:mm' หรือ 'error ...' }
var DPOST_PROGRESS_KEY = 'DPOST_IMPORT_PROGRESS'; // ไฟล์ที่กำลังนำเข้า (ทำต่อรอบถัดไปเมื่อใกล้หมดเวลา 6 นาที)
var DPOST_RUNNING_KEY = 'DPOST_IMPORT_RUNNING';   // กันรันซ้อน (ไม่ใช้ ScriptLock เพราะจะบล็อกงานอื่นของเว็บนานหลายนาที)

// เรียกจาก Trigger (ชื่อไม่ลงท้าย _) — Run เองในหน้า Apps Script ได้เพื่อนำเข้าทันที
function importDpostSummaries() { return importDpostSummaries_(); }

// Run ครั้งเดียวในหน้า Apps Script (หรือถูกเรียกอัตโนมัติจากการนำเข้าของส่วนขยาย SalesReg10)
function setupDpostImport() { PropertiesService.getScriptProperties().deleteProperty('DPOST_TRIGGER'); ensureDpostImportTrigger_(); return importDpostSummaries_(); }

function ensureDpostImportTrigger_() {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('DPOST_TRIGGER')) return;
    var t = ScriptApp.newTrigger('importDpostSummaries').timeBased().everyHours(1).create();
    props.setProperty('DPOST_TRIGGER', t.getUniqueId());
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'ensureDpostImportTrigger_');
  }
}
// Trigger ครั้งเดียว (ทำต่อ) ที่ใช้แล้ว: ลบทิ้ง เหลือแต่ Trigger รายชั่วโมง
function dpostCleanTriggers_(scheduleNext) {
  var keep = PropertiesService.getScriptProperties().getProperty('DPOST_TRIGGER');
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'importDpostSummaries' && t.getUniqueId() !== keep) ScriptApp.deleteTrigger(t);
  });
  if (scheduleNext) ScriptApp.newTrigger('importDpostSummaries').timeBased().after(60 * 1000).create();
}

function importDpostSummaries_() {
  var props = PropertiesService.getScriptProperties(), t0 = Date.now();
  var running = Number(props.getProperty(DPOST_RUNNING_KEY) || 0);
  if (running && t0 - running < 7 * 60 * 1000) return { status: 'busy' };
  props.setProperty(DPOST_RUNNING_KEY, String(t0));
  var next = false, prog = null;
  try {
    dpostCleanTriggers_(false);
    var done = JSON.parse(props.getProperty(DPOST_DONE_KEY) || '{}');
    prog = JSON.parse(props.getProperty(DPOST_PROGRESS_KEY) || 'null');
    var todo = [], it = DriveApp.getFolderById(DPOST_FOLDER_ID).searchFiles("title contains '" + DPOST_SUMMARY_PREFIX + "' and trashed = false");
    while (it.hasNext()) {
      var f = it.next(), nm = f.getName();
      if (nm.indexOf(DPOST_SUMMARY_PREFIX) === 0 && /\.csv$/i.test(nm) && !done[f.getId()]) todo.push(f);
    }
    if (!todo.length) { props.deleteProperty(DPOST_PROGRESS_KEY); return { status: 'success', imported: 0 }; }
    todo.sort(function (a, b) { return a.getDateCreated() - b.getDateCreated(); });
    var file = todo[0];
    if (!prog || prog.id !== file.getId()) prog = { id: file.getId(), name: file.getName(), offset: 0, added: 0, updated: 0, qty: 0, groups: 0, unmatched: 0, fails: 0, started: t0 };
    var rows = Utilities.parseCsv(file.getBlob().getDataAsString('UTF-8').replace(/^﻿/, ''));
    var head = (rows.shift() || []).map(function (h) { return String(h).trim(); });
    var ci = {}; ['region', 'postCode', 'vendorName', 'month', 'year', 'uniqueQty', 'totalRevenue'].forEach(function (h) { ci[h] = head.indexOf(h); });
    if (Object.keys(ci).some(function (k) { return ci[k] < 0; })) throw new Error('ไฟล์ ' + file.getName() + ' หัวคอลัมน์ไม่ตรง: ' + head.join(','));
    var data = rows.filter(function (r) { return r.length >= head.length && r[ci.month] && r[ci.year]; }).map(function (r) {
      return { region: r[ci.region], postCode: r[ci.postCode], vendorName: r[ci.vendorName], month: r[ci.month], year: r[ci.year], uniqueQty: Number(r[ci.uniqueQty]) || 0, totalRevenue: Number(r[ci.totalRevenue]) || 0 };
    });
    var BATCH = 2000;
    while (prog.offset < data.length) {
      if (Date.now() - t0 > 4.5 * 60 * 1000) { next = true; props.setProperty(DPOST_PROGRESS_KEY, JSON.stringify(prog)); return { status: 'partial', file: prog.name, offset: prog.offset, total: data.length }; }
      var res = processDropOffExcelData_(JSON.stringify(data.slice(prog.offset, prog.offset + BATCH)));
      if (!res || res.status !== 'success') throw new Error((res && res.message) || 'processDropOffExcelData_ ไม่สำเร็จ');
      prog.added += res.newRowsAdded || 0; prog.updated += res.rowsUpdated || 0; prog.qty += res.totalUniqueBarcodes || 0;
      prog.groups += res.totalGroups || 0; prog.unmatched += res.unmatchedCount || 0;
      prog.offset += BATCH; props.setProperty(DPOST_PROGRESS_KEY, JSON.stringify(prog));
    }
    done[prog.id] = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
    props.setProperty(DPOST_DONE_KEY, JSON.stringify(done));
    props.deleteProperty(DPOST_PROGRESS_KEY);
    var mins = Math.round((Date.now() - prog.started) / 6000) / 10;
    try {
      sendSuccessToLine_('นำเข้าอัตโนมัติ: ข้อมูลรายได้ E-PARCEL (D-POST)\nไฟล์: ' + prog.name + '\nกลุ่มข้อมูล: ' + data.length.toLocaleString() +
        '\nจำนวน Barcode ไม่ซ้ำรวม: ' + prog.qty.toLocaleString() + ' ชิ้น\nเพิ่มข้อมูลใหม่: ' + prog.added.toLocaleString() + ' แถว\nอัปเดตข้อมูลเดิม: ' + prog.updated.toLocaleString() + ' แถว' +
        (prog.unmatched ? '\nบริการใหม่ที่ยังไม่ผูกกลุ่ม: ' + prog.unmatched.toLocaleString() + ' รายการ' : '') + '\nใช้เวลา: ' + mins + ' นาที');
    } catch (eL) { }
    next = todo.length > 1;
    return { status: 'success', imported: 1, file: prog.name, added: prog.added, updated: prog.updated };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'importDpostSummaries_' + (prog ? ' (' + prog.name + ')' : ''));
    // ล้มเหลว 3 รอบติด = ข้ามไฟล์นี้ (กันแจ้ง LINE ทุกชั่วโมง) — ส่วนขยายดึงเดือนนั้นใหม่ = ไฟล์ใหม่ นำเข้าใหม่
    if (prog) {
      prog.fails = (prog.fails || 0) + 1;
      if (prog.fails >= 3) {
        var d2 = JSON.parse(props.getProperty(DPOST_DONE_KEY) || '{}'); d2[prog.id] = 'error ' + String(e.message || e).slice(0, 80);
        props.setProperty(DPOST_DONE_KEY, JSON.stringify(d2)); props.deleteProperty(DPOST_PROGRESS_KEY);
      } else props.setProperty(DPOST_PROGRESS_KEY, JSON.stringify(prog));
    }
    return { status: 'error', message: e.toString() };
  } finally {
    props.deleteProperty(DPOST_RUNNING_KEY);
    if (next) { try { dpostCleanTriggers_(true); } catch (eT) { } }
  }
}

// ==========================================
// 📊 SECTION: กรอกรายได้จริงลงไฟล์รายงานเป้าหมายส่วนกลาง (Google Sheets "เป้าหมายรายได้_2570_ปข.10")
// ==========================================
// ผู้ใช้กำหนด 2026-11-18: ชีต "รายได้ที่ทำการ" ให้ระบบกรอกอัตโนมัติทุกวัน (เขียนทับ ห้ามกรอกเอง)
// แถวละ 1 ที่ทำการ (รหัสไปรษณีย์คอลัมน์ B ตามชีต "เป้าหมายรายที่ทำการ") เดือนละ 2 ช่อง D–AA: ในประเทศ, ระหว่างประเทศ
// ระหว่างประเทศ = กลุ่มบริการขึ้นต้น "3." หรือมีคำว่า ระหว่างประเทศ (เกณฑ์เดียวกับหน้า วางแผนเป้าหมายรายได้)
// เดือนที่ยังไม่มีรายได้ของทั้งเขตเลยเว้นว่าง (ชีตสรุปจะไม่นับเป็น 0)
var TARGET_REPORT_YEAR_BE = 2570;
var TARGET_REPORT_FILE_NAME = 'เป้าหมายรายได้_2570_ปข.10';
var TARGET_REPORT_SHEET = 'รายได้ที่ทำการ';
var TARGET_REPORT_FIRST_ROW = 6;
var TARGET_REPORT_LAST_ROW = 605;

function getTargetReportSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('TARGET_REPORT_SS_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { props.deleteProperty('TARGET_REPORT_SS_ID'); }
  }
  var files = DriveApp.getFilesByName(TARGET_REPORT_FILE_NAME);
  while (files.hasNext()) {
    var f = files.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed()) {
      props.setProperty('TARGET_REPORT_SS_ID', f.getId());
      return SpreadsheetApp.openById(f.getId());
    }
  }
  return null;
}

// เรียกจาก Trigger รายวัน (ชื่อไม่ลงท้าย _ เพราะ Trigger เรียกฟังก์ชัน private ไม่ได้)
function syncTargetReportActuals() {
  return syncTargetReportActuals_();
}

// ทดสอบ (ผู้ใช้ขอ 2026-11-18): กด Run ฟังก์ชันนี้ในหน้า Apps Script เพื่อใส่รายได้ปี 2569 ลงไฟล์รายงานปี 2570
// ล้างกลับ: Run syncTargetReportActuals (ปี 2570 ยังไม่มีข้อมูล จึงเว้นว่างทั้งหมด) หรือรอรอบ 11:00
function testTargetReportWith2569() {
  var res = syncTargetReportActuals_(2569);
  Logger.log(JSON.stringify(res));
  return res;
}

// sourceYearBE = ปีของรายได้ที่นำมาใส่ (ไม่ระบุ = ปีของรายงาน) ใช้ปีอื่นเฉพาะตอนทดสอบ
function syncTargetReportActuals_(sourceYearBE) {
  var srcYear = sourceYearBE || TARGET_REPORT_YEAR_BE;
  try {
    var ss = getTargetReportSpreadsheet_();
    if (!ss) return { status: 'error', message: 'ไม่พบไฟล์ ' + TARGET_REPORT_FILE_NAME };
    var sheet = ss.getSheetByName(TARGET_REPORT_SHEET);
    if (!sheet) return { status: 'error', message: 'ไม่พบชีต ' + TARGET_REPORT_SHEET };

    var full = revenueReportFull_();
    if (!full || full.status !== 'success') return full || { status: 'error', message: 'อ่านข้อมูลรายได้ไม่สำเร็จ' };
    var MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    var SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    var sums = {}, monthHas = {};
    full.data.forEach(function (r) {
      var y = parseInt(r[6], 10);
      if (y && y < 2500) y += 543;
      if (y !== srcYear) return;
      var mName = String(r[5]).trim();
      var m = MONTHS.indexOf(mName);
      if (m < 0) m = SHORT.indexOf(mName);
      if (m < 0) return;
      var zip = String(r[0] || '').trim().substring(0, 5);
      if (!/^\d{5}$/.test(zip)) return;
      var rev = parseFloat(String(r[8]).replace(/,/g, '')) || 0;
      var col = m * 2 + (/^\s*3\.|ระหว่างประเทศ/.test(String(r[4] || '')) ? 1 : 0);
      var s = sums[zip] || (sums[zip] = []);
      s[col] = (s[col] || 0) + rev;
      monthHas[m] = true;
    });

    var n = TARGET_REPORT_LAST_ROW - TARGET_REPORT_FIRST_ROW + 1;
    var zips = sheet.getRange(TARGET_REPORT_FIRST_ROW, 2, n, 1).getValues();
    var out = [], filled = 0, total = 0, matched = {};
    // เขียนเฉพาะแถวที่ทำการ (ถึงแถวสุดท้ายที่มีรหัส) แถวถัดไปเป็นแถวรวม
    var lastIdx = -1;
    zips.forEach(function (row, i) { if (/^\d{5}$/.test(String(row[0] || '').replace(/^'/, '').trim())) lastIdx = i; });
    if (lastIdx < 0) return { status: 'error', message: 'ไม่พบรหัสไปรษณีย์ในชีต ' + TARGET_REPORT_SHEET };
    zips = zips.slice(0, lastIdx + 1);
    n = zips.length;
    zips.forEach(function (row) {
      var zip = String(row[0] || '').replace(/^'/, '').trim();
      var line = [];
      for (var c = 0; c < 24; c++) {
        if (!/^\d{5}$/.test(zip) || !monthHas[Math.floor(c / 2)]) { line.push(''); continue; }
        var v = Math.round(((sums[zip] || [])[c] || 0) * 100) / 100;
        line.push(v);
        total += v;
      }
      if (/^\d{5}$/.test(zip)) { filled++; matched[zip] = true; }
      out.push(line);
    });
    sheet.getRange(TARGET_REPORT_FIRST_ROW, 4, n, 24).setValues(out);
    ensureTargetReportTotals_(ss, TARGET_REPORT_FIRST_ROW + n - 1);
    // ที่ทำการที่มีรายได้แต่ไม่มีแถวในไฟล์ (ไม่ถูกนับในรายงาน) แจ้งไว้ในผลลัพธ์
    var missing = Object.keys(sums).filter(function (z) { return !matched[z]; });
    PropertiesService.getScriptProperties().setProperty('TARGET_REPORT_LAST_SYNC', new Date().toISOString());
    return { status: 'success', sourceYear: srcYear, offices: filled, months: Object.keys(monthHas).length, total: total, missingZips: missing };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'syncTargetReportActuals_');
    return { status: 'error', message: e.toString() };
  }
}

// แถวรวมต่อท้ายที่ทำการสุดท้าย (ผู้ใช้ขอ 2026-11-18) ในชีตเป้าหมายและรายได้: รวมทุกคอลัมน์ D–AD
// ชีตสรุปเดิมรวม D6:D605 จะนับแถวรวมซ้ำ จึงเปลี่ยนช่วงให้จบที่แถวที่ทำการสุดท้าย
function ensureTargetReportTotals_(ss, lastRow) {
  var col = function (c) { var s = ''; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  var totalRow = lastRow + 1, first = TARGET_REPORT_FIRST_ROW;
  ['เป้าหมายรายที่ทำการ', TARGET_REPORT_SHEET].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    // สูตรรวมทั้งปีรายที่ทำการ (AB/AC/AD) ของ Template เดิมใช้ SUM(D:Z)/SUM(E:AA) ซึ่งปนสองบริการ: เขียนสูตรที่ถูกทุกแถว
    var rowsF = [];
    for (var r = first; r <= lastRow; r++) {
      var dc = [], ic = [];
      for (var mm = 0; mm < 12; mm++) { dc.push(col(4 + 2 * mm) + r); ic.push(col(5 + 2 * mm) + r); }
      rowsF.push(['=IF(COUNTA(' + dc.join(',') + ')=0,"",SUM(' + dc.join(',') + '))',
        '=IF(COUNTA(' + ic.join(',') + ')=0,"",SUM(' + ic.join(',') + '))',
        '=IF(COUNTA(AB' + r + ':AC' + r + ')=0,"",SUM(AB' + r + ':AC' + r + '))']);
    }
    sh.getRange(first, 28, rowsF.length, 3).setFormulas(rowsF);
    var row = ['', '', 'รวม'];
    for (var c = 4; c <= 30; c++) row.push('=SUM(' + col(c) + first + ':' + col(c) + lastRow + ')');
    var rg = sh.getRange(totalRow, 1, 1, 30);
    rg.setValues([row]);
    rg.setFontWeight('bold').setBackground('#fde9d9').setBorder(true, null, true, null, null, null);
    sh.getRange(totalRow, 4, 1, 27).setNumberFormat('#,##0.00');
  });
  var sum = ss.getSheetByName('สรุปผลการดำเนินงาน');
  if (!sum) return;
  var f = [];
  for (var m = 0; m < 12; m++) {
    var d = col(4 + 2 * m), t = col(5 + 2 * m), rng = function (sheetName, c) { return "=SUM('" + sheetName + "'!" + c + first + ':' + c + lastRow + ')'; };
    f.push([rng('เป้าหมายรายที่ทำการ', d), rng(TARGET_REPORT_SHEET, d), rng('เป้าหมายรายที่ทำการ', t), rng(TARGET_REPORT_SHEET, t)]);
  }
  sum.getRange(5, 2, 12, 4).setFormulas(f);
}

// ติดตั้ง Trigger รายวัน 11:00 (หลังส่วนขยายนำเข้ารอบ 9:00) ครั้งเดียว เรียกจากการนำเข้าของส่วนขยาย
// ครั้งแรกตั้งให้กรอกทันทีอีก 1 นาทีด้วย
function ensureTargetReportSyncTrigger_() {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('TARGET_REPORT_TRIGGER') === '1') return;
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'syncTargetReportActuals'; });
    if (!has) {
      ScriptApp.newTrigger('syncTargetReportActuals').timeBased().everyDays(1).atHour(11).create();
      ScriptApp.newTrigger('syncTargetReportActuals').timeBased().after(60 * 1000).create();
    }
    props.setProperty('TARGET_REPORT_TRIGGER', '1');
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'ensureTargetReportSyncTrigger_');
  }
}

// แจ้งปัญหาจากส่วนขยาย SalesReg10 ไปที่ LINE
function reportExtensionError_(json) {
  if (!isValidTableauSecret_(json.secret)) {
    return { status: 'error', message: 'รหัสลับไม่ถูกต้อง' };
  }
  var message = String(json.message || '').substring(0, 1500);
  if (!message) return { status: 'error', message: 'ไม่มีข้อความ' };
  sendErrorToLine_({ message: message, stack: message }, 'ส่วนขยาย Chrome SalesReg10 (ดาวน์โหลดรายงาน Tableau)');
  return { status: 'success' };
}

// บันทึก CSV จาก Tableau ลงโฟลเดอร์ Download บน Drive (ไฟล์ชื่อซ้ำจะถูกแทนที่)
// ต้องตั้ง Script Properties: TABLEAU_UPLOAD_SECRET
function saveTableauCsv_(json) {
  var TABLEAU_FOLDER_ID = '1kKobnpRB9DfEn1mlPRtr3NpHLaY6Ytnf';
  try {
    if (!isValidTableauSecret_(json.secret)) {
      return { status: 'error', message: 'รหัสลับไม่ถูกต้อง' };
    }
    if (!/^(EMS_Package_A1-A12_\d{4}-\d{2}|EMS_Specific_Customer_\d{4}-\d{2}|EPARCEL_\d{4}-\d{2}|LOGISTICS_\d{4}-\d{2}_[23]|ADD_LOGISTICS_\d{4}-\d{2})\.csv$/.test(String(json.fileName))) {
      return { status: 'error', message: 'ชื่อไฟล์ไม่ถูกต้อง' };
    }
    if (typeof json.csv !== 'string' || !json.csv) {
      return { status: 'error', message: 'ไม่มีข้อมูล CSV' };
    }
    // ผู้ใช้ต้องการให้ไฟล์อยู่ในโฟลเดอร์ย่อยชื่อ "Download" (สร้างให้ถ้ายังไม่มี)
    var parent = DriveApp.getFolderById(TABLEAU_FOLDER_ID);
    var found = parent.getFoldersByName('Download');
    var folder = found.hasNext() ? found.next() : parent.createFolder('Download');
    var existing = folder.getFilesByName(json.fileName);
    while (existing.hasNext()) {
      existing.next().setTrashed(true);
    }
    var file = folder.createFile(Utilities.newBlob(json.csv, 'text/csv', json.fileName));
    return { status: 'success', message: 'บันทึกแล้ว', fileId: file.getId(), folderUrl: folder.getUrl() };
  } catch (e) {
    sendErrorToLine_(e, 'saveTableauCsv_');
    return { status: 'error', message: e.message || String(e) };
  }
}

function doPost(e) {
  try {
    var textData = e.postData.contents;
    var json = {};
    try { json = JSON.parse(textData); } catch (e) {}

    // 0. API Execution for External Web (Vercel / Frontend)
    if (json && (json.action === 'executeFunction' || json.__gas_function__)) {
      var funcName = json.functionName || json.__gas_function__;
      try {
        var res = dispatchApiCall_(json.token, funcName, json.args || []);
        return ContentService.createTextOutput(JSON.stringify({
          __gas_execution__: true,
          success: true,
          result: res
        })).setMimeType(ContentService.MimeType.JSON);
      } catch (fnErr) {
        return ContentService.createTextOutput(JSON.stringify({
          __gas_execution__: true,
          success: false,
          error: fnErr.message || fnErr.toString()
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    // 0.1 รับไฟล์ CSV จากส่วนขยาย Chrome (thp-tableau-downloader)
    if (json && json.action === 'saveTableauCsv') {
      return ContentService.createTextOutput(JSON.stringify(saveTableauCsv_(json))).setMimeType(ContentService.MimeType.JSON);
    }

    if (json && json.action === 'reportExtensionError') {
      return ContentService.createTextOutput(JSON.stringify(reportExtensionError_(json))).setMimeType(ContentService.MimeType.JSON);
    }

    if (json && json.action === 'importTableauCsvBatch') {
      return ContentService.createTextOutput(JSON.stringify(importTableauCsvBatch_(json))).setMimeType(ContentService.MimeType.JSON);
    }

    // 1. ตรวจสอบว่าเป็นการส่ง Bug Report จากหน้าเว็บ (มี action = bugReport)
    if (json && json.action === 'bugReport') {
      sendBugReportToLine_(json.message, json.imageB64);
      return ContentService.createTextOutput(JSON.stringify({ status: 'ok' })).setMimeType(ContentService.MimeType.JSON);
    }

    // 2. ถ้าไม่ใช่ ให้จัดการ LINE Webhook ปกติ
    if (!json.events || json.events.length === 0) {
      return ContentService.createTextOutput(JSON.stringify({ status: 'ok' })).setMimeType(ContentService.MimeType.JSON);
    }

    var event = json.events[0];
    var replyToken = event.replyToken;
    var source = event.source || {};
    var type = event.type;

    // หา Group ID / Room ID / User ID
    var targetId = source.groupId || source.roomId || source.userId;

    if (targetId) {
      // 1. ตรวจพบการเข้าร่วมกลุ่ม (Join Event)
      if (type === 'join' && source.groupId) {
        PropertiesService.getScriptProperties().setProperty('BIGLOT_LINE_GROUP_ID', source.groupId);
        replyLineWebhook(replyToken, "สวัสดีครับ! ยินดีต้อนรับบอท OrderBigLot เข้าสู่กลุ่ม\n\n📌 ระบบได้บันทึก Group ID นี้เรียบร้อยแล้ว:\n" + source.groupId + "\n\nระบบจะเริ่มแจ้งเตือนรายการ Big Lot ลงในกลุ่มนี้ทันทีครับ! 🚀");
      }
      
      // 2. ตรวจพบข้อความพิมพ์สั่งคำสั่งพิเศษ (เช่นพิมพ์ .id)
      if (type === 'message' && event.message && event.message.type === 'text') {
        var text = String(event.message.text).trim().toLowerCase();
        if (text === '.id' || text === 'group id' || text === 'id') {
          PropertiesService.getScriptProperties().setProperty('BIGLOT_LINE_GROUP_ID', targetId);
          var typeName = source.groupId ? "Group ID" : (source.roomId ? "Room ID" : "User ID");
          replyLineWebhook(replyToken, "🤖 ข้อมูลการเชื่อมต่อระบบ:\n\n" + typeName + ":\n" + targetId + "\n\nสถานะ: บันทึกเข้าสู่การแจ้งเตือน Big Lot สำเร็จเรียบร้อยแล้ว! ✅");
        }
      }
    }

    return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    console.error("Webhook Error: " + err.toString());
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * ตอบกลับข้อความผ่าน LINE Webhook Reply
 */
function replyLineWebhook(replyToken, textMessage) {
  try {
    var url = 'https://api.line.me/v2/bot/message/reply';
    var payload = {
      replyToken: replyToken,
      messages: [{
        type: 'text',
        text: textMessage
      }]
    };
    var options = {
      method: 'post',
      headers: {
        'Authorization': 'Bearer ' + getBigLotLineAccessToken_(),
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };
    UrlFetchApp.fetch(url, options);
  } catch (e) {
    console.error("LINE Reply Error: " + e.toString());
  }
}

/**
 * ส่งภาพแคปหน้าจอและข้อความ Error ไปที่ LINE เดิม (LINE OA)
 */
function sendBugReportToLine_(message, base64Image) {
  try {
    var fileUrl = "";
    
    // แปลงรูปภาพจาก Base64 เป็น Blob และบันทึกลง Google Drive
    if (base64Image) {
      try {
        var base64Data = base64Image.indexOf(',') !== -1 ? base64Image.split(',')[1] : base64Image;
        var imageBlob = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/png', 'screenshot_bug_' + new Date().getTime() + '.png');
        
        var folderId = "15mVFyzJZ56Iza5xdwFbKoJfFBJWof96V";
        var folder = DriveApp.getFolderById(folderId);
        var file = folder.createFile(imageBlob);
        // file.setSharing(DriveApp.Access.ANYONE, DriveApp.Permission.VIEW);
        

        fileUrl = file.getUrl();
      } catch (driveErr) {
        console.error("Drive upload error: " + driveErr.toString());
        fileUrl = "(ไม่สามารถอัปโหลดรูปภาพได้: " + driveErr.toString() + ")";
      }
    }
    
    // สร้างข้อความแจ้งเตือน
    var fullText = "🛑 [แจ้งรายงานปัญหาจากผู้ใช้]\n\n";
    fullText += message + "\n";
    if (fileUrl) {
      fullText += "\n📸 ดูภาพหน้าจอ: " + fileUrl;
    }
    
    // ส่งผ่าน LINE OA (Messaging API) ตัวเดิม
    var apiUrl = 'https://api.line.me/v2/bot/message/push';
    var payload = {
      to: getLineDestinationId_(),
      messages: [{ type: 'text', text: fullText }]
    };
    var options = {
      method: 'post',
      headers: {
        'Authorization': 'Bearer ' + getLineChannelAccessToken_(),
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };
    lineFetchRetry_(apiUrl, options);
    
  } catch(e) {
    console.error("sendBugReportToLine error: " + e.toString());
  }
}

/**
 * ส่งภาพสรุปการเข้าพบลูกค้าไปยัง LINE OA (Messaging API)
 */
function sendVisitSummaryImageToLine(base64Image, messageText) {
  try {
    var fileUrl = "";
    var downloadUrl = "";
    
    if (base64Image) {
      try {
        var base64Data = base64Image.indexOf(',') !== -1 ? base64Image.split(',')[1] : base64Image;
        var imageBlob = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/png', 'visit_summary_' + new Date().getTime() + '.png');
        
        var folderId = "15mVFyzJZ56Iza5xdwFbKoJfFBJWof96V";
        var folder, file;
        var maxRetries = 3;
        for (var retry = 0; retry < maxRetries; retry++) {
          try {
            folder = DriveApp.getFolderById(folderId);
            file = folder.createFile(imageBlob);
            // file.setSharing(DriveApp.Access.ANYONE, DriveApp.Permission.VIEW);
            break;
          } catch (e) {
            if (retry === maxRetries - 1) {
              throw e;
            }
            Utilities.sleep(2000);
          }
        }
        fileUrl = file.getUrl();
        downloadUrl = "https://drive.google.com/uc?export=download&id=" + file.getId();
      } catch (driveErr) {
        console.error("Drive upload error: " + driveErr.toString());
        return {status: 'error', message: 'ไม่สามารถอัปโหลดรูปภาพไปยัง Drive ได้: ' + driveErr.toString()};
      }
    }
    
    if (!fileUrl) {
      return {status: 'error', message: 'ไม่มีข้อมูลรูปภาพ'};
    }

    var fullText = messageText ? messageText : "📊 [สรุปการเข้าพบลูกค้า]\n";
    var nowStr = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm");
    fullText += "\nข้อมูลอัปเดตล่าสุด: " + nowStr + "\n";
    fullText += "ดูภาพขนาดเต็ม (หรือดาวน์โหลด): " + fileUrl;
    
    var messages = [
      { type: 'text', text: fullText },
      { type: 'image', originalContentUrl: downloadUrl, previewImageUrl: downloadUrl }
    ];
    
    var payload = {
      to: getLineDestinationId_(),
      messages: messages
    };
    
    var pushRes = sendLinePushWithFailover_(payload);
    
    if (!pushRes.success) {
       payload.messages = [{ type: 'text', text: fullText }];
       pushRes = sendLinePushWithFailover_(payload);
    }
    
    if (pushRes.success) {
      var successMsg = 'ส่งข้อความเข้า LINE สำเร็จ (บอทที่ ' + (pushRes.usedTokenIndex + 1) + ')';
      if (pushRes.switchedFromPrimary) {
        successMsg += '\n\n⚠️ แจ้งเตือน: ' + pushRes.notice;
      }
      return {
        status: 'success',
        message: successMsg,
        usedFailover: pushRes.switchedFromPrimary,
        failoverNotice: pushRes.notice
      };
    } else {
      var errMsg = pushRes.errorText;
      var respCode = pushRes.responseCode;
      var isQuota = pushRes.isQuotaFull;
      try {
        var j = JSON.parse(errMsg);
        if (respCode === 429 || (j.message && j.message.indexOf("monthly limit") !== -1)) {
          isQuota = true;
          errMsg = "⚠️ โควตาส่งข้อความฟรีประจำเดือนของ LINE OA เต็มแล้วทั้ง 2 บัญชี (300/300 ข้อความ)";
        } else if (respCode === 400 && j.message) {
          errMsg = j.message + " (กรุณาตรวจสอบว่าผู้รับปลายทางได้เพิ่มเพื่อนบอททั้งสองตัวแล้วหรือยัง)";
        } else if (j.message) {
          errMsg = j.message;
        }
      } catch(e) {}
      return {
        status: 'error',
        isQuotaFull: isQuota,
        message: isQuota ? '⚠️ โควตาข้อความ LINE เต็ม: ' + errMsg : 'LINE API (' + respCode + '): ' + errMsg
      };
    }
  } catch(e) {
    console.error("sendVisitSummaryImageToLine error: " + e.toString());
    return {status: 'error', message: e.toString()};
  }
}

// ==========================================
// 📦 SECTION: Code_Music.js
// ==========================================

function _getMusicSheet() {
  var ss = SpreadsheetApp.openById(SERVICES_SS_ID);
  var sheet = ss.getSheetByName('เพลง');
  if (!sheet) {
    sheet = ss.insertSheet('เพลง');
    sheet.appendRow(['Video ID', 'Title']);
  }
  return sheet;
}

function getMusicPlaylist_() {
  try {
    var sheet = _getMusicSheet();
    var data = sheet.getDataRange().getValues();
    var playlist = [];
    for (var i = 1; i < data.length; i++) {
      if (data[i][0]) {
        playlist.push({
          id: String(data[i][0]),
          start: 0,
          title: String(data[i][1] || 'Unknown Title')
        });
      }
    }
    return { status: 'success', data: playlist };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function extractYouTubeId(url) {
  var match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  return (match && match[1]) ? match[1] : url; // fallback to full string if not found (maybe they just entered the ID)
}

function getYouTubeTitle(videoId) {
  try {
    var url = "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=" + videoId + "&format=json";
    var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (response.getResponseCode() == 200) {
      var json = JSON.parse(response.getContentText());
      return json.title;
    }
  } catch (e) {
    console.error("Error fetching YouTube title: " + e.toString());
  }
  return "";
}

function addMusicTrack_(url, title) {
  try {
    var videoId = extractYouTubeId(url);
    if (!videoId) return { status: 'error', message: 'รูปแบบ URL ไม่ถูกต้อง' };
    
    if (!title || title.trim() === '') {
      title = getYouTubeTitle(videoId) || 'Unknown Title';
    }
    
    var sheet = _getMusicSheet();
    sheet.appendRow([videoId, title]);
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function editMusicTrack_(index, url, title) {
  try {
    var videoId = extractYouTubeId(url);
    var sheet = _getMusicSheet();
    var rowNum = nonBlankSheetRow_(sheet, index);
    if (rowNum === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    sheet.getRange(rowNum, 1, 1, 2).setValues([[videoId, title]]);
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function deleteMusicTrack_(index) {
  try {
    var sheet = _getMusicSheet();
    var rowNum = nonBlankSheetRow_(sheet, index);
    if (rowNum === -1) return { status: 'error', message: LIST_ROW_MISSING_MSG };
    sheet.deleteRow(rowNum);
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function saveFullMusicPlaylist_(playlist) {
  try {
    var sheet = _getMusicSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.getRange(2, 1, lastRow - 1, 2).clearContent();
    }
    if (playlist && playlist.length > 0) {
      var dataToSave = playlist.map(function(item) {
        return [item.id, item.title];
      });
      sheet.getRange(2, 1, dataToSave.length, 2).setValues(dataToSave);
    }
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function sendVisitSummaryImagesToLine_(imagesData) {
  try {
    var channelToken = getLineChannelAccessToken_();
    var destinationId = getLineDestinationId_();

    var folderId = "15mVFyzJZ56Iza5xdwFbKoJfFBJWof96V";
    var folder;
    var maxRetries = 3;
    for (var retry = 0; retry < maxRetries; retry++) {
      try {
        folder = DriveApp.getFolderById(folderId);
        break;
      } catch (e) {
        if (retry === maxRetries - 1) throw e;
        Utilities.sleep(2000);
      }
    }

    var successCount = 0;
    var lastError = "";

    for (var i = 0; i < imagesData.length; i++) {
      var item = imagesData[i];
      var base64Data = item.base64.indexOf(',') !== -1 ? item.base64.split(',')[1] : item.base64;
      // รองรับ JPEG (popup สัญญาปี 2570 ส่งเป็น JPEG ≤1MB — LINE แสดงรูปตัวอย่างได้ไม่เกิน 1MB, ผู้ใช้แจ้งรูปเสีย 2026-11-30)
      var isJpg = /^data:image\/jpe?g/i.test(String(item.base64));
      var imageBlob = Utilities.newBlob(Utilities.base64Decode(base64Data), isJpg ? 'image/jpeg' : 'image/png', 'visit_summary_' + new Date().getTime() + '_' + i + (isJpg ? '.jpg' : '.png'));

      var file;
      for (var r = 0; r < maxRetries; r++) {
        try {
          file = folder.createFile(imageBlob);
          // file.setSharing(DriveApp.Access.ANYONE, DriveApp.Permission.VIEW);
          break;
        } catch(e) {
          if (r === maxRetries - 1) throw e;
          Utilities.sleep(2000);
        }
      }

      var fileUrl = file.getUrl();
      var downloadUrl = "https://drive.google.com/uc?export=download&id=" + file.getId();

      var fullText = item.messageText ? item.messageText : "📊 สรุปการเข้าพบลูกค้า\n";
      fullText += "\n🔗 ดูรูปภาพตารางฉบับเต็ม:\n" + fileUrl;
      // ข้อความท้ายสุด (เช่น ลิงก์เข้าระบบ — ผู้ใช้ขอ 2026-11-29) ต่อหลังลิงก์รูป
      if (item.footerText) fullText += "\n\n" + String(item.footerText).slice(0, 500);

      // พยายามส่งรูปภาพและข้อความ
      var messages = [
        { type: 'text', text: fullText },
        { type: 'image', originalContentUrl: downloadUrl, previewImageUrl: downloadUrl }
      ];

      var payload = {
        to: destinationId,
        messages: messages
      };

      var pushRes = sendLinePushWithFailover_(payload);

      // กรณี LINE โหลดรูปจาก Google Drive ไม่ได้ ให้ Fallback ส่งเป็นข้อความ + ลิงก์ Drive
      if (!pushRes.success) {
        console.warn("LINE image push failed. Retrying with text only...");
        payload.messages = [{ type: 'text', text: fullText }];
        pushRes = sendLinePushWithFailover_(payload);
      }

      var hasSwitched = false;
      var failoverNotice = "";
      var isQuotaFull = false;

      if (pushRes.success) {
        successCount++;
        if (pushRes.switchedFromPrimary) {
          hasSwitched = true;
          failoverNotice = pushRes.notice;
        }
      } else {
        var respCode = pushRes.responseCode;
        var respBody = pushRes.errorText;
        if (pushRes.isQuotaFull) isQuotaFull = true;
        console.error("LINE API Error on image " + i + " (Code " + respCode + "): " + respBody);
        try {
          var errJson = JSON.parse(respBody);
          if (respCode === 429 || (errJson.message && errJson.message.indexOf("monthly limit") !== -1)) {
            isQuotaFull = true;
            lastError = "⚠️ โควตาส่งข้อความฟรีประจำเดือนของ LINE OA เต็มแล้วทั้ง 2 บัญชี (300/300 ข้อความ)";
          } else if (respCode === 401) {
            lastError = "LINE Channel Access Token ไม่ถูกต้องหรือหมดอายุ (401 Unauthorized)";
          } else if (respCode === 400 && errJson.message) {
            lastError = "LINE API (400): " + errJson.message + " (กรุณาตรวจสอบว่าผู้รับปลายทางได้เพิ่มเพื่อนบอททั้งสองตัวแล้วหรือยัง)";
          } else {
            lastError = "LINE API Error (" + respCode + "): " + (errJson.message || respBody);
          }
        } catch(pErr) {
          lastError = "LINE API Error (" + respCode + "): " + respBody;
        }
      }

      if (i < imagesData.length - 1) {
        Utilities.sleep(150);
      }
    }

    if (successCount > 0) {
      var successText = 'ส่งรูปภาพสรุปเข้า LINE สำเร็จ (' + successCount + '/' + imagesData.length + ' ภาพ)';
      if (hasSwitched) {
        successText += '\n\n⚠️ แจ้งเตือน: บอทหลักโควตาเต็ม ระบบได้สลับไปส่งผ่านบอทสำรอง (@580islli) สำเร็จ';
      }
      return {
        status: 'success',
        message: successText,
        usedFailover: hasSwitched,
        failoverNotice: failoverNotice
      };
    } else {
      return {
        status: 'error',
        isQuotaFull: isQuotaFull,
        message: lastError || 'ไม่สามารถส่งรูปภาพเข้า LINE ได้'
      };
    }
  } catch (e) {
    console.error("sendVisitSummaryImagesToLine error: " + e.toString());
    return { status: 'error', message: 'เกิดข้อผิดพลาด: ' + e.toString() };
  }
}

function sendDailyLinkToLine() {
  try {
    var fullText = "📊 สรุปการเข้าพบลูกค้า (ประจำวัน)\n\nสามารถคลิกดูตารางสถิติแบบเต็มได้ที่ลิงก์ด้านล่างนี้ครับ:\nhttps://sites.google.com/view/salesreg10";
    
    var messages = [
      { type: 'text', text: fullText }
    ];

    var payload = {
      to: getLineDestinationId_(),
      messages: messages
    };
    
    var options = {
      method: 'post',
      headers: {
        'Authorization': 'Bearer ' + getLineChannelAccessToken_(),
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };
    
    lineFetchRetry_('https://api.line.me/v2/bot/message/push', options);
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e);
  }
}

function getLineConfigStatus_() {
  try {
    var quotaStatus = checkLineQuotaStatus_();
    var destinationId = getLineDestinationId_();
    
    return {
      status: 'success',
      destinationId: destinationId,
      quotaStatus: quotaStatus,
      summaryText: quotaStatus.summaryText,
      alertType: quotaStatus.alertType,
      isExhausted: quotaStatus.allFull
    };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function updateLineConfig_(newAccessToken, newDestinationId) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (newAccessToken && newAccessToken.trim() !== '') {
      props.setProperty('LINE_CHANNEL_ACCESS_TOKEN', newAccessToken.trim());
    }
    if (newDestinationId && newDestinationId.trim() !== '') {
      props.setProperty('LINE_USER_ID', newDestinationId.trim());
    }
    return { status: 'success', message: 'บันทึกการตั้งค่า LINE สำเร็จ' };
  } catch (e) {
    return { status: 'error', message: e.toString() };
  }
}

function setupDailyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() == 'sendDailyLinkToLine') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  
  ScriptApp.newTrigger('sendDailyLinkToLine')
    .timeBased()
    .everyDays(1)
    .atHour(6)
    .create();
}

function getThaiHolidaysCalendar_() {
  var holidays = [];
  try {
    var cal = CalendarApp.getCalendarById('th.thai#holiday@group.v.calendar.google.com');
    if (cal) {
      var year = new Date().getFullYear();
      var start = new Date(year - 1, 0, 1);
      var end = new Date(year + 1, 11, 31);
      var events = cal.getEvents(start, end);
      for (var i = 0; i < events.length; i++) {
        var d = events[i].getStartTime();
        var dd = Utilities.formatDate(d, "Asia/Bangkok", "dd");
        var mm = Utilities.formatDate(d, "Asia/Bangkok", "MM");
        var yyStr = Utilities.formatDate(d, "Asia/Bangkok", "yyyy");
        var yyyy = String(parseInt(yyStr) + 543);
        holidays.push(dd + '/' + mm + '/' + yyyy);
      }
    }
  } catch (e) {
    // Ignore error and use fallback below
  }
  
  // Fallback for common fixed holidays if API fails or is empty
  if (holidays.length === 0) {
    var currentYear = new Date().getFullYear() + 543;
    var fixedHolidays = [
      "01/01/" + currentYear, "06/04/" + currentYear, "13/04/" + currentYear, 
      "14/04/" + currentYear, "15/04/" + currentYear, "01/05/" + currentYear, 
      "04/05/" + currentYear, "12/08/" + currentYear, "13/10/" + currentYear, 
      "23/10/" + currentYear, "05/12/" + currentYear, "10/12/" + currentYear, 
      "31/12/" + currentYear
    ];
    // We add these just to make sure there's always some data.
    return fixedHolidays;
  }
  
  return holidays;
}

// ==========================================
// 📦 SECTION: Fuze Agent API
// ==========================================

var FUZE_AGENT_SS_ID = '1N8mMHy1CNbNMnVlMxm7kec2L6I8lg5GL8L0f8xAwPq0';

function getFuzeAgentData_() {
  try {
    var ss = SpreadsheetApp.openById(FUZE_AGENT_SS_ID);
    var sheet = ss.getSheetByName('ปข.10');
    if (!sheet) throw new Error('ไม่พบชีต ปข.10');
    
    // ดึงข้อมูลตั้งแต่บรรทัดที่ 3 คอลัมน์ A ถึง I (9 คอลัมน์)
    var lastRow = sheet.getLastRow();
    if (lastRow < 3) return []; // ไม่มีข้อมูล
    
    var data = sheet.getRange(3, 1, lastRow - 2, 9).getDisplayValues();
    return data;
  } catch (e) {
    throw new Error('GetFuzeAgentData Error: ' + e.message);
  }
}

function updateFuzeAgentData_(rowIndex, rowData) {
  try {
    var ss = SpreadsheetApp.openById(FUZE_AGENT_SS_ID);
    var sheet = ss.getSheetByName('ปข.10');
    if (!sheet) throw new Error('ไม่พบชีต ปข.10');
    
    // rowIndex จากอาร์เรย์ (0-indexed) ซึ่งแถวแรกของข้อมูลคือแถวที่ 3
    // ดังนั้น row ใน Sheet = rowIndex + 3
    var targetRow = parseInt(rowIndex) + 3;
    
        sheet.getRange(targetRow, 1, 1, 9).setValues([rowData]);
        
        return { success: true };
    } catch (e) {
        return { success: false, error: e.message };
    }
}

function searchFuzeAgentContractPdf_(folderId, zipCode) {
    try {
        if (!folderId || !zipCode) return { success: false, error: 'ข้อมูลไม่ครบถ้วน' };
        
        var folder = DriveApp.getFolderById(folderId);
        // ค้นหาไฟล์ที่มีชื่อเหมือนกับรหัสไปรษณีย์ และเป็น PDF
        // (สามารถใช้ contains หรือ '=' ก็ได้ ใช้ title contains zipCode เผื่อชื่อไฟล์อาจมีเว้นวรรค)
        var files = folder.searchFiles('title contains "' + zipCode + '" and mimeType = "application/pdf"');
        
        if (files.hasNext()) {
            var file = files.next();
            return { success: true, url: file.getUrl() };
        } else {
            return { success: false, error: 'ไม่พบไฟล์สัญญา .pdf ของรหัสไปรษณีย์ ' + zipCode + ' ในโฟลเดอร์นี้' };
        }
    } catch (e) {
        return { success: false, error: e.message };
    }
}

// ==========================================
// 🧩 ติดตั้งส่วนขยาย Chrome (FAB หน้าการตั้งค่า — ผู้ใช้ขอ 2026-12-21) — admin เท่านั้น
// อ่านเวอร์ชันจาก manifest.json ของโฟลเดอร์ต้นฉบับใน Drive ทุกครั้ง + สร้าง zip ตอนกดดาวน์โหลด (แก้ส่วนขยาย + เพิ่ม version = หน้านี้อัปเดตเอง)
// ไม่วางไฟล์บน Vercel เพราะโค้ด Parcelflow_ มีรหัสส่งไฟล์/รหัสผ่านเริ่มต้นฝังอยู่
// ==========================================
var EXT_PACKAGES = {
  salesreg10: { folder: '1vekGfoW9rix2K0jdhWDyvtrUN_WIdDZb', dir: 'SalesReg10', dest: 'C:\\SalesReg10', label: 'SalesReg10' },
  parcelflow: { folder: '1pEqcpom39aSc630S4tEJ996Cb2NdtSgK', dir: 'Parcelflow_', dest: '%USERPROFILE%\\Parcelflow_\\extension', label: 'Parcelflow_' }
};
// ไฟล์ทั้งหมดในโฟลเดอร์ (รวมโฟลเดอร์ย่อย) ยกเว้น desktop.ini / ไฟล์ซ่อน → [{ path, file }]
function extCollect_(folder, prefix, out) {
  var it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(), n = f.getName(); if (f.isTrashed() || /^desktop\.ini$/i.test(n) || n.charAt(0) === '.') continue; out.push({ path: prefix + n, file: f }); }
  var fi = folder.getFolders();
  while (fi.hasNext()) { var sub = fi.next(); if (!sub.isTrashed() && sub.getName().charAt(0) !== '.') extCollect_(sub, prefix + sub.getName() + '/', out); }
  return out;
}
function extInfo_(key) {
  var p = EXT_PACKAGES[key]; if (!p) throw new Error('ไม่รู้จักส่วนขยายนี้');
  var files = extCollect_(DriveApp.getFolderById(p.folder), '', []);
  var mf = files.filter(function (x) { return x.path === 'manifest.json'; })[0];
  if (!mf) throw new Error('ไม่พบ manifest.json ในโฟลเดอร์ต้นฉบับของ ' + p.label);
  var m = JSON.parse(mf.file.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, ''));
  var last = 0; files.forEach(function (x) { var t = x.file.getLastUpdated().getTime(); if (t > last) last = t; });
  return { p: p, files: files, version: String(m.version || ''), name: String(m.name || p.label), description: String(m.description || ''), updated: last };
}
function listExtensionPackages_(actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var items = Object.keys(EXT_PACKAGES).map(function (k) {
      try {
        var i = extInfo_(k), d = new Date(i.updated);
        return { key: k, name: i.name, version: i.version, description: i.description, files: i.files.length, dest: i.p.dest,
          updated: i.updated ? Utilities.formatDate(d, 'Asia/Bangkok', 'dd/MM/') + (Number(Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy')) + 543) + Utilities.formatDate(d, 'Asia/Bangkok', ' HH:mm') : '' };
      } catch (e1) { return { key: k, name: EXT_PACKAGES[k].label, error: String(e1 && e1.message || e1).slice(0, 200) }; }
    });
    return { status: 'success', items: items };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'listExtensionPackages_');
    return { status: 'error', message: e.toString() };
  }
}
// zip = INSTALL.bat + <dir>/... (ชื่อไฟล์ใน zip เป็นอักษรอังกฤษ — ชื่อไทยใน zip ของ Apps Script อาจเพี้ยนบน Windows)
function getExtensionPackage_(payload, actor) {
  try {
    if (!renewalIsAdmin_(actor)) return { status: 'error', message: 'เฉพาะผู้ดูแลระบบ (admin)' };
    var key = String((payload && payload.key) || ''), i = extInfo_(key), p = i.p;
    var bat = ['@echo off', 'chcp 65001 >nul', 'setlocal', 'set "DEST=' + p.dest + '"', '',
      'echo ===== ติดตั้ง/อัปเดต ' + i.name + ' v' + i.version + ' =====', 'echo.',
      'if not exist "%~dp0' + p.dir + '\\manifest.json" (', '  echo ไม่พบโฟลเดอร์ ' + p.dir + ' ข้างไฟล์นี้ กรุณาแตกไฟล์ zip ให้ครบก่อน แล้วดับเบิลคลิก INSTALL.bat ในโฟลเดอร์ที่แตกแล้ว', '  pause', '  exit /b 1', ')', '',
      'if exist "%DEST%" rmdir /s /q "%DEST%"', 'xcopy "%~dp0' + p.dir + '" "%DEST%\\" /e /i /q /y >nul', 'del /s /q /a "%DEST%\\desktop.ini" >nul 2>&1', '',
      'echo|set /p="%DEST%"| clip', 'echo คัดลอกส่วนขยายไว้ที่:', 'echo   %DEST%', 'echo (คัดลอก path นี้ไว้ในคลิปบอร์ดแล้ว)', 'echo.',
      'echo ติดตั้งครั้งแรก — ใน Chrome (หน้า chrome://extensions จะเปิดให้):', 'echo   1. เปิด "โหมดนักพัฒนาซอฟต์แวร์" มุมขวาบน', 'echo   2. กด "โหลดส่วนขยายที่แตกไฟล์แล้ว"', 'echo   3. วาง path (Ctrl+V) ในช่องที่อยู่ด้านบน กด Enter แล้วกด "เลือกโฟลเดอร์"', 'echo.',
      'echo อัปเดตเวอร์ชัน: ไม่ต้องโหลดใหม่ กดปุ่มรีโหลด (ลูกศรวน) ที่การ์ด ' + i.name + ' ได้เลย', 'echo.', 'start "" chrome "chrome://extensions"', 'pause', ''].join('\r\n');
    var blobs = [Utilities.newBlob(bat, 'text/plain', 'INSTALL.bat')];
    i.files.forEach(function (x) { var b = x.file.getBlob().copyBlob(); b.setName(p.dir + '/' + x.path); blobs.push(b); });
    var zipName = p.label + '_v' + i.version + '_install.zip';
    var zip = Utilities.zip(blobs, zipName);
    return { status: 'success', name: zipName, version: i.version, data: Utilities.base64Encode(zip.getBytes()) };
  } catch (e) {
    if (typeof sendErrorToLine_ === 'function') sendErrorToLine_(e, 'getExtensionPackage_');
    return { status: 'error', message: e.toString() };
  }
}
