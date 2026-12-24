const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const BANGLA_TO_EN_DIGIT: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function hasBanglaChars(text?: string | null): boolean {
  return Boolean(text && /[\u0980-\u09FF]/.test(text));
}

export function hasLatinChars(text?: string | null): boolean {
  return Boolean(text && /[A-Za-z]/.test(text));
}

/** Convert ASCII digits (0-9) strictly to Bengali digits (০-৯) for pure Bengali certificates. */
export function toPureBanglaDigits(value?: string | number | null): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[0-9]/g, (d) => BANGLA_DIGITS[Number(d)] || d);
}

/** Convert Bengali digits (০-৯) strictly to ASCII digits (0-9) for pure English certificates. */
export function toPureEnglishDigits(value?: string | number | null): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[০-৯]/g, (d) => BANGLA_TO_EN_DIGIT[d] || d);
}

// Common Bangladeshi school, district, upazila, and personal name dictionary (lowercase keys)
const EN_TO_BN_WORDS: Record<string, string> = {
  // School & Institution words
  school: 'স্কুল',
  college: 'কলেজ',
  high: 'হাই',
  primary: 'প্রাথমিক',
  secondary: 'মাধ্যমিক',
  government: 'সরকারি',
  govt: 'সরকারি',
  model: 'মডেল',
  ideal: 'আইডিয়াল',
  international: 'ইন্টারন্যাশনাল',
  academy: 'একাডেমি',
  institute: 'ইনস্টিটিউট',
  institution: 'প্রতিষ্ঠান',
  kindergarten: 'কিন্ডারগার্টেন',
  madrasha: 'মাদ্রাসা',
  madrasa: 'মাদ্রাসা',
  madrasah: 'মাদ্রাসা',
  public: 'পাবলিক',
  girls: 'গার্লস',
  boys: 'বয়েজ',
  modern: 'মডার্ন',
  pilot: 'পাইলট',
  bidyaloy: 'বিদ্যালয়',
  vidyalaya: 'বিদ্যালয়',
  and: 'অ্যান্ড',
  of: 'অব',
  the: 'দ্য',
  bangladesh: 'বাংলাদেশ',
  road: 'রোড',
  rd: 'রোড',
  house: 'হাউস',
  sector: 'সেক্টর',
  block: 'ব্লক',
  para: 'পাড়া',
  bazar: 'বাজার',
  bazaar: 'বাজার',
  hat: 'হাট',
  gonj: 'গঞ্জ',
  ganj: 'গঞ্জ',
  nagar: 'নগর',
  pur: 'পুর',
  gram: 'গ্রাম',
  village: 'গ্রাম',
  post: 'ডাকঘর',
  po: 'ডাকঘর',
  upazila: 'উপজেলা',
  thana: 'থানা',
  district: 'জেলা',
  dist: 'জেলা',
  // Titles & Honorifics
  md: 'মো.',
  mohammad: 'মোহাম্মদ',
  mohammed: 'মোহাম্মদ',
  muhammad: 'মুহাম্মদ',
  mst: 'মোছা.',
  mrs: 'মিসেস',
  mr: 'জনাব',
  ms: 'মিস',
  pro: 'প্রো.',
  prof: 'অধ্যাপক',
  professor: 'অধ্যাপক',
  dr: 'ড.',
  alhaj: 'আলহাজ্ব',
  haji: 'হাজী',
  // Major Dhaka & Bangladesh places
  dhaka: 'ঢাকা',
  mirpur: 'মিরপুর',
  uttara: 'উত্তরা',
  dhanmondi: 'ধানমন্ডি',
  gulshan: 'গুলশান',
  banani: 'বনানী',
  mohammadpur: 'মোহাম্মদপুর',
  motijheel: 'মতিঝিল',
  savar: 'সাভার',
  arapara: 'আরাপাড়া',
  ashulia: 'আশুলিয়া',
  keraniganj: 'কেরানীগঞ্জ',
  dhamrai: 'ধামরাই',
  gazipur: 'গাজীপুর',
  tongi: 'টঙ্গী',
  narayanganj: 'নারায়ণগঞ্জ',
  chattogram: 'চট্টগ্রাম',
  chittagong: 'চট্টগ্রাম',
  sylhet: 'সিলেট',
  rajshahi: 'রাজশাহী',
  khulna: 'খুলনা',
  barishal: 'বরিশাল',
  barisal: 'বরিশাল',
  rangpur: 'রংপুর',
  mymensingh: 'ময়মনসিংহ',
  cumilla: 'কুমিল্লা',
  comilla: 'কুমিল্লা',
  bogura: 'বগুড়া',
  bogra: 'বগুড়া',
  jashore: 'যশোর',
  jessore: 'যশোর',
  cox: 'কক্স',
  coxs: 'কক্স',
  noakhali: 'নোয়াখালী',
  feni: 'ফেনী',
  brahmanbaria: 'ব্রাহ্মণবাড়িয়া',
  tangail: 'টাঙ্গাইল',
  narsingdi: 'নরসিংদী',
  manikganj: 'মানিকগঞ্জ',
  munshiganj: 'মুন্সীগঞ্জ',
  faridpur: 'ফরিদপুর',
  pabna: 'পাবনা',
  sirajganj: 'সিরাজগঞ্জ',
  dinajpur: 'দিনাজপুর',
  kushtia: 'কুষ্টিয়া',
  satkhira: 'সাতক্ষীরা',
  bagerhat: 'বাগেরহাট',
  patuakhali: 'পটুয়াখালী',
  bhola: 'ভোলা',
  lakshmipur: 'লক্ষ্মীপুর',
  chandpur: 'চাঁদপুর',
  netrokona: 'নেত্রকোণা',
  kishoreganj: 'কিশোরগঞ্জ',
  jamalpur: 'জামালপুর',
  sherpur: 'শেরপুর',
  habiganj: 'হবিগঞ্জ',
  moulvibazar: 'মৌলভীবাজার',
  sunamganj: 'সুনামগঞ্জ',
  // Very common Bangladeshi first & last names
  habibur: 'হাবিবুর',
  rahman: 'রহমান',
  rafiqul: 'রফিকুল',
  islam: 'ইসলাম',
  josna: 'জোসনা',
  jotsna: 'জ্যোৎস্না',
  hiya: 'হিয়া',
  akhter: 'আক্তার',
  akter: 'আক্তার',
  aktar: 'আক্তার',
  khatun: 'খাতুন',
  begum: 'বেগম',
  ahmed: 'আহমেদ',
  ahmad: 'আহমদ',
  hossain: 'হোসেন',
  husain: 'হুসেন',
  hasan: 'হাসান',
  hassan: 'হাসান',
  ali: 'আলী',
  karim: 'করিম',
  rahim: 'রহিম',
  kamal: 'কামাল',
  jamal: 'জামাল',
  kabir: 'কবির',
  kalam: 'কালাম',
  salam: 'সালাম',
  salma: 'সালমা',
  fatema: 'ফাতেমা',
  fatima: 'ফাতিমা',
  ayesha: 'আয়েশা',
  aisha: 'আইশা',
  nasrin: 'নাসরিন',
  shirin: 'শিরিন',
  farzana: 'ফারজানা',
  sultana: 'সুলতানা',
  parvin: 'পারভীন',
  parveen: 'পারভীন',
  yasmin: 'ইয়াসমিন',
  jahan: 'জাহান',
  jannat: 'জান্নাত',
  jannatul: 'জান্নাতুল',
  sumaiya: 'সুমাইয়া',
  sadia: 'সাদিয়া',
  nadia: 'নাদিয়া',
  tanvir: 'তানভীর',
  tanveer: 'তানভীর',
  shafiq: 'শফিক',
  shafiqul: 'শফিকুল',
  shahin: 'শাহীন',
  shahinur: 'শাহিনুর',
  shakib: 'সাকিব',
  sakib: 'সাকিব',
  rakib: 'রাকিব',
  mahid: 'মাহিদ',
  nahid: 'নাহিদ',
  fahim: 'ফাহিম',
  arif: 'আরিফ',
  ariful: 'আরিফুল',
  ashik: 'আশিক',
  tariq: 'তারিক',
  tarek: 'তারেক',
  imran: 'ইমরান',
  aminul: 'আমিনুল',
  nazrul: 'নজরুল',
  nurul: 'নুরুল',
  abdul: 'আব্দুল',
  abdullah: 'আব্দুল্লাহ',
  alam: 'আলম',
  alamgir: 'আলমগীর',
  anwar: 'আনোয়ার',
  chowdhury: 'চৌধুরী',
  miah: 'মিয়া',
  mia: 'মিয়া',
  sheikh: 'শেখ',
  khan: 'খান',
  sarkar: 'সরকার',
  mondal: 'মণ্ডল',
  molla: 'মোল্লা',
  huda: 'হুদা',
  haque: 'হক',
  hoque: 'হক',
  uddin: 'উদ্দিন',
  miazi: 'মিয়াজী',
  bhuiyan: 'ভূঁইয়া',
  talukder: 'তালুকদার',
  majumdar: 'মজুমদার',
  mazumdar: 'মজুমদার',
  siddique: 'সিদ্দিক',
  siddiqui: 'সিদ্দিকী',
  kazi: 'কাজী',
  syed: 'সৈয়দ',
  faruk: 'ফারুক',
  faruque: 'ফারুক',
  rasel: 'রাসেল',
  sohel: 'সোহেল',
  sumon: 'সুমন',
  mamun: 'মামুন',
  masud: 'মাসুদ',
  monir: 'মনির',
  milon: 'মিলন',
  rubel: 'রুবেল',
  robin: 'রবিন',
  shohag: 'সোহাগ',
  saiful: 'সাইফুল',
  zahid: 'জাহিদ',
  jahid: 'জাহিদ',
  mehedi: 'মেহেদী',
  rifat: 'রিফাত',
  siyam: 'সিয়াম',
  siam: 'সিয়াম',
  // Exam & Academic words
  annual: 'বার্ষিক',
  exam: 'পরীক্ষা',
  examination: 'পরীক্ষা',
  final: 'চূড়ান্ত',
  half: 'অর্ধ',
  yearly: 'বার্ষিক',
  semester: 'সেমিস্টার',
  modeltest: 'মডেল টেস্ট',
  test: 'টেস্ট',
  class: 'শ্রেণি',
  section: 'শাখা',
  science: 'বিজ্ঞান',
  humanities: 'মানবিক',
  arts: 'মানবিক',
  commerce: 'ব্যবসায় শিক্ষা',
  business: 'ব্যবসায়',
  studies: 'শিক্ষা',
  general: 'সাধারণ',
  day: 'দিবা',
  morning: 'প্রভাতী',
  shift: 'শিফট',
};

