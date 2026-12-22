import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    window.localStorage.removeItem('theme');
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    window.localStorage.removeItem('theme');
    document.documentElement.classList.remove('dark');
  });

  it('alterna entre modo claro y oscuro, aplica la clase .dark y guarda en localStorage', () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme('light');
    expect(service.isDark()).toBeFalse();
    expect(document.documentElement.classList.contains('dark')).toBeFalse();
    expect(window.localStorage.getItem('theme')).toBe('light');

    service.toggle();
    expect(service.isDark()).toBeTrue();
    expect(document.documentElement.classList.contains('dark')).toBeTrue();
    expect(window.localStorage.getItem('theme')).toBe('dark');

    service.toggle();
    expect(service.isDark()).toBeFalse();
    expect(document.documentElement.classList.contains('dark')).toBeFalse();
    expect(window.localStorage.getItem('theme')).toBe('light');
  });
});
