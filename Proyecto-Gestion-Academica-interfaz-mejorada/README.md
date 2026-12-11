# Portal de Gestión Académica

Aplicación SPA en **Angular 20** para gestionar cursos y usuarios de una institución educativa, con autenticación **JWT**, rutas protegidas por **guards**, carga diferida (**lazy loading**) por módulos y consumo de una **API REST** mediante `HttpClient`.

Proyecto final del curso **Desarrollo de Interfaces 3**.

## Requisitos

- Node.js **20.19 o superior** (o 22.12+). Incluye `npm`.
- Un navegador moderno.

## Instalación y ejecución

Se necesitan **dos terminales** abiertas al mismo tiempo (la API y la aplicación Angular).

```bash
# 1. Instalar dependencias (una sola vez)
npm install

# 2. Terminal 1: levantar la API REST con JWT  ->  http://localhost:3000
npm run api

# 3. Terminal 2: levantar la aplicación Angular  ->  http://localhost:4200
npm start
```

Abre `http://localhost:4200` e inicia sesión con una de las cuentas de demostración.

### Cuentas de demostración

| Rol | Correo | Contraseña | Acceso |
| --- | --- | --- | --- |
| Administrador | `admin@idat.edu.pe` | `Admin2026` | Panel, cursos y usuarios |
| Profesor | `maria@idat.edu.pe` | `Profesor2026` | Panel "Mis cursos" y cursos |
| Estudiante | `ana@idat.edu.pe` | `Alumno2026` | Panel de oferta de cursos (solo lectura) |

> La pantalla de login tiene botones para rellenar estas credenciales con un clic.

### Probar la API sin el navegador

```bash
npm run test:api     # 20 pruebas funcionales automáticas de la API (Node.js)
```

## Arquitectura

```
server/                      API REST propia (Node.js, sin dependencias)
  server.js                  JWT HS256, hash scrypt, CRUD y permisos por rol
  tests/api.test.js          Pruebas funcionales de la API
db.json                      Datos semilla (cursos y usuarios)
src/app/
  core/                      Lógica transversal (singleton)
    models/                  Interfaces, tipos y enum Role
    services/                AuthService, BaseCrudService (abstracta), CourseService, UserService, NotificationService
    guards/                  authGuard, loginGuard, roleGuard, roleMatch, homeRedirectGuard
    interceptors/            authInterceptor (JWT) y errorInterceptor (errores globales)
    constants/, config/, utils/
  shared/                    Reutilizable entre módulos
    pipes/                   roleLabel, initials, search
    directives/              *appHasRole (estructural), appStatusBadge (atributo)
    validators/              Validadores personalizados y mensajes de error
    components/              toast-container, stat-card, course-table
  layout/shell/              Menú lateral + barra superior (rutas privadas)
  features/                  Módulos funcionales, cada uno con su archivo de rutas (lazy)
    auth/  dashboard/  courses/  users/  errors/
```

**Principios aplicados:** separación de responsabilidades (componentes presentan, servicios hablan con la API, modelos tipan los datos), POO con herencia (`CourseService` y `UserService` heredan de `BaseCrudService`, que centraliza GET/POST/PUT/DELETE), modificadores `private`/`protected`/`readonly`, componentes standalone, signals y formularios reactivos.

## Rutas y guards

| Ruta | Acceso | Protección |
| --- | --- | --- |
| `/login` | Pública | `loginGuard` (si ya hay sesión, redirige al panel del rol) |
| `/dashboard` | Cualquier usuario autenticado | `authGuard`; carga **un panel distinto por rol** con `canMatch` |
| `/courses` | Admin y profesor | `authGuard` + `roleGuard` |
| `/courses/:id` | Admin y profesor | Ruta con parámetro (detalle) |
| `/users` | Solo admin | `authGuard` + `roleGuard` |
| `/acceso-denegado` | Autenticado | Página 403 (también la usa el interceptor ante un 403 de la API) |
| `**` | Pública | Página 404 |

- **Sin rol suficiente:** el `roleGuard` muestra un aviso y redirige automáticamente al panel del usuario.
- **Sesión vencida:** el token se revisa en cada guard y en cada petición; además hay un temporizador que cierra la sesión al llegar la hora de expiración.

## Autenticación JWT

1. `POST /auth/login` valida correo y contraseña (hash `scrypt`) y devuelve un **JWT firmado (HS256)** con el rol y una expiración de 1 hora.
2. `AuthService` guarda la sesión en `localStorage` y programa el cierre automático al expirar.
3. `authInterceptor` agrega `Authorization: Bearer <token>` a cada petición a la API.
4. `errorInterceptor` (con `catchError`) maneja los errores de forma global: **401** → cierra sesión y envía al login; **403** → página de acceso denegado; resto → mensaje al usuario.
5. El **servidor** verifica la firma, la expiración y el rol en cada endpoint, de modo que aunque alguien manipule el navegador no puede acceder a datos sin permiso.

