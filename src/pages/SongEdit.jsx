import {t} from '../lib/locale.js';
import { requireResult } from '../lib/data';
import { userCache, readCache, invalidateContent } from '../lib/userCache';
import { getOfflineSnapshot } from '../lib/offline';
import { useState, useEffectEvent, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Download, Trash2, Check, Clock } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/AuthContext";
import PaywallModal from "../components/PaywallModal";
import LoadingScreen from "../components/LoadingScreen";

export default function SongEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, plan, isOnline, contentVersion } = useAuth();
  const isNew = id === "new";

  // CARREGAMENTO DO RASCUNHO (Síncrono para garantir que os dados apareçam na hora)
  const getInitialDraft = () => {
    if (isNew) {
      const draft = userCache.getItem(user?.id, 'canta_song_draft');
      if (draft) {
        try { return JSON.parse(draft); } catch { /* Ignore corrupt legacy drafts. */ }
      }
    }
    return null;
  };
  const draft = getInitialDraft();

  const [editing, setEditing] = useState(isNew && isOnline);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);

  const [toast, setToast] = useState({ show: false, message: "" });
  const showToast = (message) => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: "" }), 3000);
  };

  // ESTADOS INICIAIS (Puxam o rascunho se for uma música nova)
  const [title, setTitle] = useState(draft?.title || "");
  const [artist, setArtist] = useState(draft?.artist || "");
  const [durationMin, setDurationMin] = useState(draft?.durationMin || "0");
  const [durationSec, setDurationSec] = useState(draft?.durationSec || "0");
  const [lyrics, setLyrics] = useState(draft?.lyrics || "");

  // SALVAMENTO AUTOMÁTICO DO RASCUNHO
  const loadForEffect = useEffectEvent(() => { if (!editing) void loadSong(); });
  useEffect(() => {
    if (isNew) {
      const currentDraft = { title, artist, durationMin, durationSec, lyrics };
      userCache.setItem(user?.id, 'canta_song_draft', JSON.stringify(currentDraft));
    }
  }, [title, artist, durationMin, durationSec, lyrics, isNew, user?.id]);

  useEffect(() => {
    if (!isNew && user) {
      loadForEffect();
    }
  }, [id, user, isNew, isOnline, contentVersion]);

  const loadSong = async () => {
    const snapshot = getOfflineSnapshot(user.id);
    const cached = JSON.stringify(snapshot ? snapshot.songs.find(song => song.id === id) :
      readCache(user.id, `canta_song_single_${id}`) || readCache(user.id, 'canta_songs_offline', []).find(song => song.id === id));
    if (cached && cached !== 'null') {
      try {
        const parsed = JSON.parse(cached);
        setTitle(parsed.title || "");
        setArtist(parsed.artist || "");
        const totalSec = parsed.duration_seconds || 0;
        setDurationMin(String(Math.floor(totalSec / 60)));
        setDurationSec(String(totalSec % 60));
        setLyrics(parsed.lyrics_text || "");
        setLoading(false);
        return;
      } catch (e) {
        console.error(e);
      }
    } else {
      setLoading(true);
    }

    if (!isOnline) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.from('songs').select('*').eq('id', id).single();
      if (data && !error) {
        setTitle(data.title || "");
        setArtist(data.artist || "");
        const totalSec = data.duration_seconds || 0;
        setDurationMin(String(Math.floor(totalSec / 60)));
        setDurationSec(String(totalSec % 60));
        setLyrics(data.lyrics_text || "");

        userCache.setItem(user?.id, `canta_song_single_${id}`, JSON.stringify(data));
      }
    } catch {
      console.error(t("Offline: Usando a cópia local desta música.", "Offline. Using your saved copy.", "Sin conexión. Usando la copia local."));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!isOnline) return;
    setSaving(true);
    const totalSec = (parseInt(durationMin) || 0) * 60 + (parseInt(durationSec) || 0);
    const songData = {
      title,
      artist,
      duration_seconds: totalSec,
      lyrics_text: lyrics,
      ...(isNew ? { owner_id: user.id, created_by: user.email } : {})
    };

    try {
      if (isNew) {
        if (plan === 'free') {
          const { count, error } = await supabase.from('songs').select('id', { count: 'exact', head: true }).eq('owner_id', user.id);
          if (error) throw error;
          if (count >= 10) { setIsPaywallOpen(true); return; }
        }
        const saved = await requireResult(supabase.from('songs').insert([songData]).select('*').single());
        invalidateContent(user.id, [], { song: saved });
        userCache.removeItem(user?.id, 'canta_song_draft'); // Limpa rascunho com sucesso
        navigate("/songs");
      } else {
        const saved = await requireResult(supabase.from('songs').update(songData).eq('id', id).select('*').single());
        invalidateContent(user.id, [id], { song: saved });
        userCache.setItem(user?.id, `canta_song_single_${id}`, JSON.stringify(saved));
        setEditing(false);
      }
    } catch (err) {
      alert(t("Erro ao salvar letra: ", "Could not save lyrics: ", "Error al guardar la letra: ") + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isOnline) return;
    if (!window.confirm(t("Remover esta música?", "Remove this song?", "¿Eliminar esta canción?"))) return;
    try {
      await requireResult(supabase.from('songs').delete().eq('id', id).select('id').single());
      invalidateContent(user.id, [id], { deletedSongIds: [id] });
      userCache.removeItem(user?.id, `canta_song_single_${id}`);
    } catch (error) { alert(error.message); return; }
    navigate("/songs");
  };

  const handleDownload = () => {
    const content = `${title}\n${artist}\n\n${lyrics}`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t("LETRA BAIXADA COM SUCESSO!", "LYRICS DOWNLOADED!", "¡LETRA DESCARGADA!"));
  };

  const goToTimecode = () => {
    if (!isOnline) return;

    navigate(`/songs/${id}/timecode`);
  };

  // Keep new drafts when navigating back.
  const handleBack = () => {
    if (editing && !isNew && !window.confirm(t("Sair sem salvar as alterações?", "Leave without saving?", "¿Salir sin guardar?"))) return;
    navigate("/songs");
  };

  if (loading) {
    return <LoadingScreen message={t("Abrindo letra da música...", "Opening lyrics…", "Abriendo letra…")} />;
  }

  return (
    <div className="py-4 max-w-2xl mx-auto px-4 relative font-sans select-none text-black">

      {toast.show && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] border-4 border-black font-black uppercase tracking-widest text-sm text-center bg-green-400 text-black animate-fadeIn">
          {toast.message}
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <button aria-label={t("Voltar", "Back", "Volver")} onClick={handleBack} className="w-12 h-12 flex items-center justify-center -ml-3 text-foreground hover:opacity-60 active:opacity-40 transition-opacity">
          <ArrowLeft size={22} className="pointer-events-none" />
        </button>
        <div className="flex items-center gap-3">
          {!isNew && (
            <>
              <button aria-label={editing ? t("Salvar alterações", "Save changes", "Guardar cambios") : t("Editar letra", "Edit lyrics", "Editar letra")}
                onClick={editing ? handleSave : () => setEditing(true)}
                disabled={saving || (editing && !title) || !isOnline}
                className={`w-11 h-11 flex items-center justify-center rounded-xl transition-all active:scale-95 border border-black/10 shadow-sm
                  ${!isOnline ? "bg-gray-200 text-gray-400 cursor-not-allowed" : "bg-gray-100 text-black hover:opacity-80"}
                `}
                title={!isOnline ? t("Apenas leitura", "Read only", "Solo lectura") : t("Editar Letra", "Edit lyrics", "Editar letra")}
              >
                {saving ? (
                  <div className="w-5 h-5 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
                ) : editing ? (
                  <Check size={20} className="text-green-600 drop-shadow-sm" />
                ) : (
                  <Pencil size={20} className="pointer-events-none" />
                )}
              </button>

              <button aria-label={t("Editar timecodes", "Edit timings", "Editar tiempos")}
                onClick={goToTimecode}
                disabled={!isOnline}
                className={`w-11 h-11 flex items-center justify-center rounded-xl transition-opacity active:scale-95 border
                  ${!isOnline ? "bg-gray-200 border-gray-300 text-gray-400 cursor-not-allowed" : "bg-yellow-100 border-yellow-200 text-yellow-700 hover:opacity-80"}
                `}
              >
                <Clock size={20} className="pointer-events-none" />
              </button>

              <button aria-label={t("Baixar letra", "Download lyrics", "Descargar letra")} onClick={handleDownload} className="w-11 h-11 flex items-center justify-center bg-gray-100 text-black rounded-xl hover:opacity-80 transition-opacity active:scale-95 border border-black/10">
                <Download size={20} className="pointer-events-none" />
              </button>

              <button aria-label={t("Excluir", "Delete", "Eliminar")}
                onClick={handleDelete}
                disabled={!isOnline}
                className={`w-11 h-11 flex items-center justify-center rounded-xl transition-opacity active:scale-95
                  ${!isOnline ? "text-gray-300 cursor-not-allowed" : "hover:bg-red-50 text-red-400"}
                `}
              >
                <Trash2 size={20} className="pointer-events-none" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mb-4">
        {editing ? (
          <div className="space-y-2">
            <input
              type="text" value={title} onChange={e => setTitle(e.target.value)}
              placeholder={t("TÍTULO DA MÚSICA", "SONG TITLE", "TÍTULO DE LA CANCIÓN")}
              className="w-full text-xl font-black uppercase tracking-tight bg-transparent border-b-4 border-black py-1 outline-none placeholder-black/20"
            />
            <input
              type="text" value={artist} onChange={e => setArtist(e.target.value)}
              placeholder={t("NOME DO ARTISTA", "ARTIST NAME", "NOMBRE DEL ARTISTA")}
              className="w-full text-sm font-bold uppercase tracking-widest bg-transparent border-b-2 border-black/30 py-1 outline-none placeholder-black/20 focus:border-black"
            />
            <div className="flex items-center gap-2 pt-1">
              <span className="text-xs font-bold uppercase tracking-widest text-black/40">{t("Duração:", "Duration:", "Duración:")}</span>
              <input
                type="number" min="0" max="59" value={durationMin} onChange={e => setDurationMin(e.target.value)}
                className="w-14 text-sm font-bold text-center border-2 border-black/20 rounded-lg py-1 outline-none focus:border-black"
              />
              <span className="text-xs font-bold uppercase tracking-widest text-black/40">min</span>
              <input
                type="number" min="0" max="59" value={durationSec} onChange={e => setDurationSec(e.target.value)}
                className="w-14 text-sm font-bold text-center border-2 border-black/20 rounded-lg py-1 outline-none focus:border-black"
              />
              <span className="text-xs font-bold uppercase tracking-widest text-black/40">{t("seg", "sec", "s")}</span>
            </div>
          </div>
        ) : (
          <div>
            <h1 className="text-xl font-black uppercase tracking-tight text-black">{title}</h1>
            <p className="text-sm font-bold uppercase tracking-widest text-black/50">{artist}</p>
            {((parseInt(durationMin) || 0) + (parseInt(durationSec) || 0)) > 0 && (
              <p className="text-xs font-bold uppercase tracking-widest text-black/40 mt-2">
                {t("Duração:", "Duration:", "Duración:")} {durationMin}:{durationSec.padStart(2, "0")}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="border-2 border-black rounded-3xl overflow-hidden bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        {editing ? (
          <textarea
            value={lyrics} onChange={e => setLyrics(e.target.value)}
            placeholder={t("DIGITE OU COLE A LETRA AQUI", "TYPE OR PASTE LYRICS HERE", "ESCRIBE O PEGA LA LETRA AQUÍ")}
            rows={18}
            className="w-full bg-transparent p-6 text-sm leading-8 outline-none resize-none placeholder-black/20 font-mono font-bold text-black"
            style={{ lineHeight: "32px" }}
          />
        ) : (
          <div className="p-6">
            <p className="text-[10px] tracking-[0.2em] uppercase font-bold text-black/30 mb-3">{t("LETRA", "LYRICS", "LETRA")}</p>
            <pre className="text-sm whitespace-pre-wrap font-sans font-bold leading-8 text-black break-words overflow-hidden max-w-full">{lyrics || t("Nenhuma letra adicionada.", "No lyrics yet.", "Aún no hay letra.")}</pre>
          </div>
        )}
      </div>

      {editing && (
        <button
          onClick={handleSave}
          disabled={saving || !title || !isOnline}
          className="mt-5 w-full py-4 bg-black text-white text-xs font-black uppercase tracking-widest rounded-2xl hover:opacity-80 transition-opacity disabled:opacity-40 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)]"
        >
          {saving ? t("Salvando...", "Saving…", "Guardando…") : isNew ? t("Criar Música", "Create song", "Crear canción") : t("Salvar Alterações", "Save changes", "Guardar cambios")}
        </button>
      )}

      <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} currentPlan={plan} />
    </div>
  );
}
