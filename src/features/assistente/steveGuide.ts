type Topic = [RegExp, string, string, string];
const topics: Topic[] = [
  [
    /\b(atualizacoes|novidades|updates|novedades)\b/,
    "Abra Atualizações, acima de Configurações, para ver as novidades do Axion. O ponto ao lado do sino desaparece quando você abre a lista.",
    "Open Updates above Settings to view release notes.",
    "Abre Novedades encima de Configuración para ver los cambios.",
  ],
  [
    /\b(primeiro acesso|boas vindas|nome de exibicao|mascotes?|nome do chat|personalizar o chat|perfil e ia)\b/,
    "No primeiro acesso, preencha Nome de exibição e Nome do chat, escolha o mascote e toque em Salvar e continuar. Depois, altere esses dados em Configurações → Perfil e IA e salve as preferências.",
    "Set your display name, chat name and mascot. Edit them under Settings → Profile and AI.",
    "Elige tu nombre, el nombre del chat y la mascota en Perfil e IA.",
  ],
  [
    /\b(foto|avatar|photo)\b/,
    "Em Configurações → Perfil e IA, envie uma foto JPG, PNG ou WebP de até 5 MB. Ao remover a foto personalizada, volta a imagem da conta, se disponível. O mascote é separado.",
    "Upload a profile photo under Profile and AI or remove it to use your account photo when available.",
    "Sube tu foto en Perfil e IA o elimínala para volver a la foto de tu cuenta si está disponible.",
  ],
  [
    /\b(calendario financeiro)\b/,
    "O Calendário financeiro reúne vencimentos, recebimentos, renovações e compromissos por dia. Para criar um lembrete, abra Agenda → Novo evento.",
    "Financial calendar shows due dates and events. Add reminders in Calendar.",
    "Consulta vencimientos y eventos en Calendario financiero.",
  ],
  [
    /\b(assinaturas?|subscriptions)\b/,
    "Em Assinaturas, acompanhe o custo e a renovação de cada serviço. Registre a cobrança no Financeiro. Para cancelar o serviço, procure o fornecedor.",
    "Track renewals in Subscriptions and record payments in Finance.",
    "Consulta renovaciones en Suscripciones y registra pagos en Finanzas.",
  ],
  [
    /\b(minhas contas|carteiras)\b/,
    "Em Minhas contas, cadastre bancos e carteiras. Para mover saldo, escolha a origem e o destino da transferência. Isso não gera receita nem despesa.",
    "Manage transfers under My accounts.",
    "Gestiona transferencias en Mis cuentas.",
  ],
  [
    /\b(patrimonio)\b/,
    "Patrimônio soma os saldos, investimentos e bens e desconta as dívidas. Atualize os valores para acompanhar o total líquido.",
    "Net worth adds assets and subtracts debts.",
    "Patrimonio suma activos y resta deudas.",
  ],
  [
    /\b(notas?|anotacoes|notes)\b/,
    "Em Notas, selecione o texto e use a barra para aplicar negrito, itálico, títulos, marcadores ou tarefas. Confira em Prévia. Notas novas mostram a criação e antigas sem essa data mostram a última atualização. Para receber aviso por e-mail, use a Agenda.",
    "Create, pin and search Notes. Use Calendar for reminders.",
    "Crea, fija y busca notas. Usa Agenda para recordatorios.",
  ],
  [
    /\b(conquistas?|achievements)\b/,
    "Abra Conquistas para acompanhar os desafios liberados pelos seus hábitos financeiros e pelas tarefas concluídas.",
    "Check unlocked challenges in Achievements.",
    "Consulta los desafíos en Logros.",
  ],
  [
    /\b(temas?|cyberpunk|dark profundo)\b/,
    "Em Configurações → Aparência, escolha Claro, Escuro, Rosa, Dark Profundo ou Cyberpunk. O tema fica salvo por conta neste navegador.",
    "Select Light, Dark, Pink, Deep Dark or Cyberpunk under Appearance.",
    "Elige Claro, Oscuro, Rosa, Oscuro profundo o Cyberpunk en Apariencia.",
  ],
  [
    /\b(senha|password|contrasena)\b/,
    "Na tela de entrada, use Esqueci minha senha com seu e-mail. Se entrou pelo Google, recupere o acesso pela conta Google. Nunca compartilhe senhas aqui.",
    "Use password recovery on the sign-in screen, or recover your Google account. Never share passwords.",
    "Recupera tu contraseña al iniciar sesión o desde Google. No compartas contraseñas.",
  ],
  [
    /\b(login|entrar|cadastrar usuario|criar conta no axion|criar uma conta no axion|cadastro no axion|sign in|iniciar sesion)\b/,
    "Entre com Google ou use Criar conta na página inicial. Seus registros ficam vinculados à conta usada no acesso.",
    "Sign in with Google or create an account on the start page. Records belong to your login.",
    "Entra con Google o crea una cuenta en la página de inicio. Los datos corresponden a tu usuario.",
  ],
  [
    /\b(backup|copia de seguranca|respaldo|restaurar)\b/,
    "Configurações → Dados → Baixar backup em JSON. O arquivo inclui finanças, cartões, metas, alertas e tarefas. Guarde-o em local seguro. Em contas migradas e navegadores compatíveis, ative cópias locais nesta sessão e escolha uma pasta privada. Reative após recarregar. Em Dados, o Diagnóstico de sincronização mostra tempos locais e falhas de leitura em contas migradas. A restauração pelo site recupera somente o perfil.",
    "Settings → Personal data → Download JSON backup. Store it securely. Only your profile can be restored.",
    "Configuración → Datos personales → Descargar respaldo JSON. Guárdalo en un lugar seguro. Solo puedes restaurar el perfil.",
  ],
  [
    /\b(agenda|compromissos?|reuniao|appointment|meeting|cita|reunion|calendario)\b/,
    "Abra Agenda → Novo evento. Escolha lembrete ou compromisso, data e hora. Para receber um aviso, marque Avisar por e-mail. O envio precisa ocorrer nos próximos 30 dias. Você pode editar ou concluir pelo calendário.",
    "Open Calendar → New event. Set the date and time and enable email for alerts within 30 days.",
    "Abre Agenda → Nuevo evento. Elige fecha y hora y activa el aviso por correo para los próximos 30 días.",
  ],
  [
    /\b(notificac\w*|lembretes?|e mail|email|reminders?|recordatorios?)\b/,
    "Para compromissos, use Agenda → Novo evento. Defina o destino em Configurações → E-mails. Confirme o código se usar outro e-mail. Em Contas a pagar, clique no sino de uma conta aberta e escolha data e hora local, até 30 dias à frente.",
    "Set your email in Settings. Verify a different address by code. Use the bell on an unpaid bill to schedule up to 30 days ahead.",
    "Configura el correo y verifica otra dirección con el código. Usa la campana de una cuenta pendiente hasta 30 días antes del envío.",
  ],
  [
    /\b(fonte\w*|tema|modo claro|modo escuro|wallpaper|fundo|idioma|configuracoes|settings|font|theme|language|fuente|ajustes)\b/,
    "Abra Configurações acima de Sair. Em Aparência, escolha tema, idioma e uma das sete fontes. A imagem de fundo aceita JPG, PNG ou WebP até 12 MB. A aparência fica salva neste navegador.",
    "Open Settings above Sign out to select a theme, language and one of seven fonts. Backgrounds accept JPG, PNG or WebP up to 12 MB.",
    "Abre Configuración encima de Salir para elegir tema, idioma y una de siete fuentes. Usa JPG, PNG o WebP de hasta 12 MB.",
  ],
  [
    /\b(cambio|cotac\w*|dolar\w*|euro\w*|moedas|exchange|alertas?|convert\w*)\b/,
    "Câmbio, no fim do menu, mostra USD e EUR em reais, histórico e conversor. Em Alertas de cotação, defina o mínimo ou máximo. Os avisos são visuais e usam a referência diária disponível na página.",
    "Exchange shows daily USD and EUR references, history and a converter. Set thresholds for on-page alerts.",
    "Cambio muestra USD y EUR, historial y conversor. Configura avisos visuales según la referencia diaria.",
  ],
  [
    /\b(checklist|anexo\w*|subtarefa\w*|attachments?|subtareas?)\b/,
    "Em Atividades, abra a tarefa para adicionar e marcar subtarefas ou anexar arquivos PDF de até 100 KB ou imagens JPG e PNG de até 5 MB. Imagens acima de 100 KB passam por compressão.",
    "Open a task in Activities to add checklist items or attach PDF files up to 100 KB or JPG/PNG images up to 5 MB.",
    "En Actividades abre una tarea para agregar subtareas o adjuntar PDF de hasta 100 KB o imágenes JPG/PNG de hasta 5 MB.",
  ],
  [
    /\b(tarefa\w*|atividade\w*|kanban|quadro\w*|prioridade|tasks?|board|tareas?|tablero)\b/,
    "Em Atividades, use Novo quadro ou Adicionar atividade. Defina prioridade, categoria e prazo. Uma nova tarefa pode se repetir por até 24 meses. Arraste pelo puxador ou edite a coluna na tarefa.",
    "In Activities, add a board or task and set priority and deadline. Repeat new tasks for up to 24 months. Drag the handle or edit the column.",
    "En Actividades crea un tablero o tarea con prioridad y plazo. Repite hasta 24 meses. Arrastra el control o cambia la columna.",
  ],
  [
    /\b(metas?|objetivos?|aportes?|retiradas?|goals?|ahorrar)\b/,
    "Em Objetivos → Novo objetivo, informe a meta, o valor inicial e o aporte mensal. Aportar ou retirar atualiza o progresso sem movimentar o banco. A previsão divide o que falta pelo aporte mensal e arredonda para cima.",
    "Go to Goals → New goal. Enter target, initial savings and monthly amount. Contributions and withdrawals do not change bank balances.",
    "En Objetivos crea una meta con saldo inicial y aporte mensual. Los aportes y retiros no cambian el saldo bancario.",
  ],
  [
    /\b(ofx|csv|importar|importacao|import|extratos? bancarios?|importacao de extrato|importar extrato)\b/,
    "Financeiro → Importar extrato. Se já importou o PDF do Mercado Pago, confira o mesmo arquivo na mesma conta e use Conciliar saldo sem importar novamente quando todas as linhas já estiverem registradas. Escolha a conta e confira o PDF do Mercado Pago (texto selecionável, sem senha, até 2 MB e 50 páginas), OFX ou CSV com Data, Descrição e Valor. Saídas são negativas e possíveis duplicatas vêm desmarcadas. Ajuste as categorias e confirme só as linhas desejadas.",
    "Finance → Import statement. Choose the account and review OFX or CSV rows. Expenses are negative and potential duplicates start unchecked.",
    "Finanzas → Importar extracto. Revisa el OFX o CSV. Los gastos son negativos y los duplicados posibles se desmarcan.",
  ],
  [
    /\b(transfer\w*|pix entre contas)\b/,
    "Em Financeiro → Transferir entre contas, escolha origem, destino, valor e data. Isso registra a transferência interna sem gerar receita ou despesa. O Axion não executa PIX.",
    "Finance → Transfer between accounts. Choose source, destination, amount and date. Internal transfers do not count as income or expenses.",
    "Finanzas → Transferir entre cuentas. Indica origen, destino, importe y fecha. No cuenta como ingreso ni gasto.",
  ],
  [
    /\b(orcamento\w*|limite\w* (de gastos|por categoria)|budget\w*|presupuesto)\b/,
    "Em Financeiro → Orçamento mensal por categoria, escolha o mês, a categoria, o limite e se vale só para o mês ou se é recorrente. O acompanhamento usa despesas realizadas de todas as contas. Se necessário, revele os valores pelo ícone de olho.",
    "In Finance, open monthly category limits and set an amount. Posted expenses across accounts count toward it.",
    "En Finanzas define límites mensuales por categoría. Se suman los gastos realizados de todas las cuentas.",
  ],
  [
    /\b(simular|simulacao|demonstracao|testar sem salvar|simulation|simulacion)\b/,
    "Em Cartões, clique em Testar sem salvar. Simule compras e pagamentos no cartão fictício. Encerrar simulação descarta os testes.",
    "Use Cards → Test without saving. Ending the simulation discards all test data.",
    "Usa Tarjetas → Probar sin guardar. Al finalizar se descartan las pruebas.",
  ],
  [
    /\b(cartao|cartoes|fatura\w*|credito|emissor|cards?|tarjetas?|facturas?)\b/,
    "Cartões → Novo cartão. Escolha o emissor, limite, fechamento, vencimento e conta de pagamento. Registre compras em até 60 parcelas. A compra compromete o limite total e a baixa da fatura em Contas a pagar libera o valor pago. Nunca envie número, código ou senha.",
    "Cards → New card. Set issuer, limit, closing date, due date and payment account. Record up to 60 installments. Settle invoices in Bills. Never send card numbers or codes.",
    "Tarjetas → Nueva tarjeta. Elige banco, límite, cierre, vencimiento y cuenta. Registra hasta 60 cuotas. Paga la factura en Cuentas por pagar. No compartas datos secretos.",
  ],
  [
    /\b(contas? a (pagar|receber)|vencimento\w*|baixar conta|baixa|recorrent\w*|parcel\w*|bills?|cuentas? por (pagar|cobrar))\b/,
    "Abra Contas a pagar, selecione pagar ou receber e use Nova conta. Escolha repetir o valor mensal ou dividir o total em até 120 meses. O check registra a baixa. Para calendário de vencimentos, selecione um mês. O PDF respeita os filtros.",
    "Open Bills and choose payable or receivable. Add a bill, repeat or split up to 120 months. The check records settlement. Select a month for the calendar.",
    "En Cuentas selecciona pagar o cobrar. Repite o divide en hasta 120 meses. La marca registra el pago. Selecciona un mes para el calendario.",
  ],
  [
    /\b(relatorio\w*|excel|xlsx|pdf|economia|media mensal|patrimonio|reports?|informe\w*)\b/,
    "Relatórios → escolha banco e período. Compare meses ou anos e consulte as maiores despesas. Economia é o resultado dividido pelas receitas. PDF e Excel usam o período e a conta selecionados.",
    "In Reports choose account and dates, compare months or years and export PDF or Excel. Savings rate is net income divided by income.",
    "En Informes elige cuenta y fechas, compara meses o años y exporta PDF o Excel. El ahorro se divide por los ingresos.",
  ],
  [
    /\b(saldo inicial|saldo anterior|saldo diario|extrato diario|extrato$|saldo acumulado|opening balance)\b/,
    "Em Financeiro, selecione a conta e use Saldo inicial para ajustar o mês de referência. Escolha um mês para ver o extrato diário. O histórico mostra até 50 movimentações por página. O saldo considera o histórico anterior e as baixas realizadas.",
    "In Finance set the opening balance for the account and month. Select a month to see daily balances including previous activity.",
    "En Finanzas ajusta el saldo inicial de la cuenta y el mes. El extracto diario incluye movimientos anteriores.",
  ],
  [
    /\b(bancos?|carteiras?|categorias?|banks?|categor\w*)\b/,
    "Em Financeiro → Gerenciar contas e categorias, escolha Contas, Receitas ou Despesas. Renomear atualiza lançamentos vinculados. Use o filtro Banco ou carteira para ver uma conta.",
    "Finance → Manage accounts and categories. Choose accounts, income or expenses. Use the bank filter to narrow the view.",
    "Finanzas → Administrar cuentas y categorías. Elige cuentas, ingresos o gastos y filtra por banco.",
  ],
  [
    /\b(filtro\w*|datas?|meses?|periodo|calendario|dates?|fechas?)\b/,
    "A tela começa em Mostrar todas as datas. Escolha um mês no calendário para restringir os dados ou volte a todas as datas. Em Relatórios também há um intervalo De e Até.",
    "All dates are shown by default. Pick a month or use the date range in Reports.",
    "Se muestran todas las fechas. Selecciona un mes o un intervalo en Informes.",
  ],
  [
    /\b(visao geral|home|dashboard|painel|previsao|overview|resumen)\b/,
    "Visão geral é somente leitura. Mostra saldos, entradas, saídas, fluxo, tarefas e movimentações. Selecione um mês para ver a projeção e o comparativo. Para registrar, abra Financeiro.",
    "Overview is read-only. Choose a month for forecasts and comparisons. Add transactions in Finance.",
    "Resumen es de solo lectura. Selecciona un mes para proyecciones y comparaciones. Registra operaciones en Finanzas.",
  ],
  [
    /\b(financeiro|lancamentos?|despesas?|receitas?|entradas?|saidas?|movimentac\w*|gastos?|transactions?|ingresos)\b/,
    "Abra Financeiro e clique em Novo lançamento no histórico. Se o dinheiro saiu, escolha Despesas. Se entrou, escolha Receitas. Preencha descrição, valor, data, banco e categoria. Falta uma categoria? Escolha + Nova categoria ali mesmo.",
    "Finance → Transaction history → New entry. Set type, amount, date, category and account. Use the pencil to edit or trash to delete.",
    "Finanzas → Historial → Nuevo movimiento. Indica tipo, importe, fecha, categoría y cuenta. Usa el lápiz para editar o la papelera para eliminar.",
  ],
  [
    /\b(mascote|mascot|mascota|nome do chat|nome do assistente|chat name|nombre del chat)\b/,
    "Abra Configurações, logo acima de Sair. Em Perfil e IA, digite o nome e toque no mascote. Clique em Salvar preferências.",
    "Open Settings → AI assistant. Type a name and pick a mascot. This browser remembers both.",
    "Abre Ajustes → Asistente de IA. Escribe un nombre y elige una mascota. Se guardan en este navegador.",
  ],
];

