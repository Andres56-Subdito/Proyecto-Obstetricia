// =====================================================================
// CONTEXTO DE AUTENTICACIÓN (login con token contra la API de Django)
// =====================================================================
// - POST /api/login/ valida el correo y la contraseña y devuelve un TOKEN + los datos de la persona
//   (nombre y ROL). El token se guarda en localStorage y api.js lo envía en cada petición.
// - Al recargar la página, si hay un token guardado, GET /api/usuarios/me/ dice quién es y qué rol tiene.
// - Si la cuenta no tiene rol o fue desactivada, el Backend responde 403/401 y no se puede entrar.
// - NO existe registro público: las cuentas las crea el Administrador (Panel > Usuarios).
// - Cualquier componente puede leer `user`, `isStaff`, `isAdmin` con:  const { user } = useAuth();
// =====================================================================
import React, { createContext, useContext, useEffect, useState } from 'react';
import { guardarToken, leerToken } from '../services/api';
import { cerrarSesion, iniciarSesion, obtenerSesion } from '../services/db';
import { ROLES } from '../constants';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  // Solo hay algo que esperar si quedó un token guardado de una visita anterior.
  const [loading, setLoading] = useState(() => Boolean(leerToken()));

  // Al abrir la página: si quedó un token guardado, se recupera la sesión con /usuarios/me/.
  useEffect(() => {
    if (!leerToken()) return;
    obtenerSesion()
      .then(setUser)
      .catch((err) => {
        console.error('No se pudo recuperar la sesión:', err);
        if (err.status === 401 || err.status === 403) guardarToken(null); // token vencido o sin acceso
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // Si el Backend rechaza el token en cualquier petición (401), se cierra la sesión en la página.
  useEffect(() => {
    const alExpirar = () => setUser(null);
    window.addEventListener('api:sesion-expirada', alExpirar);
    return () => window.removeEventListener('api:sesion-expirada', alExpirar);
  }, []);

  // Inicio de sesión. Si algo falla, el error (con su .status) llega a AuthForm para mostrar el mensaje.
  const login = async (email, password) => {
    const { token, user: perfil } = await iniciarSesion(email, password);
    if (!Object.values(ROLES).includes(perfil.role)) {
      const err = new Error('La cuenta no tiene un perfil habilitado');
      err.status = 403;
      throw err;
    }
    guardarToken(token);
    setUser(perfil);
    return perfil;
  };

  // Cierre de sesión: el Backend borra el token y la página lo olvida.
  const logout = async () => {
    try {
      await cerrarSesion();
    } catch (err) {
      console.error('No se pudo cerrar la sesión en el servidor:', err);
    }
    guardarToken(null);
    setUser(null);
  };

  const isAdmin = user?.role === ROLES.ADMIN;
  const isStaff = user?.role === ROLES.PROFESOR || isAdmin; // profesor o administrador

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isStaff, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};
