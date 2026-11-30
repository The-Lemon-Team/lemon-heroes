FROM node:20-alpine AS builder
WORKDIR /app

COPY packages/heroes-sdk/package*.json ./packages/heroes-sdk/
COPY packages/heroes-sdk/tsconfig*.json ./packages/heroes-sdk/
COPY packages/heroes-sdk/src ./packages/heroes-sdk/src
RUN npm --prefix packages/heroes-sdk install && npm --prefix packages/heroes-sdk run build

COPY server/package*.json ./server/
COPY server/tsconfig.json ./server/
COPY server/nest-cli.json ./server/
COPY server/src ./server/src
RUN npm --prefix server install --omit=dev && npm --prefix server run build

FROM node:20-alpine
WORKDIR /app/server
ENV NODE_ENV=production
COPY --from=builder /app/packages/heroes-sdk /app/packages/heroes-sdk
COPY --from=builder /app/server/node_modules /app/server/node_modules
COPY --from=builder /app/server/dist /app/server/dist
EXPOSE 3050 4350
CMD ["node", "dist/main.js"]
