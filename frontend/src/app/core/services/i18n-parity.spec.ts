import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import enJson from '../../../../public/assets/i18n/en.json';
import arJson from '../../../../public/assets/i18n/ar.json';
import { LanguageService } from './language.service';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [key, val] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      keys.push(...collectKeys(val as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('i18n parity & RTL language switching', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
  });

  it('has identical key sets in en.json and ar.json', () => {
    const enKeys = collectKeys(enJson as unknown as Record<string, unknown>);
    const arKeys = collectKeys(arJson as unknown as Record<string, unknown>);

    expect(enKeys).toEqual(arKeys);
    expect(enKeys.some((k) => k.startsWith('EXPLORE.'))).toBe(true);
  });

  it('switches document dir="rtl" and lang="ar" and formats Arabic-Indic digits via ar-EG', () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {}, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
      providers: [LanguageService],
    });

    const langService = TestBed.inject(LanguageService);
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');

    langService.setLanguage('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(localStorage.getItem('sakan_lang')).toBe('ar');

    const arDigits = new Intl.NumberFormat('ar-EG').format(24000);
    expect(arDigits).toMatch(/[٠-٩]/);
  });
});
