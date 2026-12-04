// =====================================================================
// CUESTIONARIO REUTILIZABLE (estilo Google Forms)
// =====================================================================
// Se usa en DOS lugares con reglas distintas (las controla la prop `isFinal`):
//
//   PRÁCTICO  -> isFinal={false}, field="practicaTest"
//                Intentos ILIMITADOS. No se guarda nota ni se bloquea nada.
//
//   PRUEBA    -> isFinal={true},  field="prueba"   (examen final)
//                UN solo intento. Al enviar, el BACKEND corrige y guarda el resultado, y la prueba
//                queda BLOQUEADA. Solo si el profesor activa el interruptor "Repetir"
//                (Panel > Resultados) el alumno podrá rendirla otra vez.
//                (Los profesores/admin pueden probarla siempre sin que se guarde nada.)
//
// Las preguntas vienen dentro del curso (GET /api/cursos/{id}/): [{ id, text, type, options, optionIds, correct }]
// LA CORRECCIÓN LA HACE EL SERVIDOR (POST /api/cursos/{id}/rendir-prueba/): el alumno no recibe cuáles son
// las respuestas correctas, así no las puede ver en el código de la página. El Backend devuelve la nota y,
// por cada pregunta, si estuvo correcta o no.
// =====================================================================
import React, { useEffect, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, CheckCircle2, XCircle, Lock, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResult } from '../hooks/useApi';
import { saveQuestion, deleteQuestion, submitQuiz } from '../services/db';
import QuestionFormModal, { QUESTION_TYPES } from './QuestionFormModal';
import { PASS_PERCENT, FINAL_EXAM_TIME_LIMIT_MIN } from '../constants';

