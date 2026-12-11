import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { API_URL } from '../../core/config/api.config';

type Field = { key: string; label: string; type?: string; hint?: string; optional?: boolean };
type Choice = { value: number | string; label: string };
const TABLES: Record<string, { title: string; resource: string; fields: Field[]; readOnly?: boolean }> = {
  roles: { title: 'Roles', resource: 'roles', fields: [{key:'nombre_rol',label:'Nombre del rol',hint:'Ejemplo: administrador, docente o alumno'},{key:'descripcion',label:'Descripción',optional:true}] },
  usuarios: { title: 'Usuarios académicos', resource: 'academicUsers', fields: [{key:'dni',label:'DNI',hint:'8 dígitos'},{key:'nombre',label:'Nombre'},{key:'apellido',label:'Apellido'},{key:'email',label:'Correo',type:'email'},{key:'password',label:'Contraseña',type:'password',hint:'Mínimo 8 caracteres. En edición, déjala vacía para conservarla.',optional:true},{key:'id_rol',label:'Rol'},{key:'estado',label:'Estado'}] },
  docentes: { title: 'Docentes', resource: 'teachers', fields: [{key:'id_usuario',label:'Usuario docente'},{key:'especialidad',label:'Especialidad'},{key:'grado_academico',label:'Grado académico',optional:true},{key:'telefono',label:'Teléfono',type:'tel',optional:true}] },
  alumnos: { title: 'Alumnos', resource: 'students', fields: [{key:'id_usuario',label:'Usuario alumno'},{key:'dni_apoderado',label:'DNI del apoderado',optional:true},{key:'telefono',label:'Teléfono',type:'tel',optional:true},{key:'fecha_nacimiento',label:'Fecha de nacimiento',type:'date',optional:true}] },
  secciones: { title: 'Secciones', resource: 'sections', fields: [{key:'nombre_seccion',label:'Nombre de sección',hint:'Ejemplo: A o B'},{key:'periodo_academico',label:'Periodo académico',hint:'Ejemplo: 2026-II'},{key:'capacidad_maxima',label:'Capacidad máxima',type:'number',hint:'Cantidad de estudiantes'},{key:'estado',label:'Estado'}] },
  matriculas: { title: 'Matrículas', resource: 'enrollments', fields: [{key:'id_alumno',label:'Alumno'},{key:'id_seccion',label:'Sección'},{key:'fecha_matricula',label:'Fecha de matrícula',type:'date'},{key:'estado',label:'Estado'}] },
  cursos: { title: 'Cursos académicos', resource: 'academicCourses', fields: [{key:'id_seccion',label:'Sección'},{key:'nombre',label:'Nombre del curso'},{key:'descripcion',label:'Descripción',optional:true},{key:'estado',label:'Estado'}] },
  notas: { title: 'Notas y promedios', resource: 'grades', fields: [{key:'id_curso',label:'Curso'},{key:'id_alumno',label:'Alumno'},{key:'nombre_evaluacion',label:'Evaluación',hint:'Ejemplo: Práctica 1, Parcial o Final'},{key:'calificacion',label:'Calificación',type:'number',hint:'De 0 a 20'},{key:'ponderacion',label:'Ponderación (%)',type:'number',hint:'Las evaluaciones del curso deben sumar 100 %'}] },
  consultaCursos: { title: 'Mis cursos', resource: 'academicCourses', fields: [{key:'nombre',label:'Curso'},{key:'descripcion',label:'Descripción',optional:true},{key:'estado',label:'Estado'}], readOnly: true },
  consultaNotas: { title: 'Mis notas', resource: 'grades', fields: [{key:'id_curso',label:'Curso'},{key:'nombre_evaluacion',label:'Evaluación'},{key:'calificacion',label:'Calificación'},{key:'ponderacion',label:'Ponderación (%)'}], readOnly: true },
};

