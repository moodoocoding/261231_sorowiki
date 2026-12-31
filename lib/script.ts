// 구글 시트에 붙여넣을 Apps Script. 위키 서버만 아는 열쇠로 한 칸씩 고칩니다.
export const isScriptUrl = (url: string) =>
  /^https:\/\/script\.google\.com\/(?:a\/(?:macros\/)?[\w.-]+\/(?:macros\/)?|macros\/(?:u\/\d+\/)?)s\/[\w-]{20,200}\/exec$/.test(url);

/** 시트에서 읽은 글과 비교할 수 있게 parseCsv와 똑같이 다듬습니다. */
export const cleanCell = (v: string) => v.replace(/\r/g, "").replace(/[ \t]*\n\s*/g, "\n").trim();

export const scriptCode = (sheet: string, key: string) => `// 소로위키에서 쓴 내용을 이 시트에 저장하는 코드입니다. 열쇠가 들어 있으니 다른 사람에게 보내지 마세요.
const SHEET = ${JSON.stringify(sheet)};
const KEY = ${JSON.stringify(key)};

function doPost(e) {
  const q = JSON.parse(e.postData.contents);
  if (q.key !== KEY) return reply({ error: "key" });
  const book = SpreadsheetApp.openById(SHEET);
  if (q.action === "ping") return reply({ ok: true, sheet: SHEET });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return reply({ error: "busy" });
  try {
    const tabs = book.getSheets();
    const tab = q.gid ? tabs.find((t) => String(t.getSheetId()) === q.gid) : tabs[0];
    if (!tab) return reply({ error: "moved" });
    // 그사이 줄이나 칸이 밀렸으면 다른 칸을 고치지 않도록 멈춥니다.
    for (const c of q.checks) {
      if (c.row > tab.getMaxRows() || c.col > tab.getMaxColumns()) return reply({ error: "moved" });
      if (clean(tab.getRange(c.row, c.col).getDisplayValue()) !== c.text) return reply({ error: "moved" });
    }
    let cell = tab.getRange(q.row, q.col);
    if (cell.isPartOfMerge()) {
      const m = cell.getMergedRanges()[0];
      cell = tab.getRange(m.getRow(), m.getColumn());
    }
    if (cell.getFormula()) return reply({ error: "formula" });
    const now = clean(cell.getDisplayValue());
    if (now !== q.old) return reply({ error: "changed", now: now });
    if (q.value === "") cell.clearContent();
    else {
      cell.setValue(q.value);
      SpreadsheetApp.flush();
      // "3-1"이 3월 1일로 바뀌는 일을 막습니다.
      if (clean(cell.getDisplayValue()).replace(/,/g, "") !== q.value.replace(/,/g, "")) {
        cell.setNumberFormat("@");
        cell.setValue(q.value);
      }
    }
    SpreadsheetApp.flush();
    return reply({ ok: true, value: clean(cell.getDisplayValue()) });
  } finally {
    lock.releaseLock();
  }
}

function clean(v) {
  return String(v).replace(/\\r/g, "").replace(/[ \\t]*\\n\\s*/g, "\\n").trim();
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
`;
