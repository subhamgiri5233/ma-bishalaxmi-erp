/**
 * Converts Indian Rupee amounts into clean English words (Indian numbering system: Lakhs, Crores)
 * e.g. 54200 -> "Fifty Four Thousand Two Hundred Rupees Only"
 */
export const numberToEnglishWords = (amount) => {
  const num = Math.round(Number(amount) || 0);
  if (num === 0) return 'Zero Rupees Only';

  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numToWords = (n) => {
    let str = '';
    if (n > 19) {
      str += b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
    } else {
      str += a[n];
    }
    return str;
  };

  let str = '';
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const hundred = Math.floor((num % 1000) / 100);
  const rest = num % 100;

  if (crore > 0) {
    str += numToWords(crore) + ' Crore ';
  }
  if (lakh > 0) {
    str += numToWords(lakh) + ' Lakh ';
  }
  if (thousand > 0) {
    str += numToWords(thousand) + ' Thousand ';
  }
  if (hundred > 0) {
    str += numToWords(hundred) + ' Hundred ';
  }
  if (rest > 0) {
    str += (str !== '' ? 'and ' : '') + numToWords(rest) + ' ';
  }

  return `Rupees ${str.trim()} Only`;
};

/**
 * Returns English words without the leading "Rupees" word, perfect for labels like "Rupees in words: ..."
 */
export const numberToWordsClean = (amount) => {
  const words = numberToEnglishWords(amount);
  return words.replace(/^Rupees\s+/i, '');
};