export function guide(message: string, language: string, fallback = false, name = "Steve", mascot = "🦉") {
  if (supportRequest(message)) return verifiedReply("support", language);
  const lang = language === "en" ? 2 : language === "es" ? 3 : 1;
  const q = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(?:steve |por favor )/, "")
    .replace(/ (?:steve|por favor)$/, "");
  if (
    /^(oi+|ola|opa|bom dia|boa tarde|boa noite|hey|hello|hi|hola|steve|quem e voce|qual (e )?(o )?seu nome|como voce se chama|who are you|what s your name|quien eres|como te llamas|ajuda|help|ayuda|o que voce faz|como usar o axion)$/.test(
      q,
    ) ||
    message.trim().toLowerCase() === name.toLowerCase()
  )
    return [
      "",
      `Aqui é ${name}. Quer conferir o saldo, ver o que falta pagar ou registrar um gasto?`,
      `I'm ${name}. Want to check your balance, review bills or log an expense?`,
      `Soy ${name}. ¿Quieres consultar tu saldo, revisar facturas o registrar un gasto?`,
    ][lang];
  if (/^(obrigad[oa]|valeu|muito obrigad[oa]|thanks|gracias)$/.test(q)) return ["", `Por nada!`, `You're welcome!`, `¡De nada!`][lang];
  if (/^(qual (e )?(o )?seu mascote|what is your mascot|cual es tu mascota)$/.test(q))
    return ["", `Meu mascote é ${mascot}. Pode trocar em Configurações → Perfil e IA.`, `My mascot is ${mascot}.`, `Mi mascota es ${mascot}.`][lang];
  if (lang === 1 && /^(como |onde )?(trocar|mudar|alterar|personalizar) (o )?(seu nome|seu mascote|nome do bot|chatbot|chat)$/.test(q))
    return "Abra Configurações acima de Sair e procure Assistente de IA. Ali você pode mudar meu nome e escolher um mascote. Clique em Salvar preferências.";
  if (lang === 1 && /^(como |onde )?(registro|registrar|lanco|lancar|adiciono|adicionar) (um |uma )?(gasto|despesa)$/.test(q))
    return "Já pagou? Abra Financeiro → Novo lançamento → Despesas e informe o que comprou, valor, data, banco e categoria. Se ainda vai pagar, use Contas a pagar para não descontar do saldo antes da hora.";
  const query =
    /\bpdf\b/.test(q) && /\b(importar|extrato|mercado pago)\b/.test(q)
      ? "importar extrato"
      : /\b(backup|copia de seguranca|respaldo)\b/.test(q)
        ? "backup"
        : /\b(saldo inicial|saldo anterior|saldo diario|extrato diario)\b/.test(q)
          ? "saldo inicial"
          : /\b(transferir|transferencia)\b/.test(q)
            ? "transferir"
            : /\b(mudar a fonte|fonte|wallpaper|idioma)\b/.test(q)
              ? "fonte"
              : /\b(novo quadro|nova tarefa|criar tarefa)\b/.test(q)
                ? "quadro"
                : /\b(exportar|export|excel|pdf)\b/.test(q) && !/\b(anexo|tarefas?|atividades?)\b/.test(q)
                  ? /contas? a (pagar|receber)/.test(q)
                    ? "contas a pagar"
                    : "relatorios"
                  : q;
  const topic = topics.find(([pattern]) => pattern.test(query));
  if (fallback) {
    const intro = [
      "",
      "Não consegui conectar agora. Nada foi registrado.",
      "Local mode. No action was performed.",
      "Modo local. No se realizó ninguna acción.",
    ][lang];
    const help = [
      "",
      "Deixei sua mensagem pronta para tentar de novo. Enquanto isso, os atalhos de saldo, contas e cartões continuam funcionando.",
      "Ask about any Axion page or use Finance to add an entry.",
      "Pregunta por una página de Axion o registra el movimiento en Finanzas.",
    ][lang];
    return `${intro} ${topic?.[lang] ?? help}`;
  }
  if (!topic || message.length > 180 || /[\n\d]/.test(message)) return null;
  if (q.split(" ").length > 4 && !/^(como|onde|o que|para que|quais|me explique|me ensine|me ajuda|qual a funcao|how|where|what|donde|que es)\b/.test(q))
    return null;
  if (
    /\b(crie|registre|adicione|cadastre|paguei|gastei|recebi|lance|anote|analise|calcule|avalie|quanto|meus|minhas|meu|minha)\b/.test(q) &&
    !/^(como|onde)\b/.test(q)
  )
    return null;
  if (query === "contas a pagar" && /pdf|export/.test(q) && lang === 1)
    return "Em Contas a pagar, selecione pagar ou receber, ajuste os filtros e clique em Exportar PDF. Revele os valores se estiverem ocultos.";
  return topic[lang];
}

