import {remember,normalize} from '../lib/referral'
import {t} from '../lib/locale.js';
import Language from '../components/Language';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, beginSignIn } from '../lib/supabase';
import { Lock, Mail, Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function Register() {
  const [refCode,setRefCode]=useState(localStorage.cpRef||'')
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState(false);

  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!email || !password || !confirmPassword) return;

    if (password !== confirmPassword) {
      setErrorMessage(t("As senhas não coincidem.", "Passwords don’t match.", "Las contraseñas no coinciden."));
      return;
    }

    if (password.length < 6) {
      setErrorMessage(t("Sua senha deve ter no mínimo 6 caracteres.", "Use at least 6 characters.", "Usa al menos 6 caracteres."));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      if(refCode.trim()&&!normalize(refCode))throw Error('Código inválido')
      remember(refCode)
      await beginSignIn();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options:{data:{cp_ref:normalize(refCode)}},
      });

      if (error) throw error;
      setSuccessMessage(true);
    } catch (err) {
      console.error(err.message);
      setErrorMessage(
        err.message.includes("already registered")
          ? t("Este e-mail já possui uma conta.", "This email is already registered.", "Este correo ya está registrado.")
          : t("Erro ao criar conta. Tente novamente.", "Could not create account. Try again.", "No se pudo crear la cuenta. Inténtalo de nuevo.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-4 font-sans text-black overflow-hidden bg-black">

      <video autoPlay muted loop playsInline className="absolute top-0 left-0 w-full h-full object-cover z-0 opacity-80">
        <source src="/videoBG/loginVid.webm" type="video/webm" />
      </video>

      {/* CAIXA COMPACTA */}
      <div className="relative z-10 w-[90%] sm:w-full max-w-md bg-white border-4 border-black rounded-3xl p-5 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] sm:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">

        <Language/>
        {successMessage ? (
          <div className="text-center py-6 animate-fadeIn">
            <CheckCircle2 size={48} strokeWidth={1.5} className="mx-auto text-green-500 mb-4" />
            <h2 className="text-lg font-black uppercase tracking-tight mb-2">{t("Quase lá, Músico!", "Almost there!", "¡Ya casi!")}</h2>
            <p className="text-[11px] sm:text-xs font-bold text-gray-500 mb-6 leading-relaxed">
              {t("Enviamos um link de confirmação para", "We sent a confirmation link to", "Enviamos un enlace de confirmación a")} <br/>
              <span className="text-black">{email}</span>. <br/><br/>
              {t("Acesse sua caixa de entrada e clique no link para ativar sua conta.", "Open your inbox and click the link to activate your account.", "Abre tu correo y pulsa el enlace para activar tu cuenta.")}
            </p>
            <button
              onClick={() => navigate('/login')}
              className="w-full py-3 bg-black text-white rounded-xl font-black uppercase tracking-widest text-[10px] sm:text-xs border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            >
              {t("Voltar para o Login", "Back to login", "Volver al inicio de sesión")}
            </button>
          </div>
        ) : (
          <div className="animate-fadeIn">
            <div className="flex items-center justify-between mb-6">
              <button aria-label={t("Voltar", "Back", "Volver")} onClick={() => navigate('/login')} className="p-1.5 -ml-1.5 hover:bg-gray-100 rounded-full transition-colors active:scale-95">
                <ArrowLeft size={18} strokeWidth={2.5} />
              </button>
              <img src="/CantaProLogo.svg" alt="CANTA.PRO" className="h-6 sm:h-7" />
              <div className="w-7" />
            </div>

            {errorMessage && (
              <div className="mb-4 p-2.5 bg-red-100 border-2 border-red-500 text-red-700 font-bold text-[10px] sm:text-xs uppercase rounded-xl text-center">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black uppercase tracking-wider">{t("Seu E-mail", "Your email", "Tu correo")}</label>
                <div className="relative">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
                  <input
                    type="email" required
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="banda@email.com"
                    className="w-full pl-9 pr-4 py-2.5 border-2 border-black rounded-xl text-xs sm:text-sm font-bold bg-gray-50 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black uppercase tracking-wider">{t("Crie uma Senha", "Create a password", "Crea una contraseña")}</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
                  <input
                    type="password" required
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-4 py-2.5 border-2 border-black rounded-xl text-xs sm:text-sm font-bold bg-gray-50 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 mb-1">
                <label className="text-[10px] font-black uppercase tracking-wider">{t("Confirme a Senha", "Confirm password", "Confirma la contraseña")}</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
                  <input
                    type="password" required
                    value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-4 py-2.5 border-2 border-black rounded-xl text-xs sm:text-sm font-bold bg-gray-50 outline-none"
                  />
                </div>
              </div>

              <label className="block text-xs font-bold">{t('Código de indicação (opcional)','Referral code (optional)','Código de invitación (opcional)')}
                <input className="block border p-2 rounded-lg w-full uppercase" value={refCode} onChange={e=>setRefCode(e.target.value)} maxLength={32} autoComplete="off" />
              </label>
              {refCode.trim()&&!normalize(refCode)&&<p role="alert">Confira o código ou deixe em branco.</p>}
              <button
                type="submit" disabled={isSubmitting}
                className="w-full mt-3 py-3 sm:py-3.5 bg-yellow-400 text-black rounded-xl font-black uppercase tracking-widest text-[10px] sm:text-xs border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : t("Finalizar Cadastro", "Create account", "Crear cuenta")}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
