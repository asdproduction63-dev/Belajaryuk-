FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=127.0.0.1 PORT=3103
COPY --from=build /app/.output ./.output
CMD ["node", "--env-file=/app/.env", ".output/server/index.mjs"]
