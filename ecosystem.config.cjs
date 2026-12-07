/**
 * Procesos de producción para PM2 en el VPS: tienda + panel (Next.js), API y
 * worker (correos, pagos con Flow, carritos y «Revisar ahora» del catálogo
 * externo). Cada uno por separado, para que PM2 reinicie solo el que falle.
 *
 *   pnpm install --frozen-lockfile
 *   pnpm db:migrate:deploy
 *   pnpm build
 *   pm2 start ecosystem.config.cjs
 *   pm2 save && pm2 startup     # que vuelvan a levantar si se reinicia el VPS
 *
 * Las variables de entorno se leen de apps/api/.env y apps/web/.env (o .env.production).
 */
module.exports = {
  apps: [
    {
      name: "totalkids-api",
      cwd: "apps/api",
      script: "dist/server.js",
      env: { NODE_ENV: "production" },
      max_memory_restart: "512M",
    },
    {
      name: "totalkids-worker",
      cwd: "apps/api",
      script: "dist/worker.js",
      env: { NODE_ENV: "production" },
      max_memory_restart: "512M",
      // Al apagar termina el lote en curso (correos, pagos); le damos tiempo.
      kill_timeout: 30_000,
    },
    {
      name: "totalkids-web",
      cwd: "apps/web",
      script: "node_modules/next/dist/bin/next",
      args: "start --port 3000",
      env: { NODE_ENV: "production" },
      max_memory_restart: "768M",
    },
  ],
};
