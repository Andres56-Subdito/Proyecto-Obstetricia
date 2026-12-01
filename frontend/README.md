# Frontend — Sentir Nacer

React + Vite + Tailwind. Ejecución:

```bash
npm install
npm run dev
```

Necesita `frontend/.env.local` con las claves de Firebase (plantilla: `.env.example`).
La configuración y la guía de personalización están en [GUIA_PERSONALIZACION.md](GUIA_PERSONALIZACION.md).

## Realidad inmersiva y Práctico con videos 360°

- **Realidad inmersiva** (`/curso/:id/inmersivo`): los cursos marcados como inmersivos abren la experiencia Unity, con visor
  Meta Quest o en el navegador sin visor (modo escritorio). Su versión web (WebGL) va en `public/unity/`
  (ver [public/unity/README.md](public/unity/README.md)). Esa build no se sube a git porque es pesada.
- **Práctico**: galería de videos 360° (`src/components/Practica360.jsx`). «Ver video» abre YouTube; «Ver en VR» reproduce el
  `.mp4` con three.js + WebXR (`src/components/Video360Viewer.jsx`). Los videos incluidos están en `src/data/videos360.js`.

> La conexión con la API de `../backend` se está haciendo en la Unidad IV (EVA3).
