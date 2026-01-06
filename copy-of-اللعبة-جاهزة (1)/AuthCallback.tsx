import React, { useEffect, useState } from "react";
import { supabase } from "./services/supabase";

interface AuthCallbackProps {
  onDone: () => void;
}

const AuthCallback: React.FC<AuthCallbackProps> = ({ onDone }) => {
  const [msg, setMsg] = useState("جاري إكمال تسجيل الدخول...");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // مهم: يلتقط code من الرابط ويبدله إلى session محفوظة
        const { data, error: authError } = await supabase.auth.exchangeCodeForSession(window.location.href);
        
        if (authError) {
          console.error("exchangeCodeForSession error:", authError);
          setMsg("فشل تسجيل الدخول. جرّب مرة ثانية.");
          setError(authError.message);
          return;
        }

        console.log("Session OK:", data?.session);
        // نظّف الرابط من code بعد النجاح
        window.history.replaceState({}, document.title, window.location.pathname);
        setMsg("تم التحقق بنجاح! جاري العودة للعبة...");
        
        // تأخير بسيط لإظهار رسالة النجاح والتحويل
        setTimeout(onDone, 1500);
      } catch (e) {
        console.error("Unexpected error during auth callback:", e);
        setMsg("صار خطأ غير متوقع.");
        setError("فشل في معالجة طلب الدخول.");
      }
    };

    handleCallback();
  }, [onDone]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#020617] p-6 text-center">
      <div className="glass p-10 md:p-14 rounded-[3.5rem] border-yellow-500/20 max-w-md w-full space-y-8 animate-in zoom-in duration-500 shadow-2xl relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-yellow-500/10 blur-[80px] rounded-full"></div>
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-blue-500/10 blur-[80px] rounded-full"></div>

        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto border-4 relative z-10 ${error ? 'bg-red-500/10 border-red-500/30' : 'bg-yellow-500/10 border-yellow-500/30'}`}>
          <span className={`text-4xl ${!error && 'animate-bounce'}`}>{error ? '⚠️' : '🔐'}</span>
        </div>
        
        <div className="space-y-3 relative z-10">
           <h3 className={`text-2xl font-black ${error ? 'text-red-400' : 'text-white'} italic tracking-tight`}>{msg}</h3>
           {error && (
             <p className="text-red-500/60 text-[10px] font-bold uppercase tracking-widest bg-red-500/5 py-2 px-3 rounded-lg border border-red-500/10">
               {error}
             </p>
           )}
        </div>

        {!error ? (
          <div className="flex flex-col items-center gap-4 relative z-10">
            <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden border border-white/5">
                <div className="h-full bg-yellow-500 animate-[loading_1.5s_ease-in-out_infinite]"></div>
            </div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em]">Authenticating Secure Session</p>
          </div>
        ) : (
          <button 
            onClick={() => window.location.href = window.location.origin}
            className="w-full py-5 bg-white text-slate-900 font-black rounded-2xl transition-all active:scale-95 shadow-xl hover:bg-yellow-400 relative z-10"
          >
            العودة لصفحة الدخول
          </button>
        )}
      </div>
      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

export default AuthCallback;