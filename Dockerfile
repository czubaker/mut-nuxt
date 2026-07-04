# --- Stage 1: build Nuxt (SPA client + Nitro server) -----------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY . .
RUN npm install && npm run build

# --- Stage 2: runtime — the self-contained Nitro output --------------------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.output ./.output
ENV PORT=8100
ENV NITRO_PORT=8100
ENV NITRO_HOST=0.0.0.0
EXPOSE 8100
CMD ["node", ".output/server/index.mjs"]
