// Saves The Edible Shop waitlist sign-ups to the Google Sheet this script belongs to.
// Setup steps are in README.md.
const SHEET = 'Waitlist';
const HEADINGS = ['Joined', 'Name', 'Email', 'Phone', 'Wants to', 'Sells'];
const ROLES = { buy: 'Buy', sell: 'Sell', both: 'Both' };

function doPost(e) {
  let entry;
  try {
    entry = JSON.parse(e.postData.contents);
  } catch (error) {
    return reply({ ok: false, error: 'Bad request' });
  }
  if (!entry || typeof entry !== 'object') return reply({ ok: false, error: 'Bad request' });
  if (entry.website) return reply({ ok: true }); // Hidden field filled in: a bot.

  const name = clean(entry.name, 80);
  const email = clean(entry.email, 254).toLowerCase();
  const phone = clean(entry.phone, 24);
  const products = clean(entry.products, 160);
  const role = Object.prototype.hasOwnProperty.call(ROLES, entry.role) ? ROLES[entry.role] : '';
  if (!name || !role || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return reply({ ok: false, error: 'Missing or invalid details' });
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const book = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = book.getSheetByName(SHEET);
    if (!sheet) {
      sheet = book.insertSheet(SHEET);
      sheet.appendRow(HEADINGS);
      sheet.setFrozenRows(1);
    }
    const rows = sheet.getLastRow() - 1;
    const emails = rows > 0 ? sheet.getRange(2, 3, rows, 1).getValues().map(row => String(row[0])) : [];
    // The phone number is always stored as text, so a leading 0 is kept.
    // Someone who signs up twice gets the same answer and no second row.
    if (!emails.includes(asText(email)) && !emails.includes(email)) {
      sheet.appendRow([new Date(), asText(name), asText(email), phone && "'" + phone, role, asText(products)]);
      SpreadsheetApp.flush();
    }
    return reply({ ok: true });
  } catch (error) {
    console.error(error);
    return reply({ ok: false, error: 'Not saved' });
  } finally {
    lock.releaseLock();
  }
}

function clean(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

// Stops a sign-up that starts with = + - or @ from running as a formula.
function asText(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
