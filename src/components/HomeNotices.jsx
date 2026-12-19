import {t} from '../lib/locale.js';
import { useState } from 'react';

// ============================================================================
// ÁREA ADMINISTRATIVA DE AVISOS E DICAS (MODIFIQUE APENAS AQUI!)
// ============================================================================

// 1. AVISO FIXO (Manutenção, Atualizações Críticas)
// Para ativar, mude o null para um objeto. Exemplo:
// const FIXED_ALERT = { title: "⚠️ MANUTENÇÃO", text: "Estaremos offline hoje às 02h." };
const FIXED_ALERT = null;

// 2. DICAS ROTATIVAS (Sorteada caso o FIXED_ALERT seja null)
const DICAS_ROTATIVAS = [
  {
    title: t("ALTO CONTRASTE", "HIGH CONTRAST", "ALTO CONTRASTE"),
    text: t("O fundo escuro reduz o brilho no palco.", "A dark background cuts glare on stage.", "El fondo oscuro reduce el brillo en el escenario.")
  },
  {
    title: t("IMPRESSÃO DE REPERTÓRIOS", "PRINT YOUR SETLIST", "IMPRIME TU REPERTORIO"),
    text: t("Toque na impressora no editor para compartilhar ou imprimir um PDF.", "Tap the printer in the setlist editor to share or print a PDF.", "Toca la impresora en el editor para compartir o imprimir un PDF.")
  },
  {
    title: t("IMPORTAÇÃO INTELIGENTE", "IMPORT LYRICS", "IMPORTA LETRAS"),
    text: t("Busque online e escolha entre letra sincronizada e texto simples.", "Search online and choose synced lyrics or plain text you can edit.", "Busca en línea y elige letras sincronizadas o texto editable.")
  },
  {
    title: t("COMPARTILHE NO WHATSAPP", "SHARE VIA WHATSAPP", "COMPARTE POR WHATSAPP"),
    text: t("Toque em compartilhar e cole o convite no grupo da banda.", "Tap Share in the setlist editor and paste the invite into your band chat.", "Toca Compartir en el editor y pega la invitación en el chat de la banda.")
  },
  {
    title: t("SINTONIA FINA DA BANDA", "STAY IN SYNC", "TODOS A UNA"),
    text: t("Salve o repertório online para a banda acompanhar as mudanças.", "Save the running order online so the whole band can follow changes.", "Guarda el orden en línea para que toda la banda vea los cambios.")
  },
  {
    title: t("DIVISORES E NOTAS DE PALCO", "DIVIDERS AND STAGE NOTES", "SEPARADORES Y NOTAS"),
    text: t("Marque pausas, trocas de afinação e momentos de falar com o público.", "Mark breaks, tuning changes or a moment to talk to the crowd.", "Marca pausas, cambios de afinación o momentos para hablar con el público.")
  },
  {
    title: t("MODO PERFORMANCE", "PERFORMANCE MODE", "MODO ESCENARIO"),
    text: t("Use o timecode para sincronizar as letras. Assim, você toca sem precisar mexer na tela.", "Sync the lyrics and play hands-free.", "Sincroniza la letra y toca con las manos libres.")
  }
];
// ============================================================================

export default function HomeNotices() {
  // Sorteia a dica ou pega o aviso fixo assim que o componente nasce
  const [currentTip] = useState(() => {
    if (FIXED_ALERT) return FIXED_ALERT;
    return DICAS_ROTATIVAS[Math.floor(Math.random() * DICAS_ROTATIVAS.length)];
  });

  if (!currentTip) return null;

  return (
    <div className="mt-6 bg-yellow-50 border-2 border-black rounded-[2rem] p-6 relative shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <h3 className="text-black font-black uppercase tracking-widest text-sm mb-3">
        {currentTip.title}
      </h3>
      <p className="text-black/80 font-bold text-xs leading-relaxed max-w-[95%] whitespace-pre-wrap">
        {currentTip.text}
      </p>
    </div>
  );
}
