import { checkApp } from "@/server/security/appCheck";
export async function GET(request: Request) {
  const attestation = await checkApp(request);
  if (attestation.blocked) return attestation.blocked;
  const url = new URL(request.url);
  try {
    const start = new Date(Date.now() - 375 * 86400000).toISOString().slice(0, 10);
    const response = await fetch(`https://api.frankfurter.dev/v2/rates?base=EUR&quotes=BRL,USD&providers=ECB&from=${start}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error();
    const days = new Map<string, Record<string, number>>();
    for (const { date, quote, rate } of await response.json()) {
      if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(rate) || rate <= 0) continue;
      days.set(date, { ...days.get(date), [quote]: rate });
    }
    const series = [...days]
      .filter(([, r]) => r.BRL && r.USD)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, r]) => ({ date, EUR: r.BRL, USD: r.BRL / r.USD, BRL: 1 }));
    if (series.length < 2) throw Error();
    const limit = url.searchParams.get("latest") === "1" ? 2 : series.length;
    return Response.json(series.slice(-limit), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Fonte temporariamente indisponível" }, { status: 503 });
  }
}
