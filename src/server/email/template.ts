import { site } from "@/config/site";

export type EmailContent = { subject: string; text: string; html: string };
type Language = 0 | 1 | 2;
const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

function layout(lang: Language, section: string, subject: string, body: string, footer: string) {
  const language = ["pt-BR", "en", "es"][lang];
  return `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;background:#eef2f0;color:#182620;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef2f0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border:1px solid #dbe5df;border-radius:18px;overflow:hidden">
<tr><td align="left" bgcolor="#151e1b" style="padding:23px 26px;border-top:4px solid #50cf89;border-radius:17px 17px 0 0;color:#ffffff;font-size:23px;font-weight:bold;letter-spacing:-1px"><span style="color:#60df9a">Λ</span>&nbsp; Axion <span style="color:#b0c3b9;font-weight:normal;font-size:16px;letter-spacing:0">Finance</span></td></tr>
<tr><td align="left" style="padding:28px 26px;color:#192820;word-break:break-word;overflow-wrap:anywhere">
<p style="margin:0 0 10px;font-size:11px;line-height:16px;color:#14734c;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase">${section}</p>
<h1 style="font-size:24px;line-height:30px;margin:0 0 20px;letter-spacing:-0.6px">${subject}</h1>
${body}
</td></tr>
<tr><td align="left" style="border-top:1px solid #e0e9e4;padding:18px 26px;font-size:13px;line-height:20px;color:#55675e;background:#f8faf9;border-radius:0 0 17px 17px">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

export function reminderEmail(lang: Language, message: string, due: string): EmailContent {
  const subject = ["Lembrete de pagamento", "Payment reminder", "Recordatorio de pago"][lang];
  const section = ["Contas a pagar", "Bills", "Cuentas por pagar"][lang];
  const label = ["Vencimento", "Due date", "Vencimiento"][lang];
  const action = ["Ver contas a pagar", "View bills", "Ver cuentas por pagar"][lang];
  const footer = [
    "Você agendou este lembrete no Axion. Se já pagou a conta, pode ignorar esta mensagem.",
    "You scheduled this reminder in Axion. If you already paid this bill, you can ignore this message.",
    "Programaste este recordatorio en Axion. Si ya pagaste la cuenta, puedes ignorar este mensaje.",
  ][lang];
  const numeric = due.split("-").reverse().join("/");
  const date = new Intl.DateTimeFormat(["pt-BR", "en-US", "es"][lang], { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${due}T00:00:00Z`));
  const suffix = ` · ${numeric}`;
  const title = message.endsWith(suffix) && message.length > suffix.length ? message.slice(0, -suffix.length) : message;
  const url = new URL("/contas", site).href;
  const body = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed"><tr><td bgcolor="#edf8f1" style="padding:18px;border-left:4px solid #27ae72;border-radius:8px;color:#15392b">
