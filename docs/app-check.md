# Firebase App Check

Registre o app Web no Firebase com a chave pública do reCAPTCHA Enterprise vinculada ao domínio de produção. Na Vercel, defina `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` em Production antes da compilação. Alterações em variáveis públicas exigem novo deploy.

## Validação

1. Mantenha a aplicação obrigatória desativada no Firebase e deixe `APP_CHECK_ENFORCE` ausente. Nesse modo, as APIs registram falhas de validação sem bloquear por falta de atestado. A autenticação do usuário continua independente.
2. Entre no domínio autorizado. Teste login, leitura e gravação no Firestore, chat com Groq, lembretes e câmbio. Confira as métricas de requisições verificadas no Firebase e os avisos de App Check nos logs da Vercel. Evite compartilhar tokens.
3. Depois de confirmar que os clientes legítimos estão verificados, ative a exigência por produto no Firebase. Para exigir a validação nas três rotas do Next.js, configure separadamente `APP_CHECK_ENFORCE=true` no servidor e publique novamente. Para reverter, desative a exigência nos produtos afetados e remova essa variável com novo deploy.
4. Em localhost, use a chave pública e `NEXT_PUBLIC_APP_CHECK_DEBUG=true` apenas em `.env.local`. Reinicie o servidor de desenvolvimento, abra o site e registre o token de depuração do console do navegador no menu do app em Firebase App Check. Trate o token como segredo. Sem essa opção, o cliente local não solicita atestados.

Execute `node --test tests/*.test.mjs` para validar o verificador com chaves temporárias e as rotinas de armazenamento.
