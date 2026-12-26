// The Edible Shop waitlist: saves each sign-up to this Google Sheet and sends a welcome email.
// Setup steps are in README.md.
const SHEET = 'theedibleshop_waitlist'; // The tab at the bottom of the Sheet. It is created if it is missing.
const HEADINGS = ['Joined', 'Name', 'Email', 'Phone', 'Wants to', 'Sells', 'Welcome email'];
const ROLES = { buy: 'Buy', sell: 'Sell', both: 'Both' };

// The same email and phone rules are in script.js. Change them in both places.
const EMAIL = /^(?=[^@]{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

const SHOP = 'The Edible Shop';
const REPLY_TO = 'edibleshopp@gmail.com';
const INSTAGRAM = 'https://www.instagram.com/cropedibles';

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
  const phoneTyped = clean(entry.phone, 24);
  const phone = phoneNumber(phoneTyped);
  const products = clean(entry.products, 160);
  const role = Object.prototype.hasOwnProperty.call(ROLES, entry.role) ? ROLES[entry.role] : '';
  if (!name || !role) return reply({ ok: false, error: 'Missing or invalid details' });
  if (phoneTyped && !phone) return reply({ ok: false, field: 'phone', error: 'Invalid phone number' });
  if (!EMAIL.test(email) || !acceptsMail(email.split('@')[1])) {
    return reply({ ok: false, field: 'email', error: 'Invalid email address' });
  }

  let sheet;
  let row;
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    sheet = openSheet();
    const rows = sheet.getLastRow() - 1;
    const emails = rows > 0 ? sheet.getRange(2, 3, rows, 1).getValues().map(cell => String(cell[0])) : [];
    // Someone who signs up twice keeps their first row and gets no second email.
    const found = emails.findIndex(saved => saved === email || saved === asText(email));
    if (found !== -1) {
      return reply({ ok: true, emailed: sheet.getRange(found + 2, 7).getValue() === 'Sent' });
    }
    // The phone number is always stored as text, so the + is kept.
    sheet.appendRow([new Date(), asText(name), asText(email), phone && "'" + phone, role, asText(products), 'Not sent']);
    row = sheet.getLastRow();
    SpreadsheetApp.flush();
  } catch (error) {
    console.error(error);
    return reply({ ok: false, error: 'Not saved' });
  } finally {
    lock.releaseLock();
  }

  // The sign-up is already saved, so a problem with the email never loses it.
  return reply({ ok: true, emailed: welcome(sheet, row, name, email, role) });
}

// Run this once from the Apps Script editor to allow emails and see the welcome email in your own inbox.
function sendTestEmail() {
  sendWelcome('Ada', Session.getEffectiveUser().getEmail(), 'Both');
}

// Run this from the editor to email everyone whose "Welcome email" column doesn't say Sent,
// for example after a busy day went over Google's daily email limit.
function sendMissedEmails() {
  const sheet = openSheet();
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return;
  sheet.getRange(2, 1, rows, HEADINGS.length).getValues().forEach((cells, i) => {
    const email = String(cells[2]).replace(/^'/, '');
    if (email && cells[6] !== 'Sent') welcome(sheet, i + 2, String(cells[1]), email, cells[4]);
  });
}

function openSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(SHEET) || book.insertSheet(SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADINGS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function welcome(sheet, row, name, email, role) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return false;
    sendWelcome(name, email, role);
    sheet.getRange(row, 7).setValue('Sent');
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

function sendWelcome(name, email, role) {
  // Only the letters of the first name go in the email, so nobody can use the form to send links to strangers.
  const first = name.split(' ')[0].replace(/[^\p{L}\p{M}'’-]/gu, '').slice(0, 30);
  const hello = first ? 'Hello ' + first + ',' : 'Hello,';
  const next = {
    Buy: 'We’ll email you as soon as the doors open, so you can be among the first to shop.',
    Sell: 'We’ll email you as soon as the doors open, with how to set up your store and start selling.',
    Both: 'We’ll email you as soon as the doors open, so you can be among the first to shop and set up your own store.',
  }[role];
  const paragraphs = [
    'Thank you for joining the waitlist and for supporting us this early. It means a lot to us, and we’re so glad to welcome you to ' + SHOP + '.',
    'We’re building one place to find grains, spices, oils and snacks from independent food businesses in Nigeria.',
    next,
    'Have a question, or a food you’d love to see on our shelves? Just reply to this email.',
  ];
  const signOff = 'With thanks,';
  const notYou = 'You’re getting this because this address was added to our waitlist. If that wasn’t you, reply and we’ll remove it.';

  MailApp.sendEmail({
    to: email,
    subject: 'Welcome to ' + SHOP,
    name: SHOP,
    replyTo: REPLY_TO,
    body: [hello].concat(paragraphs, signOff + '\n' + SHOP, 'Instagram: ' + INSTAGRAM, notYou).join('\n\n'),
    htmlBody:
      '<div style="margin:0;padding:24px 12px;background:#faf6ec">' +
      '<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;border-collapse:separate;border-radius:18px;overflow:hidden;background:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#18211d">' +
      '<tr><td style="padding:34px 32px;background:#173d2d;color:#faf6ec;font-family:Georgia,serif">' +
      '<div style="font-size:16px">' + SHOP + '</div>' +
      '<div style="margin-top:10px;font-size:32px;line-height:1.15">You’re on the list.</div></td></tr>' +
      '<tr><td style="padding:30px 32px 10px">' +
      [hello].concat(paragraphs).map(text => '<p style="margin:0 0 18px">' + text + '</p>').join('') +
      '<p style="margin:0 0 24px">' + signOff + '<br><strong>' + SHOP + '</strong></p>' +
      '<p style="margin:0 0 24px"><a href="' + INSTAGRAM + '" style="display:inline-block;padding:13px 24px;border-radius:99px;background:#bd4b14;color:#ffffff;font-weight:bold;text-decoration:none">Follow us on Instagram</a></p>' +
      '</td></tr>' +
      '<tr><td style="padding:18px 32px 26px;border-top:1px solid #e4dccb;font-size:13px;line-height:1.5;color:#4d5a53">' + notYou + '</td></tr>' +
      '</table></div>',
  });
}

// Returns the number in international form, or '' if it isn't a valid phone number.
function phoneNumber(value) {
  const number = value.replace(/[\s().-]/g, '').replace(/^00/, '+');
  if (/(\d)\1{7}/.test(number)) return '';
  const nigerian = number.match(/^(?:\+?234)?0?([789][01]\d{8})$/);
  if (nigerian) return '+234' + nigerian[1];
  return /^\+(?!234)[1-9]\d{7,14}$/.test(number) ? number : '';
}

// Asks Google's public DNS whether the part after the @ can receive email. Only that part is sent.
function acceptsMail(domain) {
  try {
    const mail = lookUp(domain, 'MX');
    if (mail.Status === 3) return false; // The domain doesn't exist.
    if (mail.Status !== 0) return true;
    const servers = (mail.Answer || []).filter(answer => answer.type === 15);
    if (servers.length) return servers.some(answer => !/^\d+ \.$/.test(answer.data));
    const site = lookUp(domain, 'A'); // Without a mail server, email goes to the domain's own address.
    return site.Status !== 0 || (site.Answer || []).some(answer => answer.type === 1);
  } catch (error) {
    console.error(error);
    return true; // Don't turn people away because the lookup itself failed.
  }
}

function lookUp(domain, type) {
  return JSON.parse(UrlFetchApp.fetch('https://dns.google/resolve?name=' + encodeURIComponent(domain) + '&type=' + type).getContentText());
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
