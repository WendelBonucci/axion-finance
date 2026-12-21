# Personalização do Axion Finance

## Página de Configurações (/configuracoes)

| Área | Conteúdo | Como salvar |
| --- | --- | --- |
| Perfil e IA | Identidade e preferências regionais em dois cards. Assistente em toda a largura abaixo. | Salvar preferências |
| Aparência | Tema, idioma, fonte e imagem de fundo do dispositivo | Imediato |
| E-mails | Tipos de alerta e endereço de destino verificado | Salvar preferências para alertas. Salvar e-mail para o endereço. |
| Dados | Exportação, restauração seletiva e migração existente | Confirmação antes da restauração |

No celular os cards ficam empilhados. As escolhas do perfil permanecem em rascunho ao trocar de aba. Sair da página sem salvar descarta o rascunho. A aparência continua local. A fonte padrão é Montserrat e a seleção anterior é respeitada.

## Modelo e backup

Exemplo mínimo de JSON para restaurar um perfil. O arquivo exportado também inclui as chaves financeiras e de organização já existentes.

```json
{
  "version": 2,
  "created": "2026-12-20T12:00:00Z",
  "records": {
    "ax-profile": {
      "displayName": "Ana",
      "avatar": "🌻",
      "photo": "",
      "name": "Steve",
      "mascot": "🦉",
      "tone": "direct",
      "focus": "custom",
      "custom": "Planejar uma viagem",
      "currency": "BRL",
      "date": "DD/MM/AAAA",
      "clock": "24h",
      "week": 1,
      "alerts": { "bills": true, "goals": false, "tasks": false, "weekly": false }
    }
  }
}
```

O marcador de coleções do Firestore e a versão do arquivo são independentes. O formato anterior do download era v1. O leitor aceita v1 e v2. Sem ax-profile, a restauração não grava nada. Quando existe perfil, ele é substituído integralmente após confirmação. Os campos ausentes recebem os padrões de profile.ts. O endereço verificado, a confirmação de envio semanal e os lançamentos não são restaurados. Guarde o arquivo em local privado, pois pode incluir foto, anexos e dados pessoais.

## Integração e validação

1. useProfile lê o Store da sessão. Sem perfil, usa nome e mascote locais já existentes. Ao salvar, o Store grava ax-profile na estrutura antiga ou em users/{uid}/settings/r-ax-profile na v2, sem migração adicional. A foto é recortada em JPEG de 144 × 144. A seleção de avatar limpa a foto.
2. Greeting usa o perfil na Visão geral e na Agenda. A semana começa no domingo (0) ou na segunda (1). A agenda aplica o relógio escolhido. Datas numéricas da agenda, do extrato e das contas usam o formato selecionado. Controles nativos de edição seguem o navegador. As datas armazenadas não mudam.
3. O editor financeiro inicia novos lançamentos na moeda preferida. Em moeda estrangeira, foreign contém currency, cents originais positivos e rate em reais por unidade. O campo cents principal continua em centavos de real com sinal. Exemplo de USD 12,99 a 5,12 em uma despesa resulta em -6651 centavos. O usuário informa a taxa efetiva. Não há atualização retroativa por câmbio, nem conversão das faturas ou importações existentes.
4. O chat local considera o tom nas consultas financeiras. A API recebe apenas os identificadores de tom e foco como preferências. O foco livre aparece localmente na conversa. Mensagens escritas pelo usuário continuam sujeitas ao fluxo híbrido.
5. Contas e faturas usam o sino manual. A opção controla a interface de novos agendamentos e preserva os anteriores. Eventos da agenda seguem a escolha de cada evento. Os outros três avisos começam desligados. Ao abrir ou voltar ao painel, o sistema reúne as contagens habilitadas de metas entre 90% e 99%, tarefas pendentes vencidas e movimentações efetivadas na semana anterior, sem transferências. Um envio por semana civil de segunda a domingo, independente da grade da agenda. Alterações após um envio entram no próximo ciclo.
6. A API usa o destino verificado, valida contagens e usa uma chave de idempotência por usuário e semana. Após sucesso, o cliente registra ax-last-digest no Store. Falhas de conexão entre o envio e a gravação podem exigir nova conferência. Para disparos com o painel fechado, implementar uma rotina agendada no servidor, com credencial restrita, consentimento atualizado, fuso por conta e registro transacional de envio por usuário e semana.
7. Execute node --test tests/*.test.mjs. Antes de testar com dados pessoais, confira uma conta de teste em duas telas, troque o avatar e o mascote separadamente, importe um arquivo sem perfil e confirme que o saldo anterior foi mantido. Teste envios somente com um destinatário autorizado.
