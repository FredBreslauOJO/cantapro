import {t, interpolate} from '../lib/locale.js';
import { useAuth } from '../lib/AuthContext';
import { requireResult } from '../lib/data';
import { invalidateContent } from '../lib/userCache';
import { validTimecodes } from '../lib/timecodes';
import { getOfflineSnapshot } from '../lib/offline';
import { readCache } from '../lib/userCache';
import { useState, useEffectEvent, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Play, Square, MessageSquareText } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function TimecodeEditor() {
  const { id } = useParams();
  const { user, isOnline, contentVersion } = useAuth();
  const [loadError, setLoadError] = useState('');
  const navigate = useNavigate();
  const [song, setSong] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [overlapError, setOverlapError] = useState(null);
  const previewRef = useRef(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const previewTimer = useRef(null);

  const loadForEffect = useEffectEvent(() => { if (song?.id !== id) void loadSong(); });
  useEffect(() => {
    loadForEffect();
  }, [id, isOnline, contentVersion]);

  const loadSong = async () => {
    const snapshot = getOfflineSnapshot(user.id);
    const cached = snapshot ? snapshot.songs.find(row => row.id === id) : readCache(user.id, `canta_song_single_${id}`);
    if (cached) { setLoadError(''); setSong(cached); setBlocks(cached.timecode_blocks || []); return; }
    if (!isOnline) { setLoadError(t("Esta música ainda não foi salva neste aparelho. Conecte para baixá-la.", "Song not yet saved here. Connect to download it.", "Canción aún sin guardar. Conéctate para descargarla.")); return; }
    const { data, error } = await supabase.from('songs').select('*').eq('id', id).single()
      .then(result => result, error => ({ data: null, error }));
    if (error || !data) { setLoadError(t("Não foi possível abrir a música. Verifique a conexão e o acesso.", "Could not open song. Check connection and access.", "No se pudo abrir la canción. Revisa la conexión y tus permisos.")); return; }
    if (data && !error) {
      setLoadError('');
      setSong(data);
      setBlocks(data.timecode_blocks || []);
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor((secs || 0) / 60);
    const s = Math.floor((secs || 0) % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const handleTextSelect = () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    if (text) setSelectedText(text);
  };

  const createBlockFromSelection = () => {
    if (!selectedText) return;
    setBlocks(prev => [...prev, {
      block_id: `block_${Date.now()}`,
      text_content: selectedText,
      comment: "",
      start_time: 0,
      end_time: 0,
      order_index: prev.length,
    }]);
    setSelectedText("");
    window.getSelection()?.removeAllRanges();
  };

  const addEmptyBlock = () => {
    setBlocks(prev => [...prev, {
      block_id: `block_${Date.now()}`,
      text_content: "",
      comment: "",
      start_time: 0,
      end_time: 0,
      order_index: prev.length,
    }]);
  };

  const checkOverlap = (updatedBlocks) => {
    const sorted = [...updatedBlocks].sort((a, b) => a.start_time - b.start_time);
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (a.end_time > b.start_time) {
        return interpolate(t("Bloco conflita com outro bloco (@ – @).", "Overlap with another block (@ – @).", "Se superpone con otro bloque (@ – @)."), formatTime(b.start_time), formatTime(a.end_time));
      }
    }
    for (const b of updatedBlocks) {
      if (b.start_time >= b.end_time && b.end_time > 0) {
        return t("START deve ser menor que END no mesmo bloco.", "START must come before END.", "El inicio debe ser anterior al final.");
      }
    }
    return null;
  };

  const updateBlock = (blockId, field, value) => {
    setBlocks(prev => {
      const updated = prev.map(b => b.block_id === blockId ? { ...b, [field]: value } : b);
      const err = checkOverlap(updated);
      setOverlapError(err);
      if (field === "start_time" || field === "end_time") {
        return [...updated].sort((a, b) => a.start_time - b.start_time).map((b, i) => ({ ...b, order_index: i }));
      }
      return updated;
    });
  };

  const deleteBlock = (blockId) => {
    setBlocks(prev => prev.filter(b => b.block_id !== blockId).map((b, i) => ({ ...b, order_index: i })));
  };

  const handleSave = async () => {
    if (!isOnline) { alert(t("A leitura está disponível offline. Conecte para salvar alterações.", "Read only while offline. Connect to save changes.", "Solo lectura sin conexión. Conéctate para guardar cambios.")); return; }
    if (blocks.length && !validTimecodes(blocks).length) { setOverlapError(t("Defina início e fim válidos, sem sobreposição, para todos os blocos.", "Set valid start and end times without overlaps for every block.", "Define tiempos válidos sin superponer bloques.")); return; }
    setSaving(true);
    // GARANTIA: Mapeia o comentário para salvar no Supabase
    const cleanBlocks = blocks.map((b, i) => ({
      block_id: b.block_id,
      text_content: b.text_content,
      comment: b.comment || null,
      start_time: b.start_time,
      end_time: b.end_time,
      order_index: i,
    }));

    try {
      await requireResult(supabase.from('songs').update({ timecode_blocks: cleanBlocks }).eq('id', id).select('id').single());
      invalidateContent(user.id, [id], { song: { id, timecode_blocks: cleanBlocks } });
      navigate(`/songs/${id}`);
    } catch (error) { alert(error.message); } finally { setSaving(false); }
  };

  const stopPreview = () => {
    setIsPreviewPlaying(false);
    if (previewTimer.current) {
      cancelAnimationFrame(previewTimer.current);
      previewTimer.current = null;
    }
  };

  const startPreview = () => {
    if (!previewRef.current || !song) return;
    const container = previewRef.current;
    container.scrollTop = 0;

    // Rolagem linear baseada na duração da música
    const durationMs = (song.duration_seconds || 180) * 1000;
    const startWallTime = performance.now();
    const scrollDistance = container.scrollHeight - container.clientHeight;

    if (scrollDistance <= 0) return;

    const animate = (now) => {
      const elapsed = now - startWallTime;
      if (elapsed > durationMs) {
        setIsPreviewPlaying(false);
        return;
      }

      const progress = elapsed / durationMs;
      container.scrollTop = scrollDistance * progress;
      previewTimer.current = requestAnimationFrame(animate);
    };
    previewTimer.current = requestAnimationFrame(animate);
    setIsPreviewPlaying(true);
  };

  if (loadError) return <div role="alert" className="p-6">{loadError}<button onClick={() => navigate('/songs')}>{t("Voltar às letras", "Back to lyrics", "Volver a letras")}</button></div>;
  if (!song) return (
    <div className="flex justify-center py-20">
      <div className="w-6 h-6 border-2 border-gray-200 border-t-black rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-4 lg:px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button aria-label={t("Voltar", "Back", "Volver")} onClick={() => navigate(-1)} className="w-12 h-12 flex items-center justify-center -ml-2 hover:opacity-60 active:opacity-40 transition-opacity">
              <ArrowLeft size={20} className="pointer-events-none" />
            </button>
            <div>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest leading-none mb-0.5">{t("Editor de Timecode", "Timecode editor", "Editor de tiempos")}</p>
              <h1 className="font-black text-base uppercase tracking-wide leading-none">{song.title}</h1>
              <p className="text-xs text-gray-400 mt-0.5">{song.artist} · ref: {formatTime(song.duration_seconds || 0)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-400">{blocks.length} {t("bloco", "block", "bloque")}{blocks.length !== 1 ? "s" : ""}</span>
            {overlapError && (
              <span className="text-xs text-red-500 max-w-[200px] text-right font-bold">⚠ {overlapError}</span>
            )}
            <button
              onClick={handleSave}
              disabled={saving || !!overlapError}
              title={overlapError || ""}
              className="px-4 py-2 bg-black text-white text-sm font-bold uppercase tracking-widest rounded-xl hover:opacity-80 transition-opacity disabled:opacity-40"
            >
              {saving ? t("Salvando...", "Saving…", "Guardando…") : t("Salvar", "Save", "Guardar")}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto p-4 lg:p-6">

          {blocks.length === 0 && !selectedText && (
            <div className="text-center py-12 text-gray-400 font-bold">
              <p className="text-sm mb-1 uppercase tracking-widest">{t("Nenhum bloco ainda.", "No blocks yet.", "Aún no hay bloques.")}</p>
              <p className="text-xs">{t("Selecione o texto da letra na barra lateral para criar.", "Select lyrics in the sidebar to create one.", "Selecciona texto en la barra lateral para crear uno.")}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {blocks.map((block, idx) => (
              <BlockCard
                key={block.block_id}
                block={block}
                index={idx}
                onUpdate={updateBlock}
                onDelete={deleteBlock}
                formatTime={formatTime}
              />
            ))}

            {/* BOTÃO "NOVO BLOCO" INTELIGENTE */}
            <button
              onClick={selectedText ? createBlockFromSelection : addEmptyBlock}
              className={`min-h-[180px] border-4 border-dashed rounded-2xl flex flex-col items-center justify-center transition-colors gap-2 p-4 text-center ${
                selectedText
                  ? "border-amber-400 bg-amber-50 text-amber-900 hover:border-amber-500"
                  : "border-gray-200 text-gray-300 hover:border-black hover:text-black"
              }`}
            >
              <Plus size={28} />
              <span className="text-xs font-black uppercase tracking-widest">
                {selectedText ? t("Criar Bloco da Seleção", "Create block from selection", "Crear bloque con selección") : t("Novo Bloco Vazio", "New empty block", "Nuevo bloque vacío")}
              </span>
              {selectedText && (
                <span className="text-[10px] font-bold opacity-60 line-clamp-3 w-full px-2 italic">
                  "{selectedText}"
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="hidden lg:flex w-72 xl:w-80 border-l-4 border-black flex-col flex-shrink-0">
          <div className="flex items-center justify-between px-4 py-3 border-b-4 border-black bg-white">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-black">{t("Preview Visual", "Preview", "Vista previa")}</p>
              <p className="text-[10px] font-bold text-gray-500 mt-0.5">{t("Selecione texto para criar bloco", "Select text to create a block", "Selecciona texto para crear un bloque")}</p>
            </div>
            <button aria-label={t("Selecionar", "Select", "Seleccionar")}
              onClick={isPreviewPlaying ? stopPreview : startPreview}
              className="w-9 h-9 bg-black rounded-full flex items-center justify-center text-white hover:opacity-80 transition-opacity"
            >
              {isPreviewPlaying ? <Square size={13} fill="white" /> : <Play size={13} fill="white" className="ml-0.5" />}
            </button>
          </div>
          <div
            ref={previewRef}
            onMouseUp={handleTextSelect}
            className="flex-1 overflow-y-auto p-4 bg-gray-50 select-text cursor-text"
            style={{ scrollbarWidth: "thin" }}
          >
            <p className="text-[10px] tracking-[0.2em] uppercase font-black text-black/30 mb-3">{t("Sua Letra", "Your lyrics", "Tu letra")}</p>
            <pre className="text-sm whitespace-pre-wrap font-sans font-bold leading-7 text-black">
              {song.lyrics_text || t("Sem letra cadastrada.", "No lyrics yet.", "Sin letra.")}
            </pre>
            <div className="h-16" />
          </div>
        </div>
      </div>
    </div>
  );
}

function BlockCard({ block, index, onUpdate, onDelete, formatTime }) {
  const [startStr, setStartStr] = useState(() => formatTime(block.start_time));
  const [endStr, setEndStr] = useState(() => formatTime(block.end_time));

  const parseTime = (str) => {
    const parts = (str || "0:00").split(":");
    if (parts.length === 2) return (parseInt(parts[0]) || 0) * 60 + (parseFloat(parts[1]) || 0);
    return parseFloat(str) || 0;
  };

  const commitStart = () => {
    const val = parseTime(startStr);
    setStartStr(formatTime(val));
    onUpdate(block.block_id, "start_time", val);
  };

  const commitEnd = () => {
    const val = parseTime(endStr);
    setEndStr(formatTime(val));
    onUpdate(block.block_id, "end_time", val);
  };

  return (
    <div className="bg-white border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black tracking-widest text-black uppercase">
          {t("Bloco", "Block", "Bloque")} {String(index + 1).padStart(2, "0")}
        </span>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-xs">
            <span className="text-black/50 font-bold text-[10px] uppercase">{t("Start", "Start", "Inicio")}</span>
            <input
              value={startStr}
              onChange={e => setStartStr(e.target.value)}
              onBlur={commitStart}
              className="w-12 font-black text-center bg-gray-100 border border-gray-300 rounded-md py-0.5 text-xs outline-none focus:border-black"
              placeholder="0:00"
            />
            <span className="text-black/50 font-bold text-[10px] uppercase ml-1">{t("End", "End", "Fin")}</span>
            <input
              value={endStr}
              onChange={e => setEndStr(e.target.value)}
              onBlur={commitEnd}
              className="w-12 font-black text-center bg-gray-100 border border-gray-300 rounded-md py-0.5 text-xs outline-none focus:border-black"
              placeholder="0:00"
            />
          </div>
          <button aria-label={t("Excluir", "Delete", "Eliminar")} onClick={() => onDelete(block.block_id)} className="text-gray-400 hover:text-red-500 transition-colors p-0.5 ml-1">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <textarea
        value={block.text_content}
        onChange={e => onUpdate(block.block_id, "text_content", e.target.value)}
        placeholder={t("Letra da música...", "Song lyrics…", "Letra de la canción…")}
        rows={4}
        className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl p-3 text-sm font-bold leading-6 resize-none outline-none focus:border-black placeholder-gray-400 font-sans"
      />

      <div className="relative">
        <MessageSquareText size={14} className="absolute left-3 top-3 text-yellow-600/50" />
        <input
          value={block.comment || ""}
          onChange={e => onUpdate(block.block_id, "comment", e.target.value)}
          placeholder={t("Nota de palco (Ex: LIGAR DRIVE)", "Stage note (e.g. DRIVE ON)", "Nota de escenario (ej. ACTIVAR DRIVE)")}
          className="w-full pl-9 pr-3 py-2.5 bg-yellow-50 border-2 border-yellow-300 rounded-lg text-xs font-mono font-bold text-yellow-800 placeholder-yellow-600/50 outline-none focus:border-yellow-500 uppercase tracking-widest"
        />
      </div>
    </div>
  );
}
