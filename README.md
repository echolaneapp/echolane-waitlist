# Echolane waitlist site

A static website: plain HTML, CSS and JavaScript, with Lenis smooth scrolling and GSAP scroll animations. Sign-ups go straight into a Google Sheet. There is no server to run, and it can be hosted for free anywhere.

```
waitlist-site/
├─ index.html               the waitlist page
├─ privacy.html             privacy policy (linked from the consent box)
├─ css/style.css            all styles
├─ js/config.js             ← the only file you edit (Sheet URL, contact links)
├─ js/form.js               form logic: creator/brand switch, validation, submit
├─ js/motion.js             Lenis smooth scroll + GSAP animations
├─ assets/                  fonts, logo, photos
└─ google-apps-script/Code.gs   paste into your Google Sheet (the "backend")
```

---

## 1. Connect Google Sheets (about 5 minutes)

1. Create a new Google Sheet, for example "Echolane waitlist".
2. In the sheet, open **Extensions → Apps Script**.
3. Delete what's in `Code.gs`. Paste in the whole of `google-apps-script/Code.gs` from this folder, then click **Save** (the disk icon).
4. Choose **setup** in the function dropdown at the top, then click **Run**.
   - Google asks you to authorise the script. Choose your account, then **Advanced → Go to (project name) → Allow**.
   - This step is normal for your own scripts. The script can only touch this sheet and send email as you.
   - Two tabs appear in your sheet: **Creators** and **Brands**.
5. Click **Deploy → New deployment**. Click the gear icon, choose **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.
6. Open `js/config.js` and paste the URL in:
   ```js
   sheetEndpoint: "https://script.google.com/macros/s/XXXXXXXX/exec",
   ```
7. **Test it.** Open the `/exec` URL in your browser and you should see `{"ok":true,"service":"echolane-waitlist"}`. Then submit the form on your site; a new row appears in the sheet within a second or two.
   (Already done for you: your Web app URL is set in `js/config.js`.)

### What the backend does
- New creators are saved to the **Creators** tab and new brands to **Brands**. Each tab only has the columns that apply to it.
- If someone signs up twice with the same email, they keep their original row and time, and their details are updated. The site tells them so.
- A confirmation email is sent to each new registrant from your Google account.
  - A free Gmail account can send about **100 emails a day**. Google Workspace accounts can send about 1,500.
  - To turn the emails off, set `SEND_CONFIRMATION: false` at the top of `Code.gs`.
- To get an email for every sign-up yourself, set `NOTIFY_EMAIL` in `Code.gs`.
- Spam protection:
  - A hidden "honeypot" field and a minimum fill time quietly drop most bots.
  - The required fields and the email format are checked again on the server.
  - Any value that would start a spreadsheet formula is made safe before it is saved.

### If you change Code.gs later
Click **Deploy → Manage deployments**, then the pencil icon. Set **Version** to **New version** and click **Deploy**. The URL stays the same, so you don't need to edit `config.js`.

---

## 2. Edit contact and social links
These are all in `js/config.js`. If a link is left empty, its icon is hidden, so nothing points nowhere.

## 3. Put it online
Upload the **contents** of this folder to any static host:
- **Netlify:** drag the folder onto app.netlify.com/drop.
- **Vercel:** `vercel deploy` inside this folder.
- **Cloudflare Pages** or **GitHub Pages:** upload the folder as-is.

Then point `echolane.app` (or `waitlist.echolane.app`) at it in the host's domain settings.

> Opening `index.html` by double-clicking it works for viewing. Real sign-ups need the page served over `http(s)://`, either from a host or a local server.

## 4. Before launch: checklist
- [ ] `sheetEndpoint` pasted into `js/config.js`, and a test sign-up appears in the sheet.
- [ ] WhatsApp number and social links set in `js/config.js`.
- [ ] **Privacy policy reviewed.** `privacy.html` is a plain-language draft written for this waitlist. Have it checked, ideally by someone who knows the NDPA, before you rely on it.
- [ ] **Budget ranges confirmed.** The ₦ ranges come from your spec. The $, £ and € ranges are suggested equivalents; edit them in `build/waitlist.mjs` → `BUDGET` and rebuild, or in `js/form.js` → `BUDGET`.
- [ ] **Confirmation email sender.** Emails come from the Google account that deployed the script. For an `@echolane.app` sender, deploy the script from a Google Workspace account on that domain.

## Notes
- GSAP and Lenis load from the jsDelivr CDN. If they can't load, the page still works with no animations. Visitors who set "reduce motion" on their device get no animations either.
- **Changing the design:** the page is generated from `build/waitlist.mjs`. Run `node waitlist.mjs && node site.mjs` in `build/` to rebuild this folder. `js/config.js`, `js/motion.js`, `privacy.html`, `Code.gs` and this README are hand-written and are not overwritten.
