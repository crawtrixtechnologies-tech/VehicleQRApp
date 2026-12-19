/**
 * ============================================================
 *  SOCIETY QR CODE MEMBER LOOKUP - WITH LOGIN
 * ============================================================
 *  FLOW:Ashish
 * // GITHUB_SYNC_TEST_18122026 ---1--1-1--2- test my sammeer
 *   Scan QR -> /exec?id=PTS-1001 -> Login Page -> Login Success
 *   -> Dashboard shows Name, Phone, Vehicle No, Flat No
 *
 *  SHEET SETUP (in the same Spreadsheet as your Form Responses):
 *  ------------------------------------------------------------
 *  Sheet 1: "Form Responses 1" (auto-created by Google Form)
 *     Must contain columns (header names must match exactly,
 *     order doesn't matter as long as names match):
 *        ID | Name | Phone | VehicleNo | FlatNo
 *
 *  Sheet 2: "Users"  (create this manually)
 *     Column A: UserID     Column B: Password
 *     Row 1 = headers -> UserID | Password
 *     Row 2 onwards   -> guard1 | pass123
 *                        admin  | admin@123
 * ============================================================
 */

// ---- CONFIG: change these if your sheet/tab names differ ----
const SPREADSHEET_ID   = '1DVlFc4LCCzHmuSrJeFiu-4c4P4Mb8YXGmftuWZz80FQ'; // from the sheet URL
const DATA_SHEET_NAME  = 'Form Responses 1';                // sheet with member data
const USERS_SHEET_NAME = 'Users';                         // sheet with login credentials

/**
 * Instead of requiring exact header text (which breaks the moment a form
 * question is reworded), we find columns by keyword. Each entry lists
 * words to look for (case-insensitive, partial match) inside the header.
 * The FIRST header that contains ANY of the keywords is used.
 */
const COLUMN_KEYWORDS = {
  id:      ['id'],
  name:    ['name'],
  phone:   ['phone', 'mobile', 'contact'],
  vehicle: ['vehicle'],
  flat:    ['flat']
};

/** Finds the column index whose header contains one of the given keywords. */
function findColumnIndex_(headers, keywords) {
  const lowerHeaders = headers.map(h => String(h).trim().toLowerCase());
  for (let i = 0; i < lowerHeaders.length; i++) {
    for (const kw of keywords) {
      if (lowerHeaders[i].indexOf(kw.toLowerCase()) !== -1) {
        return i;
      }
    }
  }
  return -1;
}


/**
 * Entry point - serves the single-page app.
 * The 'id' from the QR code (?id=PTS-1001) is passed into the
 * HTML template so client-side JS can request the dashboard data
 * for that ID right after a successful login.
 */
function doGet(e) {
  const qrId = (e && e.parameter && e.parameter.id) ? e.parameter.id : '';

  const template = HtmlService.createTemplateFromFile('Index');
  template.qrId = qrId;

  return template.evaluate()
    .setTitle('Society Member Verification')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Allows Index.html to include other files if you split CSS/JS later */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}


/**
 * Called from client (google.script.run) when the login form is submitted.
 * Returns { success: true } or { success: false, message: '...' }
 */
function checkLogin(userId, password) {
  try {
    if (!userId || !password) {
      return { success: false, message: 'Please enter both User ID and Password.' };
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(USERS_SHEET_NAME);
    if (!sheet) {
      return { success: false, message: 'Users sheet not found. Check configuration.' };
    }

    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(h => String(h).trim().toLowerCase());
    const idCol = headers.indexOf('userid');
    const pwCol = headers.indexOf('password');

    if (idCol === -1 || pwCol === -1) {
      return { success: false, message: 'Users sheet must have "UserID" and "Password" columns.' };
    }

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (String(row[idCol]).trim() === String(userId).trim() &&
          String(row[pwCol]).trim() === String(password).trim()) {
        return { success: true };
      }
    }

    return { success: false, message: 'Invalid User ID or Password.' };

  } catch (err) {
    return { success: false, message: 'Server error: ' + err.message };
  }
}


/**
 * Called from client AFTER successful login to fetch the member record
 * matching the QR code ID.
 * Returns { found: true, name, phone, vehicle, flat } or { found: false, message }
 */
function getMemberById(qrId) {
  try {
    if (!qrId) {
      return { found: false, message: 'No ID supplied in the QR link.' };
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(DATA_SHEET_NAME);
    if (!sheet) {
      return { found: false, message: 'Data sheet not found. Check configuration.' };
    }

    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(h => String(h).trim());

    const idCol      = findColumnIndex_(headers, COLUMN_KEYWORDS.id);
    const nameCol    = findColumnIndex_(headers, COLUMN_KEYWORDS.name);
    const phoneCol   = findColumnIndex_(headers, COLUMN_KEYWORDS.phone);
    const vehicleCol = findColumnIndex_(headers, COLUMN_KEYWORDS.vehicle);
    const flatCol    = findColumnIndex_(headers, COLUMN_KEYWORDS.flat);

    if (idCol === -1) {
      return { found: false, message: 'Could not find an "ID" column in the data sheet. Headers found: ' + headers.join(', ') };
    }

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (String(row[idCol]).trim() === String(qrId).trim()) {
        return {
          found: true,
          id: qrId,
          name:    nameCol    !== -1 ? row[nameCol]    : '',
          phone:   phoneCol   !== -1 ? row[phoneCol]   : '',
          vehicle: vehicleCol !== -1 ? row[vehicleCol] : '',
          flat:    flatCol    !== -1 ? row[flatCol]    : ''
        };
      }
    }

    return { found: false, message: 'No record found for ID: ' + qrId };

  } catch (err) {
    return { found: false, message: 'Server error: ' + err.message };
  }
}
