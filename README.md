# 📚 Books Scraper — Desafio Técnico Trainee Crawler/RPA & IA

> IN8 Holding / Devnology — Programa Trainee Crawler/RPA & IA  
> **Stack:** Node.js 22 + TypeScript + Cheerio + Playwright  
> **Prazo:** 48 horas | Início: 21/05/2026

---

## 📖 Índice

1. [Como Rodar Localmente](#como-rodar-localmente)
2. [Estrutura dos Dados Extraídos](#estrutura-dos-dados-extraídos)
3. [Como o Pipeline Funciona](#como-o-pipeline-funciona)
4. [Decisões Técnicas](#decisões-técnicas)
5. [O Que Faria Diferente Com Mais Tempo](#o-que-faria-diferente-com-mais-tempo)
6. [Como Usei Inteligência Artificial](#como-usei-inteligência-artificial)

---

## Como Rodar Localmente

### Sem Docker

```bash
npm install
cp .env.example .env
npm run build
npm start
```

### Com Docker

```bash
docker build -f dockerfile -t books-scraper .
docker run -v $(pwd)/output:/app/output books-scraper
```

### Com Docker Compose (scraper + PostgreSQL)

```bash
docker compose up --build
```

O scraper coleta automaticamente os dados de `books.toscrape.com` e gera:

- `output/books.json` — todos os livros em JSON
- `output/books.csv` — dados em CSV
- PostgreSQL (se configurado) — persistência em banco relacional

### Bônus: LLM (DeepSeek V4 Flash)

O módulo de IA extrai metadados estruturados de descrições de livros.

```bash
# Configure no .env:
LLM_API_KEY=sk-...
LLM_MODEL=deepseek-v4-flash
LLM_MAX_BOOKS=3        # 3 = teste | 0 = todos

# Via script:
node --env-file=.env -e "
const { EnrichWithLLM } = require('./dist/application/use-cases/enrich-with-llm/EnrichWithLLM.js');
const { DeepSeekLLMClient } = require('./dist/application/adapters/implementations/DeepSeekLLMClient.js');

const useCase = new EnrichWithLLM(new DeepSeekLLMClient());
useCase.execute({ books: [
  { title: '...', description: '...' }
] }).then(r => console.log(JSON.stringify(r, null, 2)));
"
```

**Output de exemplo:**

```json
{
  "genre": "Thriller",
  "themes": ["conspiracy", "epidemic", "race against time"],
  "targetAudience": "Adult",
  "mood": "Suspenseful",
  "complexity": "Moderate"
}
```

**Limites de segurança:**

- `LLM_MAX_BOOKS=3` → processa 3 descrições (teste)
- `LLM_MAX_BOOKS=0` → processa todas (produção)
- Sem `LLM_API_KEY` → skip automático, sem erro

---

## Estrutura dos Dados Extraídos

### Schema JSON (catálogo)

```json
{
  "books": [
    {
      "title": "A Light in the Attic",
      "price": 51.77,
      "currency": "GBP",
      "rating": 3,
      "availability": "In stock",
      "thumbnail": "https://books.toscrape.com/media/cache/...",
      "url": "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html"
    }
  ],
  "totalPages": 50,
  "totalBooks": 1000,
  "scrapedAt": "2026-05-21T18:00:00.000Z"
}
```

### Schema CSV

| Campo        | Tipo   | Descrição                 |
| ------------ | ------ | ------------------------- |
| title        | string | Título do livro           |
| price        | number | Preço em GBP              |
| currency     | string | Código da moeda (GBP)     |
| rating       | number | 1-5 estrelas              |
| availability | string | Status de disponibilidade |
| thumbnail    | string | URL da imagem de capa     |
| url          | string | URL da página do livro    |

### Schema PostgreSQL

```sql
CREATE TABLE books (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  price       NUMERIC(10, 2),
  currency    VARCHAR(3) DEFAULT 'GBP',
  rating      INTEGER CHECK (rating >= 0 AND rating <= 5),
  availability TEXT,
  thumbnail   TEXT,
  url         TEXT,
  scraped_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### Schema Playwright (Bônus — detalhe do livro)

Campos extras extraídos via browser automation:
| Campo | Tipo | Descrição |
|-------|------|-----------|
| upc | string | Código UPC do livro |
| productType | string | Tipo de produto (ex: "Books") |
| description | string | Descrição completa do livro |
| availabilityQuantity | number | Quantidade em estoque |
| reviews | number | Número de avaliações |

### Schema LLM (Bônus — parsing com IA)

Dados extraídos via LLM da descrição do livro:
| Campo | Tipo | Descrição |
|-------|------|-----------|
| genre | string | Gênero principal |
| themes | string[] | 2-4 temas-chave |
| targetAudience | string | Público-alvo |
| mood | string | Tom do livro |
| complexity | string | Complexidade da leitura |

---

## Como o Pipeline Funciona

O pipeline GitLab CI/CD possui 4 stages executados em sequência:

```
Push no GitLab
      ↓
   [lint] ───❌ falha → para tudo
      ↓
   [test] ───❌ falha → para tudo
      ↓
   [build] ──🐳 imagem no GitLab Container Registry
      ↓
   [deploy] ─☁️ simulação AWS ECS (apenas branch main)
```

### Stage: `lint`

- Roda ESLint com a config `@specter-labs/eslint-config`
- Garante padronização de código antes de qualquer execução
- Job falha se houver erros de lint

### Stage: `test`

- Executa `vitest run` com cobertura de código
- 15+ testes validando parser de HTML, mapeamento de rating, parsing de preço e paginação
- Gera relatório de cobertura como artefato

### Stage: `build`

- Usa Docker-in-Docker (`docker:27-dind`) para construir a imagem
- Multi-stage build: stage `builder` (compila TypeScript) → stage `runtime` (apenas produção)
- Taggeia com `$CI_COMMIT_SHORT_SHA` (rastreabilidade) e `latest`
- Publica no GitLab Container Registry (`$CI_REGISTRY_IMAGE`)

### Stage: `deploy`

- Roda **apenas na branch `main`** (`only: main`)
- Simula deploy no AWS ECS: ecoa os comandos `aws ecs update-service --force-new-deployment`
- Em produção real, usaria variáveis CI/CD com credenciais AWS

### Cache

```yaml
cache:
  key: ${CI_COMMIT_REF_SLUG}
  paths:
    - node_modules/
```

Acelera builds armazenando `node_modules` entre execuções do pipeline.

---

## Decisões Técnicas

### Por que Node.js + TypeScript?

- Ecossistema dominado pelo desenvolvedor, reduzindo tempo de setup e debugging
- TypeScript traz segurança de tipos, autocomplet e evita bugs em runtime
- Cheerio é a biblioteca mais madura do ecossistema Node para parsing HTML estático
- Playwright é nativo Node e cobre o bônus de browser automation sem trocar de stack

### Por que Cheerio para scraping?

- Site `books.toscrape.com` é HTML estático (sem JavaScript)
- Cheerio é ~10x mais rápido que Puppeteer/Playwright para páginas estáticas
- Menor consumo de recursos: sem browser, só parse de string HTML
- API jQuery-like familiar e produtiva

### Por que Multi-stage Docker?

- Imagem final contém apenas dependências de produção (~70% menor)
- Código fonte TypeScript não vai para produção
- Superfície de ataque reduzida (menos pacotes = menos CVEs)
- Usuário não-root (`scraper`) por segurança

### Estrutura do Projeto

Baseada na **Clean Architecture** com padrão de **ports & adapters**, seguindo os projetos que ja trabalhei e achei o mais organizado onde sempre tento replicar a mesma estrutura:

```
src/
  application/
    adapters/                     ← Ports & Adapters (serviços externos)
      IHTTPClient.ts              ← interface: fetch, delay
      IHTMLParser.ts              ← interface: parse, pagination
      ILLMClient.ts               ← interface: LLM parsing
      IBrowserClient.ts           ← interface: browser automation
      implementations/
        FetchHTTPClient.ts        ← fetch() + retry + delay
        CheerioHTMLParser.ts      ← cheerio + seletores CSS
        DeepSeekLLMClient.ts      ← DeepSeek API via fetch
        PlaywrightBrowserClient.ts ← chromium headless
    entities/                     ← Entidades do domínio
      IBook.ts
    repositories/                 ← Ports para persistência
      IBooksRepository.ts         ← contrato: save(books)
      implementations/
        FileBooksRepository.ts    ← JSON + CSV
        PostgresBooksRepository.ts ← PostgreSQL
    use-cases/                    ← Casos de uso (classe + validate Joi)
      scrape-catalog/ScrapeCatalog.ts
      scrape-book-detail/ScrapeBookDetail.ts
      enrich-with-llm/EnrichWithLLM.ts
  core/clients/                   ← Conexões com serviços externos
    pg.ts                         ← Pool PostgreSQL (separado do repository)
  core/utils/                     ← Utilitários compartilhados
    use_cases.ts, validator.ts, exceptions.ts, response.ts, logger.ts, env.ts
  scraper/index.ts                ← Entry point com DI manual
```

**Princípios aplicados:**

- **Dependency Inversion**: use-cases dependem de interfaces, não de implementações
- **Repository Pattern**: `IBooksRepository` desacopla persistência do domínio
- **Adapter Pattern**: `IHTTPClient`, `IHTMLParser`, `ILLMClient`, `IBrowserClient` isolam serviços externos
- **Use-Case Pattern**: cada operação é uma classe com `validate()` (Joi) + `execute()`
- **Path aliases**: `@adapters`, `@entities`, `@repositories`, `@use-cases`, `@utils`

### Rate Limiting e Respeito ao Site

- User-Agent identificável: `BooksScraper/1.0 (Trainee Challenge)`
- Delay de 1 segundo entre requests (configurável via `.env`)
- Retry com backoff exponencial (3 tentativas)
- Sem paralelismo agressivo: requisições sequenciais

---

## O Que Faria Diferente Com Mais Tempo

### Endpoint HTTP para trigger sob demanda

Atualmente o scraper é um script que roda via container e encerra. Com mais tempo, eu envolveria o use-case `ScrapeCatalog` em um endpoint HTTP com Fastify (seguindo o mesmo padrão de `apply_use_case` que usamos no NotificationService). Isso permitiria:

- Disparar o scraping manualmente via `POST /scrape`
- Integrar com webhooks (ex: "atualizar catálogo" vindo de um painel admin)
- Rodar como serviço contínuo em vez de CronJob, com healthcheck e autenticação via API key

---

## Como Usei Inteligência Artificial

### Stack de IA

| Ferramenta     | Detalhe                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------- |
| **Plataforma** | OpenClaw — orquestrador de agentes                                                            |
| **Agente**     | `trainee-crawler` — agente dedicado com SOUL.md, MEMORY.md, especializado em Crawler/RPA & IA |
| **Modelo**     | DeepSeek V4 (deepseek-v4-pro) — raciocínio e geração de código                                |
| **Modo**       | Agente separado, sessão isolada via webchat                                                   |

### Como a IA Foi Usada

| Fase                  | O que a IA fez                                                                                                    | Prompts/Contexto                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Leitura do PDF**    | Extraiu todo o conteúdo do PDF do desafio com `pdftotext`                                                         | "consegue visualizar o pdf que esta nessa pasta?" |
| **Brainstorm**        | Estruturamos juntos os 6 pontos do desafio: Stack, Scraper, Dockerfile, Pipeline, README, Bônus                   | Discussão ponto a ponto                           |
| **Análise de padrão** | Leu o projeto que indiquei que uso de base para seguir essa estrutura aplicada para replicar convenções de código | "vamos usar de exemplo o padrao de projeto X"     |
| **Scaffolding**       | Criou toda a estrutura do projeto: package.json, tsconfig, eslint, vitest, aliases                                | Seguindo padrão do meu projeto base               |
| **Scraper**           | Implementou fetcher (fetch + retry), parser (Cheerio), save (JSON/CSV)                                            | Com tratamento de erro e rate limiting            |
| **Testes**            | 15 testes unitários cobrindo parser de rating, preço, livro, paginação                                            | Vitest com HTML fixtures                          |
| **Docker**            | Dockerfile multi-stage (build + runtime Alpine, não-root)                                                         | Comentado por etapa                               |
| **Pipeline**          | .gitlab-ci.yml com 4 stages + cache + variáveis GitLab CI                                                         | Docker-in-Docker no build                         |
| **docker-compose**    | Orquestração scraper + PostgreSQL com healthcheck                                                                 | Volume persistente                                |
| **Playwright**        | Browser automation para página de detalhe com screenshot                                                          | Headless Chromium                                 |
| **LLM Parser**        | Módulo para extrair metadados de descrições via API OpenAI-compatible                                             | DeepSeek API, resposta JSON estruturada           |

### O Que Funcionou Bem

- Brainstorm estruturado: decidir cada ponto antes de codar evitou retrabalho
- Usar o projeto base como template: consistência de padrões, menos decisões do zero
- Testes primeiro: implementar parser já com testes deu confiança nas transformações
- Multi-stage Docker: IA sugeriu e implementou corretamente com usuário não-root

### Prompts-Chave

1. **"vamos conversar sobre fazer brainstorm sobre cada ponto"** — iniciou a discussão estruturada dos 6 pontos
2. **"vamos usar de exemplo o padrao de projeto que esta na pasta XXXXX (onde fica meu projeto base)"** — definiu toda a arquitetura
3. **"me explique cada sugestão dessa e o porque e como funciona?"** — forçou a IA a justificar decisões (útil pro README)
4. **"agora me explique oque se faz cada trecho desse que vai ser criado e porque?"** — documentou o pipeline

### Aprendizado

- IA acelera muito o scaffolding, mas o desenvolvedor precisa revisar tipos, pacotes e compatibilidade
- Separar o log de uso de IA desde o início (`AI_USAGE_LOG.md`) facilitou o report final
- O brainstorms assistido (ponto a ponto) foi mais produtivo que pedir "faz tudo"
- Para o bônus LLM, a IA gerou o módulo completo com tratamento de erro e API OpenAI-compatible
