// Offline English (phonetic) to Gujarati suggestions. No internet needed.
type Choices = string[];

const CONSONANTS: Record<string, Choices> = {
  ksh: ["ક્ષ"], chh: ["છ"], gn: ["ગ્ન", "જ્ઞ"],
  kh: ["ખ"], gh: ["ઘ"], ch: ["છ", "ચ"], jh: ["ઝ"], th: ["થ", "ઠ"], dh: ["ધ", "ઢ"],
  ph: ["ફ"], bh: ["ભ"], sh: ["શ", "ષ"],
  k: ["ક"], g: ["ગ"], c: ["ક"], j: ["જ"], z: ["ઝ"], t: ["ત", "ટ"], d: ["દ", "ડ"],
  n: ["ન", "ણ"], p: ["પ"], f: ["ફ"], b: ["બ"], m: ["મ"], y: ["ય"], r: ["ર"],
  l: ["લ", "ળ"], v: ["વ"], w: ["વ"], s: ["સ"], h: ["હ"], q: ["ક"], x: ["ક્સ"],
};

// [letter used alone, sign used after a consonant]
const VOWELS: Record<string, [Choices, Choices]> = {
  aa: [["આ"], ["ા"]], ee: [["ઈ"], ["ી"]], oo: [["ઊ"], ["ૂ"]],
  ai: [["ઐ"], ["ૈ"]], au: [["ઔ"], ["ૌ"]],
  a: [["અ", "આ"], ["", "ા"]], i: [["ઇ", "ઈ"], ["િ", "ી"]], u: [["ઉ", "ઊ"], ["ુ", "ૂ"]],
  e: [["એ"], ["ે"]], o: [["ઓ"], ["ો"]],
};

// Correct spellings for words the rules get wrong. Add your own business words here.
const COMMON_WORDS: Record<string, string> = {
  mara: "મારા", gujarati: "ગુજરાતી", gujarat: "ગુજરાત", lagna: "લગ્ન", jaman: "જમણ", mandap: "મંડપ",
  rotli: "રોટલી", paneer: "પનીર", shaak: "શાક", puri: "પૂરી", dal: "દાળ",
  bhat: "ભાત", mithai: "મીઠાઈ", farsan: "ફરસાણ", mehman: "મહેમાન", sanje: "સાંજે",
  namaste: "નમસ્તે", toran: "તોરણ", rajkot: "રાજકોટ", vadodara: "વડોદરા",
  ahmedabad: "અમદાવાદ", surat: "સુરત", bhavnagar: "ભાવનગર", jamnagar: "જામનગર",
  khichdi: "ખિચડી", khaman: "ખમણ", dhokla: "ઢોકળા", thepla: "થેપલા",
  undhiyu: "ઊંધિયું", shrikhand: "શ્રીખંડ", basundi: "બાસુંદી", jalebi: "જલેબી",
  gulab: "ગુલાબ", jamun: "જાંબુ", chutney: "ચટણી", samosa: "સમોસા",
  kachori: "કચોરી", shree: "શ્રી", ganesh: "ગણેશ",
};

const KEYS = [...Object.keys(CONSONANTS), ...Object.keys(VOWELS)].sort((a, b) => b.length - a.length);

function convertWord(word: string, limit: number): Choices {
  const lower = word.toLowerCase();
  const parts: string[] = [];
  for (let i = 0; i < lower.length; ) {
    const key = KEYS.find((k) => lower.startsWith(k, i));
    if (!key) return [word];
    parts.push(key);
    i += key.length;
  }

  // Lower cost = more likely spelling
  let results = [{ text: "", cost: 0 }];
  parts.forEach((part, i) => {
    const isLast = i === parts.length - 1;
    const afterConsonant = i > 0 && parts[i - 1] in CONSONANTS;
    let choices: Choices;

    if (part in VOWELS) {
      choices = VOWELS[part][afterConsonant ? 1 : 0];
      // A final "a" usually sounds long: "mara" -> મારા
      if (part === "a" && afterConsonant && isLast) choices = ["ા", ""];
      if (part === "i" && afterConsonant && isLast) choices = ["ી", "િ"];
    } else {
      // ણ and ળ never start a word
      choices = i === 0 && (part === "n" || part === "l") ? CONSONANTS[part].slice(0, 1) : CONSONANTS[part];
      const beforeConsonant = !isLast && parts[i + 1] in CONSONANTS;
      if (beforeConsonant) {
        const joined = choices.map((c) => c + "્");
        choices = part === "n" || part === "m" ? ["ં", ...joined] : joined;
      }
    }

    results = results
      .flatMap((r) => choices.map((c, rank) => ({ text: r.text + c, cost: r.cost + rank })))
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 20);
  });

  const common = COMMON_WORDS[lower];
  const texts = results.map((r) => r.text);
  return [...new Set(common ? [common, ...texts] : texts)].slice(0, limit);
}

export function suggestGujarati(text: string, limit = 5): Choices {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const options = words.map((w) => convertWord(w, limit));

  // First suggestion uses the best spelling of every word; others change one word
  const best = options.map((o) => o[0]);
  const phrases = [best.join(" ")];
  for (let rank = 1; rank < limit; rank++) {
    options.forEach((o, i) => {
      if (o[rank]) phrases.push(best.map((w, j) => (j === i ? o[rank] : w)).join(" "));
    });
  }
  return [...new Set(phrases)].slice(0, limit);
}
