# Frontend — Sentir Nacer

React + Vite + Tailwind. Obtiene todos sus datos de la API de Django de `../backend` con `fetch`.

## Cómo ejecutarlo

1. Levanta el Backend (ver el `README.md` de la raíz): `python manage.py runserver` en `backend/`.
2. En esta carpeta, copia `.env.example` como `.env.local`. Trae `VITE_API_URL=http://127.0.0.1:8000/api`, la dirección de la API.
3. Instala y ejecuta:

```bash
npm install
npm run dev
```

La página queda en <http://localhost:5173>. **El Backend y la página deben estar corriendo a la vez.**
El Backend solo acepta peticiones de esta página porque la autoriza con CORS (`CORS_ALLOWED_ORIGINS` en `backend/config/settings.py`).

La configuración, el mapa del código y la guía de personalización están en [GUIA_PERSONALIZACION.md](GUIA_PERSONALIZACION.md).

## Cómo se conecta con el Backend

| Archivo | Qué hace |
|---|---|
| `src/services/api.js` | El único lugar con `fetch`: usa `VITE_API_URL`, envía el token (`Authorization: Token ...`) y convierte los errores del Backend en mensajes |
| `src/services/db.js` | Funciones de datos (cursos, bloques, preguntas, resultados, usuarios, portada) y traductores de nombres (`titulo` ↔ `title`) |
| `src/hooks/useApi.js` | Entrega los datos a las pantallas y los vuelve a pedir después de cada guardado |
| `src/context/AuthContext.jsx` | Inicio de sesión con token (`/api/login/`, `/api/usuarios/me/`, `/api/logout/`) |

## Realidad inmersiva y Práctico con videos 360°

- **Realidad inmersiva** (`/curso/:id/inmersivo`): los cursos marcados como inmersivos abren la experiencia Unity, con visor
  Meta Quest o en el navegador sin visor (modo escritorio). Su versión web (WebGL) va en `public/unity/`
  (ver [public/unity/README.md](public/unity/README.md)). Esa build no se sube a git porque es pesada.
  Los resultados de las evaluaciones hechas dentro de Unity se guardan en `/api/resultados-inmersivos/`.
- **Práctico**: galería de videos 360° (`src/components/Practica360.jsx`). «Ver video» abre YouTube; «Ver en VR» reproduce el
  `.mp4` con three.js + WebXR (`src/components/Video360Viewer.jsx`). Estos dos botones no llaman al Backend. Los videos
  incluidos están en `src/data/videos360.js`; los que agregan los profesores se guardan en `/api/bloques/`.
