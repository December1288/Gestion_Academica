'use strict';
/**
 * API REST de Gestión Académica.
 *
 * - Sin dependencias externas: solo módulos nativos de Node.js (http, fs, crypto).
 * - Autenticación con JWT real (HS256) firmado y verificado en el servidor.
 * - Autorización por rol en cada endpoint (el navegador nunca es la última barrera).
 * - Persistencia en el archivo db.json.
 *
 * Endpoints:
 *   POST   /auth/login            -> { accessToken, user, expiresIn }
 *   GET    /courses               (admin, profesor, estudiante)
 *   POST   /courses               (admin, profesor)
 *   GET    /courses/:id           (admin, profesor, estudiante)
 *   PUT    /courses/:id           (admin, profesor)
 *   DELETE /courses/:id           (admin, profesor)
 *   GET|POST|PUT|DELETE /users... (solo admin)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

/* ------------------------------------------------------------------ */
/* Errores                                                             */
/* ------------------------------------------------------------------ */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/* ------------------------------------------------------------------ */
/* JWT (HS256) y contraseñas                                           */
/* ------------------------------------------------------------------ */
const encode = (value) => Buffer.from(value).toString('base64url');

function sign(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

function signJwt(payload, secret, expiresInSeconds) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = encode(JSON.stringify({ ...payload, iat: issuedAt, exp: issuedAt + expiresInSeconds }));
  return `${header}.${body}.${sign(`${header}.${body}`, secret)}`;
}

function verifyJwt(token, secret) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new HttpError(401, 'Token mal formado.');
  const [header, body, signature] = parts;

  let decodedHeader;
  try {
    decodedHeader = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
  } catch {
    throw new HttpError(401, 'Token mal formado.');
  }
  if (decodedHeader.alg !== 'HS256') throw new HttpError(401, 'Algoritmo de token no permitido.');

  const expected = Buffer.from(sign(`${header}.${body}`, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    throw new HttpError(401, 'Firma de token inválida.');
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    throw new HttpError(401, 'Token mal formado.');
  }
  if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) {
    throw new HttpError(401, 'El token ha expirado. Inicia sesión nuevamente.');
  }
  return payload;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

/* ------------------------------------------------------------------ */
/* Persistencia en JSON                                                */
/* ------------------------------------------------------------------ */
class JsonStore {
  constructor(file) {
    this.file = file;
    this.data = JSON.parse(fs.readFileSync(file, 'utf8'));
  }

  collection(name) {
    if (!Array.isArray(this.data[name])) this.data[name] = [];
    return this.data[name];
  }

