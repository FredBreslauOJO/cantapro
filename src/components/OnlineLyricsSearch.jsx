import {supabase} from '../lib/supabase';
import {t} from '../lib/locale.js';
import { useState, useEffect } from 'react';
import { Search, Eye, X, Loader2, User, Music } from 'lucide-react';

export default function OnlineLyricsSearch({ userPlan, onSaveLyrics, onUpgradeClick }) {
  const [trackQuery, setTrackQuery] = useState('');
  const [artistQuery, setArtistQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [activePreviewTab, setActivePreviewTab] = useState('synced');

  const [balance,setBalance] = useState(null);
  useEffect(()=>{let active=true; supabase.rpc('download_balance').then(({data})=>{if(active)setBalance(data)}); return ()=>{active=false}},[]);
  async function request(body){
    const {data:{session}}=await supabase.auth.getSession();
    const response=await fetch('/api/lyrics',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session?.access_token},body:JSON.stringify(body)});
    const data=await response.json();
    if(response.status===409){setSelectedTrack(null);if(data.error==='FREE_DOWNLOADS')setBalance(0);onUpgradeClick();return null}
    if(!response.ok)throw new Error(t('Tente novamente.','Please try again.','Inténtalo de nuevo.'));
    return data;
  }

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!trackQuery.trim()) return;

    setLoading(true);
    setHasSearched(true);
    setResults([]); // Limpa resultados anteriores na hora

    try {
      const data=await request({title:trackQuery.trim(),artist:artistQuery.trim()});
      setResults((data||[]).map(track=>({...track,requestId:crypto.randomUUID()})));
    } catch (err) {
      alert(err.message || t("Não foi possível buscar letras.", "Could not find lyrics.", "No se pudieron buscar letras."));
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (secs) => {
    if (!secs) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const processAndSave = async track => {
    if(isSaving)return;
    setIsSaving(true);
    try {
      const result=await request({trackId:track.id,synced:activePreviewTab==='synced',requestId:track.requestId});
      if(result) await onSaveLyrics(result.id);
    } catch (err) {
      alert(t("Erro ao importar: ", "Import failed: ", "Error al importar: ") + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full bg-white text-black font-sans p-4 max-w-xl mx-auto">

      {/* FORMULÁRIO DE BUSCA INTELIGENTE */}
      {userPlan==='free' && <button type="button" className="mb-4 font-bold" onClick={onUpgradeClick}>{t('Downloads restantes, sem renovação','Downloads left, no reset','Descargas restantes, sin renovación')}: {balance ?? '…'}/5 ↗</button>}
      <form onSubmit={handleSearch} className="mb-6 space-y-3">
        <div className="relative">
          <Music size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
          <input
            type="text"
            required
            value={trackQuery}
            onChange={(e) => setTrackQuery(e.target.value)}
            placeholder={t("Nome da Música (Obrigatório)", "Song title (required)", "Título (obligatorio)")}
            className="w-full pl-10 pr-4 py-3 border-4 border-black outline-none rounded-xl text-sm font-bold bg-gray-50 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
            <input
              type="text"
              value={artistQuery}
              onChange={(e) => setArtistQuery(e.target.value)}
              placeholder={t("Nome do Artista (Opcional, mas recomendado)", "Artist (recommended)", "Artista (recomendado)")}
              className="w-full pl-10 pr-4 py-3 border-4 border-black outline-none rounded-xl text-sm font-bold bg-gray-50 focus:bg-white transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 bg-black text-white rounded-xl border-4 border-black font-black text-xs uppercase tracking-wider shadow-[3px_3px_0px_0px_rgba(234,179,8,1)] active:scale-95 transition-all disabled:opacity-70 flex items-center justify-center min-w-[100px]"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : t("Buscar", "Search", "Buscar")}
          </button>
        </div>
      </form>

      {/* SKELETON LOADER (Feedback visual enquanto a API carrega) */}
      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="p-4 bg-gray-50 border-2 border-gray-100 rounded-xl flex items-center justify-between animate-pulse">
              <div className="space-y-2 w-2/3">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
              <div className="h-10 w-10 bg-gray-200 rounded-lg"></div>
            </div>
          ))}
        </div>
      )}

      {/* RESULTADOS VAZIOS */}
      {!loading && hasSearched && results.length === 0 && (
        <div className="text-center py-10 bg-gray-50 border-2 border-dashed border-gray-300 rounded-2xl">
          <Search size={32} className="mx-auto text-gray-300 mb-3" />
          <p className="text-sm font-black uppercase tracking-tight text-gray-500">{t("Nenhuma letra encontrada", "No lyrics found", "No se encontraron letras")}</p>
          <p className="text-xs font-bold text-gray-400 mt-1">{t("Verifique a grafia ou tente buscar apenas pela música.", "Check spelling or search by title only.", "Revisa la ortografía o busca solo por título.")}</p>
        </div>
      )}

      {/* LISTA DE RESULTADOS REAIS */}
      {!loading && results.length > 0 && (
        <div className="space-y-3">
          {results.map((track) => (
            <div
              key={track.id}
              className="p-4 bg-white border-2 border-gray-200 rounded-xl flex items-center justify-between hover:border-black transition-colors shadow-sm"
            >
              <div className="space-y-1 min-w-0 pr-4">
                <h4 className="font-black text-sm uppercase tracking-tight text-black truncate">{track.trackName}</h4>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-[10px] font-black text-black/60">
                    {formatDuration(track.duration)}
                  </span>
                  {track.syncedLyrics ? (
                    <span className="px-1.5 py-0.5 bg-green-100 border border-green-400 text-green-700 rounded text-[10px] font-black uppercase tracking-wide">
                      {t("SINCRONIZADA", "SYNCED", "SINCRONIZADA")}
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-gray-800 text-white rounded text-[10px] font-black uppercase tracking-wide">
                      {t("Simples", "Plain", "Simple")}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-black/50 mt-1 truncate">
                  {track.artistName} {track.albumName ? `• ${track.albumName}` : ''}
                </p>
              </div>

              <button aria-label={t("Visualizar letra", "View lyrics", "Ver letra")}
                onClick={() => {
                  setSelectedTrack(track);
                  setActivePreviewTab(track.syncedLyrics ? 'synced' : 'plain');
                }}
                className="p-2.5 bg-black text-white border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all flex-shrink-0"
              >
                <Eye size={20} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* MODAL DE PREVIEW */}
      {selectedTrack && (
        <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border-4 border-black w-full max-w-lg rounded-3xl overflow-hidden flex flex-col max-h-[85vh] shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">

            <div className="p-4 border-b-2 border-gray-200 flex items-center justify-between">
              <h3 className="font-black text-base uppercase text-black">{t("Prévia", "Preview", "Vista previa")}</h3>
              <button aria-label={t("Fechar", "Close", "Cerrar")} onClick={() => !isSaving && setSelectedTrack(null)} disabled={isSaving} className="p-1 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>

            <div className="px-4 pt-3 flex gap-2 bg-gray-50 border-b border-gray-200">
              {selectedTrack.syncedLyrics && (
                <button
                  onClick={() => !isSaving && setActivePreviewTab('synced')}
                  className={`px-4 py-2 text-xs font-black uppercase tracking-widest rounded-t-xl transition-all border-t-2 border-x-2 ${activePreviewTab === 'synced' ? 'bg-white border-black text-black' : 'bg-transparent border-transparent text-black/40'}`}
                >
                  {t("SINCRONIZADA", "SYNCED", "SINCRONIZADA")}
                </button>
              )}
              <button
                onClick={() => !isSaving && setActivePreviewTab('plain')}
                className={`px-4 py-2 text-xs font-black uppercase tracking-widest rounded-t-xl transition-all border-t-2 border-x-2 ${activePreviewTab === 'plain' || !selectedTrack.syncedLyrics ? 'bg-white border-black text-black' : 'bg-transparent border-transparent text-black/40'}`}
              >
                {t("SIMPLES", "PLAIN", "SIMPLE")}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-gray-50/50 font-mono text-xs text-black/80 space-y-1 relative">
              <pre className="whitespace-pre-wrap font-sans font-bold leading-relaxed">
                {activePreviewTab === 'synced' ? selectedTrack.syncedLyrics : selectedTrack.plainLyrics}
              </pre>
            </div>

            <div className="p-4 border-t border-gray-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-[10px] font-bold text-black/30 uppercase tracking-widest text-center sm:text-left">
                {t("Letras fornecidas por LRCLIB", "Lyrics from LRCLIB", "Letras de LRCLIB")}
              </span>
              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  onClick={() => setSelectedTrack(null)}
                  disabled={isSaving}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-gray-200 text-black text-xs font-black uppercase tracking-wider rounded-xl border-2 border-black disabled:opacity-50 active:scale-95"
                >
                  {t("Fechar", "Close", "Cerrar")}
                </button>
                <button
                  onClick={() => balance===0 ? (setSelectedTrack(null),onUpgradeClick()) : processAndSave(selectedTrack)}
                  disabled={isSaving}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-black text-white text-xs font-black uppercase tracking-wider rounded-xl border-2 border-black shadow-[2px_2px_0px_0px_rgba(34,197,94,1)] disabled:opacity-70 disabled:cursor-not-allowed active:scale-95"
                >
                  {isSaving ? t("Importando...", "Importing…", "Importando…") : t("Salvar no App", "Save to library", "Guardar en biblioteca")}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
