'use client'

import { useEffect, useRef, useState } from 'react'
import { Printer, Trash2, X } from 'lucide-react'
import BuscaCatalogo from '@/features/catalogo/components/buscarCatalogo' // ajuste o caminho
import type { CatalogItem } from '@/features/catalogo/services/catalogService' // ajuste o caminho

const CHAVE = 'contagem-estoque'

interface LinhaContagem {
  id: string
  code: string
  name: string
  unit?: string | null
  estoqueSistema?: number | null
  parcelas: number[] // cada "somar" vira uma parcela
}

const total = (l: LinhaContagem) => l.parcelas.reduce((a, b) => a + b, 0)

export default function ContagemPage() {
  const [linhas, setLinhas] = useState<LinhaContagem[]>([])
  const [carregado, setCarregado] = useState(false)
  const [rascunho, setRascunho] = useState<Record<string, string>>({})
  const [focarId, setFocarId] = useState<string | null>(null)
  const campos = useRef<Map<string, HTMLInputElement>>(new Map())

  // carrega a contagem salva
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE)
      if (salvo) {
        const lista = JSON.parse(salvo)
        if (Array.isArray(lista)) setLinhas(lista)
      }
    } catch {
      // sem armazenamento: começa vazio
    }
    setCarregado(true)
  }, [])

  // salva a cada mudança (só depois de carregar, para não apagar o que existe)
  useEffect(() => {
    if (!carregado) return
    try {
      localStorage.setItem(CHAVE, JSON.stringify(linhas))
    } catch {
      // ignora
    }
  }, [linhas, carregado])

  // leva o cursor para o campo de quantidade do item escolhido
  useEffect(() => {
    if (!focarId) return
    const campo = campos.current.get(focarId)
    if (campo) {
      campo.focus()
      campo.select()
    }
    setFocarId(null)
  }, [focarId, linhas])

  function aoEscolher(item: CatalogItem) {
    const id = String(item.id)
    setLinhas((atual) =>
      atual.some((l) => l.id === id)
        ? atual
        : [
            {
              id,
              code: item.code,
              name: item.name,
              unit: item.unit,
              estoqueSistema: item.stock ?? null,
              parcelas: [],
            },
            ...atual,
          ]
    )
    setFocarId(id)
  }

  function somar(id: string) {
    const valor = Number((rascunho[id] ?? '').replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0) return
    setLinhas((atual) =>
      atual.map((l) => (l.id === id ? { ...l, parcelas: [...l.parcelas, valor] } : l))
    )
    setRascunho((r) => ({ ...r, [id]: '' }))
    // volta o cursor para a busca, pronto para o próximo item
    document
      .querySelector<HTMLInputElement>('[data-busca-catalogo] input')
      ?.focus()
  }

  function removerParcela(id: string, indice: number) {
    setLinhas((atual) =>
      atual.map((l) =>
        l.id === id ? { ...l, parcelas: l.parcelas.filter((_, i) => i !== indice) } : l
      )
    )
  }

  function removerLinha(id: string) {
    setLinhas((atual) => atual.filter((l) => l.id !== id))
  }

  function limparTudo() {
    if (linhas.length === 0) return
    if (confirm('Apagar toda a contagem?')) setLinhas([])
  }

  function imprimir() {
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
    const data = new Date().toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    })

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
            <td class="qtd">${fmt(total(l))}</td>
          </tr>`
      )
      .join('')

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Contagem de estoque</title>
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
  <h1>Contagem de estoque</h1>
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

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Contagem de estoque</h1>
          <p className="text-sm text-slate-500">
            {linhas.length} {linhas.length === 1 ? 'item' : 'itens'} na contagem
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={imprimir}
            className="flex items-center gap-1.5 rounded-md bg-[#079C9C] px-3 py-1.5 text-sm font-semibold text-white active:scale-95"
          >
            <Printer className="size-4" />
            Imprimir / PDF
          </button>
          <button
            type="button"
            onClick={limparTudo}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
          >
            Limpar tudo
          </button>
        </div>
      </div>

      <BuscaCatalogo
        onSelect={aoEscolher}
        manterAberto
        jaAdicionado={(item) => linhas.some((l) => l.id === String(item.id))}
      />

      {linhas.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          Busque um item do catálogo para começar a contar.
        </p>
      ) : (
        <div className="overflow-hidden rounded-md border bg-white">
          <div className="hidden grid-cols-[90px_1fr_220px_90px_40px] gap-2 border-b bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
            <span>Cód.</span>
            <span>Item</span>
            <span>Somar quantidade</span>
            <span className="text-right">Qtd</span>
            <span />
          </div>

          <ul>
            {linhas.map((l) => (
              <li
                key={l.id}
                className="grid grid-cols-1 gap-2 border-b px-3 py-3 last:border-b-0 md:grid-cols-[90px_1fr_220px_90px_40px] md:items-center"
              >
                <span className="text-sm text-slate-600">{l.code}</span>

                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">{l.name}</p>
                  <p className="text-xs text-slate-500">
                    {l.unit && `${l.unit}`}
                    {l.estoqueSistema != null && ` · Sistema: ${l.estoqueSistema}`}
                  </p>
                  {l.parcelas.length > 1 && (
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                      {l.parcelas.map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => removerParcela(l.id, i)}
                          title="Remover esta parcela"
                          className="group flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 hover:bg-red-50 hover:text-red-600"
                        >
                          {p}
                          <X className="size-3 opacity-40 group-hover:opacity-100" />
                        </button>
                      ))}
                    </div>
                  )}
                  {l.parcelas.length === 1 && (
                    <button
                      type="button"
                      onClick={() => removerParcela(l.id, 0)}
                      className="mt-1 text-xs text-slate-400 hover:text-red-600"
                    >
                      desfazer contagem
                    </button>
                  )}
                </div>

                <div className="flex gap-1">
                  <input
                    ref={(el) => {
                      if (el) campos.current.set(l.id, el)
                      else campos.current.delete(l.id)
                    }}
                    value={rascunho[l.id] ?? ''}
                    onChange={(e) => setRascunho((r) => ({ ...r, [l.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        somar(l.id)
                      }
                    }}
                    type="text"
                    inputMode="decimal"
                    placeholder="Qtd contada"
                    aria-label={`Quantidade contada de ${l.name}`}
                    className="w-full rounded-md border border-gray-300 p-2 text-base outline-none focus:ring-2 focus:ring-[#079C9C]"
                  />
                  <button
                    type="button"
                    onClick={() => somar(l.id)}
                    className="shrink-0 rounded-md bg-[#079C9C] px-3 text-sm font-semibold text-white active:scale-95"
                  >
                    + Somar
                  </button>
                </div>

                <span className="text-right text-lg font-bold text-slate-900">
                  {total(l)}
                </span>

                <button
                  type="button"
                  onClick={() => removerLinha(l.id)}
                  aria-label={`Remover ${l.name}`}
                  className="justify-self-end rounded p-2 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}



