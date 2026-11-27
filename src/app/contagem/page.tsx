'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Eye, History, Save, Send, X, Trash2 } from 'lucide-react'
import BuscaCatalogo from '@/features/catalogo/components/buscarCatalogo' // ajuste o caminho
import type { CatalogItem } from '@/features/catalogo/services/catalogService' // ajuste o caminho

import {
  CHAVE_RASCUNHO,
  salvarContagem,
  totalLinha as total,
  type LinhaContagem,
} from './service/contagemService' // ajuste o caminho
import { enviarPdfWhatsApp, itensContados } from './enviarPdfWhatsApp'
import Dialogo from './Dialogo'
import PreviaContagem from './PreviaContagem'

type Modal = 'salvar' | 'apos-salvar' | 'limpar' | 'previa' | null

interface Aviso {
  tipo: 'ok' | 'erro'
  texto: string
  whatsapp?: boolean
}

const nomePadrao = () => `Contagem ${new Date().toLocaleDateString('pt-BR')}`

function mensagemErro(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) {
    return String((e as { message: unknown }).message)
  }
  return ''
}

export default function ContagemPage() {
  const [linhas, setLinhas] = useState<LinhaContagem[]>([])
  const [carregado, setCarregado] = useState(false)
  const [rascunho, setRascunho] = useState<Record<string, string>>({})
  const [focarId, setFocarId] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [nomeContagem, setNomeContagem] = useState('')
  const campos = useRef<Map<string, HTMLInputElement>>(new Map())

  // carrega o rascunho salvo no navegador
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_RASCUNHO)
      if (salvo) {
        const lista = JSON.parse(salvo)
        if (Array.isArray(lista)) setLinhas(lista)
      }
    } catch {
      // sem armazenamento: começa vazio
    }
    setCarregado(true)
  }, [])

  // salva o rascunho a cada mudança (só depois de carregar, para não apagar o que existe)
  useEffect(() => {
    if (!carregado) return
    try {
      localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(linhas))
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
    setModal('limpar')
  }

  function abrirSalvar() {
    if (salvando) return
    if (!linhas.some((l) => l.parcelas.length > 0)) {
      setAviso({ tipo: 'erro', texto: 'Nenhum item contado para salvar.' })
      return
    }
    setAviso(null)
    setNomeContagem(nomePadrao())
    setModal('salvar')
  }

  async function confirmarSalvar() {
    if (salvando) return
    const nome = nomeContagem.trim() || nomePadrao()

    setSalvando(true)
    setAviso(null)

    try {
      await salvarContagem(nome, linhas)
      setAviso({ tipo: 'ok', texto: `"${nome}" salva.` })
      setModal('apos-salvar')
    } catch (e) {
      console.error(e)
      setModal(null)
      const detalhe = mensagemErro(e)
      setAviso({
        tipo: 'erro',
        texto: `Não foi possível salvar. A contagem continua na tela, tente de novo.${
          detalhe ? ` (${detalhe})` : ''
        }`,
      })
    } finally {
      setSalvando(false)
    }
  }

  // abre a prévia dentro da página (sem nova aba)
  function visualizar() {
    setAviso(null)
    if (itensContados(linhas).length === 0) {
      setAviso({ tipo: 'erro', texto: 'Nenhum item contado para visualizar.' })
      return
    }
    setModal('previa')
  }

  async function enviar() {
    if (enviando) return
    setEnviando(true)
    setAviso(null)
    try {
      const resultado = await enviarPdfWhatsApp(linhas)
      if (resultado === 'vazio') {
        setAviso({ tipo: 'erro', texto: 'Nenhum item contado para enviar.' })
      } else if (resultado === 'baixado') {
        setAviso({
          tipo: 'ok',
          texto: 'PDF baixado. Abra o WhatsApp e anexe o arquivo.',
          whatsapp: true,
        })
      }
    } catch (e) {
      console.error(e)
      setAviso({ tipo: 'erro', texto: 'Não foi possível gerar o PDF.' })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Contagem de estoque</h1>
          <p className="text-sm text-slate-500">
            {linhas.length} {linhas.length === 1 ? 'item' : 'itens'} na contagem
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/contagem/historico"
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
          >
            <History className="size-4" />
            Salvas
          </Link>
          <button
            type="button"
            onClick={abrirSalvar}
            disabled={salvando}
            className="flex items-center gap-1.5 rounded-md bg-[#079C9C] px-3 py-1.5 text-sm font-semibold text-white active:scale-95 disabled:opacity-60"
          >
            <Save className="size-4" />
            {salvando ? 'Salvando...' : 'Salvar'}
          </button>
          <button
            type="button"
            onClick={visualizar}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50 active:scale-95"
          >
            <Eye className="size-4" />
            Visualizar
          </button>
          <button
            type="button"
            onClick={enviar}
            disabled={enviando}
            className="flex items-center gap-1.5 rounded-md border border-[#079C9C] px-3 py-1.5 text-sm font-semibold text-[#079C9C] active:scale-95 disabled:opacity-60"
          >
            <Send className="size-4" />
            {enviando ? 'Gerando...' : 'Enviar PDF'}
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

      {aviso && (
        <p
          role="status"
          className={`rounded-md px-3 py-2 text-sm ${
            aviso.tipo === 'ok'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-red-50 text-red-700'
          }`}
        >
          {aviso.texto}
          {aviso.whatsapp && (
            <a
              href="https://wa.me/"
              target="_blank"
              rel="noreferrer"
              className="ml-2 font-semibold underline"
            >
              Abrir WhatsApp
            </a>
          )}
        </p>
      )}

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

      {modal === 'previa' && (
        <PreviaContagem linhas={linhas} onFechar={() => setModal(null)} />
      )}

      {modal === 'salvar' && (
        <Dialogo titulo="Salvar contagem" onFechar={() => !salvando && setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              confirmarSalvar()
            }}
          >
            <label htmlFor="nome-contagem" className="text-sm text-slate-600">
              Nome da contagem
            </label>
            <input
              id="nome-contagem"
              autoFocus
              value={nomeContagem}
              onChange={(e) => setNomeContagem(e.target.value)}
              onFocus={(e) => e.target.select()}
              className="mt-1 w-full rounded-md border border-gray-300 p-2 text-base outline-none focus:ring-2 focus:ring-[#079C9C]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={salvando}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50 disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-md bg-[#079C9C] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {salvando ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {modal === 'apos-salvar' && (
        <Dialogo titulo="Contagem salva" onFechar={() => setModal(null)}>
          <p className="text-sm text-slate-600">Limpar a tela para começar outra contagem?</p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
            >
              Manter na tela
            </button>
            <button
              type="button"
              onClick={() => {
                setLinhas([])
                setModal(null)
              }}
              className="rounded-md bg-[#079C9C] px-3 py-1.5 text-sm font-semibold text-white"
            >
              Limpar
            </button>
          </div>
        </Dialogo>
      )}

      {modal === 'limpar' && (
        <Dialogo titulo="Limpar a tela?" onFechar={() => setModal(null)}>
          <p className="text-sm text-slate-600">
            Apagar toda a contagem da tela? As contagens já salvas não são afetadas.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                setLinhas([])
                setModal(null)
              }}
              className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
            >
              Apagar tudo
            </button>
          </div>
        </Dialogo>
      )}
    </div>
  )
}