<p style="margin:0 0 15px;font-weight:bold;font-size:18px;line-height:25px;word-break:break-word;overflow-wrap:anywhere">${escapeHtml(title)}</p>
<p style="margin:0 0 4px;color:#426654;font-size:13px">${label}</p><strong style="font-size:16px;line-height:22px">${date}</strong></td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td bgcolor="#50cf89" style="border-radius:9px;mso-padding-alt:14px 20px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 20px;font-size:15px;line-height:20px;color:#0d261a;text-decoration:none;font-weight:bold">${action} &rarr;</a></td></tr></table>`;
  return {
    subject: `Axion · ${subject}`,
    text: [subject, title, `${label}: ${date}`, `${action}: ${url}`, footer].join("\n\n"),
    html: layout(lang, section, subject, body, footer),
  };
}

export function verificationEmail(lang: Language, code: string): EmailContent {
  const subject = ["Confirme seu e-mail no Axion", "Verify your Axion email", "Confirma tu correo en Axion"][lang];
  const section = ["Segurança", "Security", "Seguridad"][lang];
  const hint = [
    "Digite este código no Axion em até 10 minutos.",
    "Enter this code in Axion within 10 minutes.",
    "Escribe este código en Axion en los próximos 10 minutos.",
  ][lang];
  const footer = [
    "Não compartilhe este código. Se não fez essa solicitação, ignore este e-mail.",
    "Never share this code. Ignore this email if you didn't request it.",
    "No compartas este código. Si no lo solicitaste, ignora este correo.",
  ][lang];
  const body = `<p style="font-size:15px;line-height:23px">${hint}</p><p style="background:#edf8f1;padding:18px 4px;text-align:center;border-radius:9px;font:bold 25px monospace;letter-spacing:4px;color:#115e40;margin:0">${escapeHtml(code)}</p>`;
  return { subject, text: [hint, code, footer].join("\n\n"), html: layout(lang, section, subject, body, footer) };
}

export function agendaEmail(lang: Language, title: string, starts: string, zone: string, meeting: boolean): EmailContent {
  const subject = (
    meeting ? ["Compromisso na agenda", "Upcoming appointment", "Cita en tu agenda"] : ["Lembrete da agenda", "Calendar reminder", "Recordatorio de agenda"]
  )[lang];
  const date = new Intl.DateTimeFormat(["pt-BR", "en", "es"][lang], { dateStyle: "full", timeStyle: "short", timeZone: zone }).format(new Date(starts));
  const action = ["Abrir agenda", "Open calendar", "Abrir agenda"][lang];
  const footer = ["Você solicitou este aviso na Agenda do Axion.", "You requested this alert in Axion.", "Solicitaste este aviso en Axion."][lang];
  const url = new URL("/agenda", site).href;
  const body = `<div style="padding:18px;border-left:4px solid #27ae72;border-radius:8px;background:#edf8f1;color:#15392b"><strong style="font-size:18px">${escapeHtml(title)}</strong><p style="margin:10px 0 0">${escapeHtml(date)} · ${escapeHtml(zone)}</p></div><p style="margin-top:24px"><a href="${escapeHtml(url)}" style="color:#116346;font-weight:bold">${action} &rarr;</a></p>`;
  return {
    subject: `Axion · ${subject}`,
    text: [subject, title, date, zone, url, footer].join("\n\n"),
    html: layout(lang, "Axion Finance", subject, body, footer),
  };
}

export function digestEmail(lang: Language, tasks: number, goals: number, movements?: number): EmailContent {
  const title = ["Seu resumo semanal", "Your weekly update", "Tu resumen semanal"][lang];
  const lines = [
    tasks && `${["Tarefas atrasadas", "Overdue tasks", "Tareas atrasadas"][lang]}: ${tasks}`,
    goals && `${["Metas entre 90% e 99%", "Goals at 90–99%", "Metas entre 90 % y 99 %"][lang]}: ${goals}`,
    movements !== undefined && `${["Movimentações da semana anterior", "Transactions last week", "Movimientos de la semana anterior"][lang]}: ${movements}`,
  ].filter(Boolean);
  const footer = ["Gerencie os avisos em Configurações → E-mails.", "Manage alerts in Settings → Emails.", "Gestiona avisos en Configuración → Correos."][lang];
  return {
    subject: `Axion · ${title}`,
    text: [title, ...lines, footer].join("\n\n"),
    html: layout(lang, "Axion Finance", title, lines.map((line) => `<p>${line}</p>`).join(""), footer),
  };
}

export function supportEmail(ticket: string, category: string, title: string, message: string, email: string): EmailContent {
  const subject = `[Axion] [${ticket}] ${category} — ${title}`;
  const reply = `mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent("Re: " + subject)}`;
  const body = `<p style="margin:0 0 18px;font-size:14px;line-height:22px;color:#52665b">De <a href="${escapeHtml(reply)}" style="color:#14734c;font-weight:bold;text-decoration:underline;word-break:break-all">${escapeHtml(email)}</a></p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed"><tr><td bgcolor="#edf8f1" style="padding:18px;border-left:4px solid #27ae72;border-radius:8px;color:#15392b;font-size:16px;line-height:25px;word-break:break-word;overflow-wrap:anywhere">
${escapeHtml(message).replace(/\r\n?|\n/g, "<br>")}
</td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td bgcolor="#50cf89" style="border-radius:9px;mso-padding-alt:14px 20px"><a href="${escapeHtml(reply)}" style="display:inline-block;padding:14px 20px;font-size:15px;line-height:20px;color:#0d261a;text-decoration:none;font-weight:bold">Responder por e-mail &rarr;</a></td></tr></table>`;
  const footer = `Protocolo &nbsp;<strong style="color:#294638;font-family:Consolas,monospace;white-space:nowrap">${escapeHtml(ticket)}</strong>`;
  return {
    subject,
    text: `Protocolo ${ticket}\n${category} · ${title}\nContato: ${email}\n\n${message}`,
    html: layout(0, `Suporte · ${escapeHtml(category)}`, escapeHtml(title), body, footer),
  };
}
