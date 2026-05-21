# ============================================================
# Stage 1: Builder — compila o TypeScript e gera os artefatos
# ============================================================
FROM node:22-alpine AS builder

# Define o diretório de trabalho dentro do container
WORKDIR /app

# Copia apenas os arquivos de dependência primeiro (cache layer)
COPY package.json package-lock.json ./

# Instala TODAS as dependências (incluindo devDependencies)
RUN npm ci

# Copia os arquivos de configuração do TypeScript
COPY tsconfig.json tsconfig.prod.json ./

# Copia o código fonte
COPY src ./src

# Compila TypeScript → JavaScript na pasta dist/
RUN npm run build

# ============================================================
# Stage 2: Runtime — imagem final enxuta, apenas produção
# ============================================================
FROM node:22-alpine AS runtime

# Cria usuário não-root para segurança (boas práticas Docker)
RUN addgroup -S scraper && adduser -S scraper -G scraper

# Define o diretório de trabalho
WORKDIR /app

# Copia apenas os arquivos de dependência
COPY package.json package-lock.json ./

# Instala SOMENTE dependências de produção (sem devDependencies)
RUN npm ci --production && npm cache clean --force

# Copia os artefatos compilados da stage de build
COPY --from=builder /app/dist ./dist

# Garante que o usuário scraper tenha permissão nos arquivos
RUN chown -R scraper:scraper /app

# Troca para o usuário não-root
USER scraper

# Comando de entrada: executa o scraper
ENTRYPOINT ["node", "dist/scraper/index.js"]
