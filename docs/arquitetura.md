# Arquitetura do Axion Finance

As rotas usam o App Router do Next.js. A pasta `(painel)` agrupa as páginas autenticadas sem alterar as URLs. Seu layout mantém a sessão e a navegação entre páginas.

| Em `src/` | Responsabilidade |
| --- | --- |
| `app/` | Rotas, layouts, metadados, estilos globais e endpoints HTTP |
| `features/` | Telas e regras de cada funcionalidade |
| `components/` | Interface compartilhada, gráficos e layout do painel |
| `hooks/` | Comportamentos reutilizáveis, como a seleção do período |
| `providers/` | Sessão e acesso ao armazenamento do usuário |
| `lib/firebase/` | Cliente Firebase, registros, sincronização e migração |
| `server/` | Integração com Groq e modelo de e-mail usados pelas rotas do servidor |
| `config/` e `i18n/` | Identidade do site e traduções |
| `styles/panel/` | Estilos compartilhados do painel |

## Onde alterar um lançamento

1. A rota `app/(painel)/financeiro/page.tsx` abre `features/financeiro/FinancialOverview.tsx`. A Visão geral reutiliza a mesma tela em modo de consulta.
2. Os formulários e as tabelas ficam em `features/financeiro/components/`. Os cálculos de saldo e as regras de catálogo ficam em `features/financeiro/domain/`.
3. O hook `features/financeiro/useLedger.ts` coordena leitura e escrita pelo contexto de armazenamento. Preserve a verificação de versão antes de salvar.
4. Para alterações no formato persistido, revise `lib/firebase/records.ts`, `lib/firebase/workspace.ts`, os testes e as regras do Firestore.

## Como acrescentar uma tela

Crie o módulo em `features/`, registre a página em `app/(painel)/` e adicione o link em `components/layout/PanelShell.tsx`. Mantenha os componentes específicos dentro do módulo. Extraia componentes compartilhados quando houver reutilização. Mantenha credenciais privadas no servidor.

## Verificação

Na raiz, com as dependências instaladas, execute `node --test tests/records.test.mjs`, `npm run lint` e `npm run build`. Confira também a navegação em tela estreita, o período selecionado e a persistência com uma conta de teste.
