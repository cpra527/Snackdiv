FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json* bun.lock* ./
RUN npm install --include=dev --legacy-peer-deps

COPY . .

RUN ./node_modules/.bin/esbuild server/ws-standalone.ts --bundle --platform=node --format=esm --packages=external --outfile=ws-server.mjs

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "ws-server.mjs"]
