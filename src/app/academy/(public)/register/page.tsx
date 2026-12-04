"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Mail, User, Lock, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import AcademyButton from "@/components/academy/AcademyButton";
import AcademyInput from "@/components/academy/AcademyInput";
import ScrollworkCorners from "@/components/academy/ScrollworkCorners";

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError("Por favor ingresa tu nombre."); return; }
    if (password.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }

    setLoading(true);
    setError("");

    try {
      const supabase = createClient();
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name.trim() } },
      });

      if (signUpError) {
        const msg = signUpError.message?.toLowerCase() ?? "";
        setError(
          msg.includes("already") || msg.includes("exists")
            ? "Ya existe una cuenta con ese correo. Inicia sesión."
            : "No pudimos crear tu cuenta. Intenta de nuevo."
        );
        setLoading(false);
        return;
      }

      // Sin trigger en Neon Auth: el perfil se crea en el servidor.
      await fetch("/api/academy/bootstrap-profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ full_name: name.trim() }),
      });

      // Inscripción automática al curso gratuito.
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: course } = await supabase
          .from("courses")
          .select("id")
          .eq("slug", "hipnosis-regresiva-preparacion")
          .maybeSingle();
        if (course) {
          await supabase
            .from("enrollments")
            .upsert(
              { user_id: user.id, course_id: course.id },
              { onConflict: "user_id,course_id", ignoreDuplicates: true }
            );
        }
      }

      window.location.href = "/academy/dashboard";
    } catch {
      setError("No pudimos crear tu cuenta. Intenta de nuevo.");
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
            Inscríbete gratis
          </h1>
          <p className="font-crimson text-gray-400 text-sm text-center mb-8">
            Acceso completo al curso, sin costo
          </p>

          {error && (
            <div className="bg-red-900/20 border border-red-800/40 text-red-400 font-crimson text-sm px-4 py-3 mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <AcademyInput
              label="Nombre completo"
              type="text"
              placeholder="Tu nombre"
              value={name}
              onChange={(e) => setName(e.target.value)}
              icon={<User className="w-4 h-4" />}
              autoComplete="name"
              required
            />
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
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              autoComplete="new-password"
              required
            />
            <AcademyButton type="submit" loading={loading} fullWidth size="lg">
              Crear cuenta <ArrowRight className="w-4 h-4" />
            </AcademyButton>
          </form>

          <p className="text-center font-crimson text-sm text-gray-500 mt-6">
            ¿Ya tienes cuenta?{" "}
            <Link href="/academy/login" className="text-[#C5A059] hover:underline">
              Iniciar sesión
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
