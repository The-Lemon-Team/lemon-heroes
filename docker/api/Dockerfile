FROM node:20-alpine AS builder
WORKDIR /workspace

COPY packages/heroes-sdk ./packages/heroes-sdk
RUN npm --prefix packages/heroes-sdk install --no-audit --no-fund && npm --prefix packages/heroes-sdk run build

COPY server/package.json ./server/package.json
COPY server/.docker-deps ./server/.docker-deps
RUN node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync('server/package.json','utf8'));for(const [k,v] of Object.entries(p.dependencies||{})){if(typeof v==='string'&&v.startsWith('file:'))delete p.dependencies[k];}fs.writeFileSync('server/package.json',JSON.stringify(p,null,2));" \
  && npm --prefix server install --no-audit --no-fund --no-package-lock

COPY server/tsconfig.json server/tsconfig.build.json server/nest-cli.json ./server/
COPY server/src ./server/src

RUN mkdir -p /workspace/server/node_modules/@lemon/heroes-sdk \
  /workspace/server/node_modules/@lemon/contracts \
  /workspace/server/node_modules/@lemon/space-sdk \
  /workspace/server/node_modules/@lemon/core-combinator \
  /workspace/server/node_modules/@lemon/core-combinator-sdk \
  /workspace/server/node_modules/@lemon/media-hub-neurons \
  /workspace/server/node_modules/@lemon/seasons-neurons \
  /workspace/server/node_modules/@lemon/seasons-sdk \
  && cp -r /workspace/packages/heroes-sdk/package.json /workspace/packages/heroes-sdk/dist /workspace/server/node_modules/@lemon/heroes-sdk/ \
  && tar -xzf /workspace/server/.docker-deps/lemon-contracts-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/contracts \
  && tar -xzf /workspace/server/.docker-deps/lemon-space-sdk-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/space-sdk \
  && tar -xzf /workspace/server/.docker-deps/lemon-core-combinator-[0-9]*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/core-combinator \
  && tar -xzf /workspace/server/.docker-deps/lemon-core-combinator-sdk-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/core-combinator-sdk \
  && tar -xzf /workspace/server/.docker-deps/lemon-media-hub-neurons-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/media-hub-neurons \
  && tar -xzf /workspace/server/.docker-deps/lemon-seasons-neurons-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/seasons-neurons \
  && tar -xzf /workspace/server/.docker-deps/lemon-seasons-sdk-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/seasons-sdk \
  && npm --prefix server run build \
  && npm --prefix server prune --omit=dev \
  && mkdir -p /workspace/server/node_modules/@lemon/heroes-sdk \
    /workspace/server/node_modules/@lemon/contracts \
    /workspace/server/node_modules/@lemon/space-sdk \
    /workspace/server/node_modules/@lemon/core-combinator \
    /workspace/server/node_modules/@lemon/core-combinator-sdk \
    /workspace/server/node_modules/@lemon/media-hub-neurons \
    /workspace/server/node_modules/@lemon/seasons-neurons \
    /workspace/server/node_modules/@lemon/seasons-sdk \
  && cp -r /workspace/packages/heroes-sdk/package.json /workspace/packages/heroes-sdk/dist /workspace/server/node_modules/@lemon/heroes-sdk/ \
  && tar -xzf /workspace/server/.docker-deps/lemon-contracts-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/contracts \
  && tar -xzf /workspace/server/.docker-deps/lemon-space-sdk-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/space-sdk \
  && tar -xzf /workspace/server/.docker-deps/lemon-core-combinator-[0-9]*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/core-combinator \
  && tar -xzf /workspace/server/.docker-deps/lemon-core-combinator-sdk-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/core-combinator-sdk \
  && tar -xzf /workspace/server/.docker-deps/lemon-media-hub-neurons-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/media-hub-neurons \
  && tar -xzf /workspace/server/.docker-deps/lemon-seasons-neurons-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/seasons-neurons \
  && tar -xzf /workspace/server/.docker-deps/lemon-seasons-sdk-*.tgz --strip-components=1 -C /workspace/server/node_modules/@lemon/seasons-sdk

FROM node:20-alpine AS runner
WORKDIR /app/server
ENV NODE_ENV=production
RUN mkdir -p uploads/media

COPY --from=builder /workspace/server/package.json ./package.json
COPY --from=builder /workspace/server/node_modules ./node_modules
COPY --from=builder /workspace/server/dist ./dist

EXPOSE 3050 4350
CMD ["node", "dist/main.js"]
