/**
 * Bengali Number and Currency Formatting Utilities
 * Senior-grade, robust numeral and words conversion engine for West Bengal & South Asian Indian accounting systems.
 */

// Bengali numeral digits ০-৯ mapping
const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

// Bengali counting words from 0 to 99
const ONES = [
  '', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
  'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'কুড়ি',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আঠাশ', 'উনত্রিশ', 'ত্রিশ',
  'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'উনচল্লিশ', 'চল্লিশ',
  'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'উনপঞ্চাশ', 'পঞ্চাশ',
  'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'উনষাট', 'ষাট',
  'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'উনসত্তর', 'সত্তর',
  'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'উনাশি', 'আশি',
  'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাসি', 'অষ্টআশি', 'ঊননব্বই', 'নব্বই',
  'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই'
];

/**
 * Converts English numeric digits (0-9) to Bengali digits (০-৯)
 * @param {number|string} num
 * @returns {string}
 */
export const toBengaliDigits = (num) => {
  if (num === null || num === undefined) return '';
  return String(num).replace(/[0-9]/g, (d) => BENGALI_DIGITS[Number(d)]);
};

/**
 * Formats a number with Indian thousand/lakh separators in Bengali script
 * e.g. 145000.00 -> "১,৪৫,০০০.০০"
 * @param {number|string} num
 * @param {number} decimals
 * @returns {string}
 */
export const formatBengaliNumber = (num, decimals = 2) => {
  if (num === null || num === undefined || isNaN(Number(num))) return '০';
  const n = Number(num);
  const isNegative = n < 0;
  const abs = Math.abs(n);
  const parts = abs.toFixed(decimals).split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const formatted = decimals > 0
    ? `${toBengaliDigits(intPart)}.${toBengaliDigits(parts[1])}`
    : toBengaliDigits(intPart);
  return isNegative ? `-${formatted}` : formatted;
};

/**
 * Converts numeric amount to clean, professional Bengali short notation
 * e.g. 145000 -> "১.৪৫ লাখ টাকা", 20000 -> "২০ হাজার টাকা"
 * @param {number|string} num
 * @returns {string}
 */
export const toBengaliWordsAmount = (num) => {
  if (num === null || num === undefined || isNaN(Number(num))) return '০ টাকা';
  const val = Number(num);
  const sign = val < 0 ? 'মাইনাস ' : '';
  const abs = Math.abs(val);

  if (abs === 0) return '০ টাকা';

  if (abs >= 10000000) {
    const cr = (abs / 10000000).toFixed(2).replace(/\.00$/, '');
    return `${sign}${toBengaliDigits(cr)} কোটি টাকা`;
  }
  if (abs >= 100000) {
    const lakh = (abs / 100000).toFixed(2).replace(/\.00$/, '');
    return `${sign}${toBengaliDigits(lakh)} লাখ টাকা`;
  }
  if (abs >= 1000) {
    const k = (abs / 1000).toFixed(2).replace(/\.00$/, '');
    return `${sign}${toBengaliDigits(k)} হাজার টাকা`;
  }
  return `${sign}${toBengaliDigits(abs.toFixed(2).replace(/\.00$/, ''))} টাকা`;
};

/**
 * Full in-words Bengali currency generator (কথায় রূপান্তর)
 * e.g. 145000.50 -> "এক লক্ষ পঁয়তাল্লিশ হাজার টাকা পঞ্চাশ পয়সা"
 * @param {number|string} amount
 * @returns {string}
 */
export const numberToBengaliWords = (amount) => {
  if (amount === null || amount === undefined || isNaN(Number(amount))) return 'শূন্য টাকা';
  const num = Number(amount);
  const sign = num < 0 ? 'মাইনাস ' : '';
  const abs = Math.abs(num);
  let integerPart = Math.floor(abs);
  const decimalPart = Math.round((abs - integerPart) * 100);

  if (integerPart === 0 && decimalPart === 0) return 'শূন্য টাকা';

  let str = '';
  if (integerPart >= 10000000) {
    const cr = Math.floor(integerPart / 10000000);
    str += `${ONES[cr] || cr} কোটি `;
    integerPart %= 10000000;
  }
  if (integerPart >= 100000) {
    const lk = Math.floor(integerPart / 100000);
    str += `${ONES[lk] || lk} লক্ষ `;
    integerPart %= 100000;
  }
  if (integerPart >= 1000) {
    const th = Math.floor(integerPart / 1000);
    str += `${ONES[th] || th} হাজার `;
    integerPart %= 1000;
  }
  if (integerPart >= 100) {
    const h = Math.floor(integerPart / 100);
    str += `${ONES[h] || h} শত `;
    integerPart %= 100;
  }
  if (integerPart > 0) {
    str += `${ONES[integerPart] || integerPart} `;
  }

  let result = `${sign}${str.trim()} টাকা`;
  if (decimalPart > 0) {
    result += ` ${ONES[decimalPart] || decimalPart} পয়সা`;
  }
  return result;
};

/**
 * Comprehensive dual-currency and number object for dashboard widgets
 * @param {number|string} amount
 * @returns {object}
 */
export const formatDashboardMetric = (amount) => {
  const num = Number(amount || 0);
  return {
    raw: num,
    englishStandard: `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    bengaliStandard: `₹${formatBengaliNumber(num, 2)}`,
    bengaliShort: toBengaliWordsAmount(num),
    bengaliFullWords: numberToBengaliWords(num)
  };
};
