# Sentir Nacer — Plataforma educativa de Obstetricia

El proyecto tiene dos partes que corren por separado y se comunican por HTTP (JSON):

```
Proyecto Obstetricia/
├── frontend/     Interfaz (React + Vite + Tailwind) — proyecto de la EVA1, con realidad inmersiva y videos 360°
├── backend/      API REST (Python + Django + Django REST Framework)
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/       Configuración del proyecto (settings.py, urls.py, paginacion.py)
│   └── plataforma/   App: modelos, serializers, vistas, permisos, rutas y comando de datos de ejemplo
├── docs/INVENTARIO_Y_MAPEO.md   Análisis de las pantallas y de dónde sale cada modelo
└── README.md
```

> **El Frontend obtiene todos sus datos del Backend** con `fetch` (ver la sección Frontend al final).
> Para usar la página hay que tener **los dos servidores corriendo a la vez**: `python manage.py runserver` (puerto 8000)
> y `npm run dev` (puerto 5173).

---

# Inicio rápido

## 1. Qué instalar antes (una sola vez por computador)

| Programa | Versión | Para qué | Cómo comprobar que está |
|---|---|---|---|
| **Python** | 3.12 o más nuevo | Backend (Django) | `python --version` |
| **Node.js** | 20.19+ o 22.12+ (recomendado: la versión LTS actual) | Página (React + Vite) | `node -v` |
| **Git** | cualquiera reciente | Bajar el proyecto y subir los cambios | `git --version` |

No hace falta instalar una base de datos: el Backend usa **SQLite**, que viene con Python (se crea sola en `backend/db.sqlite3`).

## 2. Bajar el proyecto

```bash
git clone https://github.com/Andres56-Subdito/Proyecto-Obstetricia.git
cd Proyecto-Obstetricia
```

## 3. Levantar el Backend (Terminal 1)

```bash
cd backend
python -m venv venv                 # crea el entorno virtual (solo la primera vez)
venv\Scripts\Activate.ps1           # actívalo (PowerShell). Git Bash: source venv/Scripts/activate
pip install -r requirements.txt     # instala Django, DRF, django-filter y django-cors-headers (solo la primera vez)
python manage.py migrate            # crea o actualiza las tablas
python manage.py cargar_datos_demo  # usuarios, cursos y preguntas de ejemplo (se puede repetir sin duplicar)
python manage.py runserver          # deja la API en http://127.0.0.1:8000/api/
```

> Si aparece `No module named 'django'`, el entorno virtual no está activado: la línea de la terminal debe empezar con **`(venv)`**.
> Hay que activarlo cada vez que abres una terminal nueva.

## 4. Levantar la página (Terminal 2, sin cerrar la 1)

```bash
cd frontend
copy .env.example .env.local        # solo la primera vez (Git Bash: cp .env.example .env.local)
npm install                         # solo la primera vez, o cuando cambie package.json
npm run dev                         # deja la página en http://localhost:5173
```

`.env.local` trae `VITE_API_URL=http://127.0.0.1:8000/api`, la dirección del Backend. Si la cambias, reinicia `npm run dev`.

## 5. Usuarios para entrar

`cargar_datos_demo` crea un usuario por rol. La contraseña de los tres es **`demo12345`** (solo para uso local; se cambia
con `python manage.py cargar_datos_demo --password OtraClave123`):

| Correo | Rol | Al entrar va a… |
|---|---|---|
| `alumno@demo.cl` | Alumno | Mi Panel (sus cursos y notas) |
| `profesor@demo.cl` | Profesor | Panel del Profesor (cursos y resultados) |
| `admin@demo.cl` | Administrador | Panel de Administración (cursos, resultados y usuarios) |

## 6. Crear más usuarios

**No hay registro público**: las cuentas las crea el administrador. Hay dos formas:

1. **Desde la página** (lo normal): entra como administrador → **Panel → Usuarios y accesos → Nuevo usuario** → nombre, correo,
   contraseña inicial y rol (Alumno, Profesor o Administrador). En la misma pestaña se cambia el rol de una cuenta o se le
   **revoca el acceso** (la cuenta queda desactivada y ya no puede entrar).
2. **Desde la terminal** (para el primer administrador, por ejemplo en una base de datos vacía), con el `(venv)` activo:
   ```bash
   python manage.py createsuperuser
   ```
   Un superusuario siempre tiene el rol **Administrador** y también entra al panel de Django en <http://127.0.0.1:8000/admin/>.

**Reglas de la contraseña** (las revisa el Backend; si no se cumplen, responde `400` con el motivo):
- mínimo **8 caracteres**;
- que no sea una contraseña **común** (como `12345678` o `password`);
- que **no sea solo números**;
- que no se parezca al nombre o correo de la persona.

