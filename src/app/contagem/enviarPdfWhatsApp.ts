import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { totalLinha, type LinhaContagem } from './service/contagemService'

export interface OpcoesPdf {
  nome?: string
  data?: Date
}

export type ResultadoEnvio = 'compartilhado' | 'baixado' | 'cancelado' | 'vazio'

const fmt = (n: number) => n.toLocaleString('pt-BR')

function itensContados(linhas: LinhaContagem[]) {
  return linhas
    .filter((l) => l.parcelas.length > 0)
    .sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true }))
}

function nomeDoArquivo(titulo: string) {
  const limpo = titulo
    .replace(/[\/\\]/g, '-')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\-_ ]/g, '')
    .trim()
    .replace(/\s+/g, '-')
  return `${limpo || 'contagem'}.pdf`
}

// Monta o PDF e devolve como arquivo
export function gerarPdfContagem(
  linhas: LinhaContagem[],
  opcoes: OpcoesPdf = {}
): File | null {
  const itens = itensContados(linhas)
  if (itens.length === 0) return null

  const titulo = opcoes.nome?.trim() || 'Contagem de estoque'
  const data = (opcoes.data ?? new Date()).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(17, 17, 17)
  doc.text(titulo, 14, 16)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(100, 100, 100)
  doc.text(`${data} - ${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`, 14, 22)

  autoTable(doc, {
    startY: 27,
    head: [['Cód.', 'Item', 'Qtd']],
    body: itens.map((l) => {
      const nome = l.unit ? `${l.name} (${l.unit})` : l.name
      const parcelas =
        l.parcelas.length > 1 ? `\n${l.parcelas.map(fmt).join(' + ')}` : ''
      return [l.code, nome + parcelas, fmt(totalLinha(l))]
    }),
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 2, textColor: [17, 17, 17] },
    headStyles: { fillColor: [7, 156, 156], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 28 },
      2: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
    },
    rowPageBreak: 'avoid',
  })

  // numeração de páginas
  const total = doc.getNumberOfPages()
  const { width, height } = doc.internal.pageSize
  doc.setFontSize(9)
  doc.setTextColor(120, 120, 120)
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    doc.text(`Página ${i} de ${total}`, width - 14, height - 8, { align: 'right' })
  }

  const blob = doc.output('blob')
  return new File([blob], nomeDoArquivo(titulo), { type: 'application/pdf' })
}

function baixar(arquivo: File) {
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = arquivo.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// Gera o PDF e abre o menu de compartilhar (WhatsApp).
// Se o aparelho/navegador não aceitar compartilhar arquivo, baixa o PDF.
export async function enviarPdfWhatsApp(
  linhas: LinhaContagem[],
  opcoes: OpcoesPdf = {}
): Promise<ResultadoEnvio> {
  const arquivo = gerarPdfContagem(linhas, opcoes)
  if (!arquivo) return 'vazio'

  const titulo = opcoes.nome?.trim() || 'Contagem de estoque'

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [arquivo] })
  ) {
    try {
      await navigator.share({ files: [arquivo], title: titulo })
      return 'compartilhado'
    } catch (e) {
      // usuário fechou o menu de compartilhar
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado'
      // outro erro (ex.: permissão): cai para o download
    }
  }

  baixar(arquivo)
  return 'baixado'
}
// Abre o PDF numa nova aba para conferir antes de enviar.
// "janela" é opcional: no histórico ela é aberta antes do await, para o navegador não bloquear.
export function visualizarPdf(
  linhas: LinhaContagem[],
  opcoes: OpcoesPdf = {},
  janela?: Window | null
): 'aberto' | 'baixado' | 'vazio' {
  const arquivo = gerarPdfContagem(linhas, opcoes)
  if (!arquivo) {
    janela?.close()
    return 'vazio'
  }

  const alvo = janela ?? window.open('', '_blank')
  if (!alvo) {
    // nova aba bloqueada: baixa o arquivo
    baixar(arquivo)
    return 'baixado'
  }

  const url = URL.createObjectURL(arquivo)
  alvo.location.href = url
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000)
  return 'aberto'
}