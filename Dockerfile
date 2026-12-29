FROM node:24-slim AS source
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Pushes schema and functions to the backend, see deploy.sh.
FROM source AS deploy
CMD ["npx", "convex", "deploy", "--yes"]

# No VITE_CONVEX_URL: the app talks to the address it was loaded from.
FROM source AS build
RUN npx vite build

FROM caddy:2-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
