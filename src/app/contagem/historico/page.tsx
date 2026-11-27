'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Pencil, Printer, Trash2 } from 'lucide-react'
import {
  CHAVE_RASCUNHO,
  carregarContagem,
  excluirContagem,
  listarContagens,
  type ContagemResumo,
} from '../service/contagemService' // ajuste o caminho
import { imprimirContagem } from '../imprimirContagem'

export default function HistoricoContagemPage() {
  const router = useRouter()
  const [contagens, setContagens] = useState<ContagemResumo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null) // id em andamento

  async function recarregar() {
    setErro('')
    try {
      setContagens(await listarContagens())
    } catch (e) {
      console.error(e)
      setErro('Não foi possível carregar as contagens.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    recarregar()
  }, [])

  async function imprimir(c: ContagemResumo) {
    if (ocupado) return
    setOcupado(c.id)
    try {
      const completa = await carregarContagem(c.id)
      imprimirContagem(completa.linhas, {
        nome: completa.nome,
        data: new Date(completa.criadaEm),
      })
    } catch (e) {
      console.error(e)
      alert('Não foi possível abrir esta contagem.')
    } finally {
      setOcupado(null)
    }
  }

  // joga a contagem salva na tela de contagem, para continuar contando
  async function reabrir(c: ContagemResumo) {
    if (ocupado) return
    if (
      !confirm(
        'Reabrir esta contagem na tela? O que estiver na tela de contagem agora será substituído.'
      )
    )
      return

    setOcupado(c.id)
    try {
      const completa = await carregarContagem(c.id)
      localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(completa.linhas))
      router.push('/contagem')
    } catch (e) {
      console.error(e)
      alert('Não foi possível reabrir esta contagem.')
      setOcupado(null)
    }
  }

  async function excluir(c: ContagemResumo) {
    if (ocupado) return
    if (!confirm(`Excluir "${c.nome}"? Isso não pode ser desfeito.`)) return

    setOcupado(c.id)
    try {
      await excluirContagem(c.id)
      setContagens((atual) => atual.filter((x) => x.id !== c.id))
    } catch (e) {
      console.error(e)
      alert('Não foi possível excluir.')
    } finally {
      setOcupado(null)
    }
  }

  const quando = (iso: string) =>
    new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Contagens salvas</h1>
          <p className="text-sm text-slate-500">
            {carregando
              ? 'Carregando...'
              : `${contagens.length} ${contagens.length === 1 ? 'contagem' : 'contagens'}`}
          </p>
        </div>
        <Link
          href="/contagem"
          className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
        >
          <ArrowLeft className="size-4" />
          Voltar
        </Link>
      </div>

      {erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}{' '}
          <button type="button" onClick={recarregar} className="font-semibold underline">
            Tentar de novo
          </button>
        </p>
      )}

      {!carregando && !erro && contagens.length === 0 && (
        <p className="py-10 text-center text-sm text-slate-500">
          Nenhuma contagem salva ainda. Use o botão Salvar na tela de contagem.
        </p>
      )}

      {contagens.length > 0 && (
        <ul className="overflow-hidden rounded-md border bg-white">
          {contagens.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center gap-3 border-b px-3 py-3 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{c.nome}</p>
                <p className="text-xs text-slate-500">
                  {quando(c.criadaEm)} · {c.totalItens}{' '}
                  {c.totalItens === 1 ? 'item' : 'itens'}
                </p>
              </div>

              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => imprimir(c)}
                  disabled={ocupado === c.id}
                  className="flex items-center gap-1.5 rounded-md border border-[#079C9C] px-2.5 py-1.5 text-sm font-semibold text-[#079C9C] active:scale-95 disabled:opacity-60"
                >
                  <Printer className="size-4" />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => reabrir(c)}
                  disabled={ocupado === c.id}
                  className="flex items-center gap-1.5 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-gray-50 disabled:opacity-60"
                >
                  <Pencil className="size-4" />
                  Reabrir
                </button>
                <button
                  type="button"
                  onClick={() => excluir(c)}
                  disabled={ocupado === c.id}
                  aria-label={`Excluir ${c.nome}`}
                  className="rounded-md p-2 text-slate-400 hover:text-red-600 disabled:opacity-60"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}