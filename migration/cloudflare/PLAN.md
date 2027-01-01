# Migración a Cloudflare (rama `feat/cloudflare`)

Objetivo: reemplazar Vercel por Cloudflare Workers y Supabase por D1, con costo $0.

## Cómo quedó
| Antes | Ahora |
|---|---|
| Vercel | Worker `juanpabloloaiza-web` (OpenNext) |
| Postgres de Supabase | D1 `jpl-web` |
| Permisos RLS | `src/lib/db/policies.ts` |
| Supabase Auth | Código por correo (Resend) y cookie firmada: `src/lib/db/users.ts` |
| Crons de `vercel.json` | `cloudflare-worker.js`, activos solo con `CRON_ENABLED=true` |
| cron-job.org | Sin cambios (misma dirección) |

Las consultas del código no cambiaron: `src/lib/db` entiende la misma sintaxis de supabase-js.

## Pasos
| # | Paso | Quién |
|---|---|---|
| 1 | Capa de datos, permisos, acceso, configuración y pruebas en local | Hecho |
| 2 | `npx wrangler login` | Juan Pablo |
| 3 | Crear D1 y el bucket R2, poner el `database_id` en `wrangler.jsonc`, crear tablas | Claude |
| 4 | Subir variables secretas: `scripts/cloudflare/set-secrets.sh` | Juan Pablo |
| 5 | Exportar datos: `scripts/cloudflare/export-supabase.sh` (pide la contraseña de la base) | Juan Pablo |
| 6 | Importar a D1, crear triggers y comparar filas por tabla | Claude |
| 7 | Desplegar en `*.workers.dev` y probar reserva, correo, WhatsApp, acceso y panel | Ambos |
| 8 | Repetir 5 y 6 si hubo reservas nuevas, apuntar el dominio y poner `CRON_ENABLED=true` | Ambos |
| 9 | Quitar los crons de Vercel (si no, se duplican los envíos). Mantener el proyecto como respaldo | Claude, con permiso |

## Volver atrás
Quitar el dominio del Worker y dejar el DNS como antes. Vercel y Supabase quedan intactos.
Lo que se haya creado en D1 después del cambio habría que copiarlo a mano.

## Sin comprobar todavía
- El límite de 10 ms de CPU del plan gratis: solo se ve en Cloudflare real. Si se supera, plan de $5.
- El límite de 50 llamadas externas por petición (recordatorios masivos).
- Envío real de correo, WhatsApp, Zoom y Google Calendar desde el Worker.

## Diferencias respecto de Supabase
- Acceso: solo código por correo. Las sesiones actuales se cierran y los enlaces antiguos llevan al login.
- Un alumno ya no puede cambiar su propio rol ni leer la lista del newsletter (antes la base lo permitía).
- Las búsquedas sin distinguir mayúsculas no cubren letras con tilde.
