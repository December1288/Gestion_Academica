'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { createApp, signJwt } = require('../server');

const SECRET = 'secreto-de-pruebas';
let server;
let base;
let tempDir;

const CREDENTIALS = {
  admin: { email: 'admin@idat.edu.pe', password: 'Admin2026' },
  profesor: { email: 'maria@idat.edu.pe', password: 'Profesor2026' },
  estudiante: { email: 'ana@idat.edu.pe', password: 'Alumno2026' },
};

async function request(method, url, { token, body } = {}) {
  const response = await fetch(`${base}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function loginAs(role) {
  const { body } = await request('POST', '/auth/login', { body: CREDENTIALS[role] });
  return body.accessToken;
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ga-'));
  const dbFile = path.join(tempDir, 'db.json');
  fs.copyFileSync(path.join(__dirname, '..', '..', 'db.json'), dbFile);
  server = createApp({ dbFile, secret: SECRET, expiresIn: 3600, corsOrigin: 'http://localhost:4200' });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
});

/* ------------------------- Autenticación ------------------------- */
test('PF-01 Login correcto devuelve un JWT firmado con el rol', async () => {
  const { status, body } = await request('POST', '/auth/login', { body: CREDENTIALS.admin });
  assert.equal(status, 200);
  assert.equal(body.accessToken.split('.').length, 3);
  assert.equal(body.user.role, 'admin');
  const payload = JSON.parse(Buffer.from(body.accessToken.split('.')[1], 'base64url').toString());
  assert.equal(payload.role, 'admin');
  assert.ok(payload.exp > payload.iat);
});

test('PF-02 Login con contraseña incorrecta responde 401', async () => {
  const { status, body } = await request('POST', '/auth/login', {
    body: { email: CREDENTIALS.admin.email, password: 'incorrecta' },
  });
  assert.equal(status, 401);
  assert.match(body.message, /incorrectas/i);
});

test('PF-03 Login con correo inexistente responde 401', async () => {
  const { status } = await request('POST', '/auth/login', { body: { email: 'nadie@idat.edu.pe', password: 'Admin2026' } });
  assert.equal(status, 401);
});

test('PF-04 Login sin datos responde 400', async () => {
  const { status } = await request('POST', '/auth/login', { body: {} });
  assert.equal(status, 400);
});

test('PF-05 La respuesta de usuarios nunca expone el hash de contraseña', async () => {
  const token = await loginAs('admin');
  const { body } = await request('GET', '/users', { token });
  assert.ok(body.length > 0);
  assert.ok(body.every((user) => !('passwordHash' in user) && !('password' in user)));
});

/* --------------------- Protección con JWT ------------------------ */
test('PF-06 Petición sin token responde 401', async () => {
  const { status } = await request('GET', '/courses');
  assert.equal(status, 401);
});

test('PF-07 Token con firma alterada responde 401', async () => {
  const token = await loginAs('estudiante');
  const [header, , signature] = token.split('.');
  const forgedPayload = Buffer.from(JSON.stringify({ sub: 'u3', role: 'admin', exp: 9999999999 })).toString('base64url');
  const { status } = await request('GET', '/users', { token: `${header}.${forgedPayload}.${signature}` });
  assert.equal(status, 401);
});

test('PF-08 Token expirado responde 401', async () => {
  const expired = signJwt({ sub: 'u0', role: 'admin' }, SECRET, -60);
  const { status, body } = await request('GET', '/courses', { token: expired });
  assert.equal(status, 401);
  assert.match(body.message, /expirado/i);
});

test('PF-09 Token firmado con otra clave responde 401', async () => {
  const foreign = signJwt({ sub: 'u0', role: 'admin' }, 'otra-clave', 3600);
  const { status } = await request('GET', '/courses', { token: foreign });
  assert.equal(status, 401);
});

/* ----------------------- Autorización por rol -------------------- */
test('PF-10 Estudiante puede leer cursos pero no crearlos (403)', async () => {
  const token = await loginAs('estudiante');
  assert.equal((await request('GET', '/courses', { token })).status, 200);
  const create = await request('POST', '/courses', {
    token,
    body: { name: 'Curso X', teacher: 'Docente X', modality: 'Virtual', students: 1, status: 'Activo' },
  });
  assert.equal(create.status, 403);
});

test('PF-11 Profesor no puede acceder a usuarios (403)', async () => {
  const token = await loginAs('profesor');
  assert.equal((await request('GET', '/users', { token })).status, 403);
});

test('PF-12 Estudiante no puede acceder a usuarios (403)', async () => {
  const token = await loginAs('estudiante');
  assert.equal((await request('GET', '/users', { token })).status, 403);
});

/* ----------------------------- CRUD cursos ----------------------- */
test('PF-13 CRUD completo de cursos (GET, POST, PUT, DELETE)', async () => {
  const token = await loginAs('profesor');
  const payload = { name: 'Arquitectura de Software', teacher: 'María Torres', modality: 'Virtual', students: 15, status: 'Activo' };

  const created = await request('POST', '/courses', { token, body: payload });
  assert.equal(created.status, 201);
  const id = created.body.id;

  assert.equal((await request('GET', `/courses/${id}`, { token })).body.name, payload.name);

  const updated = await request('PUT', `/courses/${id}`, { token, body: { ...payload, students: 20 } });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.students, 20);

  assert.equal((await request('DELETE', `/courses/${id}`, { token })).status, 204);
  assert.equal((await request('GET', `/courses/${id}`, { token })).status, 404);
});

test('PF-14 Crear curso con datos inválidos responde 400', async () => {
  const token = await loginAs('admin');
  const { status } = await request('POST', '/courses', {
    token,
    body: { name: 'ab', teacher: '', modality: 'Otra', students: -5, status: 'X' },
  });
  assert.equal(status, 400);
});

test('PF-15 Filtro por docente devuelve solo sus cursos', async () => {
  const token = await loginAs('profesor');
  const { body } = await request('GET', '/courses?teacher=Mar%C3%ADa%20Torres', { token });
  assert.ok(body.length >= 1);
  assert.ok(body.every((course) => course.teacher === 'María Torres'));
});

/* ----------------------------- CRUD usuarios --------------------- */
test('PF-16 Admin crea, edita y elimina usuarios; el nuevo usuario puede iniciar sesión', async () => {
  const token = await loginAs('admin');
  const created = await request('POST', '/users', {
    token,
    body: { name: 'Nuevo Alumno', email: 'nuevo@idat.edu.pe', role: 'estudiante', status: 'Activo', password: 'Clave2026' },
  });
  assert.equal(created.status, 201);
  assert.ok(!('passwordHash' in created.body));

  const login = await request('POST', '/auth/login', { body: { email: 'nuevo@idat.edu.pe', password: 'Clave2026' } });
  assert.equal(login.status, 200);

  const updated = await request('PUT', `/users/${created.body.id}`, {
    token,
    body: { name: 'Nuevo Alumno Editado', email: 'nuevo@idat.edu.pe', role: 'estudiante', status: 'Activo' },
  });
  assert.equal(updated.status, 200);
  // Editar sin contraseña conserva la anterior
  const again = await request('POST', '/auth/login', { body: { email: 'nuevo@idat.edu.pe', password: 'Clave2026' } });
  assert.equal(again.status, 200);

  assert.equal((await request('DELETE', `/users/${created.body.id}`, { token })).status, 204);
});

test('PF-17 No se permite registrar dos usuarios con el mismo correo (409)', async () => {
  const token = await loginAs('admin');
  const { status } = await request('POST', '/users', {
    token,
    body: { name: 'Duplicado', email: 'ADMIN@idat.edu.pe', role: 'estudiante', status: 'Activo', password: 'Clave2026' },
  });
  assert.equal(status, 409);
});

test('PF-18 Un administrador no puede eliminar su propia cuenta', async () => {
  const token = await loginAs('admin');
  const { status } = await request('DELETE', '/users/u0', { token });
  assert.equal(status, 400);
});

test('PF-19 Un usuario inactivo no puede iniciar sesión (403)', async () => {
  const token = await loginAs('admin');
  const created = await request('POST', '/users', {
    token,
    body: { name: 'Usuario Inactivo', email: `inactivo${crypto.randomInt(1000)}@idat.edu.pe`, role: 'estudiante', status: 'Inactivo', password: 'Clave2026' },
  });
  const login = await request('POST', '/auth/login', { body: { email: created.body.email, password: 'Clave2026' } });
  assert.equal(login.status, 403);
});

test('PF-20 Ruta inexistente responde 404 y OPTIONS (CORS) responde 204', async () => {
  const token = await loginAs('admin');
  assert.equal((await request('GET', '/inexistente', { token })).status, 404);
  const preflight = await fetch(`${base}/courses`, { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:4200');
});
