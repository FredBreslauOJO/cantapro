import {t} from '../lib/locale.js';
export async function requireResult(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message || t("Não foi possível salvar. Tente novamente.", "Could not save. Try again.", "No se pudo guardar. Inténtalo de nuevo."));
  return data;
}
export async function fetchAll(makeQuery) {
  const rows = [];
  const pageSize = 100;
  for (let from = 0; ; from += pageSize) {
    const page = await requireResult(makeQuery().range(from, from + pageSize - 1));
    if (!Array.isArray(page)) throw new Error(t("Resposta de dados inválida.", "Invalid data response.", "Respuesta de datos no válida."));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}