const BN_TO_EN_WORDS: Record<string, string> = Object.entries(EN_TO_BN_WORDS).reduce(
  (acc, [en, bn]) => {
    if (!acc[bn]) {
      acc[bn] = en.charAt(0).toUpperCase() + en.slice(1);
    }
    return acc;
  },
  {} as Record<string, string>
);

// Lightweight fallback phonetic transliterator for unseen English words/names
function transliterateWordEnToBn(word: string): string {
  const lower = word.toLowerCase();
  if (EN_TO_BN_WORDS[lower]) return EN_TO_BN_WORDS[lower];
  if (/^[0-9]+$/.test(word)) return toPureBanglaDigits(word);

  // Convert multi-char consonant/vowel clusters first
  const patterns: Array<[RegExp, string]> = [
    [/sh/g, 'শ'],
    [/ch/g, 'চ'],
    [/kh/g, 'খ'],
    [/gh/g, 'ঘ'],
    [/ph/g, 'ফ'],
    [/bh/g, 'ভ'],
    [/th/g, 'থ'],
    [/dh/g, 'ধ'],
    [/jh/g, 'ঝ'],
    [/ng/g, 'ং'],
    [/ck/g, 'ক'],
    [/ee/g, 'ী'],
    [/oo/g, 'ু'],
    [/ou/g, 'ৌ'],
    [/ai/g, 'াই'],
    [/ya/g, 'য়া'],
    [/^a/g, 'আ'],
    [/^e/g, 'এ'],
    [/^i/g, 'ই'],
    [/^o/g, 'ও'],
    [/^u/g, 'উ'],
    [/a$/g, 'া'],
    [/e$/g, 'ে'],
    [/i$/g, 'ি'],
    [/o$/g, 'ো'],
    [/u$/g, 'ু'],
    [/a/g, 'া'],
    [/e/g, 'ে'],
    [/i/g, 'ি'],
    [/o/g, 'ো'],
    [/u/g, 'ু'],
    [/y/g, 'য়'],
    [/b/g, 'ব'],
    [/c/g, 'ক'],
    [/d/g, 'দ'],
    [/f/g, 'ফ'],
    [/g/g, 'গ'],
    [/h/g, 'হ'],
    [/j/g, 'জ'],
    [/k/g, 'ক'],
    [/l/g, 'ল'],
    [/m/g, 'ম'],
    [/n/g, 'ন'],
    [/p/g, 'প'],
    [/q/g, 'ক'],
    [/r/g, 'র'],
    [/s/g, 'স'],
    [/t/g, 'ত'],
    [/v/g, 'ভ'],
    [/w/g, 'ও'],
    [/x/g, 'ক্স'],
    [/z/g, 'জ'],
  ];

  let out = lower;
  for (const [re, rep] of patterns) {
    out = out.replace(re, rep);
  }
  return out;
}

