/**
 * Converts a numeric rupee amount into Indian English words
 * (e.g., 125000 -> "Rupees One Lakh Twenty Five Thousand Only").
 */
export function numberToWords(num: number): string {
  if (num === 0) return "Zero";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  function convertChunk(n: number): string {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10] : "");
    return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " " + convertChunk(n % 100) : "");
  }

  const intPart = Math.floor(Math.abs(num));
  if (intPart === 0) return "Zero";

  const result: string[] = [];

  const crore = Math.floor(intPart / 10000000);
  if (crore > 0) result.push(convertChunk(crore) + " Crore");

  const lakh = Math.floor((intPart % 10000000) / 100000);
  if (lakh > 0) result.push(convertChunk(lakh) + " Lakh");

  const thousand = Math.floor((intPart % 100000) / 1000);
  if (thousand > 0) result.push(convertChunk(thousand) + " Thousand");

  const hundred = Math.floor((intPart % 1000) / 100);
  if (hundred > 0) result.push(convertChunk(hundred) + " Hundred");

  const remainder = intPart % 100;
  if (remainder > 0) result.push(convertChunk(remainder));

  return "Rupees " + result.join(" ") + " Only";
}
