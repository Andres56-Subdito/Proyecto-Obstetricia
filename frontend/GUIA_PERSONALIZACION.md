# Guía de configuración y personalización — Sentir Nacer

Esta guía explica (1) cómo dejar la página funcionando con el Backend, (2) cómo funciona cada regla importante y (3) qué archivo tocar para cada cambio futuro.

---

## 1. Puesta en marcha (una sola vez)

### 1.1 Levantar el Backend (API de Django)
Sigue el `README.md` de la raíz del repositorio. En resumen, en la carpeta `backend/`:
```bash
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py cargar_datos_demo
python manage.py runserver
```
`cargar_datos_demo` crea 12 cursos de ejemplo y un usuario por rol: `alumno@demo.cl`, `profesor@demo.cl` y `admin@demo.cl`
(contraseña de prueba `demo12345`, solo para uso local).

### 1.2 Conectar la página con el Backend
1. Copia `.env.example` como `.env.local`. Ahí está `VITE_API_URL` con la dirección de la API (`http://127.0.0.1:8000/api`).
2. `npm install` y luego `npm run dev` (la página queda en `http://localhost:5173`).
3. **Los dos servidores tienen que estar corriendo a la vez** (Backend en el puerto 8000 y página en el 5173).

El Backend solo acepta peticiones de la página gracias a **CORS** (`CORS_ALLOWED_ORIGINS` en `backend/config/settings.py`).

### 1.3 Crear más cuentas
No existe registro público. Las cuentas se crean desde **Panel > Usuarios y accesos > Nuevo usuario** (correo, contraseña
inicial y rol), con la sesión del administrador. También se puede crear un superusuario con `python manage.py createsuperuser`
(siempre queda como administrador).

---

## 2. Cómo funciona cada requerimiento

### Conexión con el Backend
- `services/api.js` es el **único** archivo que hace `fetch`. Agrega el token (`Authorization: Token ...`), lee la URL de
  `VITE_API_URL` y convierte los errores del Backend en mensajes.
- `services/db.js` tiene todas las funciones de datos (cursos, bloques, preguntas, resultados, usuarios, portada) y los
  **traductores** de nombres: el Backend usa `titulo`, la página usa `title`, etc.
- `hooks/useApi.js` entrega los datos a las pantallas (`useCourses`, `useCourse`...). La API no avisa sola cuando algo
  cambia, así que después de cada guardado `api.js` emite el aviso `api:cambio` y los hooks vuelven a pedir sus datos.

### Acceso obligatorio y sin registro
- `App.jsx` → `AppShell`: es el *Route Guard* global. Sin sesión, **cualquier URL redirige a `/login`** y no se dibuja el Navbar.
- No hay formulario ni enlace de registro. `AuthContext.jsx` solo tiene `login` y `logout`.
- Inicio de sesión = `POST /api/login/` (correo y contraseña) → devuelve un **token** y el **rol**. El token se guarda en
  `localStorage`; al recargar la página, `GET /api/usuarios/me/` recupera quién es. Una cuenta desactivada o sin rol no puede entrar.
- Tras 5 contraseñas incorrectas, el Backend bloquea ese usuario 5 minutos (responde `429`) y la página lo avisa.
- Tras iniciar sesión: alumno → `/dashboard`; profesor/admin → `/panel` (`homeForRole` en `constants.js`).

### Panel visual para el Administrador (CMS)
- En **Inicio** el administrador ve el botón **«Editar página»** (abajo a la derecha). En modo edición, cada texto/imagen/video
  editable aparece resaltado; al hacer clic se abre un editor y se guarda en el Backend (`/api/textos-sitio/`).
- Cada elemento editable se declara así en `pages/Home.jsx` / `HeroSection.jsx`:
  `<EditableText id="intro_title" def="¿Qué es Sentir Nacer?" />`
  - `id` = nombre único de guardado. **`def` = texto base** (el que se ve si nadie lo editó).
- «Restaurar el original» en el editor borra el texto guardado y vuelve al `def`.
- Los bloques extra de «Más información» siguen siendo editables por profesor y admin (botón *Agregar bloque*, `/api/bloques-inicio/`).

### Menús que se cierran al hacer clic fuera
- `hooks/useClickOutside.js`: detecta clics/toques fuera de un elemento (y la tecla Esc).
- Se usa en `Navbar.jsx` (menú de cursos y menú móvil) y `SearchBox.jsx` (lupa). Para otro menú: `useClickOutside(ref, () => setOpen(false), open)`.
- La animación suave sale de las clases `transition-all duration-200` (cambia `duration-200` para más lento/rápido).

### Buscador (lupa)
- `components/SearchBox.jsx` (interfaz) + `utils/search.js` (lógica). Filtra mientras escribes; Enter abre el primer resultado.
- Busca en: título/descripción/autor de cursos, bloques Teórico y Práctico, y bloques de inicio. Ignora tildes y mayúsculas.
- Ajustes en `utils/search.js`: `MIN_QUERY_LENGTH` (letras mínimas) y `MAX_RESULTS`. Para buscar en más campos, edita `searchContent`.