@Component({ selector: 'app-academic-page', standalone: true, imports: [CommonModule, FormsModule], template: `
<div class="page-heading"><div><p class="eyebrow">GESTIÓN ACADÉMICA</p><h1>{{ title }}</h1><p class="muted">{{ readOnly ? 'Consulta tu información académica.' : 'Administra los registros relacionados con el esquema.' }}</p></div></div>
<section class="panel academic-form-panel" *ngIf="!readOnly"><div class="academic-panel-heading"><div><p class="eyebrow">{{ editingId ? 'ACTUALIZACIÓN' : 'NUEVO REGISTRO' }}</p><h2>{{ editingId ? 'Editar registro' : 'Completa los datos' }}</h2><p class="muted">Los campos con <span class="required-mark">*</span> son obligatorios.</p></div><span class="record-count">{{ rows.length }} registros</span></div>
<form (ngSubmit)="save()" class="academic-form">
@for (field of fields; track field.key) { <label class="academic-field"><span>{{field.label}}<span class="required-mark" *ngIf="required(field)"> *</span></span>
@if (isSelect(field)) { <select [(ngModel)]="form[field.key]" [name]="field.key" [required]="required(field)"><option [ngValue]="null" disabled>Selecciona una opción</option>@for(option of choices(field);track option.value){<option [ngValue]="option.value">{{option.label}}</option>}</select> }
@else { <input [type]="field.type || 'text'" [(ngModel)]="form[field.key]" [name]="field.key" [required]="required(field)" [min]="field.key === 'calificacion' ? 0 : field.key === 'ponderacion' ? 1 : null" [max]="field.key === 'calificacion' ? 20 : field.key === 'ponderacion' ? 100 : null" [minlength]="field.key === 'password' ? 8 : null" [maxlength]="field.key === 'dni' || field.key === 'dni_apoderado' ? 8 : null" [placeholder]="placeholder(field)" /> }
<small class="field-hint" *ngIf="field.hint">{{field.hint}}</small></label> }
<div class="academic-form-actions"><button class="button primary" type="submit">{{editingId ? 'Guardar cambios' : 'Crear registro'}}</button><button class="button secondary" type="button" (click)="reset()">{{editingId ? 'Cancelar' : 'Limpiar'}}</button></div></form></section>
<section class="panel academic-table-panel"><div class="academic-table-heading"><div><h2>{{ readOnly ? 'Registros disponibles' : 'Registros guardados' }}</h2><p class="muted">{{ filteredRows.length }} {{ filteredRows.length === 1 ? 'resultado' : 'resultados' }}</p></div><label class="academic-search"><span class="sr-only">Buscar en {{title}}</span><span aria-hidden="true">⌕</span><input type="search" [(ngModel)]="searchTerm" [ngModelOptions]="{standalone:true}" placeholder="Buscar registro…" /></label></div>
<div class="table-wrap"><table class="academic-table"><thead><tr><th class="id-column">ID</th>@for (field of tableFields; track field.key) {<th>{{field.label}}</th>}<th *ngIf="resource === 'grades' && !readOnly">Promedio ponderado</th><th *ngIf="!readOnly">Acciones</th></tr></thead><tbody>
@for (row of filteredRows; track row.id) {<tr><td class="id-cell">{{row.id}}</td>@for (field of tableFields; track field.key) {<td>{{displayValue(row,field)}}</td>}@if(resource === 'grades' && !readOnly){<td><span class="grade-average">{{average(row.id_alumno, row.id_curso)}}</span></td>}<td class="row-actions" *ngIf="!readOnly"><button class="button small" type="button" (click)="edit(row)">Editar</button><button class="button small danger" type="button" (click)="remove(row.id)">Eliminar</button></td></tr>} @empty {<tr><td class="empty-state" [attr.colspan]="tableFields.length + (resource === 'grades' && !readOnly ? 1 : 0) + (readOnly ? 1 : 2)">{{ searchTerm ? 'No se encontraron registros con esa búsqueda.' : 'Aún no hay registros. Usa el formulario para agregar el primero.' }}</td></tr>}
</tbody></table></div></section><p class="error academic-error" *ngIf="error" role="alert">{{error}}</p>` })
export class AcademicPageComponent implements OnInit {
  private readonly http = inject(HttpClient); private readonly api = inject(API_URL); private readonly route = inject(ActivatedRoute);
  protected title = ''; protected resource = ''; protected fields: Field[] = []; protected rows: any[] = []; protected form: Record<string, any> = {}; protected editingId: string | null = null; protected readOnly = false; protected error = ''; protected searchTerm = '';
  private readonly lookups: Record<string, any[]> = {};
  ngOnInit(): void { const key = this.route.snapshot.data['table'] as string; const cfg = TABLES[key]; this.title=cfg.title;this.resource=cfg.resource;this.fields=cfg.fields;this.readOnly=!!cfg.readOnly;this.load(); this.loadLookups(); }
  protected required(field:Field):boolean{return field.key==='password'?!this.editingId:!field.optional;}
  protected get tableFields():Field[]{return this.fields.filter(field=>field.key!=='password');}
  protected get filteredRows(): any[] { const term=this.searchTerm.trim().toLocaleLowerCase();return term?this.rows.filter(row=>this.tableFields.some(field=>this.displayValue(row,field).toLocaleLowerCase().includes(term))||String(row.id).includes(term)):this.rows; }
  private load(): void { this.http.get<any[]>(`${this.api}/${this.resource}`).subscribe({next:r=>this.rows=r,error:e=>this.error=e.error?.message||'No se pudo cargar la información.'}); }
  private loadLookups(): void { const needed=new Set<string>();for(const field of this.fields){if(field.key==='id_rol')needed.add('roles');if(field.key==='id_usuario'){needed.add('academicUsers');}if(field.key==='id_alumno'){needed.add('students');needed.add('academicUsers');}if(field.key==='id_seccion')needed.add('sections');if(field.key==='id_curso')needed.add('academicCourses');}for(const key of needed){if(key===this.resource)continue;this.http.get<any[]>(`${this.api}/${key}`).subscribe({next:r=>this.lookups[key]=r,error:()=>this.lookups[key]=[]});} }
  protected isSelect(field: Field): boolean { return ['estado','id_rol','id_usuario','id_alumno','id_seccion','id_curso'].includes(field.key); }
  protected choices(field: Field): Choice[] {
    if(field.key==='estado')return [{value:1,label:'Activo'},{value:0,label:'Inactivo'}];
    if(field.key==='id_rol')return (this.lookups['roles']||[]).map(r=>({value:r.id,label:this.pretty(r.nombre_rol)}));
    const source:Record<string,string>={id_usuario:'academicUsers',id_alumno:'students',id_seccion:'sections',id_curso:'academicCourses'};
    const items=this.lookups[source[field.key]]||[];
    if(field.key==='id_usuario'){const roleId=this.resource==='teachers'?2:3;return items.filter(r=>Number(r.id_rol)===roleId).map(r=>({value:r.id,label:`${r.nombre} ${r.apellido} · DNI ${r.dni}`}));}
    if(field.key==='id_alumno')return items.map(r=>({value:r.id,label:`${this.userName(r.id_usuario)} · Alumno #${r.id}`}));
    if(field.key==='id_seccion')return items.map(r=>({value:r.id,label:`Sección ${r.nombre_seccion} · ${r.periodo_academico}`}));
    if(field.key==='id_curso')return items.map(r=>({value:r.id,label:r.nombre}));
    return [];
  }
  protected displayValue(row:any,field:Field):string { const value=row[field.key];if(value===undefined||value===null||value==='')return '—';if(field.key==='estado')return Number(value)===1?'Activo':'Inactivo';if(field.key==='id_rol')return this.choiceLabel(field,value);if(field.key==='id_usuario')return this.userName(value);if(field.key==='id_alumno'){const student=(this.lookups['students']||[]).find(r=>String(r.id)===String(value));return student?`${this.userName(student.id_usuario)} · #${value}`:`Alumno #${value}`;}if(field.key==='id_seccion'){const section=(this.lookups['sections']||[]).find(r=>String(r.id)===String(value));return section?`Sección ${section.nombre_seccion} · ${section.periodo_academico}`:`Sección #${value}`;}if(field.key==='id_curso'){const course=(this.lookups['academicCourses']||[]).find(r=>String(r.id)===String(value));return course?.nombre||`Curso #${value}`;}if(field.key==='calificacion')return `${value} / 20`;if(field.key==='password')return '••••••••';return String(value); }
  private choiceLabel(field:Field,value:any):string{return this.choices(field).find(c=>String(c.value)===String(value))?.label||`Rol #${value}`;}
  private userName(id:any):string{const u=(this.lookups['academicUsers']||[]).find(r=>String(r.id)===String(id));return u?`${u.nombre} ${u.apellido}`:`Usuario #${id}`;}
  private pretty(value:string):string{return value?value.charAt(0).toLocaleUpperCase()+value.slice(1):value;}
  protected placeholder(field:Field):string{if(field.key==='dni'||field.key==='dni_apoderado')return '8 dígitos';if(field.key==='telefono')return 'Número de contacto';if(field.key==='calificacion')return '0 a 20';if(field.key==='ponderacion')return '1 a 100';return `Escribe ${field.label.toLocaleLowerCase()}`;}
  protected edit(row: any): void { this.editingId=row.id;this.form=Object.fromEntries(this.fields.map(f=>[f.key,row[f.key]??'']));window.scrollTo({top:0,behavior:'smooth'}); }
  protected reset(): void {this.editingId=null;this.form={};this.error='';}
  protected save(): void {this.error='';const payload={...this.form};if(this.editingId&&this.resource==='academicUsers'&&!payload['password'])delete payload['password'];const request=this.editingId?this.http.put(`${this.api}/${this.resource}/${this.editingId}`,payload):this.http.post(`${this.api}/${this.resource}`,payload);request.subscribe({next:()=>{this.reset();this.load();},error:e=>this.error=e.error?.message||'No se pudo guardar. Revisa los datos e inténtalo nuevamente.'});}
  protected remove(id: string): void {if(!confirm('¿Eliminar este registro? Esta acción no se puede deshacer.'))return;this.http.delete(`${this.api}/${this.resource}/${id}`).subscribe({next:()=>this.load(),error:e=>this.error=e.error?.message||'No se pudo eliminar.'});}
  protected average(studentId: string, courseId: string): string { const grades=this.rows.filter(r=>String(r.id_alumno)===String(studentId)&&String(r.id_curso)===String(courseId));const weight=grades.reduce((n,r)=>n+Number(r.ponderacion),0);return weight?`${(grades.reduce((n,r)=>n+Number(r.calificacion)*Number(r.ponderacion),0)/weight).toFixed(2)} / 20`:'—'; }
}
