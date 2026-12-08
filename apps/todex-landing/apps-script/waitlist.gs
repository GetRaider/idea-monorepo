/**
 * Todex waitlist web app. Paste into the Sheet's script editor (Extensions → Apps Script).
 * Run `install` once from that editor, then set the script property WAITLIST_SECRET.
 * Web app executions cannot see the active spreadsheet, so `install` stores its id.
 */
const MAX_EMAIL_LENGTH = 254;
const NOTIFICATION_SUBJECT = "Todex — Waitlist request";
const SPREADSHEET_ID_PROPERTY = "SPREADSHEET_ID";

function install() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Open this project from the Sheet (Extensions → Apps Script), then run install.");
  PropertiesService.getScriptProperties().setProperty(SPREADSHEET_ID_PROPERTY, spreadsheet.getId());
}

function doPost(event) {
  try {
    return respond(handleSignup(JSON.parse(event.postData.contents)));
  } catch (error) {
    console.error(error);
    return respond({ ok: false, error: "internal" });
  }
}

function handleSignup(request) {
  const secret = PropertiesService.getScriptProperties().getProperty("WAITLIST_SECRET");
  if (!secret || request.secret !== secret) return { ok: false, error: "unauthorized" };

  const email = String(request.email || "")
    .trim()
    .toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: "invalid_email" };

  if (!saveEmail(email)) return { ok: true, duplicate: true };

  notifyOwner(email);
  return { ok: true, duplicate: false };
}

/** Appends the email unless it is already listed. Returns whether a row was added. */
function saveEmail(email) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = boundSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, 2).setValues([["Timestamp", "Email"]]);

    const lastRow = sheet.getLastRow();
    const existing = lastRow < 2 ? [] : sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    if (existing.some((row) => String(row[0]).toLowerCase() === email)) return false;

    // A leading apostrophe stores the value as text instead of a formula.
    sheet.appendRow([new Date(), /^[=+\-@]/.test(email) ? `'${email}` : email]);
    SpreadsheetApp.flush();
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** The row is already saved, so a mail failure must not fail the signup. */
function notifyOwner(email) {
  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      replyTo: email,
      subject: NOTIFICATION_SUBJECT,
      body: `${email} joined the Todex waitlist.`,
    });
  } catch (error) {
    console.error(error);
  }
}

function boundSpreadsheet() {
  const id = PropertiesService.getScriptProperties().getProperty(SPREADSHEET_ID_PROPERTY);
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error("Run install from the script editor.");
}

function isValidEmail(value) {
  return value.length <= MAX_EMAIL_LENGTH && /^[^\s@]+@[^\s@.][^\s@]*\.[^\s@]*[^\s@.]$/.test(value);
}

function respond(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
