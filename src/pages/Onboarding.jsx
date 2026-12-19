import {t} from '../lib/locale.js';
import { useAuth } from '../lib/AuthContext';
import { userCache } from '../lib/userCache';
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Music, Globe, Clock, ListMusic, Share2, Zap, ChevronRight, X, Play, CheckCircle2, Sparkles } from 'lucide-react';

const STEPS = [
  // --- A JORNADA FUNDAMENTAL ---
  {
    title: t("1. Suas Letras", "1. Your lyrics", "1. Tus letras"),
    description: t("Digite, cole ou importe letras para sua biblioteca.", "Type, paste or import lyrics into your library.", "Escribe, pega o importa letras a tu biblioteca."),
    icon: <Music size={48} />,
    color: "bg-blue-400"
  },
  {
    title: t("2. O Repertório", "2. Your setlist", "2. Tu repertorio"),
    description: t("Adicione músicas, arraste para ordenar e marque pausas e notas para a banda.", "Add songs, drag them into order and mark breaks and notes for your band.", "Añade canciones, arrástralas para ordenarlas y marca pausas y notas para la banda."),
    icon: <ListMusic size={48} />,
    color: "bg-green-400"
  },
  {
    title: t("3. O Palco", "3. On stage", "3. En el escenario"),
    description: t("Toque em Play para ler no palco. Controle a rolagem e abra o repertório no menu superior.", "Press Play for a dark screen with lyrics. Control scrolling and open the setlist from the top menu.", "Pulsa Play para ver la letra sobre fondo oscuro. Controla el desplazamiento y abre el repertorio desde el menú superior."),
    icon: <Play size={48} className="ml-1" />,
    color: "bg-red-500"
  },
  {
    title: t("Tudo Pronto!", "You’re ready!", "¡Todo listo!"),
    description: t("Entre no app ou conheça os recursos avançados em um minuto.", "Open the app or spend a minute exploring advanced features.", "Entra en la app o dedica un minuto a explorar las funciones avanzadas."),
    icon: <CheckCircle2 size={48} />,
    color: "bg-white",
    isMidpoint: true // Marca onde o tutorial básico termina
  },
  // --- RECURSOS AVANÇADOS (Opcionais) ---
  {
    title: t("Busca Sincronizada", "Synced lyrics", "Letras sincronizadas"),
    description: t("Importe letras com os tempos já marcados.", "Import lyrics with timing already built in.", "Importa letras con los tiempos ya marcados."),
    icon: <Globe size={48} />,
    color: "bg-cyan-400"
  },
  {
    title: t("Edite o Timecode", "Edit timing", "Ajusta los tiempos"),
    description: t("Ajuste cada frase. As notas de palco aparecem em amarelo.", "Fine-tune each line. Stage notes stand out in yellow.", "Ajusta cada frase. Las notas de escenario se destacan en amarillo."),
    icon: <Clock size={48} />,
    color: "bg-purple-400"
  },
  {
    title: t("Compartilhe e Imprima", "Share and print", "Comparte e imprime"),
    description: t("Mande um link no grupo ou imprima o repertório em PDF.", "Send a link via WhatsApp or print a PDF for the band.", "Envía un enlace por WhatsApp o imprime un PDF para la banda."),
    icon: <Share2 size={48} />,
    color: "bg-pink-400"
  },
  {
    title: t("Pedais Bluetooth", "Bluetooth pedals", "Pedales Bluetooth"),
    description: t("Use as setas ou o espaço do pedal para mudar de música ou pausar a rolagem.", "Use arrow or space keys on your pedal to change songs or pause scrolling.", "Usa las flechas o el espacio del pedal para cambiar de canción o pausar el desplazamiento."),
    icon: <Zap size={48} />,
    color: "bg-yellow-400"
  }
];

export default function Onboarding() {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  const handleFinish = () => {
    userCache.setItem(user?.id, 'hasSeenTutorial', 'true');
    navigate(location.state?.returnTo?.startsWith('/') && !location.state.returnTo.startsWith('//') ? location.state.returnTo : '/');
  };

  const nextStep = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleFinish();
    }
  };

  const currentData = STEPS[currentStep];

  return (
    <div className="fixed inset-0 bg-black z-[200] flex flex-col font-sans text-white select-none">

      {/* Header - Progresso e Fechar */}
      <div className="p-6 flex justify-between items-center h-20 shrink-0">
        <div className="flex gap-1.5">
          {STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === currentStep ? 'bg-white w-8' : idx < currentStep ? 'bg-white/40 w-3' : 'bg-white/20 w-3'
              }`}
            />
          ))}
        </div>
        <button onClick={handleFinish} className="text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white flex items-center gap-1 active:scale-95 transition-all p-2 -mr-2">
          {t("Pular", "Skip", "Omitir")} <X size={14} />
        </button>
      </div>

      {/* Conteúdo Central */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center overflow-y-auto">
        <div className={`w-32 h-32 ${currentData.color} rounded-3xl border-4 border-white flex items-center justify-center text-black mb-10 shadow-[8px_8px_0px_0px_rgba(255,255,255,1)] transition-colors duration-500 animate-bounce`}>
          {currentData.icon}
        </div>

        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tighter mb-4 leading-none text-white drop-shadow-md">
          {currentData.title}
        </h1>

        <p className="text-sm sm:text-base font-bold text-white/70 max-w-sm leading-relaxed">
          {currentData.description}
        </p>
      </div>

      {/* Footer - Controles e CTAs */}
      <div className="p-6 sm:p-8 shrink-0 min-h-[140px] flex flex-col justify-end">
        {currentData.isMidpoint ? (
          <div className="space-y-4 w-full animate-fadeIn">
            <button
              onClick={handleFinish}
              className="w-full py-5 bg-yellow-400 text-black border-2 border-transparent rounded-2xl font-black uppercase tracking-[0.15em] text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-yellow-300 transition-all shadow-[0_6px_0_0_#ca8a04] active:translate-y-1.5 active:shadow-none"
            >
              {t("Começar Agora", "Start now", "Empezar")}
            </button>
            <button
              onClick={nextStep}
              className="w-full py-4 text-white/60 hover:text-white rounded-xl font-black uppercase tracking-widest text-[10px] sm:text-xs flex items-center justify-center gap-2 transition-colors active:scale-95"
            >
              <Sparkles size={14} className="text-yellow-400" /> {t("Conhecer Recursos Avançados", "Explore advanced features", "Ver funciones avanzadas")}
            </button>
          </div>
        ) : (
          <button aria-label={t("Próximo", "Next", "Siguiente")}
            onClick={nextStep}
            className="w-full py-5 bg-white text-black rounded-2xl font-black uppercase tracking-[0.2em] text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-gray-200 transition-all shadow-[0_6px_0_0_#a3a3a3] active:translate-y-1.5 active:shadow-none"
          >
            {currentStep === STEPS.length - 1 ? t("Ir para o App", "Open app", "Abrir app") : t("Próximo Passo", "Next step", "Siguiente paso")}
            {currentStep !== STEPS.length - 1 && <ChevronRight size={18} className="-mr-1" />}
          </button>
        )}
      </div>

    </div>
  );
}
