// =====================================================================
// HOOKS QUE TRAEN LOS DATOS DE LA API A LAS PANTALLAS
// =====================================================================
// Cada hook devuelve { data, loading, error }, igual que antes, así las pantallas no cambian.
//
// La API no avisa sola cuando algo cambia. Por eso api.js emite el aviso
// 'api:cambio' después de cada POST, PATCH o DELETE, y aquí cada hook lo escucha y vuelve a pedir sus datos.
// =====================================================================
import { useEffect, useState } from 'react';
import {
  obtenerCursos, obtenerCurso, obtenerBloquesInicio, obtenerResultados, obtenerResultado,
  obtenerResultadosInmersivos, obtenerUsuarios,
} from '../services/db';

// `cargar` = función que pide los datos (o null para no pedir nada).
// `clave`  = identifica qué se está pidiendo; si cambia (otro curso, otro usuario), se vuelve a pedir.
const useApi = (cargar, clave) => {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  useEffect(() => {
    if (!cargar) {
      setState({ data: null, loading: false, error: null });
      return undefined;
    }
    let activo = true; // evita actualizar una pantalla que ya se cerró
    setState((s) => ({ ...s, loading: true }));
    const pedir = () =>
      cargar()
        .then((data) => activo && setState({ data, loading: false, error: null }))
        .catch((error) => {
          console.error('Error al pedir datos a la API:', error);
          if (activo) setState({ data: null, loading: false, error });
        });
    pedir();
    window.addEventListener('api:cambio', pedir); // se guardó algo: recargar
    return () => {
      activo = false;
      window.removeEventListener('api:cambio', pedir);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  return state;
};

export const useCourses = () => useApi(obtenerCursos, 'cursos');
export const useCourse = (id) => useApi(id ? () => obtenerCurso(id) : null, `curso-${id}`);
export const useSiteBlocks = () => useApi(obtenerBloquesInicio, 'bloques-inicio');
// El Backend ya filtra por rol (el alumno solo recibe los suyos); `isStaff` solo distingue la clave.
export const useResults = (user, isStaff) =>
  useApi(user ? obtenerResultados : null, `resultados-${user?.uid}-${isStaff}`);
// Resultado de la prueba final de quien inició sesión en un curso (pasa user=null para no pedirlo).
export const useResult = (user, courseId) =>
  useApi(user ? () => obtenerResultado(courseId) : null, `resultado-${user?.uid}-${courseId}`);
// Resultados de la experiencia inmersiva (modo escritorio).
export const useImmersiveResults = (user, isStaff) =>
  useApi(user ? obtenerResultadosInmersivos : null, `inmersivos-${user?.uid}-${isStaff}`);
export const useUsers = (enabled) => useApi(enabled ? obtenerUsuarios : null, `usuarios-${enabled}`);
