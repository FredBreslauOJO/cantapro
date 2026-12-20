import {t} from './lib/locale.js';
import { userCache } from './lib/userCache';
import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import UpdatePassword from './pages/UpdatePassword';
import Setlists from './pages/Setlists';
import {Component,lazy,Suspense} from 'react'
class EditorBoundary extends Component {
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){
  if(!this.state.failed)return this.props.children
  return <div role="alert" className="p-6">
   <p>{t('Não foi possível abrir o editor. Verifique sua conexão ou instalação offline.', 'Editor unavailable. Check your connection or offline installation.', 'No se pudo abrir el editor. Revisa la conexión o la instalación sin conexión.')}</p>
   <button className="underline p-3" onClick={()=>location.reload()}>{t('Recarregar','Reload','Recargar')}</button>
   <Link to="/">{t('Voltar','Back','Volver')}</Link>
  </div>
 }
}
const SetlistEdit=lazy(()=>import('./pages/SetlistEdit'))
import Songs from './pages/Songs';
import SongEdit from './pages/SongEdit';
import PlaySong from './pages/PlaySong';
import TimecodeEditor from './pages/TimecodeEditor';
import JoinSetlist from './pages/JoinSetlist';
import Onboarding from './pages/Onboarding';
import { Music, List, Menu, Zap, RefreshCw, Wifi } from 'lucide-react';

import PaywallModal from './components/PaywallModal';
import SettingsModal from './components/SettingsModal';
import Logo from './components/Logo';
import Success from './pages/Success';
import ForceTerms, { CURRENT_TERMS_VERSION } from './components/ForceTerms';
import SyncStatus from './components/OfflineStatus';

