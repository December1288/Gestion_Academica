CREATE DATABASE IF NOT EXISTS gestion_academica CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gestion_academica;

CREATE TABLE rol (
  id_rol INT AUTO_INCREMENT PRIMARY KEY,
  nombre_rol VARCHAR(50) NOT NULL UNIQUE,
  descripcion TEXT
);
CREATE TABLE usuario (
  id_usuario INT AUTO_INCREMENT PRIMARY KEY,
  dni VARCHAR(8) NOT NULL UNIQUE,
  nombre VARCHAR(100) NOT NULL,
  apellido VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  estado TINYINT(1) NOT NULL DEFAULT 1,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_rol INT NOT NULL,
  CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES rol(id_rol)
);
CREATE TABLE docente (
  id_docente INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL UNIQUE,
  especialidad VARCHAR(150),
  grado_academico VARCHAR(100),
  telefono VARCHAR(20),
  CONSTRAINT fk_docente_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
);
CREATE TABLE alumno (
  id_alumno INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL UNIQUE,
  dni_apoderado VARCHAR(8),
  telefono VARCHAR(20),
  fecha_nacimiento DATE,
  CONSTRAINT fk_alumno_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
);
CREATE TABLE seccion (
  id_seccion INT AUTO_INCREMENT PRIMARY KEY,
  nombre_seccion VARCHAR(50) NOT NULL,
  periodo_academico VARCHAR(20) NOT NULL,
  capacidad_maxima INT NOT NULL,
  estado TINYINT(1) NOT NULL DEFAULT 1
);
CREATE TABLE matricula (
  id_matricula INT AUTO_INCREMENT PRIMARY KEY,
  id_alumno INT NOT NULL,
  id_seccion INT NOT NULL,
  fecha_matricula DATE NOT NULL,
  estado TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_matricula_alumno_seccion (id_alumno, id_seccion),
  CONSTRAINT fk_matricula_alumno FOREIGN KEY (id_alumno) REFERENCES alumno(id_alumno),
  CONSTRAINT fk_matricula_seccion FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion)
);
CREATE TABLE curso (
  id_curso INT AUTO_INCREMENT PRIMARY KEY,
  id_seccion INT NOT NULL,
  nombre VARCHAR(150) NOT NULL,
  descripcion TEXT,
  estado TINYINT(1) NOT NULL DEFAULT 1,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_curso_seccion FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion)
);
CREATE TABLE nota_curso (
  id_nota INT AUTO_INCREMENT PRIMARY KEY,
  id_curso INT NOT NULL,
  id_alumno INT NOT NULL,
  nombre_evaluacion VARCHAR(100) NOT NULL,
  calificacion DECIMAL(5,2) NOT NULL,
  ponderacion DECIMAL(5,2) NOT NULL,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_nota_evaluacion (id_curso, id_alumno, nombre_evaluacion),
  CONSTRAINT chk_nota_calificacion CHECK (calificacion >= 0 AND calificacion <= 20),
  CONSTRAINT chk_nota_ponderacion CHECK (ponderacion > 0 AND ponderacion <= 100),
  CONSTRAINT fk_nota_curso FOREIGN KEY (id_curso) REFERENCES curso(id_curso),
  CONSTRAINT fk_nota_alumno FOREIGN KEY (id_alumno) REFERENCES alumno(id_alumno)
);
