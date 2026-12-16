/**
 * Echolane waitlist → Google Sheets
 * ---------------------------------------------------------------
 * Paste this whole file into Extensions → Apps Script of your sheet,
 * run `setup` once, then Deploy → New deployment → Web app.
 * Full steps: README.md → "Connect Google Sheets".
 */

// ---------- settings ----------
var SETTINGS = {
  SEND_CONFIRMATION: true,          // email each new registrant a confirmation
  NOTIFY_EMAIL: "",                 // your team's address to get an alert per sign-up ("" = off)
  FROM_NAME: "Echolane",
  REPLY_TO: "hello@echolane.app",
  MIN_FILL_MS: 2500                 // faster than this = almost certainly a bot
};

var SHEETS = {
  creator: {
    name: "Creators",
    columns: [
      ["submittedAt", "Submitted at"], ["updatedAt", "Updated at"],
      ["fullName", "Full name"], ["email", "Email"], ["country", "Country"],
      ["category", "Creator category"], ["platform", "Primary platform"], ["profileUrl", "Profile URL"],
      ["audienceSize", "Audience size"], ["otherPlatforms", "Additional platforms"],
      ["marketingConsent", "Marketing consent"],
      ["page", "Page"], ["referrer", "Referrer"], ["utm", "UTM"], ["language", "Language"]
    ],
    required: ["fullName", "email", "country", "category", "platform", "profileUrl"]
  },
  brand: {
    name: "Brands",
    columns: [
      ["submittedAt", "Submitted at"], ["updatedAt", "Updated at"],
      ["fullName", "Full name"], ["email", "Work email"], ["company", "Company / brand"],
      ["country", "Country"], ["industry", "Industry"], ["role", "Role"], ["website", "Website"],
      ["interests", "Campaign interests"], ["currency", "Budget currency"], ["budget", "Estimated budget"],
      ["timeline", "Campaign timeline"], ["marketingConsent", "Marketing consent"],
      ["page", "Page"], ["referrer", "Referrer"], ["utm", "UTM"], ["language", "Language"]
    ],
    required: ["fullName", "email", "company", "country", "industry", "role"]
  }
};

// ---------- web app ----------
function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // spam guards: pretend success so bots learn nothing
    if (d.nickname || (Number(d.elapsedMs) > 0 && Number(d.elapsedMs) < SETTINGS.MIN_FILL_MS)) return json_({ ok: true });

    var kind = d.audience === "brand" ? "brand" : d.audience === "creator" ? "creator" : null;
    if (!kind) return json_({ ok: false, error: "Unknown audience" });
    var cfg = SHEETS[kind];

    if (kind === "brand") d.email = d.workEmail || d.email;
    d.email = String(d.email || "").trim().toLowerCase();
    var missing = cfg.required.filter(function (k) { return !String(d[k] || "").trim(); });
    if (missing.length) return json_({ ok: false, error: "Missing: " + missing.join(", ") });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return json_({ ok: false, error: "Invalid email" });

    d.otherPlatforms = [].concat(d.otherPlatforms || []).join(", ");
    d.interests = [].concat(d.interests || []).join(", ");
    d.marketingConsent = d.marketingConsent === true ? "Yes" : "No";
    d.utm = d.utm && typeof d.utm === "object" ? Object.keys(d.utm).map(function (k) { return k + "=" + d.utm[k]; }).join("&") : "";
    if (d.currency === "UNSURE") d.currency = "Not sure";

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    var duplicate = false;
    try {
      var sh = sheet_(cfg);
      var now = new Date();
      var emailCol = indexOf_(cfg, "email") + 1;
      var last = sh.getLastRow();
      var rowNum = 0;
      if (last > 1) {
        var emails = sh.getRange(2, emailCol, last - 1, 1).getValues();
        for (var i = 0; i < emails.length; i++) if (String(emails[i][0]).toLowerCase() === d.email) { rowNum = i + 2; break; }
      }
      if (rowNum) {
        // same person again: keep their original spot, refresh their details
        duplicate = true;
        d.submittedAt = sh.getRange(rowNum, 1).getValue();
        d.updatedAt = now;
        sh.getRange(rowNum, 1, 1, cfg.columns.length).setValues([row_(cfg, d)]);
      } else {
        d.submittedAt = now; d.updatedAt = "";
        sh.appendRow(row_(cfg, d));
      }
    } finally {
      lock.releaseLock();
    }

    if (!duplicate) {
      try { if (SETTINGS.SEND_CONFIRMATION) confirm_(kind, d); } catch (err) { console.warn("confirmation failed", err); }
      try { if (SETTINGS.NOTIFY_EMAIL) notify_(kind, d); } catch (err) { console.warn("notify failed", err); }
    }
    return json_({ ok: true, duplicate: duplicate });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "Server error" });
  }
}

