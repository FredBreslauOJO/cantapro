import {t, locale} from '../lib/locale.js';
import { userCache, readCache, invalidateContent } from '../lib/userCache';
import { getOfflineSnapshot } from '../lib/offline';
import { useState, useEffectEvent, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Settings, Play, Archive, ArchiveRestore, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/AuthContext";
import PaywallModal from "../components/PaywallModal";
import LoadingScreen from "../components/LoadingScreen";
import HomeNotices from "../components/HomeNotices";



export default function Setlists() {
  const [setlists, setSetlists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);

  const navigate = useNavigate();
  // EXTRAÍMOS O isOnline AQUI
  const { user, plan, isOnline } = useAuth();

  const loadForEffect = useEffectEvent(() => loadSetlists());
  useEffect(() => {
    if (user) loadForEffect();
  }, [user]);

  const formatTotalDuration = (totalSeconds) => {
    if (!totalSeconds) return "0m";
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const handleCreateNew = async () => {
    if (!isOnline) return; // Trava extra de segurança
    if ((plan || 'free') === 'free' && setlists.some(item => item.owner_id === user.id)) {
      setIsPaywallOpen(true);
      return;
    }
    const { data, error } = await supabase.from('setlists').insert([{
      event_name: t("NOVO SETLIST", "NEW SETLIST", "NUEVO REPERTORIO"), band_name: "", owner_id: user.id, created_by: user.email, archived: false
    }]).select().single();

    if (error) { if(error.message.includes('FREE_SETLIST')) setIsPaywallOpen(true); else alert(error.message); return; }
    invalidateContent(user.id);
    navigate(`/setlists/${data.id}/edit`);
  };

  const loadSetlists = async () => {
    const cachedData = JSON.stringify(getOfflineSnapshot(user.id)?.setlists || readCache(user.id, 'canta_setlists_offline'));
    if (cachedData && cachedData !== 'null') {
      const parsed = JSON.parse(cachedData);
      setSetlists(parsed);

      setLoading(false);
    } else {
      setLoading(true);
    }

    if (!navigator.onLine || sessionStorage.getItem('canta_force_offline') === 'true') {
      console.log("Aplicativo rodando 100% Offline via Cache.");
      setLoading(false);
      return;
    }

    try {
      const { data: memberData } = await supabase.from('setlist_members').select('setlist_id').eq('user_id', user.id);
      const sharedIds = memberData ? memberData.map(m => m.setlist_id) : [];

      let query = supabase.from('setlists').select('*');
      if (sharedIds.length > 0) {
        query = query.or(`owner_id.eq.${user.id},id.in.(${sharedIds.join(',')})`);
      } else {
        query = query.eq('owner_id', user.id);
      }

      const { data: allSetlists, error } = await query;

      if (!error && allSetlists) {
        const setlistIds = allSetlists.map(sl => sl.id);
        let itemsData = [];
        if (setlistIds.length > 0) {
          const { data: items } = await supabase.from('setlist_items').select('setlist_id, item_type, songs(duration_seconds)').in('setlist_id', setlistIds);
          itemsData = items || [];
        }

        const enriched = allSetlists.map(sl => {
          const myItems = itemsData.filter(i => i.setlist_id === sl.id && i.item_type !== 'divider');
          return {
            ...sl,
            songCount: myItems.length,
            totalDurationSeconds: myItems.reduce((acc, curr) => acc + (curr.songs?.duration_seconds || 0), 0),
            isShared: sl.owner_id !== user.id
          };
        });


        setSetlists(enriched);
        userCache.setItem(user?.id, 'canta_setlists_offline', JSON.stringify(enriched));
      }
    } catch (err) {
      console.warn("Falha silenciosa de rede evitada.", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleArchive = async (e, id, currentStatus) => {
    e.stopPropagation();
    if (!isOnline) return; // Não deixa arquivar offline
    const newStatus = !currentStatus;
    const { error } = await supabase.from('setlists').update({ archived: newStatus }).eq('id', id);
    if (error) { alert(error.message); return; }
    invalidateContent(user.id);
    await loadSetlists();
  };

  const visibleSetlists = setlists.filter(sl => showArchived ? sl.archived === true : !sl.archived);

  const SetlistCard = ({ sl }) => (
    <div className={`bg-white border-2 border-black rounded-3xl p-4 flex flex-col justify-between min-h-[150px] group relative shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all hover:translate-y-0.5 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${sl.archived ? 'opacity-60 grayscale' : ''}`}>
      <div className="absolute top-2 right-2 flex items-center z-10">
        <button aria-label={sl.archived ? t('Restaurar repertório','Restore setlist','Restaurar repertorio') : t('Arquivar repertório','Archive setlist','Archivar repertorio')}
          onClick={(e) => toggleArchive(e, sl.id, sl.archived)}
          disabled={!isOnline}
          className={`w-12 h-12 flex items-center justify-center transition-colors active:scale-95 ${!isOnline ? 'text-gray-200 cursor-not-allowed' : 'text-black/30 hover:text-black'}`}
        >
          {sl.archived ? <ArchiveRestore size={22} className="pointer-events-none" /> : <Archive size={22} className="pointer-events-none" />}
        </button>
        <button aria-label={t("Configurações", "Settings", "Ajustes")}
          onClick={(e) => { e.stopPropagation(); if (isOnline) navigate(`/setlists/${sl.id}/edit`); }}
          disabled={!isOnline}
          className={`w-12 h-12 flex items-center justify-center transition-colors active:scale-95 ${!isOnline ? 'text-gray-200 cursor-not-allowed' : 'text-black/30 hover:text-black'}`}
        >
          <Settings size={22} className="pointer-events-none" />
        </button>
      </div>

      <button onClick={() => navigate(`/setlists/${sl.id}/play/0`)} className="flex-1 min-w-0 text-left pt-2">
        <p className="font-black text-sm uppercase tracking-tight text-black leading-tight line-clamp-2 pr-24">{sl.event_name}</p>
        <div className="flex items-center gap-2 mt-0.5">
          {sl.band_name && <p className="text-[10px] font-bold uppercase tracking-widest text-black/50 truncate">{sl.band_name}</p>}
          {sl.isShared && <span className="bg-green-100 text-green-700 border border-green-200 text-[8px] px-1.5 py-0.5 rounded uppercase font-black tracking-widest flex items-center gap-1 w-fit"><Users size={10} /> Collab</span>}
        </div>
      </button>

      <div className="mt-3">
        {sl.date && <span className="text-[10px] font-black text-black border border-black px-2 py-0.5 rounded-md block w-fit mb-2">{new Date(sl.date + 'T12:00:00').toLocaleDateString(locale)}</span>}
        <div className="flex items-center justify-between mt-2">
          <span className="text-[9px] text-black/50 font-bold uppercase tracking-widest flex items-center gap-1.5">
            {sl.songCount || 0} {t("Músicas •", "Songs •", "Canciones •")} {formatTotalDuration(sl.totalDurationSeconds)}
            {sl.isShared && <Users size={12} className="text-green-600 ml-1" title={t("Compartilhado", "Shared", "Compartido")} />}
          </span>
          <button aria-label={t('Reproduzir','Play','Reproducir')} onClick={(e) => { e.stopPropagation(); navigate(`/setlists/${sl.id}/play/0`); }} className="w-11 h-11 bg-black rounded-full flex items-center justify-center text-white hover:opacity-80 active:scale-95">
            <Play size={13} fill="white" className="pointer-events-none" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="py-6 max-w-4xl mx-auto px-4 pb-28">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="text-xs tracking-[0.15em] uppercase text-gray-400 mb-0.5">{t("Repertórios", "Setlists", "Repertorios")}</p>
          <h1 className="text-2xl font-black tracking-tight uppercase text-foreground">{t("Setlists", "Setlists", "Repertorios")}</h1>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <button aria-label={t('Criar repertório','Create setlist','Crear repertorio')}
            onClick={handleCreateNew}
            disabled={!isOnline}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,0.3)]
              ${!isOnline
                ? "bg-gray-300 text-gray-500 opacity-50 cursor-not-allowed shadow-none"
                : "bg-black text-white hover:opacity-80 active:scale-95"
              }
            `}
            title={!isOnline ? t("Apenas visualização no Modo Offline", "Read only while offline", "Solo lectura sin conexión") : t("Criar Novo Setlist", "New setlist", "Nuevo repertorio")}
          >
            <Plus size={18} className="pointer-events-none" />
          </button>
        </div>
      </div>

      <div className="border-b border-gray-200 mb-5 mt-3" />

      <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 w-full max-w-[240px]">
        <button onClick={() => setShowArchived(false)} className={`flex-1 min-h-[44px] rounded-lg text-[10px] font-bold tracking-wide transition-all uppercase ${!showArchived ? "bg-white shadow-sm text-foreground" : "text-gray-400"}`}>{t("Ativos", "Active", "Activos")}</button>
        <button onClick={() => setShowArchived(true)} className={`flex-1 min-h-[44px] rounded-lg text-[10px] font-bold tracking-wide transition-all uppercase ${showArchived ? "bg-white shadow-sm text-foreground" : "text-gray-400"}`}>{t("Arquivados", "Archived", "Archivados")}</button>
      </div>

      {loading ? (
        <LoadingScreen message={t("Carregando seus setlists...", "Loading setlists…", "Cargando repertorios…")} />
      ) : visibleSetlists.length === 0 ? (
        <div className="text-center py-12 px-4 bg-gray-50 border-2 border-dashed border-gray-300 rounded-3xl mt-4">
          <p className="text-black font-black uppercase tracking-widest mb-2 text-sm">{t("Seu roteiro está vazio", "Your setlist is empty", "Tu repertorio está vacío")}</p>
          <p className="text-black/50 text-xs font-bold mb-6 max-w-xs mx-auto leading-relaxed">
            {showArchived ? t("Você não tem nenhum setlist arquivado.", "No archived setlists.", "No hay repertorios archivados.") : t("Para criar um show, você precisa ter músicas salvas na sua biblioteca primeiro.", "Save a song to your library before creating a show.", "Guarda una canción en la biblioteca antes de crear un show.")}
          </p>
          {!showArchived && (
            <button onClick={() => navigate('/songs')} className="px-6 py-4 bg-black text-white text-xs font-black tracking-widest uppercase rounded-xl hover:opacity-80 active:scale-95 transition-all shadow-[4px_4px_0px_0px_rgba(250,204,21,1)]">
              {t("Ir para Biblioteca de Letras", "Open lyrics library", "Abrir biblioteca de letras")}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleSetlists.map(sl => <SetlistCard key={sl.id} sl={sl} />)}
        </div>
      )}

      {!loading && isOnline && <HomeNotices />}
      <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} currentPlan={plan} />
    </div>
  );
}
