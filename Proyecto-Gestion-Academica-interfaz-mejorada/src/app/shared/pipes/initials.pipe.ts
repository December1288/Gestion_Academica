import { Pipe, PipeTransform } from '@angular/core';

/** "María Torres" -> "MT". Útil para avatares. */
@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(fullName: string | null | undefined, maxLetters = 2): string {
    if (!fullName) {
      return 'U';
    }
    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, maxLetters)
      .map((word) => word.charAt(0))
      .join('')
      .toUpperCase();
  }
}
