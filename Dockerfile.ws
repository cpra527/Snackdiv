FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json* bun.lock* ./
RUN npm install --include=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["npx", "tsx", "server/ws-standalone.ts"]
