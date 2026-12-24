import { describe, it, expect } from 'vitest';
import {
  resolvePureBangla,
  resolvePureEnglish,
  toPureBanglaDigits,
  toPureEnglishDigits,
} from '../bnEnTransliteration';

describe('bnEnTransliteration', () => {
  it('converts digits strictly between Bangla and English', () => {
    expect(toPureBanglaDigits('10/05/2012')).toBe('১০/০৫/২০১২');
    expect(toPureBanglaDigits('+8801942529984')).toBe('+৮৮০১৯৪২৫২৯৯৮৪');
    expect(toPureEnglishDigits('১০/০৫/২০১২')).toBe('10/05/2012');
    expect(toPureEnglishDigits('২০২৭')).toBe('2027');
  });

  it('produces pure Bangla output when bn fields are missing or still in English', () => {
    expect(resolvePureBangla('হিয়া আক্তার', 'Hiya Akhter')).toBe('হিয়া আক্তার');
    expect(resolvePureBangla('', 'Habibur Rahman')).toBe('হাবিবুর রহমান');
    expect(resolvePureBangla('Josna', 'Josna')).toBe('জোসনা');
    expect(resolvePureBangla('', 'Arapara, Savar, Dhaka-1340')).toBe('আরাপাড়া, সাভার, ঢাকা-১৩৪০');
    expect(resolvePureBangla('Mirpur Model School and College', 'Mirpur Model School and College')).toBe(
      'মিরপুর মডেল স্কুল অ্যান্ড কলেজ'
    );
    expect(resolvePureBangla('', 'Pro. MD Rafiqul Islam')).toBe('প্রো. মো. রফিকুল ইসলাম');
    expect(resolvePureBangla('', 'Kamal')).toBe('কামাল');
  });

  it('produces pure English output when en fields are missing or still in Bangla', () => {
    expect(resolvePureEnglish('Hiya Akhter', 'হিয়া আক্তার')).toBe('Hiya Akhter');
    expect(resolvePureEnglish('', 'ঢাকা')).toBe('Dhaka');
    expect(resolvePureEnglish('', '২০২৭')).toBe('2027');
    expect(resolvePureEnglish('Mirpur-10, Dhaka', 'মিরপুর-১০, ঢাকা')).toBe('Mirpur-10, Dhaka');
  });
});
