export interface WeeklyAiPdfInput {
  traderName: string;
  handle?: string;
  planLabel: string;
  balance: number;
  equity: number;
  drawdown: number;
  trades: any[];
  aiSummaryMarkdown?: string;
}

const escapeHtml = (raw: string) =>
  String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

export function generateWeeklyAiReviewHtml(data: WeeklyAiPdfInput): string {
  const trades = Array.isArray(data.trades) ? data.trades : [];
  const totalTrades = trades.length;
  const wins = trades.filter((t) => Number(t?.profit || 0) > 0);
  const losses = trades.filter((t) => Number(t?.profit || 0) < 0);
  const netPnl = trades.reduce((acc, t) => acc + Number(t?.profit || 0), 0);
  const grossWin = wins.reduce((acc, t) => acc + Number(t?.profit || 0), 0);
  const grossLoss = Math.abs(losses.reduce((acc, t) => acc + Number(t?.profit || 0), 0));
  const winRate = totalTrades > 0 ? Math.round((wins.length / totalTrades) * 100) : 0;
  const profitFactor = grossLoss > 0 ? (grossWin / grossLoss).toFixed(2) : grossWin > 0 ? "∞" : "0.00";

  const endDate = new Date();
  const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const periodLabel = `${startDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${endDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;

  const topSymbolsMap = new Map<string, { count: number; pnl: number }>();
  for (const t of trades) {
    const sym = String(t?.symbol || "UNKNOWN").toUpperCase();
    const prev = topSymbolsMap.get(sym) || { count: 0, pnl: 0 };
    topSymbolsMap.set(sym, { count: prev.count + 1, pnl: prev.pnl + Number(t?.profit || 0) });
  }
  const topSymbols = Array.from(topSymbolsMap.entries()).slice(0, 6);

  const summaryHtml = escapeHtml(
    data.aiSummaryMarkdown?.trim() ||
      `Executed ${totalTrades} recorded trades over the last 7 days with a ${winRate}% win rate and ${profitFactor} profit factor. Maintain strict daily drawdown bounds (${data.drawdown.toFixed(2)}% current drawdown), avoid unplanned impulsive entries after a losing session, and scale position risk consistently.`
  ).replace(/\n/g, "<br/>");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>TradiFive Weekly AI Performance Review</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', -apple-system, sans-serif; color: #0f172a; background: #fff; padding: 40px; max-width: 820px; margin: 0 auto; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 20px; margin-bottom: 28px; }
  .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
  .sub { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 4px; }
  .meta { text-align: right; font-size: 12px; color: #475569; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #0f172a; color: #fff; font-size: 10px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 6px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 26px; }
  .metric { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; background: #fafafa; }
  .metric-label { font-size: 10.5px; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; }
  .metric-value { font-family: 'JetBrains Mono', monospace; font-size: 19px; font-weight: 700; margin-top: 4px; }
  .section { margin-bottom: 24px; }
  .section-title { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin-bottom: 10px; }
  .card { border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; background: #fff; font-size: 13px; color: #1e293b; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th { text-align: left; padding: 10px 12px; background: #f8fafc; color: #64748b; font-size: 10.5px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; }
  td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; }
  .mono { font-family: 'JetBrains Mono', monospace; font-weight: 600; }
  .pos { color: #059669; }
  .neg { color: #dc2626; }
  .footer { border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 30px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { padding: 20px; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">TradiFive Weekly AI Review</div>
      <div class="sub">Elite Desk · Executive &amp; Behavioral Diagnostic</div>
    </div>
    <div class="meta">
      <div class="badge">${escapeHtml(data.planLabel)}</div>
      <div><strong>${escapeHtml(data.traderName)}</strong>${data.handle ? ` (@${escapeHtml(data.handle)})` : ""}</div>
      <div>${escapeHtml(periodLabel)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="metric">
      <div class="metric-label">Net P&amp;L</div>
      <div class="metric-value ${netPnl >= 0 ? "pos" : "neg"}">${netPnl >= 0 ? "+" : "-"}$${Math.abs(netPnl).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
    </div>
    <div class="metric">
      <div class="metric-label">Win Rate</div>
      <div class="metric-value">${winRate}%</div>
    </div>
    <div class="metric">
      <div class="metric-label">Profit Factor</div>
      <div class="metric-value">${profitFactor}</div>
    </div>
    <div class="metric">
      <div class="metric-label">Daily Drawdown</div>
      <div class="metric-value">${Number(data.drawdown || 0).toFixed(2)}%</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">AI Coach Executive Synthesis</div>
    <div class="card">${summaryHtml}</div>
  </div>

  ${
    topSymbols.length > 0
      ? `<div class="section">
    <div class="section-title">Instrument Breakdown (${totalTrades} Trades)</div>
    <div class="card" style="padding:0; overflow:hidden;">
      <table>
        <thead><tr><th>Symbol</th><th>Executions</th><th style="text-align:right">Net Result</th></tr></thead>
        <tbody>
          ${topSymbols
            .map(
              ([sym, s]) =>
                `<tr><td class="mono">${escapeHtml(sym)}</td><td>${s.count}</td><td class="mono ${
                  s.pnl >= 0 ? "pos" : "neg"
                }" style="text-align:right">${s.pnl >= 0 ? "+" : "-"}$${Math.abs(s.pnl).toFixed(2)}</td></tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  </div>`
      : ""
  }

  <div class="footer">
    <span>TradiFive Analytics · www.tradifive.in</span>
    <span>Account Equity: $${Number(data.equity || data.balance || 0).toLocaleString("en-US")} USD</span>
  </div>
  <script>
    window.onload = function() {
      if (window.opener) { window.print(); }
    };
  </script>
</body>
</html>`;
}

export function downloadWeeklyAiReviewPdf(data: WeeklyAiPdfInput): boolean {
  const html = generateWeeklyAiReviewHtml(data);
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  return true;
}
