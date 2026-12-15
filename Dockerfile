# =========================
# Stage 1 - Build (Vite)
# =========================
FROM node:22.23.4-alpine AS builder

WORKDIR /app

# Same-origin by default: the browser calls /api and /socket.io on the frontend domain,
# and Nginx below forwards them to the API container.
ARG VITE_API_BASE_URL=/api
ARG VITE_SOCKET_URL=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_SOCKET_URL=${VITE_SOCKET_URL}

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# =========================
# Stage 2 - Nginx
# =========================
FROM nginx:1.30.8-alpine

RUN rm /etc/nginx/conf.d/default.conf

# Rendered at container start with envsubst (API_UPSTREAM) by the official image.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
