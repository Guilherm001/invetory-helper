import { totalLinha, type LinhaContagem } from './service/contagemService'

// Abre a impressão do navegador (dá para escolher "Salvar como PDF")
export function imprimirContagem(
  linhas: LinhaContagem[],
  opcoes: { nome?: string; data?: Date } = {}
) {
  const itens = linhas
    .filter((l) => l.parcelas.length > 0)
    .sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true }))

  if (itens.length === 0) {
    alert('Nenhum item contado para imprimir.')
    return
  }

  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  const fmt = (n: number) => n.toLocaleString('pt-BR')
  const data = (opcoes.data ?? new Date()).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
  const titulo = opcoes.nome?.trim() || 'Contagem de estoque'

  const linhasHtml = itens
    .map(
      (l) => `
        <tr>
          <td class="cod">${esc(l.code)}</td>
          <td>
            ${esc(l.name)}${l.unit ? ` <span class="un">(${esc(l.unit)})</span>` : ''}
            ${
              l.parcelas.length > 1
                ? `<div class="parcelas">${l.parcelas.map(fmt).join(' + ')}</div>`
                : ''
            }
          </td>
          <td class="qtd">${fmt(totalLinha(l))}</td>
        </tr>`
    )
    .join('')

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${esc(titulo)}</title>
<style>
  @page { margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  .meta { color: #555; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .04em;
       border-bottom: 2px solid #111; padding: 6px 6px; }
  td { border-bottom: 1px solid #ccc; padding: 6px; vertical-align: top; }
  .cod { width: 90px; white-space: nowrap; }
  .qtd { width: 80px; text-align: right; font-weight: bold; font-size: 14px; }
  th:last-child { text-align: right; }
  .un { color: #666; }
  .parcelas { color: #666; font-size: 10px; margin-top: 2px; }
</style>
</head>
<body>
  <h1>${esc(titulo)}</h1>
  <div class="meta">${esc(data)} · ${itens.length} ${itens.length === 1 ? 'item' : 'itens'}</div>
  <table>
    <thead>
      <tr><th>Cód.</th><th>Item</th><th>Qtd</th></tr>
    </thead>
    <tbody>${linhasHtml}</tbody>
  </table>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(iframe)

  const janela = iframe.contentWindow
  if (!janela) {
    iframe.remove()
    return
  }

  janela.document.open()
  janela.document.write(html)
  janela.document.close()

  const limparIframe = () => iframe.remove()
  janela.onafterprint = limparIframe
  setTimeout(limparIframe, 60_000) // garantia, caso o evento não dispare

  setTimeout(() => {
    janela.focus()
    janela.print()
  }, 150)
}