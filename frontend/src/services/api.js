// =====================================================================
// CONEXIÓN CON EL BACKEND (API REST de Django)
// =====================================================================
// Este es el ÚNICO archivo que hace peticiones HTTP (fetch) al Backend.
// Todas las funciones de services/db.js lo usan, así el token, los errores
// y la URL de la API se manejan en un solo lugar.
//
// - La URL de la API viene de la variable de entorno VITE_API_URL (archivo .env.local),
//   nunca escrita en el código: en producción solo se cambia esa variable.
// - El token de la sesión se guarda en localStorage y se envía en cada petición
//   en la cabecera  Authorization: Token <token>
// =====================================================================

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, ''); // sin barra al final
const CLAVE_TOKEN = 'sentir_nacer_token';

// Si falta VITE_API_URL, App.jsx muestra una pantalla de ayuda en vez de romperse.
export const apiConfigurada = Boolean(API_URL);

export const leerToken = () => localStorage.getItem(CLAVE_TOKEN);
export const guardarToken = (token) =>
  token ? localStorage.setItem(CLAVE_TOKEN, token) : localStorage.removeItem(CLAVE_TOKEN);

// Avisos que se envían al resto de la página:
//   'api:cambio'          -> se guardó algo (POST, PATCH, DELETE): las pantallas vuelven a pedir sus datos,
//                            porque la API no avisa sola cuando cambian los datos.
//   'api:sesion-expirada' -> el Backend rechazó el token (401): AuthContext cierra la sesión.
const avisar = (nombre) => window.dispatchEvent(new Event(nombre));
// Para guardados de varias peticiones seguidas (ej. una pregunta y sus opciones): se avisa una sola vez al final.
export const avisarCambio = () => avisar('api:cambio');

// api('/cursos/') hace la petición, agrega el token y devuelve el JSON de la respuesta.
// Si el Backend responde con error, lanza un Error con:
//   .status -> el código HTTP (400, 401, 403, 404, 429...) o 0 si no hubo conexión
//   .datos  -> el JSON del error que mandó Django (por ejemplo { titulo: ['Este campo es obligatorio.'] })
export async function api(ruta, { method = 'GET', body, silencioso = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = leerToken();
  if (token) headers.Authorization = `Token ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${ruta}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // fetch solo falla así cuando no hay conexión: el Backend está apagado, la URL está mal o CORS lo bloqueó.
    const error = new Error('No hay conexión con el servidor.');
    error.status = 0;
    throw error;
  }

  const datos = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) {
      guardarToken(null); // el token ya no sirve (se cerró la sesión en otro lado)
      avisar('api:sesion-expirada');
    }
    const error = new Error(mensajeDeError(datos) || `Error ${response.status}`);
    error.status = response.status;
    error.datos = datos;
    throw error;
  }

  if (method !== 'GET' && !silencioso) avisar('api:cambio');
  return datos;
}

// Convierte el JSON de error de Django en un texto para mostrar.
//   { detail: 'texto' }              -> 'texto'
//   { titulo: ['Obligatorio.'] }     -> 'titulo: Obligatorio.'
//   { non_field_errors: ['texto'] }  -> 'texto'
export function mensajeDeError(datos) {
  if (!datos || typeof datos !== 'object') return '';
  if (typeof datos.detail === 'string') return datos.detail;
  return Object.entries(datos)
    .map(([campo, valor]) => {
      const texto = Array.isArray(valor) ? valor.join(' ') : String(valor);
      return campo === 'non_field_errors' ? texto : `${campo}: ${texto}`;
    })
    .join(' · ');
}

// Los listados de la API vienen paginados: { count, next, previous, results: [...] }.
// Esta función pide todas las páginas y devuelve una sola lista.
export async function listarTodo(ruta) {
  const separador = ruta.includes('?') ? '&' : '?';
  let pagina = 1;
  let todos = [];
  for (;;) {
    const datos = await api(`${ruta}${separador}page=${pagina}&page_size=100`);
    todos = todos.concat(datos.results);
    if (!datos.next) return todos;
    pagina += 1;
  }
}
