import { Pipe, PipeTransform } from '@angular/core';
import { ROLE_LABELS, Role } from '../../core/models/role.enum';

/** Convierte el valor técnico del rol en una etiqueta legible: "admin" -> "Administrador". */
@Pipe({ name: 'roleLabel' })
export class RoleLabelPipe implements PipeTransform {
  transform(role: Role | null | undefined): string {
    return role ? ROLE_LABELS[role] : '';
  }
}
