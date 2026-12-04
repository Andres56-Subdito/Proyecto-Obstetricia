// =====================================================================
// CONTEXTO DEL CMS INTERNO (textos editables de la página de inicio)
// =====================================================================
// Funciona así:
//   1) Cada texto de la portada se escribe en el código con un identificador y un valor original:
//        <EditableText id="hero_title" def="Texto original" />
//   2) Aquí se piden a la API los textos guardados (GET /api/textos-sitio/) como { clave: valor }.
//      Si existe un valor guardado para ese `id`, se muestra ese; si no, el original.
//   3) El ADMINISTRADOR puede activar el "Modo edición": los textos quedan resaltados y, al
//      hacer clic en uno, se abre un editor que guarda el cambio en la API.
// =====================================================================
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { obtenerTextosSitio } from '../services/db';
import SiteEditorModal from '../components/SiteEditorModal';

export const SiteContentContext = createContext({
  texts: {}, editMode: false, setEditMode: () => {}, openEditor: () => {},
});
export const useSiteContent = () => useContext(SiteContentContext);

export const SiteContentProvider = ({ children }) => {
  const { user, isAdmin } = useAuth();
  const [texts, setTexts] = useState({}); // { clave: valor } guardado en el Backend
  const [editRequested, setEditMode] = useState(false); // el admin activó el modo edición
  const [editing, setEditing] = useState(null); // elemento que se está editando ahora (o null)

  // Solo se piden cuando hay una sesión iniciada (la API lo exige), y se vuelven a pedir
  // cada vez que se guarda algo (aviso 'api:cambio' de api.js).
  useEffect(() => {
    if (!user) return undefined;
    let activo = true;
    const pedir = () =>
      obtenerTextosSitio()
        .then((data) => activo && setTexts(data))
        .catch((err) => console.error('No se pudieron leer los textos del sitio:', err));
    pedir();
    window.addEventListener('api:cambio', pedir);
    return () => {
      activo = false;
      window.removeEventListener('api:cambio', pedir);
    };
  }, [user]);

  // Aunque alguien manipule el estado, solo el administrador puede estar en modo edición.
  const editMode = isAdmin && editRequested;

  return (
    <SiteContentContext.Provider value={{ texts: user ? texts : {}, editMode, setEditMode, openEditor: setEditing }}>
      {children}
      {editing && <SiteEditorModal item={editing} onClose={() => setEditing(null)} />}
    </SiteContentContext.Provider>
  );
};
