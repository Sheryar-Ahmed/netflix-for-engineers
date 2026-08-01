FROM node:20-alpine
WORKDIR /app

# Install deps first for better layer caching.
COPY package.json ./
RUN npm install --omit=dev

COPY . .

ENV NODE_ENV=production
# --require loads OpenTelemetry BEFORE the app, so http/express/axios get auto-traced
# and our custom metrics have a real MeterProvider to export through.
CMD ["node", "--require", "./instrumentation.js", "index.js"]