**Límite de intentos:** tras **5 contraseñas incorrectas**, esa cuenta queda bloqueada **5 minutos** (la página avisa cuánto
esperar).

---

# Backend

Usa solo **Python, Django, Django REST Framework y el ORM de Django** (sin SQL manual). Base de datos: SQLite.

## Cómo ejecutarlo

**1. Ingresar a la carpeta del Backend**
```bash
cd backend
```

**2. Crear y activar el entorno virtual**
```bash
python -m venv venv
```
```bash
# Windows (PowerShell):
venv\Scripts\Activate.ps1
# Windows (Git Bash):
source venv/Scripts/activate
# Linux / macOS:
source venv/bin/activate
```

**3. Instalar las dependencias**
```bash
pip install -r requirements.txt
```

**4. Aplicar las migraciones** (crea el archivo `db.sqlite3` con las tablas)
```bash
python manage.py migrate
```

**5. Cargar los datos de ejemplo** (3 usuarios de prueba, 12 cursos con contenido y preguntas)
```bash
python manage.py cargar_datos_demo
```
Crea un usuario por rol: `alumno@demo.cl`, `profesor@demo.cl` y `admin@demo.cl`. La contraseña de prueba es `demo12345`
(solo para uso local; se puede cambiar con `--password OtraClave`). Se puede repetir sin duplicar datos.

**6. (Opcional) Crear un superusuario** para entrar al panel `/admin/`. Un superusuario siempre tiene el rol Administrador.
```bash
python manage.py createsuperuser
```

**7. Ejecutar el servidor**
```bash
python manage.py runserver
```

**8. Entrar a la interfaz navegable de Django REST Framework**

Abre <http://127.0.0.1:8000/api/>. El índice es público, pero **todos los endpoints exigen iniciar sesión**:
usa el enlace **Log in** de arriba a la derecha (por ejemplo con `profesor@demo.cl` / `demo12345`).
Después, en cada listado hay un formulario para crear, el botón **Filtros**, y en el detalle de un registro están los
botones para editar (PUT) y eliminar (DELETE). El panel de administración de Django está en <http://127.0.0.1:8000/admin/>.

## Modelos y relaciones

Cada modelo reemplaza una colección que el Frontend tenía en Firebase:

| Modelo | Antes en Firebase | Qué guarda | Relación |
|---|---|---|---|
| `Perfil` | `users` | Rol de cada persona: alumno, profesor o admin | `usuario` → User (uno a uno) |
| `Curso` | `courses` | Cursos (título, imagen, autor, descripción, orden, programa inmersivo…) | — |
| `BloqueContenido` | `courses.teoria / practica` | Bloques del Teórico y del Práctico (en el Práctico, videos 360° con su `.mp4` y guía) | `curso` → Curso |
| `Pregunta` | `courses.practicaTest / prueba` | Preguntas del test práctico y de la Prueba final | `curso` → Curso |
| `Opcion` | `question.options` | Alternativas de cada pregunta (cuál es la correcta) | `pregunta` → Pregunta |
| `Resultado` | `results` | Nota de la Prueba de un alumno y permiso para repetirla | `alumno` → User, `curso` → Curso |
| `ResultadoInmersivo` | `immersiveResults` | Cada evaluación terminada dentro de la experiencia Unity (intentos ilimitados) | `alumno` → User, `curso` → Curso |
| `BloqueInicio` | `siteBlocks` | Bloques «Más información» de la portada | — |
| `TextoSitio` | `siteContent` | Textos editables de la portada | — |

Las relaciones son `ForeignKey` (uno a muchos). En el JSON, cada curso muestra anidados sus `bloques` y `preguntas`,
y cada pregunta sus `opciones`.

## Autenticación y roles

- **Todo exige iniciar sesión.** Sin sesión, la API responde `401`. Con sesión pero sin permiso para esa acción, `403`.
- **Dos formas de autenticarse:** por **sesión** (el enlace *Log in* de la interfaz navegable) o por **token**
  (`POST /api/login/` devuelve el token y el rol; se envía como `Authorization: Token <token>`).
- **El rol** (alumno, profesor o admin) se guarda en la tabla `Perfil` y se lee en `plataforma/permisos.py` con la función
  `obtener_rol()`. `GET /api/usuarios/me/` devuelve quién eres y qué rol tienes.
- Cada usuario nuevo recibe su `Perfil` automáticamente (`plataforma/signals.py`): superusuario → admin, el resto → alumno.
- **Límite de intentos de login (anti fuerza bruta):** tras 5 contraseñas incorrectas, el usuario queda bloqueado 5 minutos
  (la API responde `429`). Protege `/api/login/`, el «Log in» de la interfaz navegable y `/admin/`. La lógica está en
  `plataforma/seguridad.py` y los valores se cambian en `config/settings.py` (`LOGIN_MAX_INTENTOS`, `LOGIN_BLOQUEO_SEGUNDOS`).

