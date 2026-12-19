FROM node:26-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY api ./api
RUN npm ci --workspace api --include-workspace-root
RUN npm run build --workspace api

FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/domain/package.json ./packages/domain/
COPY packages/infra/package.json ./packages/infra/
COPY api/package.json ./api/
RUN npm ci --workspace api --omit=dev

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/packages ./packages
COPY --from=builder --chown=node:node /app/api/package.json ./api/
COPY --from=builder --chown=node:node /app/api/dist ./api/dist
USER node
WORKDIR /app/api
EXPOSE 3000
CMD ["node", "--import", "@rastrix-demo/infra/register-hooks", "--import", "@rastrix-demo/infra/otel", "dist/main.js"]