const BN_CHAR_TO_EN: Record<string, string> = {
  'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'ee', 'উ': 'u', 'ঊ': 'oo', 'ঋ': 'ri',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
  'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
  'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'y', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't', 'ং': 'ng', 'ঃ': 'h', 'ঁ': 'n',
  'া': 'a', 'ি': 'i', 'ী': 'ee', 'ু': 'u', 'ূ': 'oo', 'ৃ': 'ri',
  'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', '্': '',
};

function transliterateWordBnToEn(word: string): string {
  if (BN_TO_EN_WORDS[word]) return BN_TO_EN_WORDS[word];
  const normalized = toPureEnglishDigits(word);
  if (/^[0-9]+$/.test(normalized)) return normalized;
  let out = '';
  for (const ch of normalized) {
    out += BN_CHAR_TO_EN[ch] ?? ch;
  }
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : word;
}

/**
 * Transliterate mixed or English text into pure Bengali (including Bengali digits).
 * Already-Bengali words are preserved verbatim.
 */
export function transliterateToBangla(text?: string | null): string {
  if (!text) return '';
  const converted = String(text).replace(/[A-Za-z]+|[0-9]+/g, (token) => {
    if (/^[0-9]+$/.test(token)) return toPureBanglaDigits(token);
    return transliterateWordEnToBn(token);
  });
  // Normalize awkward double dots like "মো.." -> "মো."
  return converted.replace(/\.{2,}/g, '.');
}

