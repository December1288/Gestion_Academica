import { Pipe, PipeTransform } from '@angular/core';

/**
 * Filtra una lista por texto en las propiedades indicadas (sin distinguir mayúsculas ni tildes).
 * Uso: @for (c of courses() | search: query() : ['name', 'teacher']; track c.id)
 */
@Pipe({ name: 'search' })
export class SearchPipe implements PipeTransform {
  transform<T extends object>(items: readonly T[], term: string, keys: readonly string[]): T[] {
    const needle = this.normalize(term);
    if (!needle) {
      return [...items];
    }
    return items.filter((item) =>
      keys.some((key) => this.normalize(String((item as Record<string, unknown>)[key] ?? '')).includes(needle)),
    );
  }

  private normalize(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
