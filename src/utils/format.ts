export function formatCurrency(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('es-BO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(safe));
  return safe < 0 ? `-Bs. ${formatted}` : `Bs. ${formatted}`;
}

export function formatCompactCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}Bs. ${(abs / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    const label = k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace('.', ',');
    return `${sign}Bs. ${label}k`;
  }
  return `${sign}Bs. ${Math.round(abs)}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-BO').format(Number.isFinite(value) ? value : 0);
}

export function formatDateShortEs(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatRelativeMinutes(timestampMs: number | null, nowMs: number = Date.now()): string {
  if (!timestampMs) return 'Sin sincronizar';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'hace menos de 1 minuto';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin === 1) return 'hace 1 minuto';
  if (diffMin < 60) return `hace ${diffMin} minutos`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr === 1) return 'hace 1 hora';
  return `hace ${diffHr} horas`;
}

export function exportRowsToCsv<T extends object>(
  filename: string,
  rows: T[],
  columns?: { key: keyof T; label: string }[]
): void {
  if (!rows.length) return;
  const cols =
    columns ??
    (Object.keys(rows[0]) as (keyof T)[]).map((k) => ({
      key: k,
      label: String(k),
    }));

  const escapeCell = (val: unknown) => {
    const str = val == null ? '' : String(val);
    if (/[",\n;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = cols.map((c) => escapeCell(c.label)).join(',');
  const body = rows.map((row) => cols.map((c) => escapeCell(row[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
