/**
 * Formats bill date & accurate IST local time.
 * If primaryDate was saved as midnight UTC (e.g. from a YYYY-MM-DD input, which shows as 05:30 am IST),
 * falls back to createdAt so the receipt displays the real creation time.
 */
export const formatBillDateTime = (primaryDate, createdAt, { numericMonth = false } = {}) => {
  const dateObj = new Date(primaryDate || createdAt || Date.now());
  const isMidnightUtc =
    dateObj.getUTCHours() === 0 &&
    dateObj.getUTCMinutes() === 0 &&
    dateObj.getUTCSeconds() === 0 &&
    dateObj.getUTCMilliseconds() === 0;

  const timeSource = isMidnightUtc && createdAt ? new Date(createdAt) : dateObj;

  const formattedDate = dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: numericMonth ? '2-digit' : 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata'
  });

  const formattedTime = timeSource.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata'
  });

  return { formattedDate, formattedTime };
};
