// =====================================================================
// SERVICIO DE DATOS (API REST de Django)
// =====================================================================
// TODA la lectura y escritura de datos de la página vive en este archivo.
// Los componentes no hacen fetch: llaman a estas funciones, que usan api.js.
//
// TRADUCTORES: el Backend usa nombres en español (titulo, url_imagen, es_inmersivo...)
// y las pantallas usan los nombres de siempre (title, image, isImmersive...).
// Las funciones aCurso(), aBloque(), etc. convierten lo que llega de la API, y
// cursoAApi(), bloqueAApi(), etc. convierten lo que se envía. Así las pantallas no cambian.
//
// Endpoints que se usan (todos empiezan con VITE_API_URL, ej. http://127.0.0.1:8000/api):
//   /login/  /logout/  /usuarios/me/        sesión con token
//   /cursos/  /cursos/{id}/                 cursos (con sus bloques y preguntas anidados)
//   /cursos/{id}/rendir-prueba/             corrige la Prueba final en el servidor y guarda el resultado
//   /bloques/   /preguntas/   /opciones/    contenido del Teórico, del Práctico y de la Prueba
//   /resultados/                            notas de la Prueba final
//   /resultados-inmersivos/                 evaluaciones hechas dentro de la experiencia Unity
//   /usuarios/                              gestión de cuentas (solo administrador)
//   /bloques-inicio/  /textos-sitio/        contenido editable de la portada
// =====================================================================
import { api, avisarCambio, listarTodo } from './api';

// ---------------------------------------------------------------------
// TRADUCTORES (API -> pantalla y pantalla -> API)
// ---------------------------------------------------------------------
// Copia a `destino` solo los campos que vienen en `origen` (así un PATCH no borra lo que no se tocó).
const traducir = (origen, mapa) =>
  Object.fromEntries(
    Object.entries(mapa)
      .filter(([campoPantalla]) => origen[campoPantalla] !== undefined)
      .map(([campoPantalla, campoApi]) => [campoApi, origen[campoPantalla] ?? '']),
  );

// Tipos de pregunta: la pantalla usa single/multiple/text y el Backend unica/multiple/texto.
const TIPO_A_API = { single: 'unica', multiple: 'multiple', text: 'texto' };
const TIPO_A_PANTALLA = { unica: 'single', multiple: 'multiple', texto: 'text' };
// Cuestionarios: el campo de la pantalla y el valor de `cuestionario` en el Backend.
const CUESTIONARIO = { prueba: 'prueba', practicaTest: 'practica' };

export const aBloque = (b) => ({
  id: b.id,
  title: b.titulo,
  text: b.texto,
  imageUrl: b.url_imagen,
  videoUrl: b.url_video,
  link: b.enlace,
  video360Url: b.url_video_360, // video 360° (.mp4) del Práctico
  guia360: b.guia_360, // guía por tiempos del video 360°
  order: b.orden,
});

const BLOQUE_A_API = {
  title: 'titulo', text: 'texto', imageUrl: 'url_imagen', videoUrl: 'url_video', link: 'enlace',
  video360Url: 'url_video_360', guia360: 'guia_360',
};

export const aPregunta = (p) => {
  const opciones = p.opciones || [];
  return {
    id: p.id,
    text: p.texto,
    type: TIPO_A_PANTALLA[p.tipo] || 'single',
    options: opciones.map((o) => o.texto),
    optionIds: opciones.map((o) => o.id), // para enviar las respuestas por id de opción
    // El alumno NO recibe `es_correcta` (el Backend lo oculta): para él `correct` queda vacío.
    correct: opciones.flatMap((o, i) => (o.es_correcta ? [i] : [])),
  };
};

export const aCurso = (c) => {
  const bloques = c.bloques || [];
  const preguntas = c.preguntas || [];
  return {
    id: String(c.id), // las rutas de la página (/curso/:id) trabajan con texto
    title: c.titulo,
    image: c.url_imagen,
    videoUrl: c.url_video,
    author: c.autor,
    description: c.descripcion,
    evaluation: c.evaluacion,
    isImmersive: c.es_inmersivo,
    immersiveModule: c.modulo_inmersivo || '', // programa de Unity que abre el curso
    order: c.orden,
    createdAt: c.creado_en ? new Date(c.creado_en) : null,
    teoria: bloques.filter((b) => b.seccion === 'teoria').map(aBloque),
    practica: bloques.filter((b) => b.seccion === 'practica').map(aBloque),
    practicaTest: preguntas.filter((p) => p.cuestionario === 'practica').map(aPregunta),
    prueba: preguntas.filter((p) => p.cuestionario === 'prueba').map(aPregunta),
  };
};