  save() {
    const temp = `${this.file}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(this.data, null, 2));
    fs.renameSync(temp, this.file);
  }
}

/* ------------------------------------------------------------------ */
/* Validaciones por recurso                                            */
/* ------------------------------------------------------------------ */
const ROLES = ['admin', 'profesor', 'estudiante'];
const STATUSES = ['Activo', 'Inactivo'];
const MODALITIES = ['Presencial', 'Virtual', 'Híbrido'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isText = (value, min) => typeof value === 'string' && value.trim().length >= min;

function validateCourse(body) {
  const errors = [];
  if (!isText(body.name, 3)) errors.push('El nombre del curso debe tener al menos 3 caracteres.');
  if (!isText(body.teacher, 3)) errors.push('El docente debe tener al menos 3 caracteres.');
  if (!MODALITIES.includes(body.modality)) errors.push('La modalidad no es válida.');
  if (!Number.isInteger(body.students) || body.students < 0) errors.push('El número de estudiantes debe ser un entero mayor o igual a 0.');
  if (!STATUSES.includes(body.status)) errors.push('El estado no es válido.');
  return errors;
}

function validateUser(body, { creating }) {
  const errors = [];
  if (!isText(body.name, 3)) errors.push('El nombre debe tener al menos 3 caracteres.');
  if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email)) errors.push('El correo no es válido.');
  if (!ROLES.includes(body.role)) errors.push('El rol no es válido.');
  if (!STATUSES.includes(body.status)) errors.push('El estado no es válido.');
  const hasPassword = body.password !== undefined && body.password !== '';
  if (creating && !hasPassword) errors.push('La contraseña es obligatoria.');
  if (hasPassword && (typeof body.password !== 'string' || body.password.length < 8)) {
    errors.push('La contraseña debe tener al menos 8 caracteres.');
  }
  return errors;
}

const pick = (source, keys) => Object.fromEntries(keys.map((key) => [key, source[key]]));

/* ------------------------------------------------------------------ */
/* Definición de recursos y permisos                                   */
/* ------------------------------------------------------------------ */
const RESOURCES = {
  courses: {
    idPrefix: 'c',
    readRoles: ['admin', 'profesor', 'estudiante'],
    writeRoles: ['admin'],
    fields: ['name', 'teacher', 'modality', 'students', 'status'],
    validate: (body) => validateCourse(body),
    publicView: (record) => record,
  },
  users: {
    idPrefix: 'u',
    readRoles: ['admin'],
    writeRoles: ['admin'],
    fields: ['name', 'email', 'role', 'status'],
    validate: (body, creating) => validateUser(body, { creating }),
    publicView: ({ passwordHash, ...rest }) => rest, // nunca se expone el hash
  },
};

// Recursos del esquema académico actualizado. La API conserva db.json como
// almacenamiento de desarrollo; database/schema.sql define el modelo MySQL.
const ACADEMIC = {
  roles: { prefix: 'rol', fields: ['nombre_rol', 'descripcion'], admin: true },
  academicUsers: { prefix: 'usr', fields: ['dni', 'nombre', 'apellido', 'email', 'password', 'estado', 'id_rol'], admin: true },
  teachers: { prefix: 'doc', fields: ['id_usuario', 'especialidad', 'grado_academico', 'telefono'], admin: true },
  students: { prefix: 'alu', fields: ['id_usuario', 'dni_apoderado', 'telefono', 'fecha_nacimiento'], admin: true },
  sections: { prefix: 'sec', fields: ['nombre_seccion', 'periodo_academico', 'capacidad_maxima', 'estado'], admin: true },
  enrollments: { prefix: 'mat', fields: ['id_alumno', 'id_seccion', 'fecha_matricula', 'estado'], admin: true },
  academicCourses: { prefix: 'cur', fields: ['id_seccion', 'nombre', 'descripcion', 'estado'], admin: true },
  grades: { prefix: 'not', fields: ['id_curso', 'id_alumno', 'nombre_evaluacion', 'calificacion', 'ponderacion'], admin: false },
};
const ACADEMIC_TABLES = Object.fromEntries(Object.keys(ACADEMIC).map((key) => [key, key]));

/* ------------------------------------------------------------------ */
/* Aplicación                                                          */
/* ------------------------------------------------------------------ */
function createApp({
  dbFile = path.join(__dirname, '..', 'db.json'),
  secret = process.env.JWT_SECRET || 'clave-de-desarrollo-cambiar-en-produccion',
  expiresIn = Number(process.env.JWT_EXPIRES_IN) || 3600,
  corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:4200',
} = {}) {
  const store = new JsonStore(dbFile);

  const sendJson = (res, status, payload) => {
    if (status === 204) {
      res.writeHead(204);
      return res.end();
    }
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify(payload));
  };

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 1_000_000) reject(new HttpError(413, 'Cuerpo de la petición demasiado grande.'));
      });
      req.on('end', () => {
        if (!raw) return resolve({});
        try {
          resolve(JSON.parse(raw));
        } catch {
          reject(new HttpError(400, 'El cuerpo de la petición no es un JSON válido.'));
        }
      });
      req.on('error', reject);
    });

  function authenticate(req) {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Falta el token de autenticación.');
    return verifyJwt(token, secret);
  }

  function authorize(user, roles) {
    if (!roles.includes(user.role)) throw new HttpError(403, 'No tienes permisos para realizar esta acción.');
  }

  async function handleAcademic(req, res, url, name, id) {
    const cfg = ACADEMIC[name];
    const user = authenticate(req);
    const isRead = req.method === 'GET';
    // Students may read only the courses offered in their active enrollments.
    // All academic mutations and the other admin resources remain restricted.
    if (cfg.admin && !(name === 'academicCourses' && isRead && user.role === 'estudiante')) authorize(user, ['admin']);
    else authorize(user, isRead ? ['admin', 'profesor', 'estudiante'] : ['admin', 'profesor']);
    const rows = store.collection(name);
    if (name === 'grades' && isRead && user.role === 'estudiante') {
      const ownStudent = studentFor(user, store);
      const ownGrades = ownStudent ? rows.filter((g) => String(g.id_alumno) === String(ownStudent.id)) : [];
      if (!id) return sendJson(res, 200, ownGrades);
      const grade = ownGrades.find((g) => String(g.id) === String(id));
      if (!grade) throw new HttpError(404, 'El recurso solicitado no existe.');
      return sendJson(res, 200, grade);
    }
    if (name === 'academicCourses' && isRead && user.role === 'estudiante') {
      const ownStudent = studentFor(user, store);
      const enrolled = ownStudent ? store.collection('enrollments').filter((e) => String(e.id_alumno) === String(ownStudent.id) && Number(e.estado) === 1).map((e) => String(e.id_seccion)) : [];
      const result = rows.filter((c) => enrolled.includes(String(c.id_seccion)) && Number(c.estado) === 1);
      if (!id) return sendJson(res, 200, result);
      const ownCourse = result.find((course) => String(course.id) === String(id));
      if (!ownCourse) throw new HttpError(404, 'El recurso solicitado no existe.');
      return sendJson(res, 200, ownCourse);
    }
    if (isRead && !id) return sendJson(res, 200, rows.map((row) => academicPublic(name, row)));
    const index = rows.findIndex((r) => String(r.id) === String(id));
    if (isRead && id) {
      if (index < 0) throw new HttpError(404, 'El recurso solicitado no existe.');
      return sendJson(res, 200, academicPublic(name, rows[index]));
    }
    if (req.method === 'POST' && !id) {
      const body = await readBody(req);
      validateAcademic(name, body, rows, store);
      const numericIds = rows.map(r => Number(r.id)).filter(Number.isInteger);
      const record = { id: numericIds.length ? Math.max(...numericIds) + 1 : 1 };
      for (const field of cfg.fields) if (body[field] !== undefined) record[field] = body[field];
      if (name === 'academicUsers' && body.password) record.password_hash = hashPassword(body.password);
      delete record.password;
      if (name === 'academicUsers') syncLegacyUser(record, body.password, store);
      rows.push(record); store.save();
      return sendJson(res, 201, academicPublic(name, record));
    }
    if (index < 0) throw new HttpError(404, 'El recurso solicitado no existe.');
    if (req.method === 'PUT') {
      const body = await readBody(req);
      validateAcademic(name, { ...rows[index], ...body }, rows, store, id);
      const updated = { ...rows[index] };
      for (const field of cfg.fields) if (body[field] !== undefined) updated[field] = body[field];
      if (name === 'academicUsers' && body.password) updated.password_hash = hashPassword(body.password);
      delete updated.password;
      if (name === 'academicUsers') syncLegacyUser(updated, body.password, store);
      rows[index] = updated; store.save(); return sendJson(res, 200, academicPublic(name, updated));
    }
    if (req.method === 'DELETE') {
      const hasRef = (table, field) => store.collection(table).some(row => String(row[field]) === String(id));
      if (name === 'roles' && hasRef('academicUsers','id_rol')) throw new HttpError(409, 'No se puede eliminar un rol que está asignado a usuarios.');
      if (name === 'sections' && (hasRef('enrollments','id_seccion') || hasRef('academicCourses','id_seccion'))) throw new HttpError(409, 'La sección tiene cursos o matrículas asociadas.');
      if (name === 'academicCourses' && hasRef('grades','id_curso')) throw new HttpError(409, 'El curso tiene calificaciones asociadas.');
      if (name === 'students' && (hasRef('enrollments','id_alumno') || hasRef('grades','id_alumno'))) throw new HttpError(409, 'El alumno tiene matrículas o calificaciones asociadas.');
      if (name === 'academicUsers') {
        const academicUser=rows[index];
        const legacyIndex=store.collection('users').findIndex((u) => u.email.toLowerCase() === String(academicUser.email).toLowerCase());
        if (legacyIndex >= 0) store.collection('users').splice(legacyIndex, 1);
        const teacher = store.collection('teachers').find((r) => String(r.id_usuario) === String(id));
        const student = store.collection('students').find((r) => String(r.id_usuario) === String(id));
        if (teacher) store.collection('teachers').splice(store.collection('teachers').indexOf(teacher), 1);
        if (student) { const sid=String(student.id); store.data.enrollments=store.collection('enrollments').filter(e=>String(e.id_alumno)!==sid); store.data.grades=store.collection('grades').filter(g=>String(g.id_alumno)!==sid); store.collection('students').splice(store.collection('students').indexOf(student),1); }
      }
      rows.splice(index, 1); store.save(); return sendJson(res, 204);
    }
    throw new HttpError(405, 'Método no permitido.');
  }

  function validateAcademic(name, body, rows, store, ignoreId) {
    const required = ACADEMIC[name].fields.filter((f) => !['descripcion', 'telefono', 'grado_academico', 'dni_apoderado', 'fecha_nacimiento', 'password'].includes(f));
    for (const field of required) if (body[field] === undefined || body[field] === null || body[field] === '') throw new HttpError(400, `El campo ${field} es obligatorio.`);
    const integer = (v) => Number.isInteger(Number(v));
    if (name === 'academicUsers') {
      if (!/^\d{8}$/.test(String(body.dni)) || !EMAIL_REGEX.test(String(body.email))) throw new HttpError(400, 'DNI o correo no válido.');
      if (!ignoreId && !body.password) throw new HttpError(400, 'La contraseña es obligatoria al crear el usuario.');
      if (body.password && String(body.password).length < 8) throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres.');
      if (!store.collection('roles').some((r) => String(r.id) === String(body.id_rol))) throw new HttpError(400, 'El rol indicado no existe.');
      const duplicate = rows.some((r) => String(r.id) !== String(ignoreId) && (r.dni === body.dni || r.email.toLowerCase() === String(body.email).toLowerCase()));
      if (duplicate) throw new HttpError(409, 'El DNI o correo ya está registrado.');
    }
    if (name === 'sections' && (!integer(body.capacidad_maxima) || Number(body.capacidad_maxima) < 1)) throw new HttpError(400, 'La capacidad debe ser un entero positivo.');
    if (name === 'enrollments') {
      if (!store.collection('students').some((r) => String(r.id) === String(body.id_alumno))) throw new HttpError(400, 'El alumno indicado no existe.');
      if (!store.collection('sections').some((r) => String(r.id) === String(body.id_seccion))) throw new HttpError(400, 'La sección indicada no existe.');
      const duplicates=rows.some(r=>String(r.id)!==String(ignoreId)&&String(r.id_alumno)===String(body.id_alumno)&&String(r.id_seccion)===String(body.id_seccion));
      if (duplicates) throw new HttpError(409, 'El alumno ya está matriculado en esa sección.');
      const section=store.collection('sections').find(r=>String(r.id)===String(body.id_seccion));
      const count=rows.filter(r=>String(r.id_seccion)===String(body.id_seccion)&&Number(r.estado)===1&&String(r.id)!==String(ignoreId)).length;
      if (Number(body.estado)===1 && count >= Number(section.capacidad_maxima)) throw new HttpError(409, 'La sección alcanzó su capacidad máxima.');
    }
    if (name === 'academicCourses' && !store.collection('sections').some((r) => String(r.id) === String(body.id_seccion))) throw new HttpError(400, 'La sección indicada no existe.');
    if (name === 'teachers' && !store.collection('academicUsers').some((r) => String(r.id) === String(body.id_usuario))) throw new HttpError(400, 'El usuario docente no existe.');
    if (name === 'students' && !store.collection('academicUsers').some((r) => String(r.id) === String(body.id_usuario))) throw new HttpError(400, 'El usuario alumno no existe.');
    if (name === 'grades') {
      const course = store.collection('academicCourses').find((r) => String(r.id) === String(body.id_curso));
      const student = store.collection('students').find((r) => String(r.id) === String(body.id_alumno));
      if (!course || !student) throw new HttpError(400, 'El curso y el alumno deben existir.');
      const enrolled = store.collection('enrollments').some(e => String(e.id_alumno) === String(body.id_alumno) && String(e.id_seccion) === String(course.id_seccion) && Number(e.estado) === 1);
      if (!enrolled) throw new HttpError(400, 'El alumno debe estar matriculado en la sección del curso.');
      if (!Number.isFinite(Number(body.calificacion)) || Number(body.calificacion) < 0 || Number(body.calificacion) > 20) throw new HttpError(400, 'La calificación debe estar entre 0 y 20.');
      if (!Number.isFinite(Number(body.ponderacion)) || Number(body.ponderacion) <= 0 || Number(body.ponderacion) > 100) throw new HttpError(400, 'La ponderación debe ser mayor a 0 y hasta 100.');
      const evaluations = rows.filter((r) => String(r.id_curso) === String(body.id_curso) && String(r.id_alumno) === String(body.id_alumno) && String(r.id) !== String(ignoreId));
      if (evaluations.length >= 3) throw new HttpError(400, 'Cada alumno puede tener como máximo 3 evaluaciones por curso.');
      if (evaluations.some(r => String(r.nombre_evaluacion).toLowerCase() === String(body.nombre_evaluacion).toLowerCase())) throw new HttpError(409, 'Ya existe una nota con ese nombre de evaluación para el alumno y curso.');
    }
  }

  function academicPublic(name, record) {
    if (name !== 'academicUsers') return record;
    const { password_hash: _passwordHash, ...publicRecord } = record;
    return publicRecord;
  }

  function syncLegacyUser(record, password, store) {
    const role = store.collection('roles').find(r => String(r.id) === String(record.id_rol));
    if (!role) return;
    const users=store.collection('users');
    const current=users.find(u=>u.email.toLowerCase()===String(record.email).toLowerCase());
    const mapped={id:record.id,name:`${record.nombre} ${record.apellido}`.trim(),email:record.email,role:role.nombre_rol,status:Number(record.estado)===1?'Activo':'Inactivo',...(record.password_hash && {passwordHash:record.password_hash})};
    if (current) Object.assign(current,mapped); else users.push(mapped);
  }

  function studentFor(user, store) {
    const legacyUser=store.collection('users').find(u=>String(u.id)===String(user.sub));
    if (!legacyUser) return undefined;
    const academicUser=store.collection('academicUsers').find(u=>String(u.email).toLowerCase()===String(legacyUser.email).toLowerCase());
    return academicUser && store.collection('students').find(s=>String(s.id_usuario)===String(academicUser.id));
  }

  /* ---------- POST /auth/login ---------- */
  async function login(req, res) {
    const { email, password } = await readBody(req);
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      throw new HttpError(400, 'Correo y contraseña son obligatorios.');
    }
    const user = store.collection('users').find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new HttpError(401, 'Credenciales incorrectas.');
    }
    if (user.status !== 'Activo') throw new HttpError(403, 'Tu cuenta está inactiva. Contacta al administrador.');

    const sessionUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    const accessToken = signJwt(
      { sub: user.id, name: user.name, email: user.email, role: user.role },
      secret,
      expiresIn,
    );
    return sendJson(res, 200, { accessToken, user: sessionUser, expiresIn });
  }

  /* ---------- CRUD genérico ---------- */
  async function handleResource(req, res, url, name, id) {
    const resource = RESOURCES[name];
    const user = authenticate(req);
    const items = store.collection(name);
    const isRead = req.method === 'GET';
    authorize(user, isRead ? resource.readRoles : resource.writeRoles);

    // GET /recurso  (con filtros ?campo=valor)
    if (isRead && !id) {
      let result = items;
      for (const [key, value] of url.searchParams) {
        if (key.startsWith('_')) continue;
        result = result.filter((item) => String(item[key] ?? '').toLowerCase() === value.toLowerCase());
      }
      return sendJson(res, 200, result.map(resource.publicView));
    }

    // POST /recurso
    if (req.method === 'POST' && !id) {
      const body = await readBody(req);
      const errors = resource.validate(body, true);
      if (errors.length) throw new HttpError(400, errors[0], errors);

      const record = { id: `${resource.idPrefix}${Date.now().toString(36)}`, ...pick(body, resource.fields) };
      if (name === 'users') {
        assertUniqueEmail(items, record.email);
        record.passwordHash = hashPassword(body.password);
      }
      items.push(record);
      store.save();
      return sendJson(res, 201, resource.publicView(record));
    }

    if (!id) throw new HttpError(405, 'Método no permitido.');
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) throw new HttpError(404, 'El recurso solicitado no existe.');

    // GET /recurso/:id
    if (isRead) return sendJson(res, 200, resource.publicView(items[index]));

    // PUT /recurso/:id
    if (req.method === 'PUT') {
      const body = await readBody(req);
      const errors = resource.validate(body, false);
      if (errors.length) throw new HttpError(400, errors[0], errors);

      const updated = { ...items[index], ...pick(body, resource.fields) };
      if (name === 'users') {
        assertUniqueEmail(items, updated.email, id);
        if (body.password) updated.passwordHash = hashPassword(body.password);
      }
      items[index] = updated;
      store.save();
      return sendJson(res, 200, resource.publicView(updated));
    }

    // DELETE /recurso/:id
    if (req.method === 'DELETE') {
      if (name === 'users' && id === user.sub) {
        throw new HttpError(400, 'No puedes eliminar tu propia cuenta.');
      }
      items.splice(index, 1);
      store.save();
      return sendJson(res, 204);
    }

    throw new HttpError(405, 'Método no permitido.');
  }

  function assertUniqueEmail(users, email, ignoreId) {
    const duplicated = users.some((u) => u.id !== ignoreId && u.email.toLowerCase() === email.toLowerCase());
    if (duplicated) throw new HttpError(409, 'Ya existe un usuario con ese correo.');
  }

  /* ---------- Servidor HTTP ---------- */
  return http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return sendJson(res, 204);

    try {
      const url = new URL(req.url, 'http://localhost');
      const [first, id] = url.pathname.split('/').filter(Boolean);

      if (first === 'auth' && id === 'login' && req.method === 'POST') return await login(req, res);
      if (first && ACADEMIC[first]) return await handleAcademic(req, res, url, first, url.pathname.split('/').filter(Boolean)[1]);
      if (first && RESOURCES[first]) return await handleResource(req, res, url, first, id);
      throw new HttpError(404, 'Ruta no encontrada.');
    } catch (error) {
      if (error instanceof HttpError) {
        return sendJson(res, error.status, { message: error.message, ...(error.details && { errors: error.details }) });
      }
      console.error(error);
      return sendJson(res, 500, { message: 'Error interno del servidor.' });
    }
  });
}

module.exports = { createApp, hashPassword, verifyPassword, signJwt, verifyJwt };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log(`API de Gestión Académica en http://localhost:${port}`);
  });
}
