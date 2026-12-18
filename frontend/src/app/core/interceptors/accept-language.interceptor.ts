import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { LanguageService } from '../services/language.service';

function isBackendApiUrl(url: string): boolean {
  return url.startsWith('/api/') || /^https?:\/\/localhost(:\d+)?\/api\//.test(url);
}

/** Attaches Accept-Language from LanguageService on all backend API requests (M1-P2-13). */
export const acceptLanguageInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isBackendApiUrl(req.url) || req.headers.has('Accept-Language')) {
    return next(req);
  }
  const languageService = inject(LanguageService);
  return next(req.clone({ setHeaders: { 'Accept-Language': languageService.currentLang() } }));
};