| Acción | Alumno | Profesor | Admin |
|---|:-:|:-:|:-:|
| Leer cursos, bloques, preguntas y textos del sitio | ✅ | ✅ | ✅ |
| Rendir el test práctico y la Prueba (1 intento) | ✅ | vista previa | vista previa |
| Ver las respuestas correctas de las preguntas | ❌ | ✅ | ✅ |
| Ver resultados | solo los suyos | todos | todos |
| Crear / editar / borrar cursos, bloques, preguntas, opciones y bloques de inicio | ❌ | ✅ | ✅ |
| Autorizar que un alumno repita la Prueba | ❌ | ✅ | ✅ |
| Cambiar el orden de los cursos | ❌ | ❌ | ✅ |
| Editar los textos del sitio | ❌ | ❌ | ✅ |
| Gestionar usuarios y roles; eliminar resultados | ❌ | ❌ | ✅ |

## Endpoints

Cada recurso tiene el CRUD completo: `GET` (listar), `POST` (crear) en la ruta de lista, y `GET` (ver), `PUT`/`PATCH` (actualizar),
`DELETE` (eliminar) en `/{id}/`.

| Ruta | Qué hace | Quién escribe |
|---|---|---|
| `/api/login/`, `/api/logout/` | Iniciar y cerrar sesión (token) | — |
| `/api/usuarios/` y `/api/usuarios/me/` | Usuarios y roles; `me` = mi perfil | Admin |
| `/api/cursos/` | CRUD de cursos | Profesor y Admin |
| `/api/cursos/{id}/rendir-practica/` | Corrige el test práctico (intentos ilimitados, no guarda) | Todos |
| `/api/cursos/{id}/rendir-prueba/` | Corrige la Prueba y guarda el resultado (1 intento) | Todos |
| `/api/bloques/` | Bloques Teórico / Práctico | Profesor y Admin |
| `/api/preguntas/` y `/api/opciones/` | Preguntas y sus alternativas | Profesor y Admin |
| `/api/resultados/` | Notas; solo `PATCH repeticion_permitida` y `DELETE` | Profesor y Admin / Admin |
| `/api/resultados-inmersivos/` | Resultados de la experiencia Unity; `POST` (a nombre de quien envía) y `DELETE` | Todos / Admin |
| `/api/bloques-inicio/` | Bloques «Más información» de la portada | Profesor y Admin |
| `/api/textos-sitio/` | Textos editables de la portada | Admin |

## Filtros, búsqueda, orden y paginación

Disponibles en todos los listados (se ven con el botón **Filtros** de la interfaz navegable):

| Qué | Cómo | Ejemplo |
|---|---|---|
| Filtrar | `?campo=valor` | `/api/cursos/?es_inmersivo=true` · `/api/bloques/?curso=1&seccion=teoria` |
| Buscar | `?search=texto` | `/api/cursos/?search=lavanda` (busca también en el contenido del curso) |
| Ordenar | `?ordering=campo` | `/api/cursos/?ordering=-titulo` |
| Paginar | `?page=2&page_size=5` | 10 por página por defecto (máximo 100) |

## Validaciones

La API rechaza con `400` (y no guarda) lo que no corresponde: campos obligatorios, largo máximo, URLs y correos inválidos,
valores fuera de las opciones permitidas, **números negativos**, claves foráneas inexistentes, registros repetidos
(un resultado por alumno y curso, correo único), contraseñas débiles, una respuesta correcta por pregunta de opción única,
y las reglas de la Prueba (un solo intento hasta que el profesor lo autorice). Detalle en `backend/plataforma/serializers.py`.

---

# Frontend

Ver [frontend/README.md](frontend/README.md). Se ejecuta con `cd frontend`, `npm install` y `npm run dev`
(antes, copiar `frontend/.env.example` como `frontend/.env.local`).

## Cómo se conectan el Frontend y el Backend

- **CORS:** el Backend autoriza solo el origen de la página (`CORS_ALLOWED_ORIGINS` en `backend/config/settings.py`,
  con la librería `django-cors-headers`). Sin esto, el navegador bloquea las peticiones de `localhost:5173` a `127.0.0.1:8000`.
- **URL de la API como variable de entorno:** la página lee `VITE_API_URL` del archivo `frontend/.env.local`; nunca está
  escrita en el código. En producción solo se cambia esa variable.
- **`fetch`:** todas las peticiones salen de `frontend/src/services/api.js`, que agrega el token de la sesión.
  `frontend/src/services/db.js` traduce los nombres del Backend (`titulo`) a los de la página (`title`).
