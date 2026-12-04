"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Lock, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import AcademyButton from "@/components/academy/AcademyButton";
import AcademyInput from "@/components/academy/AcademyInput";
import ScrollworkCorners from "@/components/academy/ScrollworkCorners";
import { changeTemporaryPassword } from "./actions";

/**
 * Cambio obligatorio de la contraseña temporal.
 *
 * Vive fuera de `(protected)` para no entrar en bucle con el layout que
 * redirige aquí cuando `must_change_password` está activo.
 */
export default function ChangePasswordPage() {
  const [checking, setChecking] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        window.location.href = "/academy/login";
        return;
      }
      setChecking(false);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }
    if (password !== confirm) { setError("Las contraseñas no coinciden."); return; }

    setLoading(true);
    setError("");

    try {
      const result = await changeTemporaryPassword(currentPassword, password);
      if (result === "signed-out") {
        window.location.href = "/academy/login";
        return;
      }
      if (result === "ok") {
        window.location.replace("/academy/dashboard");
        return;
      }
      if (result === "profile-error") {
        setCurrentPassword(password);
        setPassword("");
        setConfirm("");
        setError("Guardamos tu contraseña nueva, pero no pudimos completar el acceso. Es la contraseña actual para el próximo intento.");
      } else if (result === "same-password") {
        setError("Elige una contraseña distinta de la actual.");
      } else {
        setError("No pudimos cambiar tu contraseña. Verifica la contraseña actual e intenta de nuevo.");
      }
    } catch {
      setError("No pudimos actualizar la contraseña. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0a1628] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#C5A059]/30 border-t-[#C5A059] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a1628] flex flex-col items-center justify-center px-4 py-16">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(197,160,89,0.07),transparent)]" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-10">
          <Link href="/academy">
            <Image
              src="https://media.juanpabloloaiza.com/images/Logo%20transparente%20blanco.png"
              alt="JPL Academy"
              width={180}
              height={60}
              className="h-10 w-auto mx-auto mb-4"
            />
          </Link>
          <p className="font-cinzel text-[9px] uppercase tracking-widest text-[#C5A059]/60">Academy</p>
        </div>

        <div className="relative bg-[#16213e] border border-[#C5A059]/15 p-8 overflow-hidden">
          <ScrollworkCorners size={52} opacity={0.9} />

          <h1 className="font-cinzel text-xl uppercase tracking-widest text-white mb-1 text-center">
            Nueva contraseña
          </h1>
          <p className="font-crimson text-gray-400 text-sm text-center mb-8">
            Por seguridad, cambia la contraseña temporal antes de continuar.
          </p>

          {error && (
            <div role="alert" className="bg-red-900/20 border border-red-800/40 text-red-400 font-crimson text-sm px-4 py-3 mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <AcademyInput
              label="Contraseña actual"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              autoComplete="current-password"
              required
            />
            <AcademyInput
              label="Nueva contraseña"
              type="password"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              autoComplete="new-password"
              required
            />
            <AcademyInput
              label="Confirmar contraseña"
              type="password"
              placeholder="Repite la contraseña"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              autoComplete="new-password"
              required
            />
            <AcademyButton type="submit" loading={loading} fullWidth size="lg">
              Guardar y continuar <ArrowRight className="w-4 h-4" />
            </AcademyButton>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