### Prueba final
Usa `components/QuizSection.jsx` con `isFinal`.

| | Prueba (examen final) |
|---|---|
| Intentos | **Uno**; luego se bloquea |
| ¿Quién corrige? | **El servidor** (`POST /api/cursos/{id}/rendir-prueba/`). El alumno no recibe las respuestas correctas |
| ¿Se guarda la nota? | Sí (`/api/resultados/`) |
| Repetir | Solo si el profesor lo autoriza |

**Permiso del profesor:** Panel > **Resultados** > columna **«Permitir repetir»** (interruptor por alumno y curso). Activado, el
alumno puede rendir **una vez más**; al enviar, el permiso se consume y la prueba se bloquea de nuevo. Esto lo hace cumplir el
Backend (responde `403`), no solo la pantalla.
Profesores y administradores pueden abrir la Prueba para revisarla sin que se guarde nada.

### Práctico = simulación con videos 360° (con opción de visor VR)
El apartado **Práctico** es una galería de videos 360°: el estudiante elige uno y decide **«Ver video»** (se abre en YouTube)
o **«Ver en VR»** (con el visor, para hacer en la vida real lo que muestra el video). Es aparte de la experiencia Unity.
**Estos dos botones no llaman al Backend**: abren YouTube o reproducen un archivo de la propia página.
- **Videos incluidos en la página:** `data/videos360.js` (por id de curso). Ahí está el video de Fisio-balón.
- **Videos que agrega el profesor:** botón **«Agregar video 360°»** (se guardan en `/api/bloques/` con `seccion=practica`).
  Solo se muestran los bloques que tienen video.
- **Con .mp4 propio** (campo «enlace directo al .mp4»): se usa el visor de `components/Video360Viewer.jsx`
  (three.js) con guía y, abierto desde el navegador de las Quest, **«Entrar al visor VR»** (WebXR). El enlace debe
  ser directo y permitir CORS; **Google Drive y YouTube no sirven** para esto.
  WebXR exige que la página esté publicada con **https** (o en `localhost`).
- **Guía** (solo con .mp4), una línea por punto: `1:25 | ¿Qué movimiento hace la pelvis? | pausa`. El texto
  aparece sobre el video (también dentro del visor) y con `| pausa` el video se detiene hasta reanudarlo.
- Galería y ventana del video: `components/Practica360.jsx`.

### Realidad inmersiva (VR y modo escritorio)
- Un curso con la casilla **«Realidad Inmersiva»** muestra el botón **Realidad inmersiva** → `/curso/:id/inmersivo` (`pages/ImmersivePage.jsx`).
- Ahí el alumno elige **Con visor VR** (app de Meta Quest) o **Sin visor**: la experiencia Unity corre dentro de la página (`components/ImmersivePlayer.jsx`, iframe a `/unity/index.html`).
- **Qué programa abre** cada curso: Panel > Cursos > Editar > «Programa de la experiencia inmersiva» (campo `modulo_inmersivo`: mesa UCEN, `fisio`, `legal` o `sala`).
- Al terminar una evaluación dentro de la experiencia, Unity avisa a la página y el resultado de un alumno se guarda en `/api/resultados-inmersivos/` (intentos ilimitados). Se ve en **Panel > Resultados**, debajo de las pruebas.
- La versión web de Unity se genera desde Unity: **Tools > Obstetricia > Construir versión Web (WebGL)** (queda en `public/unity/`). Si no existe, la página muestra un aviso.
- Botón para descargar la app del visor: pon el enlace del APK en `.env.local` como `VITE_QUEST_APP_URL`.

---

## 3. Qué puede hacer cada rol

| Acción | Alumno | Profesor | Admin |
|---|:-:|:-:|:-:|
| Ver cursos, Teórico y Práctico | ✅ | ✅ | ✅ |
| Rendir la Prueba final (1 intento) | ✅ | vista previa | vista previa |
| Crear / editar / borrar cursos, contenido y preguntas | ❌ | ✅ | ✅ |
| Bloques de «Más información» en inicio | ❌ | ✅ | ✅ |
| Ver notas y **autorizar repetir la Prueba** | solo las suyas | ✅ | ✅ |
| **Editar textos/imágenes de la portada (CMS)** | ❌ | ❌ | ✅ |
| Mover el orden de los cursos | ❌ | ❌ | ✅ |
| Crear usuarios, cambiar roles, revocar accesos | ❌ | ❌ | ✅ |

Estas reglas las hace cumplir el **Backend** (`backend/plataforma/permisos.py`): la página solo oculta los botones.

---

## 4. Mapa del código