// open the /exec URL in a browser to check the deployment is live
function doGet() {
  return json_({ ok: true, service: "echolane-waitlist" });
}

// run once from the editor: creates both tabs and asks for permissions
function setup() {
  sheet_(SHEETS.creator);
  sheet_(SHEETS.brand);
  MailApp.getRemainingDailyQuota();
}

// ---------- helpers ----------
function sheet_(cfg) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(cfg.name);
  if (!sh) {
    sh = ss.insertSheet(cfg.name);
    var headers = cfg.columns.map(function (c) { return c[1]; });
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight("bold").setBackground("#0A0E27").setFontColor("#FFFFFF");
    sh.setFrozenRows(1);
    sh.getRange("A:B").setNumberFormat("yyyy-mm-dd hh:mm");
    sh.setColumnWidths(1, headers.length, 170);
  }
  return sh;
}

function indexOf_(cfg, key) {
  for (var i = 0; i < cfg.columns.length; i++) if (cfg.columns[i][0] === key) return i;
  return -1;
}

function row_(cfg, d) {
  return cfg.columns.map(function (c) {
    var v = d[c[0]];
    if (v instanceof Date) return v;
    v = v == null ? "" : String(v).slice(0, 500);
    return /^[=+\-@]/.test(v) ? "'" + v : v; // never let input run as a formula
  });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function esc_(s) {
  return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
}

function confirm_(kind, d) {
  var first = esc_(String(d.fullName).trim().split(/\s+/)[0]);
  var line = kind === "brand"
    ? "We've saved " + esc_(d.company) + "'s registration. We'll be in touch around your expected campaign timeline, and invites go out in waves."
    : "We've saved your registration. Invites go out in waves, earliest registrations first — we'll email you when your spot opens.";
  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#0A0E27">' +
    '<div style="background:#0A0E27;border-radius:16px 16px 0 0;padding:28px 32px;color:#fff;font-size:22px;font-weight:bold">echolane</div>' +
    '<div style="border:1px solid #E6E9F2;border-top:0;border-radius:0 0 16px 16px;padding:32px">' +
    '<h1 style="font-size:22px;margin:0 0 12px">You\'re on the list, ' + first + '.</h1>' +
    '<p style="font-size:15px;line-height:1.6;color:#5B6478;margin:0 0 20px">' + line + '</p>' +
    '<p style="font-size:13px;line-height:1.6;color:#8A93A6;margin:0">You\'re getting this because you joined the Echolane waitlist. ' +
    (d.marketingConsent === "Yes" ? "You also opted in to occasional platform updates — reply to this email any time to unsubscribe." : "We'll only email you about your waitlist spot.") +
    '</p></div></div>';
  MailApp.sendEmail({ to: d.email, subject: "You're on the Echolane waitlist", htmlBody: html, name: SETTINGS.FROM_NAME, replyTo: SETTINGS.REPLY_TO });
}

function notify_(kind, d) {
  var who = kind === "brand" ? d.company + " (" + d.fullName + ")" : d.fullName + " · " + d.category;
  MailApp.sendEmail({
    to: SETTINGS.NOTIFY_EMAIL,
    subject: "New " + kind + " on the waitlist: " + who,
    body: SHEETS[kind].columns.map(function (c) { return c[1] + ": " + (d[c[0]] || ""); }).join("\n"),
    name: "Echolane waitlist"
  });
}
