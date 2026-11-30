FROM node:20-alpine AS builder
WORKDIR /app
COPY packages/heroes-sdk ./packages/heroes-sdk
RUN npm --prefix packages/heroes-sdk install && npm --prefix packages/heroes-sdk run build

COPY web/package*.json ./web/
RUN npm --prefix web install
COPY web ./web
RUN npm --prefix web run build

FROM nginx:1.27-alpine
COPY docker/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/web/dist/lemon-heroes-web/browser /usr/share/nginx/html
EXPOSE 80
