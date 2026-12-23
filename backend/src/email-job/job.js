import { buildEmail } from './emails.js';

export const CLEAN_UP = '30 19 * * *'; // 03:30 in Kuala Lumpur, the same as in wrangler.toml

// Cloudflare's free plan allows 50 requests per run. Each email takes two (send
// it, mark it as sent), so 20 emails and the two calls before them fit.
export const EMAILS_PER_RUN = 20;

// US16: writes the reminders that are due, then sends the notices not emailed yet.
// `db` has the functions of database/migrations/009; `send` delivers one email.
export async function runEmailJob({ db, send, appUrl, logError = console.error }) {
  // A fault in the reminders must not hold back the other emails, or the reverse.
  const problems = [];
  await db.addReminders().catch((err) => problems.push(`reminders: ${err.message}`));
  let sent = 0;
  for (const item of await db.claimEmails(EMAILS_PER_RUN)) {
    try {
      await send(buildEmail(item, appUrl));
      // Marked one by one: if the run stops here, at most one is sent twice.
      await db.emailSent(item.id);
      sent += 1;
    } catch (err) {
      problems.push(`notice ${item.id}: ${err.message}`); // the id only: no names or addresses in the log
    }
  }
  problems.forEach((p) => logError(`Email job: ${p}`));
  return { sent, failed: problems.length };
}
