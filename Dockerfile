FROM oven/bun:1 AS base
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY src ./src
COPY frontend ./frontend
COPY tsconfig.json ./

RUN mkdir -p data

VOLUME /app/data

ENV DATABASE_PATH=/app/data/guildhall.db
ENV PORT=3100

EXPOSE 3100

CMD ["bun", "run", "src/index.ts"]
