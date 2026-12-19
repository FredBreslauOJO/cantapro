import {t} from '../lib/locale.js';
import Language from '../components/Language';
import { useAuth } from '../lib/AuthContext';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function UpdatePassword() {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  const { user, finishRecovery } = useAuth();

  useEffect(() => {
    // Ouve se há uma sessão de recuperação ativa ao carregar a página
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMessage(t("Sessão de recuperação validada. Digite sua nova senha.", "Link verified. Enter your new password.", "Enlace validado. Introduce tu nueva contraseña."));
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      finishRecovery();
      setMessage(t("Senha atualizada com sucesso!", "Password updated!", "¡Contraseña actualizada!"));
      setTimeout(() => navigate('/'), 2000); // Vai para o app após 2 segundos
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white border-4 border-black rounded-[2rem] w-full max-w-md p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        <div className="text-center mb-8">
          <Language/>
        <h1 className="text-3xl font-black uppercase tracking-tight">CANTA PRO</h1>
          <p className="text-xs font-bold text-gray-400 tracking-widest uppercase mt-1">{t("Criar Nova Senha", "Create new password", "Crear nueva contraseña")}</p>
        </div>

        {error && (
          <div className="bg-red-50 border-2 border-red-500 rounded-xl p-4 mb-6">
            <p className="text-red-500 text-xs font-bold uppercase tracking-widest">{error}</p>
          </div>
        )}

        {message && (
          <div className="bg-green-50 border-2 border-green-500 rounded-xl p-4 mb-6">
            <p className="text-green-600 text-xs font-bold uppercase tracking-widest">{message}</p>
          </div>
        )}

        {!user && <p role="alert">{t("Abra o link de recuperação enviado ao seu e-mail.", "Open the reset link in your email.", "Abre el enlace de recuperación en tu correo.")}</p>}
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-black mb-1">{t("Nova Senha", "New password", "Nueva contraseña")}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-black transition-colors"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading || !user}
            className="w-full py-4 mt-2 bg-black text-white text-sm font-black uppercase tracking-widest rounded-xl hover:opacity-80 transition-opacity disabled:opacity-40 active:scale-95 transition-transform"
          >
            {loading ? t("Salvando...", "Saving…", "Guardando…") : t("Atualizar Senha", "Update password", "Actualizar contraseña")}
          </button>
        </form>
      </div>
    </div>
  );
}