```
src/
├─ constants.js                Roles, % de aprobación, tiempo límite del examen, redirección por rol
├─ context/
│  ├─ AuthContext.jsx          Login/logout con token y rol del usuario
│  └─ SiteContentContext.jsx   Textos del CMS + modo edición
├─ services/
│  ├─ api.js                   ÚNICO lugar con fetch: URL de la API (VITE_API_URL), token y errores
│  └─ db.js                    Todas las funciones de datos + traductores de nombres
├─ hooks/                      useApi.js (datos de la API), useClickOutside.js
├─ utils/                      search.js (buscador), video.js (enlaces de YouTube)
├─ App.jsx                     Route Guard global y rutas por rol
├─ pages/                      Home, Lesson, CourseBlocksPage, CoursePrueba, ImmersivePage, Dashboard, AdminPanel
└─ components/                 Navbar, SearchBox, QuizSection, Practica360, Editable, AuthForm, modales...
```

---

## 5. Guía de Personalización — «quiero cambiar…»

### Textos
| Quiero cambiar… | Dónde |
|---|---|
| Un texto de la portada | **Sin código:** Inicio > «Editar página» (admin). Texto base: el `def` en `pages/Home.jsx` o `components/HeroSection.jsx` |
| Agregar un texto editable nuevo | Usa `<EditableText id="nombre_nuevo" def="..." />` |
| Textos de los 3 botones (Teórico/Práctico/Prueba) | `pages/Lesson.jsx` → lista `SECTIONS` |
| Instrucciones de VR / controles del modo escritorio | `pages/ImmersivePage.jsx` → `VR_STEPS` y `DESKTOP_CONTROLS` |
| Programas inmersivos disponibles | `constants.js` → `IMMERSIVE_MODULES` (el `id` debe existir en Unity: `ObstetriciaApp.ShowStart`) y `MODULOS_INMERSIVOS` en `backend/plataforma/models.py` |
| Mensajes de error del login | `components/AuthForm.jsx` → `AUTH_ERRORS` |
| Título/descripción/imagen de un curso | Panel > Cursos > Editar |
| Nombre mostrado de cada rol | `constants.js` → `ROLE_LABELS` |

### Estilos
- **Colores de marca**: `tailwind.config.js` → `primary`, `primary-dark`, `primary-light`.
- **Tipografía**: `tailwind.config.js` → `fontFamily`.
- **Campos de formulario (todos los modales)**: `components/Modal.jsx` → `inputClass`.
- **Aspecto de la Prueba**: `components/QuizSection.jsx` y `pages/CoursePrueba.jsx`.
- **Animaciones al hacer scroll**: `src/index.css` (`.reveal-on-scroll`).

### Parámetros de las evaluaciones
| Quiero cambiar… | Dónde |
|---|---|
| % mínimo para aprobar | `constants.js` → `PASS_PERCENT` (pantalla) y `PORCENTAJE_APROBACION` en `backend/plataforma/calificacion.py` (servidor) |
| **Tiempo límite de la Prueba final** (minutos; `0` = sin límite) | `constants.js` → `FINAL_EXAM_TIME_LIMIT_MIN` |
| Cómo se corrige cada pregunta | `backend/plataforma/calificacion.py` → `corregir()` |
| Tipos de pregunta disponibles | `components/QuestionFormModal.jsx` → `QUESTION_TYPES` y `TIPOS` en el modelo `Pregunta` del Backend |
| Que la Prueba permita N intentos en vez de 1 | `rendir_prueba` en `backend/plataforma/views.py` y `QuizSection.jsx` (`locked`/`canRetry`) |

### Backend y permisos
| Quiero… | Dónde |
|---|---|
| Cambiar la dirección del Backend | `.env.local` → `VITE_API_URL` |
| **Cambiar quién puede leer/escribir qué** | `backend/plataforma/permisos.py` y `permission_classes` de cada vista en `views.py` |
| Agregar un campo a los cursos | Modelo `Curso` + `CursoSerializer` (Backend, con su migración) → `aCurso()` y `CURSO_A_API` (`services/db.js`) → `CourseFormModal.jsx` |
| Agregar un rol nuevo | `constants.js` (`ROLES`, `ROLE_LABELS`), `Perfil.ROLES` y `permisos.py` en el Backend, y `ProtectedRoute` en `App.jsx` |
| A qué pantalla va cada rol al entrar | `constants.js` → `homeForRole` |
| Permitir otro origen (por ejemplo, la página publicada) | `CORS_ALLOWED_ORIGINS` en `backend/config/settings.py` |

> Cambiar permisos solo en React **no es seguro**. La seguridad real está en el Backend.

---

## 6. Limitaciones conocidas
- **La página no se actualiza sola** si otra persona cambia algo: se ve al recargar o al guardar algo propio (la API no avisa en tiempo real como lo hacía Firebase).
- **Revocar acceso** desactiva la cuenta (no puede entrar) pero conserva su historial. Para borrarla por completo, usa `/admin/` en el Backend.
- **Contraseñas**: el admin define la inicial. Para cambiarla, usa `/admin/` en el Backend.
- **Imágenes** por enlace URL (no se suben archivos).
- **El token se guarda en `localStorage`**: es lo simple para el curso. Una alternativa más segura serían cookies `httpOnly`.
