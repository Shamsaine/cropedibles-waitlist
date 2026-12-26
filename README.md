# The Edible Shop waitlist

A one-page waitlist for The Edible Shop. It is plain HTML, CSS and JavaScript, so there is nothing to install or build. Sign-ups are saved to a Google Sheet.

## Look at it locally

Run `python3 -m http.server 8080` in this folder and open http://localhost:8080.

## Connect the Google Sheet

1. Create a Google Sheet, then open **Extensions > Apps Script**.
2. Replace what is there with the contents of `scripts/google-sheets.gs` and save.
3. Choose **Deploy > New deployment > Web app**. Set **Execute as** to yourself and **Who has access** to **Anyone**, then authorize it.
4. Copy the web app URL, which ends in `/exec`, into `endpoint` in `config.js`.
5. Submit the form once and check the new **Waitlist** tab in the Sheet.

Until `endpoint` is set, the form tells visitors that sign-ups aren't open yet. It only confirms a sign-up once Google has saved it. The page shows a confirmation, but does not send an email. Signing up twice with the same email keeps the first row.

If you change the script later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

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
