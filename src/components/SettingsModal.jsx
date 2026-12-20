import {t, interpolate} from '../lib/locale.js';
import {lang} from '../lib/locale.js';
import Language from '../components/Language';
import { openBilling } from '../lib/billing';
import { useState, useEffect } from 'react';
import { X, LogOut, RefreshCw, Zap, CreditCard, Check, Loader2, Download, Plus, ArrowLeft, Settings, Mail, Lock, AlertTriangle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import Logo from './Logo';
import TermsOfServiceModal from './TermsOfServiceModal';

export default function SettingsModal({ isOpen, onClose, onOpenPaywall }) {
  const [render, setRender] = useState(isOpen);
  const [animate, setAnimate] = useState(false);
  const [view, setView] = useState('main');
  const [isTermsOpen, setIsTermsOpen] = useState(false);
  const [installPlatform, setInstallPlatform] = useState(null);

  const { user, profile, plan, logout } = useAuth();
  const [name, setName] = useState(profile?.full_name || "");
  const [savingStatus, setSavingStatus] = useState('idle');

  const [newEmail, setNewEmail] = useState('');
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const [emailMessage, setEmailMessage] = useState('');
  const [isResettingPwd, setIsResettingPwd] = useState(false);
  const [pwdMessage, setPwdMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRender(true);
      setView('main');
      setEmailMessage('');
      setPwdMessage('');
      setNewEmail('');
      setTimeout(() => setAnimate(true), 10);
    } else {
      setAnimate(false);
      const timer = setTimeout(() => setRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (profile?.full_name && !name) setName(profile.full_name);
  }, [profile, name]);

  if (!render) return null;

  const handleSaveName = async () => {
    if (!name || name === profile?.full_name) return;
    setSavingStatus('saving');
    const { error } = await supabase.from('profiles').update({ full_name: name, updated_at: new Date() }).eq('id', user.id);
    if (!error) {
      setSavingStatus('saved');
      setTimeout(() => setSavingStatus('idle'), 2000);
    } else {
      setSavingStatus('idle');
    }
  };

  const handleInstallApp = () => {
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    if (/iPad|iPhone|iPod/.test(userAgent) && !window.MSStream) {
      setInstallPlatform('ios');
    } else if (/android/i.test(userAgent)) {
      setInstallPlatform('android');
    } else {
      setInstallPlatform('desktop');
    }
  };

  const handleChangeEmail = async (e) => {
    e.preventDefault();
    if (!newEmail || newEmail === user?.email) return;

    setIsUpdatingEmail(true);
    setEmailMessage('');

    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
      if (error) throw error;
      setEmailMessage(t("Verifique o link enviado para seu e-mail atual e para o novo.", "Check both your current and new inboxes for confirmation links.", "Revisa los enlaces enviados a tu correo actual y al nuevo."));
      setNewEmail('');
    } catch {
      setEmailMessage(t("Erro ao atualizar e-mail. Tente novamente.", "Could not update email. Try again.", "No se pudo actualizar el correo. Inténtalo de nuevo."));
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const handleResetPassword = async () => {
    setIsResettingPwd(true);
    setPwdMessage('');

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/update-password`,
      });
      if (error) throw error;
      setPwdMessage(t("Link enviado para seu e-mail!", "Link sent. Check your email!", "¡Enlace enviado! Revisa tu correo."));
    } catch {
      setPwdMessage(t("Erro ao enviar link.", "Could not send link.", "No se pudo enviar el enlace."));
    } finally {
      setIsResettingPwd(false);
    }
  };

  return (
    <>
      <div className={`fixed inset-0 z-[90] flex justify-end transition-colors duration-300 ${animate ? 'bg-black/70 backdrop-blur-xs' : 'bg-black/0'}`} onClick={onClose}>
        <div className={`w-full max-w-md bg-white border-l-4 border-black h-full flex flex-col justify-between p-4 sm:p-6 select-none transition-transform duration-300 transform ${animate ? 'translate-x-0' : 'translate-x-full'}`} onClick={e => e.stopPropagation()}>

          <div className="flex-1 overflow-y-auto no-scrollbar pb-2">

            <Language/>
        {view === 'main' ? (
              <div className="animate-fadeIn flex flex-col h-full">
                <div className="flex items-center justify-between mb-5 mt-2">
                  <Logo className="h-5 text-black" />
                  <button aria-label={t("Fechar", "Close", "Cerrar")} onClick={onClose} className="p-1 text-black/40 hover:text-black transition-colors active:scale-95"><X size={20} /></button>
                </div>

                <div className="flex items-center gap-3 mb-5">
                  <div className="w-12 h-12 bg-black border-2 border-black text-white font-black text-xl rounded-xl flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] uppercase shrink-0">
                    {name ? name.charAt(0) : user?.email?.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1 relative">
                    <input
                      type="text" value={name} onChange={e => setName(e.target.value)} onBlur={handleSaveName}
                      placeholder={t("SEU NOME / BANDA", "YOUR NAME / BAND", "TU NOMBRE / BANDA")} className="font-black text-sm sm:text-base uppercase bg-transparent outline-none border-b-2 border-transparent focus:border-black w-full placeholder-black/20 pr-6"
                    />
                    <div className="absolute right-0 top-1/2 -translate-y-1/2">
                      {savingStatus === 'saving' && <Loader2 size={14} className="animate-spin text-black/20" />}
                      {savingStatus === 'saved' && <Check size={14} className="text-green-500" />}
                    </div>
                    <p className="text-[10px] sm:text-xs font-bold text-black/40 truncate mt-0.5">{user?.email}</p>
                  </div>
                  <span className="px-2 py-1 bg-black/5 border border-black/10 text-[9px] font-black uppercase tracking-widest rounded-md text-black/60 shrink-0">{plan}</span>
                </div>

                <div className="space-y-2.5">
                  <button onClick={handleInstallApp} className="w-full py-3 bg-black text-white text-[10px] sm:text-xs font-black uppercase tracking-widest rounded-xl hover:opacity-80 transition-all flex items-center justify-center gap-2 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.3)] active:scale-95">
                    <Download size={14} /> {t("Instalar Aplicativo", "Install app", "Instalar aplicación")}
                  </button>

                  {plan === 'free' && (
                    <button onClick={() => { onClose(); onOpenPaywall(); }} className="w-full py-3 bg-black text-white text-[10px] sm:text-xs font-black uppercase tracking-widest rounded-xl hover:opacity-80 transition-all flex items-center justify-center gap-2 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.2)] active:scale-95">
                      <Zap size={14} fill="white" /> {t("Fazer Upgrade", "Upgrade", "Mejorar plan")}
                    </button>
                  )}
                  {plan !== 'free' && (
                    <button onClick={async () => { try { await openBilling('billing-portal'); } catch (error) { alert(error.message); } }} className="w-full py-3 bg-yellow-400 border-2 border-black text-black text-[10px] sm:text-xs font-black uppercase tracking-widest rounded-xl hover:bg-yellow-300 transition-all flex items-center justify-center gap-2 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:scale-95">
                      <CreditCard size={14} /> {t("Gerenciar Assinatura", "Manage subscription", "Gestionar suscripción")}
                    </button>
                  )}

                  {/* 👇 MUDANÇA: Link para o site do Tutorial */}
                  <a href="https://www.canta.pro/parceiros" className="block text-center bg-black text-white py-3 rounded-xl font-bold uppercase text-xs tracking-widest">{t("Parcerias","Partners","Alianzas")}</a>
                  <a href={"https://www.canta.pro/tutorial?lang="+lang} target="_blank" rel="noopener noreferrer" onClick={onClose} className="w-full py-3 border-2 border-black text-black text-[10px] sm:text-xs font-black uppercase tracking-widest rounded-xl hover:bg-gray-50 transition-all flex items-center justify-center gap-2 active:scale-95">
                    <RefreshCw size={14} /> {t("Aprenda Como Usar", "How to use Canta.Pro", "Cómo usar Canta.Pro")}
                  </a>
                </div>

                <div className="mt-5 border-t-2 border-gray-100 pt-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-black/50 mb-2 text-center">
                    {t("Acompanhe as novidades", "Get the latest news", "Novedades")}
                  </p>
                  <a
                    href="https://www.instagram.com/canta.pro.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 bg-white text-black rounded-xl font-black uppercase tracking-widest text-[10px] sm:text-xs border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-50 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center text-center"
                  >
                    {t("Siga-nos no Insta", "Follow us on Instagram", "Síguenos en Instagram")}
                  </a>
                </div>

                {/* 👇 MUDANÇA: Remoção do FAQ e novo link de Atendimento */}
                <div className="mt-5 border-t-2 border-gray-100 pt-4 flex items-center justify-center gap-8 px-2 text-[10px] sm:text-xs font-black tracking-wide text-black/60">
                  <button onClick={() => setIsTermsOpen(true)} className="hover:text-black transition-colors">{t("Termos de Serviço", "Terms of service", "Términos de servicio")}</button>
                  <a href={"https://www.canta.pro/contato?lang="+lang} target="_blank" rel="noopener noreferrer" className="hover:text-black transition-colors">{t("Atendimento", "Support", "Soporte")}</a>
                </div>
              </div>
            ) : (
              <div className="animate-fadeIn">
                <div className="flex items-center mb-6 mt-2">
                  <button aria-label={t("Voltar", "Back", "Volver")} onClick={() => setView('main')} className="p-1.5 -ml-1.5 hover:bg-gray-100 rounded-full transition-colors active:scale-95">
                    <ArrowLeft size={20} strokeWidth={2.5} />
                  </button>
                  <div className="flex-1 text-center pr-6">
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-tight">{t("Sua Conta", "Your account", "Tu cuenta")}</h2>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="bg-gray-50 border-2 border-black rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Mail size={16} className="text-black" />
                      <h3 className="text-[10px] sm:text-xs font-black uppercase tracking-widest">{t("Alterar E-mail", "Change email", "Cambiar correo")}</h3>
                    </div>
                    <form onSubmit={handleChangeEmail} className="space-y-2.5">
                      <input
                        type="email" required placeholder={t("Novo e-mail", "New email", "Nuevo correo")}
                        value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
                        className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-black transition-colors"
                      />
                      <button
                        type="submit" disabled={isUpdatingEmail || !newEmail}
                        className="w-full py-2.5 bg-black text-white rounded-xl font-black uppercase tracking-widest text-[10px] active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 transition-transform"
                      >
                        {isUpdatingEmail ? <Loader2 size={14} className="animate-spin" /> : t("Atualizar E-mail", "Update email", "Actualizar correo")}
                      </button>
                    </form>
                    {emailMessage && <p className="mt-2 text-[10px] font-bold text-black/60 leading-tight">{emailMessage}</p>}
                  </div>

                  <div className="bg-gray-50 border-2 border-black rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Lock size={16} className="text-black" />
                      <h3 className="text-[10px] sm:text-xs font-black uppercase tracking-widest">{t("Segurança", "Security", "Seguridad")}</h3>
                    </div>
                    <p className="text-[10px] sm:text-[11px] font-bold text-gray-500 mb-3 leading-relaxed">
                      {t("Enviaremos um link para o seu e-mail atual onde você poderá definir uma nova senha.", "We’ll send a password reset link to your current email.", "Enviaremos un enlace a tu correo actual para cambiar la contraseña.")}
                    </p>
                    <button
                      onClick={handleResetPassword} disabled={isResettingPwd}
                      className="w-full py-2.5 bg-white text-black border-2 border-black rounded-xl font-black uppercase tracking-widest text-[10px] active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-transform"
                    >
                      {isResettingPwd ? <Loader2 size={14} className="animate-spin" /> : t("Solicitar Nova Senha", "Request a new password", "Solicitar nueva contraseña")}
                    </button>
                    {pwdMessage && <p className="mt-2 text-[10px] font-bold text-black/60 leading-tight">{pwdMessage}</p>}
                  </div>

                  <div className="border-t-2 border-red-100 pt-4 mt-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle size={16} className="text-red-500" />
                      <h3 className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-red-500">{t("Zona de Perigo", "Danger zone", "Zona de riesgo")}</h3>
                    </div>
                    <p className="text-[10px] font-bold text-gray-500 mb-3 leading-relaxed">
                      {t("A exclusão da conta é irreversível e apagará todos os seus repertórios.", "Deleting your account permanently erases all your setlists.", "Eliminar tu cuenta borrará todos tus repertorios de forma irreversible.")}
                    </p>
                    <a
                      href={interpolate(t("mailto:app@canta.pro?subject=Solicitação de Exclusão de Conta&body=Olá. Por favor, solicito a exclusão permanente da minha conta associada ao e-mail: @", "mailto:app@canta.pro?subject=Account deletion&body=Please permanently delete my account for: @", "mailto:app@canta.pro?subject=Eliminar cuenta&body=Solicito la eliminación permanente de mi cuenta vinculada a: @"), user?.email)}
                      className="w-full py-2.5 bg-red-50 text-red-600 border-2 border-red-200 hover:border-red-500 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center transition-colors"
                    >
                      {t("Solicitar Exclusão", "Request deletion", "Solicitar eliminación")}
                    </a>
                  </div>

                </div>
              </div>
            )}
          </div>

          <div className="pt-3 pb-1 border-t-2 border-gray-100/50 mt-2 shrink-0">
            {view === 'main' && (
              <div className="flex gap-2 mb-3">
                <button onClick={() => setView('account')} className="flex-1 py-2 text-[10px] font-bold text-black/60 hover:text-black hover:bg-gray-100 rounded-lg transition-all flex items-center justify-center gap-1.5 uppercase tracking-widest">
                  <Settings size={14} /> {t("Gerenciar", "Manage", "Gestionar")}
                </button>

                <button onClick={async () => { try { await logout(); onClose(); } catch (error) { alert(error.message); } }} className="flex-1 py-2 text-[10px] font-bold text-red-500/70 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all flex items-center justify-center gap-1.5 uppercase tracking-widest">
                  <LogOut size={14} /> {t("Sair", "Sign out", "Cerrar sesión")}
                </button>
              </div>
            )}

            <div className="text-center text-[9px] font-bold text-black/30 space-y-1.5 leading-relaxed">
              <p>{t("Feito por", "Made by", "Creado por")} <a href="https://www.ojo-studio.com" target="_blank" rel="noopener noreferrer" className="hover:text-black transition-colors underline decoration-black/20 underline-offset-2">OJO STUDIO</a></p>
              <p>{t("Todos os direitos reservados. CANTA.PRO é marca registrada.", "All rights reserved. CANTA.PRO is a registered trademark.", "Todos los derechos reservados. CANTA.PRO es una marca registrada.")}</p>
            </div>
          </div>

        </div>
      </div>

      <TermsOfServiceModal isOpen={isTermsOpen} onClose={() => setIsTermsOpen(false)} />

      {installPlatform && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex flex-col items-center justify-end sm:justify-center p-4 animate-fadeIn" onClick={() => setInstallPlatform(null)}>
          <div className="bg-white w-full max-w-sm rounded-3xl p-8 text-center border-4 border-black shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]" onClick={e => e.stopPropagation()}>
            <h3 className="text-2xl font-black uppercase tracking-tighter mb-4 text-black">{t("Instalar Aplicativo", "Install app", "Instalar aplicación")}</h3>

            {installPlatform === 'ios' && (
              <>
                <p className="text-sm font-bold text-black/60 mb-6">{t("Para instalar o CANTA.PRO no seu iPhone/iPad:", "To install CANTA.PRO on iPhone or iPad:", "Para instalar CANTA.PRO en iPhone o iPad:")}</p>
                <div className="space-y-4 text-left font-black uppercase tracking-tight text-xs text-black/80">
                  <p className="flex items-center gap-3 bg-gray-100 p-4 rounded-xl"><Plus size={18} className="text-blue-500 shrink-0"/> {t("1. Toque no ícone de Compartilhar no Safari.", "1. Tap Share in Safari.", "1. Toca Compartir en Safari.")}</p>
                  <p className="flex items-center gap-3 bg-gray-100 p-4 rounded-xl"><Check size={18} className="text-black shrink-0"/> {t("2. Escolha \"Adicionar à Tela de Início\".", "2. Choose “Add to Home Screen”.", "2. Elige «Añadir a pantalla de inicio».")}</p>
                </div>
              </>
            )}

            {installPlatform === 'android' && (
              <>
                <p className="text-sm font-bold text-black/60 mb-6">{t("Para instalar o CANTA.PRO no seu Android:", "To install CANTA.PRO on Android:", "Para instalar CANTA.PRO en Android:")}</p>
                <div className="space-y-4 text-left font-black uppercase tracking-tight text-xs text-black/80">
                  <p className="flex items-center gap-3 bg-gray-100 p-4 rounded-xl"><Download size={18} className="text-black shrink-0"/> {t("1. Toque no menu (3 pontinhos) do navegador.", "1. Open the browser menu (three dots).", "1. Abre el menú del navegador (tres puntos).")}</p>
                  <p className="flex items-center gap-3 bg-gray-100 p-4 rounded-xl"><Check size={18} className="text-black shrink-0"/> {t("2. Escolha \"Adicionar à tela inicial\" ou \"Instalar\".", "2. Choose “Add to Home screen” or “Install”.", "2. Elige «Añadir a pantalla de inicio» o «Instalar».")}</p>
                </div>
              </>
            )}

            {installPlatform === 'desktop' && (
              <>
                <p className="text-sm font-bold text-black/60 mb-6">{t("Para instalar o CANTA.PRO no seu Computador:", "To install CANTA.PRO on your computer:", "Para instalar CANTA.PRO en tu ordenador:")}</p>
                <div className="space-y-4 text-left font-black uppercase tracking-tight text-xs text-black/80">
                  <p className="flex items-center gap-3 bg-gray-100 p-4 rounded-xl"><Download size={18} className="text-black shrink-0"/> {t("1. Procure o ícone de instalação na barra do navegador.", "1. Find the install icon in the address bar.", "1. Busca el icono de instalación en la barra de direcciones.")}</p>
                  <p className="flex items-center gap-3 bg-gray-100 p-4 rounded-xl"><Check size={18} className="text-black shrink-0"/> {t("2. Clique em \"Instalar\".", "2. Click “Install”.", "2. Haz clic en «Instalar».")}</p>
                </div>
              </>
            )}

            <button onClick={() => setInstallPlatform(null)} className="w-full py-4 mt-8 bg-black text-white rounded-xl font-black uppercase tracking-widest text-xs active:scale-95 transition-all">{t("Entendi", "Got it", "Entendido")}</button>
          </div>
        </div>
      )}
    </>
  );
}