/**
 * Transliterate mixed or Bengali text into pure English (including ASCII digits).
 * Already-English words are preserved verbatim.
 */
export function transliterateToEnglish(text?: string | null): string {
  if (!text) return '';
  return String(text).replace(/[\u0980-\u09FF]+|[০-৯]+/g, (token) => {
    if (/^[০-৯]+$/.test(token)) return toPureEnglishDigits(token);
    return transliterateWordBnToEn(token);
  });
}

/**
 * Strictly resolve a value for pure Bangla output:
 * prefers bnValue if it actually contains Bangla script; otherwise transliterates enValue/bnValue.
 */
export function resolvePureBangla(bnValue?: string | null, enValue?: string | null): string {
  const bn = String(bnValue || '').trim();
  const en = String(enValue || '').trim();
  if (bn && hasBanglaChars(bn) && !hasLatinChars(bn)) {
    return toPureBanglaDigits(bn);
  }
  if (bn && hasBanglaChars(bn)) {
    return transliterateToBangla(bn);
  }
  if (en) {
    return transliterateToBangla(en);
  }
  return bn ? transliterateToBangla(bn) : '';
}

/**
 * Strictly resolve a value for pure English output:
 * prefers enValue if it contains no Bangla script; otherwise transliterates bnValue/enValue.
 */
export function resolvePureEnglish(enValue?: string | null, bnValue?: string | null): string {
  const en = String(enValue || '').trim();
  const bn = String(bnValue || '').trim();
  if (en && !hasBanglaChars(en)) {
    return toPureEnglishDigits(en);
  }
  if (en && hasBanglaChars(en)) {
    return transliterateToEnglish(en);
  }
  if (bn) {
    return transliterateToEnglish(bn);
  }
  return '';
}