const CURSO_A_API = {
  title: 'titulo', image: 'url_imagen', videoUrl: 'url_video', author: 'autor', description: 'descripcion',
  evaluation: 'evaluacion', isImmersive: 'es_inmersivo', immersiveModule: 'modulo_inmersivo',
};

const aResultado = (r) => ({
  id: r.id,
  uid: r.alumno,
  userName: r.alumno_nombre || r.alumno_correo,
  userEmail: r.alumno_correo,
  courseId: String(r.curso),
  courseTitle: r.curso_titulo,
  score: r.puntaje,
  total: r.total,
  percent: r.porcentaje,
  attempts: r.intentos,
  retakeAllowed: r.repeticion_permitida,
  createdAt: r.fecha_envio ? new Date(r.fecha_envio) : null,
});

const aResultadoInmersivo = (r) => ({
  id: r.id,
  uid: r.alumno,
  userName: r.alumno_nombre,
  courseId: String(r.curso),
  courseTitle: r.curso_titulo,
  module: r.modulo,
  correct: r.correctas,
  total: r.total,
  score: r.puntaje,
  percent: r.porcentaje,
  mode: r.modo,
  createdAt: r.fecha ? new Date(r.fecha) : null,
});

const aBloqueInicio = (b) => ({
  id: b.id, title: b.titulo, text: b.texto, imageUrl: b.url_imagen, videoUrl: b.url_video, order: b.orden,
});
const BLOQUE_INICIO_A_API = { title: 'titulo', text: 'texto', imageUrl: 'url_imagen', videoUrl: 'url_video' };

// En Panel > Usuarios, `id` es el del PERFIL (lo que se edita en /usuarios/{id}/) y `uid` el del usuario.
// Un superusuario creado con createsuperuser puede no tener nombre: se muestra su correo.
const aUsuario = (p) => ({ id: p.id, uid: p.usuario, name: p.nombre || p.email, email: p.email, role: p.rol, active: p.activo });

// La persona que inició sesión (forma que usan todas las pantallas: user.uid, user.name, user.role).
const aSesion = (u) => ({ uid: u.id, email: u.email, name: u.nombre, role: u.rol });

// ---------------------------------------------------------------------
// SESIÓN (inicio y cierre de sesión con token)
// ---------------------------------------------------------------------
// POST /login/ -> { token, usuario: { id, email, nombre, rol } }. Acepta el correo como usuario.
export const iniciarSesion = async (email, password) => {
  const { token, usuario } = await api('/login/', { method: 'POST', body: { username: email, password }, silencioso: true });
  return { token, user: aSesion(usuario) };
};

// GET /usuarios/me/ -> quién soy y qué rol tengo (se usa al recargar la página con un token guardado).
export const obtenerSesion = async () => aSesion(await api('/usuarios/me/'));

// POST /logout/ -> el Backend borra el token (ya no sirve para nada).
export const cerrarSesion = () => api('/logout/', { method: 'POST', silencioso: true });

// ---------------------------------------------------------------------
// CURSOS
// ---------------------------------------------------------------------
export const obtenerCursos = async () => (await listarTodo('/cursos/')).map(aCurso);

