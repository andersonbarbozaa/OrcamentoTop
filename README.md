# OrçamentoTop — Sistema de Orçamento para Comunicação Visual

Sistema web completo para orçamentos e ordens de serviço de Comunicação Visual (impressão digital, lonas, adesivos, adesivo de recorte, fachadas, acrílico, placas e materiais de PDV).

## Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + Lucide Icons
- **Backend:** Cloudflare Workers + Hono REST API
- **Banco de Dados:** Cloudflare D1 (SQLite)
- **Armazenamento:** Cloudflare R2 (com fallback automático para Base64 em desenvolvimento local)
- **PDF:** `jsPDF` + `jspdf-autotable` (A4 client-side, sem exibir custos ou lucros)

## Como rodar localmente

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Aplique as migrations e o seed no D1 local:
   ```bash
   npm run db:migrate:local
   ```

3. Inicie o frontend e o worker juntos:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Worker API: `http://localhost:8787`

## Deploy na Cloudflare

1. Crie o banco D1 e o bucket R2 na sua conta Cloudflare:
   ```bash
   npx wrangler d1 create orcamentotop-db
   npx wrangler r2 bucket create orcamentotop-media
   ```
2. Atualize o `database_id` no arquivo `wrangler.toml` com o ID retornado.
3. Aplique as migrations no D1 remoto:
   ```bash
   npm run db:migrate:remote
   ```
4. Faça o build e deploy:
   ```bash
   npm run deploy
   ```
