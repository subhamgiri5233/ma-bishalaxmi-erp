/**
 * Parse a transaction date input (e.g. "YYYY-MM-DD" from an HTML <input type="date">).
 * Date-only strings default to 00:00:00Z in JS (which displays as 05:30 am in IST).
 * Attach the current IST wall-clock time instead so receipts reflect the true local time.
 */
const parseTransactionDate = (dateInput) => {
  if (!dateInput) return new Date();
  if (dateInput instanceof Date) return dateInput;

  const str = String(dateInput).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const now = new Date();
    const istTimeStr = now.toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    return new Date(`${str}T${istTimeStr}+05:30`);
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

module.exports = { parseTransactionDate };