// Devuelve null si el curso no existe (404): la pantalla muestra «Curso no encontrado».
export const obtenerCurso = async (id) => {
  try {
    return aCurso(await api(`/cursos/${id}/`));
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
};

// El Backend calcula solo la posición del curso nuevo (queda al final de la lista).
export const createCourse = (data) => api('/cursos/', { method: 'POST', body: traducir(data, CURSO_A_API) });
export const updateCourse = (id, data) => api(`/cursos/${id}/`, { method: 'PATCH', body: traducir(data, CURSO_A_API) });
export const deleteCourse = (id) => api(`/cursos/${id}/`, { method: 'DELETE' }); // borra en cascada bloques, preguntas y resultados

// Intercambia la posición de dos cursos (solo el Administrador puede: el Backend responde 403 a los demás).
export const swapCourseOrder = async (a, b) => {
  await api(`/cursos/${a.id}/`, { method: 'PATCH', body: { orden: b.order }, silencioso: true });
  await api(`/cursos/${b.id}/`, { method: 'PATCH', body: { orden: a.order } });
};

// ---------------------------------------------------------------------
// BLOQUES DEL TEÓRICO Y DEL PRÁCTICO (videos 360°)
// ---------------------------------------------------------------------
// Cada bloque es una fila propia en el Backend (antes era una lista dentro del curso).
export const createBlock = (courseId, section, data) =>
  api('/bloques/', { method: 'POST', body: { ...traducir(data, BLOQUE_A_API), curso: Number(courseId), seccion: section } });
export const updateBlock = (id, data) => api(`/bloques/${id}/`, { method: 'PATCH', body: traducir(data, BLOQUE_A_API) });
export const deleteBlock = (id) => api(`/bloques/${id}/`, { method: 'DELETE' });

// ---------------------------------------------------------------------
// PREGUNTAS DE LA PRUEBA (y sus opciones)
// ---------------------------------------------------------------------
// Guardar una pregunta son varias peticiones: la pregunta en /preguntas/ y cada opción en /opciones/.
// Al editar, se borran las opciones anteriores y se crean de nuevo (así quedan en el orden del formulario).
// `data` viene de QuestionFormModal: { text, type, options: ['A', 'B'], correct: [0] }
export const saveQuestion = async (courseId, field, data, existing) => {
  const pregunta = { texto: data.text, tipo: TIPO_A_API[data.type] };
  let id = existing?.id;
  if (existing) {
    for (const opcionId of existing.optionIds || []) {
      await api(`/opciones/${opcionId}/`, { method: 'DELETE', silencioso: true });
    }
    await api(`/preguntas/${id}/`, { method: 'PATCH', body: pregunta, silencioso: true });
  } else {
    const creada = await api('/preguntas/', {
      method: 'POST',
      body: { ...pregunta, curso: Number(courseId), cuestionario: CUESTIONARIO[field] },
      silencioso: true,
    });
    id = creada.id;
  }
  if (data.type !== 'text') {
    for (const [orden, texto] of data.options.entries()) {
      await api('/opciones/', {
        method: 'POST',
        body: { pregunta: id, texto, es_correcta: data.correct.includes(orden), orden },
        silencioso: true,
      });
    }
  }
  avisarCambio(); // una sola recarga al final
};

export const deleteQuestion = (id) => api(`/preguntas/${id}/`, { method: 'DELETE' }); // sus opciones se borran en cascada

// Envía las respuestas y el SERVIDOR corrige (el alumno no conoce las respuestas correctas).
// La pantalla guarda la posición de la opción elegida; aquí se cambia por el id de la opción.
// Prueba final: el Backend guarda el resultado y bloquea la prueba (403 si ya la rindió sin permiso).
export const submitQuiz = async (courseId, field, questions, answers) => {
  const respuestas = {};
  questions.forEach((q) => {
    const elegida = answers[q.id];
    if (q.type === 'text') respuestas[q.id] = elegida || '';
    else if (q.type === 'single') respuestas[q.id] = elegida === undefined ? null : q.optionIds[elegida];
    else respuestas[q.id] = (elegida || []).map((i) => q.optionIds[i]);
  });
  const ruta = field === 'prueba' ? 'rendir-prueba' : 'rendir-practica';
  const r = await api(`/cursos/${courseId}/${ruta}/`, { method: 'POST', body: { respuestas } });
  return {
    score: r.puntaje,
    total: r.total,
    percent: r.porcentaje,
    passed: r.aprobado,
    saved: Boolean(r.guardado),
    detalle: Object.fromEntries(r.detalle.map((d) => [d.pregunta, d.correcta])), // { idPregunta: true/false }
  };
};

// ---------------------------------------------------------------------
// RESULTADOS DE LA PRUEBA FINAL
// ---------------------------------------------------------------------
// El Backend ya filtra: el alumno recibe solo los suyos; el profesor y el administrador, todos.
export const obtenerResultados = async () => (await listarTodo('/resultados/')).map(aResultado);

// Resultado de quien inició sesión en UN curso (null si todavía no rinde la prueba).
export const obtenerResultado = async (courseId) => {
  const { results } = await api(`/resultados/?curso=${courseId}`);
  return results.length ? aResultado(results[0]) : null;
};

// Interruptor del profesor: permite (true) o impide (false) que el alumno repita la prueba.
export const setRetakeAllowed = (resultId, allowed) =>
  api(`/resultados/${resultId}/`, { method: 'PATCH', body: { repeticion_permitida: allowed } });

// ---------------------------------------------------------------------
// RESULTADOS DE LA EXPERIENCIA INMERSIVA (Unity en la página, modo escritorio)
// ---------------------------------------------------------------------
// Unity avisa a ImmersivePlayer.jsx y este llama aquí. Cada intento es una fila nueva.
// No se manda quién es el alumno: el Backend lo sabe por el token (nadie guarda a nombre de otro).
export const saveImmersiveResult = (user, course, { module, correct, total, score }) =>
  api('/resultados-inmersivos/', {
    method: 'POST',
    body: { curso: Number(course.id), modulo: String(module || '').slice(0, 80), correctas: correct, total, puntaje: score },
  });

export const obtenerResultadosInmersivos = async () =>
  (await listarTodo('/resultados-inmersivos/')).map(aResultadoInmersivo);

// ---------------------------------------------------------------------
// BLOQUES «MÁS INFORMACIÓN» DE LA PORTADA
// ---------------------------------------------------------------------
export const obtenerBloquesInicio = async () => (await listarTodo('/bloques-inicio/')).map(aBloqueInicio);
export const createSiteBlock = (data) => api('/bloques-inicio/', { method: 'POST', body: traducir(data, BLOQUE_INICIO_A_API) });
export const updateSiteBlock = (id, data) =>
  api(`/bloques-inicio/${id}/`, { method: 'PATCH', body: traducir(data, BLOQUE_INICIO_A_API) });
export const deleteSiteBlock = (id) => api(`/bloques-inicio/${id}/`, { method: 'DELETE' });

// ---------------------------------------------------------------------
// TEXTOS EDITABLES DE LA PORTADA (modo edición del administrador)
// ---------------------------------------------------------------------
// El Backend guarda una fila por texto: [{ id, clave: 'hero_title', valor: 'Hola' }, ...].
// La pantalla los usa como un mapa { hero_title: 'Hola', ... }.
export const obtenerTextosSitio = async () =>
  Object.fromEntries((await listarTodo('/textos-sitio/')).map((t) => [t.clave, t.valor]));

// value = null (o vacío) -> se borra la fila y la pantalla vuelve al texto original del código.
export const saveSiteText = async (key, value) => {
  const { results } = await api(`/textos-sitio/?clave=${encodeURIComponent(key)}`);
  const existente = results[0];
  if (value === null || value === '') {
    if (existente) await api(`/textos-sitio/${existente.id}/`, { method: 'DELETE' });
    return;
  }
  if (existente) await api(`/textos-sitio/${existente.id}/`, { method: 'PATCH', body: { valor: value } });
  else await api('/textos-sitio/', { method: 'POST', body: { clave: key, valor: value } });
};

// ---------------------------------------------------------------------
// USUARIOS (gestión de accesos, solo Administrador)
// ---------------------------------------------------------------------
// Solo se listan las cuentas activas: revocar el acceso desactiva la cuenta (no se borra su historial).
export const obtenerUsuarios = async () => (await listarTodo('/usuarios/?activo=true')).map(aUsuario);

export const setUserRole = (id, role) => api(`/usuarios/${id}/`, { method: 'PATCH', body: { rol: role } });

// Crea la cuenta y su perfil con el rol en una sola petición (la contraseña se guarda cifrada en el Backend).
export const createUserAccount = ({ name, email, password, role }) =>
  api('/usuarios/', { method: 'POST', body: { nombre: name, email, password, rol: role } });

// Revoca el acceso: la cuenta queda desactivada y ya no puede iniciar sesión.
export const deleteUserProfile = (id) => api(`/usuarios/${id}/`, { method: 'PATCH', body: { activo: false } });
