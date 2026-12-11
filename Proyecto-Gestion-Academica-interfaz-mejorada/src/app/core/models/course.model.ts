import { Entity, EntityStatus } from './entity.model';

export type CourseModality = 'Presencial' | 'Virtual' | 'Híbrido';

export interface Course extends Entity {
  name: string;
  teacher: string;
  modality: CourseModality;
  students: number;
  status: EntityStatus;
}

export type CoursePayload = Omit<Course, 'id'>;
