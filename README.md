# The Edible Shop waitlist

A one-page waitlist for The Edible Shop. It is plain HTML, CSS and JavaScript, so there is nothing to install or build. Sign-ups are saved to a Google Sheet.

## Look at it locally

Run `python3 -m http.server 8080` in this folder and open http://localhost:8080.

## Connect the Google Sheet

1. Open your Google Sheet, then open **Extensions > Apps Script**.
2. Replace what is there with the contents of `scripts/google-sheets.gs` and save.
3. Choose **sendTestEmail** in the toolbar, press **Run** and allow the permissions. The welcome email arrives in your own inbox.
4. Choose **Deploy > New deployment > Web app**. Set **Execute as** to yourself and **Who has access** to **Anyone**.
5. Copy the web app URL, which ends in `/exec`, into `endpoint` in `config.js`.
6. Submit the form once. Check the **theedibleshop_waitlist** tab in the Sheet and the inbox you signed up with.

The script uses a tab called `theedibleshop_waitlist` and creates it if it isn't there. If you made the tab yourself, leave it empty so the script can add its own headings.

Until `endpoint` is set, the form tells visitors that sign-ups aren't open yet. It only confirms a sign-up once Google has saved it. The page and the script both check the details:

- **Email:** must be a complete address, and the script checks that the part after the @ can receive email. The page also catches common slips such as gmial.com. No check can prove that the inbox itself belongs to the person.
- **Phone:** optional. Nigerian mobile numbers work with 0 or +234 in front. Other countries need + and the country code. All numbers are saved in international form, like +2348031234567.

Signing up twice with the same email keeps the first row and sends no second email.

If you change the script later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same. If the change needs new permissions, run **sendTestEmail** first and allow them.

### Welcome email

Emails come from the Google account that deployed the script, shown as The Edible Shop. Replies go to the address in `REPLY_TO`. The wording is in `sendWelcome`.

Google limits a personal Gmail account to [100 email recipients a day](https://developers.google.com/apps-script/guides/services/quotas). Sign-ups over the limit are still saved, marked **Not sent** in the last column. Run **sendMissedEmails** from the Apps Script editor the next day to email them.

## Put it online

Use any static host. Set the publish folder to the root of this repository and leave the build command empty.

Once you know the address, add a link-preview picture for WhatsApp and social media to the `<head>` of `index.html`, using the full address:

    <meta property="og:image" content="https://YOUR-ADDRESS/images/share.jpg">

## Files

- `index.html`: the words on the page
- `styles.css`: colours and layout
- `script.js`: the form
- `config.js`: the Google Sheet connection
- `scripts/google-sheets.gs`: runs inside Google, not on the website