## API REST

| Recurso | Endpoint | Operaciones | Quién puede |
| --- | --- | --- | --- |
| Login | `POST /auth/login` | Obtener token | Público |
| Cursos | `/courses`, `/courses/:id` | GET | Admin, profesor, estudiante |
| Cursos | `/courses`, `/courses/:id` | POST, PUT, DELETE | Admin, profesor |
| Usuarios | `/users`, `/users/:id` | GET, POST, PUT, DELETE | Solo admin |

Las listas aceptan filtros por campo, por ejemplo `GET /users?email=ana@idat.edu.pe` o `GET /courses?teacher=María Torres`.

Variables de entorno opcionales: `PORT`, `JWT_SECRET`, `JWT_EXPIRES_IN` (segundos) y `CORS_ORIGIN`.

## Formularios y validaciones

Todos los formularios son **reactivos** (`FormBuilder`, `FormGroup`, `FormControl`):

- Validadores síncronos: `required`, `minLength`, `maxLength`, `email`, `min`, `max`, `pattern`.
- Validadores personalizados: texto no vacío, número entero, dominio de correo institucional, contraseña fuerte.
- Validador **asíncrono** (`AsyncValidator`): comprueba en la API que el correo no esté repetido.

## Pruebas funcionales sugeridas para la exposición

1. Sin sesión, abrir `http://localhost:4200/courses` → redirige a `/login`.
2. Entrar como **estudiante** y abrir `/courses` → aviso de permisos y regreso al panel.
3. Entrar como **profesor** → panel "Mis cursos"; `/users` queda bloqueado.
4. Entrar como **administrador** → crear, editar y eliminar un curso y un usuario.
5. Ver en DevTools → Network el encabezado `Authorization: Bearer ...` en cada petición.
6. Abrir una URL inexistente (por ejemplo `/xyz`) → página 404.
7. Estando logueado, abrir `/login` → redirige al panel (`loginGuard`).
8. Detener la API (`Ctrl+C` en su terminal) y recargar → mensaje de error global.

## GitHub

Repositorio del proyecto: **<PEGAR AQUÍ EL ENLACE DEL REPOSITORIO>**

Para publicarlo:

```bash
git init
git add .
git commit -m "Proyecto Gestión Académica"
git branch -M main
git remote add origin <URL_DEL_REPOSITORIO>
git push -u origin main
```

## Limitaciones conocidas

- La API es de desarrollo: guarda los datos en `db.json` y usa una clave JWT por defecto. En producción debe usarse un backend real, `JWT_SECRET` propia y HTTPS.
- El token se guarda en `localStorage` por simplicidad académica; en producción se recomienda `HttpOnly cookies`.
- Las credenciales de demostración se muestran en el login solo para la exposición; deben quitarse en un entorno real.
# Gestión Académica (esquema actualizado)

La aplicación incluye el esquema relacional solicitado en `database/schema.sql` y un backend de desarrollo basado en JSON (`db.json`). El SQL define las tablas `rol`, `usuario`, `docente`, `alumno`, `seccion`, `matricula`, `curso` y `nota_curso`, con claves foráneas y restricciones de notas.

## Permisos

- Administrador: CRUD de las entidades académicas.
- Docente: consulta cursos y CRUD de notas.
- Alumno: consulta cursos disponibles para su matrícula y sus notas; la pantalla calcula el promedio ponderado.
- Por alumno y curso se permiten hasta tres evaluaciones. La calificación admite valores de 0 a 20.

## API académica

Los recursos REST usan estos nombres: `/roles`, `/academicUsers`, `/teachers`, `/students`, `/sections`, `/enrollments`, `/academicCourses` y `/grades`. Añade el token JWT como `Authorization: Bearer <token>`. Los usuarios usan `id_rol` para vincular el rol y docentes/alumnos usan `id_usuario`. Las matrículas y notas validan las relaciones referenciadas.

## Inicio local

Instala dependencias con `npm install`; inicia el backend con `npm run api` y Angular con `npm start`. Para usar MySQL en lugar del almacén JSON, importa `database/schema.sql` y configura la conexión del servidor para esa base de datos.

Los registros nuevos del `db.json` son datos de demostración y usan IDs internos de prueba; reemplázalos con información real antes de entregar o desplegar.