const formatTime = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const QuizSection = ({ course, field, isFinal }) => {
  const { user, isStaff } = useAuth();
  const questions = course[field] || [];

  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null); // { score, total, percent, detalle } tras enviar
  const [sending, setSending] = useState(false);
  const [saveError, setSaveError] = useState(null); // mensaje si el envío falló
  const [modal, setModal] = useState(null); // null | {} (nueva) | { question } (editar)

  // Solo el alumno rindiendo la PRUEBA final queda registrado y sujeto al bloqueo.
  const tracked = isFinal && !isStaff;
  const { data: saved, loading: loadingSaved } = useResult(tracked ? user : null, course.id);

  // BLOQUEO: ya rindió la prueba y el profesor NO autorizó repetirla.
  const locked = tracked && !!saved && saved.retakeAllowed !== true && !result;
  // ¿Puede volver a intentar después de ver su resultado?
  // Práctico: siempre. Prueba: solo si el profesor lo autorizó (o es staff probando).
  const canRetry = !isFinal || isStaff || saved?.retakeAllowed === true;

  // ----- Envío y corrección (en el servidor) -----
  const submit = async () => {
    if (sending || result) return;
    setSending(true);
    setSaveError(null);
    try {
      // El Backend corrige; en la Prueba final también guarda el resultado y la bloquea.
      setResult(await submitQuiz(course.id, field, questions, answers));
    } catch (err) {
      console.error('No se pudo enviar la prueba:', err);
      // 403 = ya la rindió y el profesor no autorizó otro intento (el Backend lo impide aunque se manipule la página).
      setSaveError(err.status === 403 ? err.message : 'No se pudo enviar tu prueba. Revisa tu conexión e inténtalo de nuevo.');
    }
    setSending(false);
  };
  // Guardamos la versión más reciente de submit para que el temporizador siempre use las respuestas actuales.
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });

  const retry = () => {
    setAnswers({});
    setResult(null);
    setSaveError(null);
    setSecondsLeft(FINAL_EXAM_TIME_LIMIT_MIN * 60); // reinicia el contador del nuevo intento
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submit();
  };

  // ----- Temporizador (solo PRUEBA final y solo si FINAL_EXAM_TIME_LIMIT_MIN > 0) -----
  const formVisible = questions.length > 0 && !result && !locked && !(tracked && loadingSaved);
  const timed = tracked && FINAL_EXAM_TIME_LIMIT_MIN > 0 && formVisible;
  const [secondsLeft, setSecondsLeft] = useState(FINAL_EXAM_TIME_LIMIT_MIN * 60);

  // Cuenta regresiva: resta un segundo por segundo mientras el formulario está visible.
  useEffect(() => {
    if (!timed) return undefined;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [timed]);

  // Se acabó el tiempo: se envía automáticamente lo que haya respondido.
  useEffect(() => {
    if (timed && secondsLeft === 0) submitRef.current();
  }, [timed, secondsLeft]);

  // ----- CRUD de preguntas (solo profesor/admin) -----
  // Cada pregunta es una fila en /api/preguntas/ y cada alternativa una fila en /api/opciones/.
  const handleSaveQuestion = (data) => saveQuestion(course.id, field, data, modal.question);
  const handleDeleteQuestion = async (q) => {
    if (!window.confirm('¿Eliminar esta pregunta?')) return;
    try {
      await deleteQuestion(q.id);
    } catch (err) {
      console.error(err);
      window.alert(`No se pudo eliminar: ${err.message}`);
    }
  };

  // ----- Respuestas del alumno -----
  const setAnswer = (qid, value) => setAnswers({ ...answers, [qid]: value });
  const toggleMulti = (qid, i) => {
    const current = answers[qid] || [];
    setAnswer(qid, current.includes(i) ? current.filter((x) => x !== i) : [...current, i]);
  };
  // Resaltar la opción correcta solo es posible si se conoce: el profesor/admin sí la recibe; el alumno no.
  const knowsCorrect = (q) => q.correct.length > 0;
  const highlightCorrect = (q, i) => result && q.type !== 'text' && knowsCorrect(q) && q.correct.includes(i);

  return (
    <div>
      {/* Resultado recién enviado */}
      {result && (
        <div className={`rounded-lg shadow-sm p-6 mb-4 border-l-4 ${result.percent >= PASS_PERCENT ? 'bg-green-50 border-green-500' : 'bg-amber-50 border-amber-500'}`}>
          <h2 className="text-xl font-semibold text-gray-900">
            {result.total ? `Obtuviste ${result.score} de ${result.total} (${result.percent}%)` : 'Respuestas enviadas'}
          </h2>
          {result.total > 0 && (
            <p className="text-sm text-gray-700 mt-1">
              {result.percent >= PASS_PERCENT ? '¡Aprobado! Buen trabajo.' : `Necesitas ${PASS_PERCENT}% para aprobar.`}
            </p>
          )}
          {canRetry ? (
            <button onClick={retry} className="mt-3 text-sm text-primary font-medium hover:underline">Volver a intentar</button>
          ) : (
            <p className="text-sm text-gray-500 mt-2">Esta prueba solo se rinde una vez. Si necesitas repetirla, tu profesor debe autorizarlo.</p>
          )}
        </div>
      )}

      {/* PRUEBA BLOQUEADA: ya la rindió y el profesor no autorizó un nuevo intento */}
      {locked && (
        <div className="bg-white rounded-lg shadow-sm p-6 border-l-4 border-gray-400">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
            <Lock size={20} className="text-gray-500" /> Ya rendiste esta prueba
          </h2>
          <p className="text-gray-700 mt-2">
            Tu resultado: <strong>{saved.score} de {saved.total} ({saved.percent}%)</strong>
            {saved.attempts > 1 && <span className="text-gray-500"> · intento {saved.attempts}</span>}
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Para volver a rendirla, tu profesor debe autorizar un nuevo intento.
          </p>
        </div>
      )}

      {tracked && loadingSaved && <p className="text-center text-gray-500 p-6">Cargando...</p>}

      {/* Contador regresivo (solo si se configuró un límite de tiempo) */}
      {timed && (
        <div className={`sticky top-16 z-30 mb-4 flex items-center justify-end gap-2 text-sm font-semibold ${secondsLeft <= 60 ? 'text-red-600' : 'text-primary-dark'}`}>
          <span className="bg-white rounded-full shadow px-4 py-1.5 flex items-center gap-2">
            <Clock size={16} /> Tiempo restante: {formatTime(secondsLeft)}
          </span>
        </div>
      )}

      {/* Botón de preguntas (solo staff) */}
      {isStaff && (
        <div className="flex justify-end mb-4">
          <button
            onClick={() => setModal({})}
            className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md transition-colors"
          >
            <Plus size={18} /> Agregar pregunta
          </button>
        </div>
      )}

      {questions.length === 0 && !locked ? (
        <p className="text-gray-500 bg-white rounded-lg p-8 text-center shadow-sm">Aún no hay preguntas.</p>
      ) : (
        !locked && !(tracked && loadingSaved) && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {questions.map((q, n) => {
              // Lo dice el servidor: true/false, o null si no se corrige (respuesta corta).
              const ok = result && q.id in result.detalle ? result.detalle[q.id] : null;
              return (
                <fieldset key={q.id} disabled={!!result} className="bg-white rounded-lg shadow-sm p-6 relative focus-within:border-l-4 focus-within:border-primary">
                  {isStaff && (
                    <div className="absolute top-4 right-4 flex gap-3">
                      <button type="button" onClick={() => setModal({ question: q })} aria-label="Editar pregunta" className="text-primary hover:text-primary-dark"><Pencil size={18} /></button>
                      <button type="button" onClick={() => handleDeleteQuestion(q)} aria-label="Eliminar pregunta" className="text-red-500 hover:text-red-700"><Trash2 size={18} /></button>
                    </div>
                  )}

                  <legend className="sr-only">Pregunta {n + 1}</legend>
                  <p className="text-base font-medium text-gray-900 mb-1 pr-16">{n + 1}. {q.text}</p>
                  <p className="text-xs text-gray-400 mb-4">{QUESTION_TYPES[q.type]}</p>

                  {q.type === 'text' ? (
                    <input
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswer(q.id, e.target.value)}
                      placeholder="Tu respuesta"
                      className="w-full sm:w-2/3 border-0 border-b border-gray-300 focus:border-primary focus:ring-0 outline-none py-1 bg-transparent"
                    />
                  ) : (
                    <div className="space-y-2">
                      {q.options.map((opt, i) => (
                        <label
                          key={i}
                          className={`flex items-center gap-3 rounded px-2 py-1.5 cursor-pointer hover:bg-purple-50 ${highlightCorrect(q, i) ? 'bg-green-50' : ''}`}
                        >
                          <input
                            type={q.type === 'single' ? 'radio' : 'checkbox'}
                            name={q.id}
                            className="accent-[#9D508D]"
                            checked={q.type === 'single' ? answers[q.id] === i : (answers[q.id] || []).includes(i)}
                            onChange={() => (q.type === 'single' ? setAnswer(q.id, i) : toggleMulti(q.id, i))}
                          />
                          <span className="text-gray-700">{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {result && ok !== null && (
                    <p className={`flex items-center gap-1.5 text-sm font-medium mt-3 ${ok ? 'text-green-600' : 'text-red-500'}`}>
                      {ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                      {ok ? 'Correcta' : knowsCorrect(q) ? 'Incorrecta (las respuestas correctas están resaltadas)' : 'Incorrecta'}
                    </p>
                  )}
                </fieldset>
              );
            })}

            {saveError && <p className="text-sm text-red-600">{saveError}</p>}

            {!result && (
              <button
                type="submit"
                disabled={sending}
                onClick={(e) => {
                  // En la prueba final el envío es definitivo: pedimos confirmación.
                  if (tracked && !window.confirm('Solo tienes un intento. ¿Enviar la prueba ahora?')) e.preventDefault();
                }}
                className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-md font-medium transition-colors disabled:opacity-50"
              >
                {sending ? 'Enviando...' : 'Enviar'}
              </button>
            )}
          </form>
        )
      )}

      {modal && (
        <QuestionFormModal question={modal.question} onSave={handleSaveQuestion} onClose={() => setModal(null)} />
      )}
    </div>
  );
};

export default QuizSection;
