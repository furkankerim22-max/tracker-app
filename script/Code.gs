/**
 * Tracker app: the link between the app and this Google Sheet.
 * There is no passcode or personal data in this file.
 * Set the passcode from the sheet itself: menu "Tracker app" > "Set passcode".
 *
 * @OnlyCurrentDoc  (limits the script to this one spreadsheet)
 */
var VERSION = 2;
var DAY_TYPES = ['Gym', 'Normal', 'Light', 'Free'];
var MIN_PASSCODE = 12;
var MAX_WRONG = 20;          // wrong passcodes allowed...
var WRONG_WINDOW = 600;      // ...in this many seconds

/* ---------- Menu in the sheet ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Tracker app')
    .addItem('Set passcode', 'setPasscode')
    .addToUi();
}

function setPasscode() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.prompt('Set passcode',
    'Type a passcode of at least ' + MIN_PASSCODE + ' characters. You will type the same one into the app.',
    ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  var code = answer.getResponseText().trim();
  if (code.length < MIN_PASSCODE) {
    ui.alert('Too short. Use at least ' + MIN_PASSCODE + ' characters, then try again.');
    return;
  }
  var salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ SALT: salt, HASH: hash_(salt, code) });
  ui.alert('Passcode saved.');
}

/* ---------- Requests from the app ---------- */

function doGet() {
  return json_({ ok: true, app: 'tracker', version: VERSION });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    checkPasscode_(req.passcode);
    if (req.action === 'read') return json_({ ok: true, version: VERSION, data: readAll_() });

    var writers = { steps: saveSteps_, dayType: saveDayType_, food: addFood_, plan: savePlan_ };
    if (!Object.prototype.hasOwnProperty.call(writers, req.action)) fail_('Unknown action');

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // The app sends an id with each save, so a retry never saves twice.
      var cache = CacheService.getScriptCache();
      var key = req.id ? 'id_' + String(req.id).slice(0, 80) : null;
      if (key && cache.get(key)) return json_({ ok: true, repeat: true });
      writers[req.action](req);
      SpreadsheetApp.flush();
      if (key) cache.put(key, '1', 21600);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ---------- Passcode ---------- */

function checkPasscode_(code) {
  var props = PropertiesService.getScriptProperties();
  var saved = props.getProperty('HASH');
  if (!saved) fail_('No passcode set yet');
  var cache = CacheService.getScriptCache();
  var wrong = Number(cache.get('wrong') || 0);
  if (wrong >= MAX_WRONG) fail_('Too many wrong passcodes. Try again in 10 minutes');
  if (typeof code !== 'string' || hash_(props.getProperty('SALT'), code.trim()) !== saved) {
    cache.put('wrong', String(wrong + 1), WRONG_WINDOW);
    fail_('Wrong passcode');
  }
}

function hash_(salt, code) {
  return Utilities.base64Encode(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, salt + ':' + code, Utilities.Charset.UTF_8));
}

/* ---------- Reading ---------- */

function readAll_() {
  return {
    daily: rows_('Daily', 5, 13),
    food: rows_('Food log', 2, 7),
    workouts: rows_('Workouts', 2, 6),
    targets: rows_('Targets', 1, 3),
    plan: rows_('Plan', 2, 16),
    reports: rows_('Reports', 2, 8)
  };
}

// Each row is [row number in the sheet, column A, column B, ...]. Empty rows are left out.
function rows_(name, first, columns) {
  var sheet = sheet_(name);
  var count = sheet.getLastRow() - first + 1;
  if (count < 1) return [];
  var zone = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  return sheet.getRange(first, 1, count, columns).getValues().map(function (row, i) {
    return [first + i].concat(row.map(function (v) {
      return v instanceof Date ? Utilities.formatDate(v, zone, 'yyyy-MM-dd') : v;
    }));
  }).filter(function (row) {
    return row.slice(1).some(function (v) { return v !== ''; });
  });
}

/* ---------- Saving ---------- */

function saveSteps_(req) {
  var steps = number_(req.steps, 0, 150000, 'Steps');
  sheet_('Daily').getRange(dailyRow_(req.date), 7).setValue(Math.round(steps));
}

function saveDayType_(req) {
  if (DAY_TYPES.indexOf(req.dayType) < 0) fail_('Unknown day type');
  sheet_('Daily').getRange(dailyRow_(req.date), 2).setValue(req.dayType);
}

// Always goes on the row after the last filled one, so the order eaten is kept.
function addFood_(req) {
  dailyRow_(req.date);
  if (!String(req.item || '').trim()) fail_('Item is missing');
  var kcal = number_(req.kcal, 0, 10000, 'Calories');
  var protein = number_(req.protein, 0, 1000, 'Protein');
  var sheet = sheet_('Food log');
  var last = sheet.getLastRow();
  var filled = last > 1 ? sheet.getRange(1, 1, last, 3).getValues() : [];
  while (last > 1 && filled[last - 1].join('') === '') last--;
  var row = last + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 50);
  sheet.getRange(row, 1).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(row, 1, 1, 7).setValues([[
    serial_(req.date), text_(req.meal), text_(req.item), kcal, protein, text_(req.source), text_(req.notes)
  ]]);
}

// Saves or clears one exercise. Week, session and exercise must match the row.
function savePlan_(req) {
  var sheet = sheet_('Plan');
  var row = number_(req.row, 2, sheet.getLastRow(), 'Row');
  if (row !== Math.floor(row)) fail_('Row is not valid');
  var now = sheet.getRange(row, 1, 1, 4).getValues()[0];
  if (iso_(now[0]) !== req.week || now[1] !== req.session || now[3] !== req.exercise) {
    fail_('The plan has changed. Refresh the app and try again');
  }
  if (req.date) serial_(req.date);
  sheet.getRange(row, 6).setValue(text_(req.usedSwap));
  sheet.getRange(row, 8, 1, 4).setValues([[
    text_(req.weight), text_(req.reps), req.done ? 'Yes' : '', req.done ? serial_(req.date) : ''
  ]]);
}

/* ---------- Helpers ---------- */

function sheet_(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) fail_('Missing tab: ' + name);
  return sheet;
}

function dailyRow_(date) {
  serial_(date);
  var sheet = sheet_('Daily');
  var dates = sheet.getRange(5, 1, Math.max(sheet.getLastRow() - 4, 1), 1).getValues();
  for (var i = 0; i < dates.length; i++) if (iso_(dates[i][0]) === date) return 5 + i;
  fail_('That date is not in the Daily tab');
}

function iso_(v) {
  if (!(v instanceof Date)) return String(v);
  return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
}

// The sheet's own day number, which avoids any time zone slip.
function serial_(date) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  if (!m) fail_('Date is not valid');
  var ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (new Date(ms).toISOString().slice(0, 10) !== String(date)) fail_('Date is not valid');
  return Math.round(ms / 86400000) + 25569;
}

function number_(v, min, max, label) {
  if (typeof v !== 'number' || !isFinite(v) || v < min || v > max) fail_(label + ' is not valid');
  return v;
}

// The leading apostrophe keeps 6/6/6 as text (not a date) and stops formulas.
function text_(v) {
  var s = String(v === undefined || v === null ? '' : v).slice(0, 500);
  return s === '' ? '' : "'" + s;
}

function fail_(message) { throw new Error(message); }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
