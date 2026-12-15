# syntax=docker/dockerfile:1

# One image runs both the web app (default) and the background worker
# (override the command with: node dist/worker.js).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm run build:worker

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S abeo && adduser -S abeo -G abeo
COPY --from=build --chown=abeo:abeo /app/.next/standalone ./
COPY --from=build --chown=abeo:abeo /app/.next/static ./.next/static
COPY --from=build --chown=abeo:abeo /app/public ./public
COPY --from=build --chown=abeo:abeo /app/dist ./dist
COPY --chown=abeo:abeo docker/entrypoint.sh ./entrypoint.sh
USER abeo
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
ENTRYPOINT ["./entrypoint.sh"]
CMD ["web"]