const SplashScreen = () => {
  const [showReload, setShowReload] = useState(false);

  useEffect(() => {
    // Mostra as opções de escape se a rede demorar muito
    const timer = setTimeout(() => setShowReload(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="fixed inset-0 min-h-screen bg-black flex flex-col items-center justify-center z-[100] select-none">
      <style>
        {`
          @keyframes loadingBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(200%); } }
          .animate-loading-bar { animation: loadingBar 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
        `}
      </style>
      <div className="flex flex-col items-center">
        <div className="mb-8 opacity-90 animate-pulse">
          <Logo className="h-8 text-white filter invert brightness-0 saturate-100" />
        </div>
        <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden relative mb-12">
          <div className="absolute top-0 left-0 h-full w-1/2 bg-yellow-400 rounded-full animate-loading-bar shadow-[0_0_10px_rgba(250,204,21,0.5)]" />
        </div>

        <div className={`flex items-center justify-center gap-10 transition-all duration-1000 ease-out transform ${showReload ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>

          <div className="flex flex-col items-center gap-3">
            <button aria-label={t("Tentar Novamente", "Try again", "Reintentar")} onClick={() => window.location.reload()} className="w-12 h-12 text-white/40 hover:text-white bg-white/5 hover:bg-white/10 border border-white/5 rounded-full transition-all duration-300 active:scale-95 flex items-center justify-center" title={t("Tentar Novamente", "Try again", "Reintentar")}>
              <RefreshCw size={20} strokeWidth={1.5} />
            </button>
            <span className="text-[9px] font-bold tracking-widest text-white/40 uppercase">
              {t("RECARREGAR", "RELOAD", "RECARGAR")}
            </span>
          </div>

        </div>
      </div>
    </div>
  );
};

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return <SplashScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return <SplashScreen />;
  if (isAuthenticated) {
    const invite = sessionStorage.getItem('canta_invite_redirect');
    return <Navigate to={invite?.startsWith('/join/') ? invite : '/'} replace />;
  }
  return children;
};

const Navigation = ({ onOpenSettings, onOpenPaywall }) => {
  const { plan, isOnline } = useAuth();
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  // Verifica se o usuário forçou o modo offline
  const isForcedOffline = !isOnline;

  const handleReconnect = () => {
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('canta-sync-requested'));
  };

  return (
    <>
      <div className="bg-white border-b-4 border-black px-4 py-3 flex items-center justify-between sticky top-0 z-50 select-none grid grid-cols-3">
        <div className="flex items-center justify-start">
          {/* Botão de Reconectar se estiver offline forçado */}
          {isForcedOffline ? (
            <button onClick={handleReconnect} className="bg-red-500 border-2 border-black text-white font-black text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider flex items-center gap-1 hover:bg-red-600 transition-colors active:scale-95 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <Wifi size={12} strokeWidth={3} /> {t("Reconectar", "Reconnect", "Reconectar")}
            </button>
          ) : plan === 'free' ? (
            <button onClick={onOpenPaywall} className="bg-yellow-400 border-2 border-black text-black font-black text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider flex items-center gap-1 hover:bg-yellow-300 transition-colors active:scale-95 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <Zap size={10} fill="black" /> <span className="hidden xs:inline">{t("Assine", "Get", "Suscríbete a")}</span> Pro
            </button>
          ) : null}
        </div>
        <div className="flex items-center justify-center">
          <Link to="/" className="flex items-center hover:opacity-70 transition-opacity">
             <Logo className="h-5 text-black" />
          </Link>
        </div>

        <div className="flex items-center justify-end gap-3">
          <SyncStatus />
          <button aria-label={t("Abrir menu", "Open menu", "Abrir menú")} onClick={onOpenSettings} className="w-9 h-9 border-2 border-black rounded-lg flex items-center justify-center text-black hover:bg-gray-50 active:scale-95 transition-transform">
            <Menu size={16} />
          </button>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t-4 border-black p-3 flex gap-3 z-40 select-none max-w-xl mx-auto sm:rounded-t-2xl sm:border-x-4">
        <Link to="/" className={`flex-1 min-h-[48px] rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest border-2 border-black transition-all active:scale-95 ${isActive('/') ? 'bg-black text-white shadow-none translate-y-0.5' : 'bg-white text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]'}`}>
          <List size={16} /> {t("Repertórios", "Setlists", "Repertorios")}
        </Link>
        <Link to="/songs" className={`flex-1 min-h-[48px] rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest border-2 border-black transition-all active:scale-95 ${isActive('/songs') ? 'bg-black text-white shadow-none translate-y-0.5' : 'bg-white text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]'}`}>
          <Music size={16} /> {t("Letras", "Lyrics", "Letras")}
        </Link>
      </div>
    </>
  );
};

import Partners,{useReferral} from './pages/Partners';
const AuthenticatedApp = () => {
  useReferral();
  const { isAuthenticated, plan, profile, user, isRecovery, isOnline } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [acceptedVersion, setAcceptedVersion] = useState(null);
  const hasAcceptedTerms = !isAuthenticated || !profile || profile.accepted_terms_version === CURRENT_TERMS_VERSION || acceptedVersion === CURRENT_TERMS_VERSION;

  useEffect(() => {
    const hasSeen = userCache.getItem(user?.id, 'hasSeenTutorial');
    if (isAuthenticated && isOnline && !isRecovery && !hasSeen && !['/tutorial', '/update-password', '/sucesso', '/login', '/register'].includes(location.pathname) && !location.pathname.startsWith('/join/') && !location.pathname.includes('/play/')) {
      navigate('/tutorial', { state: { returnTo: location.pathname + location.search } });
    }
  }, [isAuthenticated, isOnline, isRecovery, user?.id, location.pathname, location.search, navigate]);

  const path = location.pathname.toLowerCase().replace(/\/$/, '');
  const hideNavigation =
    path.startsWith('/login') ||
    path.startsWith('/register') ||
    path.startsWith('/sucesso') ||
    path.startsWith('/tutorial') ||
    path.includes('/play/') ||
    path.includes('/timecode') ||
    path.includes('/join/');

  if (!hasAcceptedTerms && isOnline && !isRecovery && path !== '/update-password' && !path.includes('/play/')) {
    return <ForceTerms user={user} onAccepted={() => setAcceptedVersion(CURRENT_TERMS_VERSION)} />;
  }

  return (
    <>
      {isAuthenticated && !hideNavigation && (
        <Navigation onOpenSettings={() => setIsSettingsOpen(true)} onOpenPaywall={() => setIsPaywallOpen(true)} />
      )}

      <div className={`w-full ${isAuthenticated && !hideNavigation ? 'pb-24' : ''}`}>
        <Routes>
          <Route path="/parceiros" element={<Partners />} />
          <Route path="/tutorial" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />

          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
          <Route path="/update-password" element={<UpdatePassword />} />

          <Route path="/sucesso" element={<Success />} />

          <Route path="/" element={<ProtectedRoute><Setlists /></ProtectedRoute>} />
          <Route path="/setlists/:id/edit" element={<ProtectedRoute><EditorBoundary><Suspense fallback={<SplashScreen/>}><SetlistEdit /></Suspense></EditorBoundary></ProtectedRoute>} />
          <Route path="/setlists/:id/play/:songIndex" element={<ProtectedRoute><PlaySong /></ProtectedRoute>} />
          <Route path="/join/:id" element={<JoinSetlist />} />

          <Route path="/songs" element={<ProtectedRoute><Songs /></ProtectedRoute>} />
          <Route path="/songs/:id" element={<ProtectedRoute><SongEdit /></ProtectedRoute>} />
          <Route path="/songs/:id/timecode" element={<ProtectedRoute><TimecodeEditor /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} currentPlan={plan} />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} onOpenPaywall={() => setIsPaywallOpen(true)} />
    </>
  );
};

function AccountApp() {
  const { user } = useAuth();
  return <AuthenticatedApp key={user?.id || 'guest'} />;
}

function App() {
  if (/^\/parceiros\/?$/.test(window.location.pathname)) return <Partners />;
  return (
    <AuthProvider>
      <Router>
        <AccountApp />
      </Router>
    </AuthProvider>
  );
}

export default App;
