/**
 * 언론유닛 대시보드 데이터 API (Google Apps Script)
 *
 * 실제로 도는 코드는 Apps Script 쪽에 있고, 이 파일은 저장소에 두는 사본입니다.
 * 여기만 고치면 아무 일도 일어나지 않습니다. 반드시 편집기에 붙여넣고 재배포해야 합니다.
 *
 * 배포 (URL을 유지하려면 반드시 이 경로로):
 *   배포 > 배포 관리 > 연필(편집) > 버전: 새 버전 > 배포
 *   "새 배포"를 누르면 URL이 바뀌어 index.html 의 GOOGLE_APPS_SCRIPT_URL 도 같이 고쳐야 합니다.
 *
 * 현재 배포 ID: AKfycbwnDpYwXnzNtfs7zCl-HY-AitPOfiyw503RjaRm3lQv73Hn_r9Ry-zs0IQdC8x1pEnC1Q
 *
 * ── 읽는 방식 ──
 * 열 위치가 아니라 **헤더 이름**으로 찾습니다.
 * 그래서 시트에서 열을 추가하거나 순서를 바꿔도 이 코드를 고칠 필요가 없습니다.
 * 헤더 글자 자체를 바꿨을 때만 아래 FIELD_ALIASES 에 새 표기를 한 줄 추가하면 됩니다.
 */

// 팀 원본 "언론유닛 업무 공유" (asanpr.members@gmail.com 소유, 공유받은 문서).
// 개인 사본을 가리키면 그 사본이 멈춘 시점 이후 실적이 대시보드에 안 올라옵니다.
const SPREADSHEET_ID = '15mRKud-otGhbvY5efenonaZxjlHGKRMhDU9LmoAA2WA';
const SHEET_NAME = '언론 업무';

// 대시보드가 쓰는 필드 → 시트 헤더에 쓰일 수 있는 이름들.
// 공백은 무시하고 비교하므로 '제목 / 내용' 과 '제목/내용' 은 같게 봅니다.
const FIELD_ALIASES = {
  year:   ['년도', '연도'],
  month:  ['월'],
  type:   ['구분', '유형'],
  staff:  ['담당', '담당자'],
  title:  ['제목/내용', '제목', '내용'],
  dept:   ['진료과', '과'],
  doctor: ['의료진', '교수', '교수명'],
  media:  ['배포범위', '배포', '언론사', '매체']
};

// 이 열들이 다 있어야 데이터 표로 인정합니다. 헤더가 1행이 아니라
// 병합된 제목줄 아래에 있어서 위에서부터 훑어 찾습니다.
const REQUIRED_FIELDS = ['year', 'month', 'type', 'staff', 'title'];
const HEADER_SCAN_ROWS = 10;

function doGet() {
  try {
    return json(collectRows_());
  } catch (e) {
    // code 를 같이 보내면 대시보드가 '항목 이름이 바뀌었습니다' 안내를 띄웁니다.
    return json({ error: e.message || String(e), code: e.code || '' });
  }
}

/** 대시보드가 원인을 구분할 수 있게 코드를 붙인 오류 */
function tagged_(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function collectRows_() {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet) throw tagged_('SHEET_NOT_FOUND', '"' + SHEET_NAME + '" 탭을 찾을 수 없습니다');

  const values = sheet.getDataRange().getValues();
  const headerRow = findHeaderRow_(values);
  if (headerRow < 0) {
    throw tagged_('HEADER_NOT_FOUND', '헤더행을 찾지 못했습니다. ' + REQUIRED_FIELDS.join('/') +
      ' 에 해당하는 열 이름이 위 ' + HEADER_SCAN_ROWS + '행 안에 있어야 합니다');
  }

  const map = buildColumnMap_(values[headerRow]);
  const fields = Object.keys(map);
  const out = [];

  for (let i = headerRow + 1; i < values.length; i++) {
    const row = values[i];
    const rec = {};
    fields.forEach(function (f) { rec[f] = row[map[f]]; });
    if (!rec.year) continue;        // 빈 줄·소계행 제외
    out.push(rec);
  }
  return out;
}

function findHeaderRow_(values) {
  const limit = Math.min(values.length, HEADER_SCAN_ROWS);
  for (let i = 0; i < limit; i++) {
    const map = buildColumnMap_(values[i]);
    if (REQUIRED_FIELDS.every(function (f) { return map[f] !== undefined; })) return i;
  }
  return -1;
}

function buildColumnMap_(headerCells) {
  const map = {};
  headerCells.forEach(function (cell, idx) {
    const name = String(cell || '').replace(/\s+/g, '');
    if (!name) return;
    Object.keys(FIELD_ALIASES).forEach(function (field) {
      if (map[field] !== undefined) return;            // 먼저 나온 열을 씁니다
      if (FIELD_ALIASES[field].indexOf(name) >= 0) map[field] = idx;
    });
  });
  return map;
}

function colLetter_(idx) {
  let n = idx + 1, out = '';
  while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = (n - r - 1) / 26; }
  return out;
}

/**
 * 재배포 전에 편집기에서 실행하고 로그를 보세요.
 * 열을 추가하거나 옮긴 뒤에도 이 로그의 건수가 전과 같아야 정상입니다.
 */
function testMapping() {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sheet.getDataRange().getValues();
  const headerRow = findHeaderRow_(values);
  Logger.log('헤더행: %s행', headerRow + 1);

  const map = buildColumnMap_(values[headerRow]);
  Object.keys(FIELD_ALIASES).forEach(function (f) {
    Logger.log('  %s → %s열 (%s)', f,
      map[f] === undefined ? '못 찾음' : colLetter_(map[f]),
      map[f] === undefined ? '-' : values[headerRow][map[f]]);
  });

  const rows = collectRows_();
  const byYear = {};
  rows.forEach(function (r) { byYear[r.year] = (byYear[r.year] || 0) + 1; });
  Logger.log('총 %s건', rows.length);
  Logger.log('연도별: %s', JSON.stringify(byYear));
  Logger.log('의료진 채워진 행: %s건', rows.filter(function (r) { return r.doctor; }).length);
  Logger.log('첫 행: %s', JSON.stringify(rows[0]));
}
