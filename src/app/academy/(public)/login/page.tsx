"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Mail, Lock, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import AcademyButton from "@/components/academy/AcademyButton";
import AcademyInput from "@/components/academy/AcademyInput";
import ScrollworkCorners from "@/components/academy/ScrollworkCorners";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const rawRedirect = params.get("redirect") ?? "/academy/dashboard";
  const redirectTo = /^\/(?!\/)[a-zA-Z0-9/_\-?=&#%.@!+]*$/.test(rawRedirect)
    ? rawRedirect
    : "/academy/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError("Correo o contraseña incorrectos.");
        setLoading(false);
        return;
      }
      // Recarga completa para que el servidor lea la cookie de sesión nueva.
      window.location.href = redirectTo;
    } catch {
      setError("No pudimos iniciar sesión. Intenta de nuevo.");
      setLoading(false);
    }
  };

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
            Bienvenido
          </h1>
          <p className="font-crimson text-gray-400 text-sm text-center mb-8">
            Ingresa con tu correo y contraseña
          </p>

          {error && (
            <div className="bg-red-900/20 border border-red-800/40 text-red-400 font-crimson text-sm px-4 py-3 mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <AcademyInput
              label="Correo electrónico"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail className="w-4 h-4" />}
              autoComplete="email"
              required
            />
            <AcademyInput
              label="Contraseña"
              type="password"
              placeholder="Tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              autoComplete="current-password"
              required
            />
            <AcademyButton type="submit" loading={loading} fullWidth size="lg">
              Entrar <ArrowRight className="w-4 h-4" />
            </AcademyButton>
          </form>

          <p className="text-center font-crimson text-sm text-gray-500 mt-6">
            ¿No tienes cuenta?{" "}
            <Link href="/academy/register" className="text-[#C5A059] hover:underline">
              Inscríbete gratis
            </Link>
          </p>
          <p className="text-center text-xs text-gray-400 mt-2">
            versión 1.7.0 — Migración Neon
          </p>
        </div>
      </motion.div>
    </div>
  );
}
