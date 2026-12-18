// KILO member lookup. Paste this into a Google Apps Script project owned by the gym owner.
// It answers one question: "is this mobile number a member?" and returns only that member's row.
// The sheet itself stays private; the full list is never sent to anyone.
var SHEET_ID = "1q9-oucvTnWviHF8i4hZqu3wqR1epOCxCchicHzjet7c";

function doGet(e) {
  var phone = String((e && e.parameter && e.parameter.phone) || "").replace(/\D/g, "").slice(-10);
  var out = { found: false };
  if (/^[6-9]\d{9}$/.test(phone)) {
    var sheet = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
    var rows = sheet.getDataRange().getDisplayValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][1]).replace(/\D/g, "").slice(-10) === phone) {
        var r = rows[i];
        out = { found: true, name: r[0], phone: phone, joining: r[2], expiry: r[3], duration: r[4], amount: r[5], balance: r[6] };
        break;
      }
    }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