const responses = {
  achievements: [
    "Em Conquistas, cada desafio mostra o que fazer e quanto falta para concluí-lo. Quer saber quais conquistas você já desbloqueou?",
    "Achievements shows each challenge and your current progress.",
    "Logros muestra cada desafío y tu progreso actual.",
  ],
  unknown: [
    "Não consigo confirmar esse recurso no Axion. O que você quer fazer? Posso procurar uma opção disponível.",
    "I can’t confirm that feature in Axion. What are you trying to do?",
    "No puedo confirmar esa función en Axion. ¿Qué quieres hacer?",
  ],
  support: [
    "Em Configurações → Suporte, escolha o tipo de solicitação, preencha o assunto e a mensagem e toque em Enviar mensagem. Use sua conta verificada e guarde o protocolo. O atendimento é por e-mail, sem prazo garantido ou acompanhamento pelo site.",
    "Go to Settings → Support. Choose a request type, enter the subject and message, then select Send message. Save your reference. Support is by email with no guaranteed response time.",
    "Ve a Configuración → Soporte. Elige el tipo, escribe el asunto y el mensaje y pulsa Enviar mensaje. Guarda el protocolo. La atención es por correo, sin plazo garantizado.",
  ],
  period: ["Qual período você quer consultar?", "Which period should I check?", "¿Qué período quieres consultar?"],
  amount: ["Qual foi o valor?", "How much was it?", "¿Cuál fue el importe?"],
  date: ["Qual é a data completa?", "What’s the full date?", "¿Cuál es la fecha completa?"],
  status: ["Você já pagou ou quer deixar a conta em aberto?", "Have you paid it yet?", "¿Ya la pagaste o sigue pendiente?"],
  detail: ["Qual lançamento você quer consultar? Pode me dizer o nome ou a categoria.", "Which entry do you mean?", "¿Qué movimiento quieres consultar?"],
  thanks: ["Por nada!", "You’re welcome!", "¡De nada!"],
  hello: ["Oi! Como posso ajudar?", "Hi! How can I help?", "¡Hola! ¿Cómo puedo ayudarte?"],
  history: [
    "Conquistas mostra o progresso atual. O Axion não registra a data de desbloqueio, então não consigo separar as conquistas por período.",
    "Achievements shows current progress without unlock dates.",
    "Logros muestra el progreso actual sin fechas de desbloqueo.",
  ],
};
export function supportRequest(message: string) {
  const q = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/\bsuporte (a|para|ao|aos|de) (arquivos?|pdf|ofx|csv|importacao|extratos?)\b/.test(q)) return false;
  return (
    /\b(suporte|soporte|support|sac|chamados?|tickets?|protocolo do chamado|(enviar|mandar|fazer) (uma )?sugestao|relatar (um )?problema|reportar (um )?(erro|bug)|sugerir (uma )?(melhoria|atualizacao)|open (a )?ticket|abrir un caso|atendimento|atendente|ouvidoria|falar com (um |uma )?(humano|pessoa)|central de ajuda|help desk|contato do axion|telefone do axion|whatsapp do axion)\b/.test(
      q,
    ) && !/^(gastei|paguei|recebi|registre|lance|quanto gastei)\b/.test(q)
  );
}
export const options = [...Object.keys(responses), ...topics.map((_, i) => "guia" + i)];
export const knowledge = topics.map((topic, i) => "guia" + i + " " + topic[1]).join("\n");
export function verifiedReply(code: string, language: string) {
  const i = language === "en" ? 1 : language === "es" ? 2 : 0;
  if (Object.hasOwn(responses, code)) return responses[code as keyof typeof responses][i];
  const index = options.indexOf(code) - Object.keys(responses).length;
  return topics[index]?.[(i + 1) as 1 | 2 | 3] ?? responses.unknown[i];
}
