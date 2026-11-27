'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Eye, Pencil, Send, Trash2 } from 'lucide-react'
import {
  CHAVE_RASCUNHO,
  carregarContagem,
  excluirContagem,
  listarContagens,
  type ContagemResumo,
  type ContagemSalva,
} from '../service/contagemService' // ajuste o caminho
import { enviarPdfWhatsApp, itensContados } from '../enviarPdfWhatsApp'
import Dialogo from '../Dialogo'
import PreviaContagem from '../PreviaContagem'

interface Aviso {
  tipo: 'ok' | 'erro'
  texto: string
  whatsapp?: boolean
}

type Confirmacao = { tipo: 'reabrir' | 'excluir'; c: ContagemResumo } | null

export default function HistoricoContagemPage() {
  const router = useRouter()
  const [contagens, setContagens] = useState<ContagemResumo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [confirmacao, setConfirmacao] = useState<Confirmacao>(null)
  const [previa, setPrevia] = useState<ContagemSalva | null>(null)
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

  // carrega a contagem e mostra a prévia dentro da página (sem nova aba)
  async function visualizar(c: ContagemResumo) {
    if (ocupado) return
    setOcupado(c.id)
    setAviso(null)
    try {
      const completa = await carregarContagem(c.id)
      if (itensContados(completa.linhas).length === 0) {
        setAviso({ tipo: 'erro', texto: 'Esta contagem não tem itens para visualizar.' })
      } else {
        setPrevia(completa)
      }
    } catch (e) {
      console.error(e)
      setAviso({ tipo: 'erro', texto: 'Não foi possível abrir esta contagem.' })
    } finally {
      setOcupado(null)
    }
  }

  async function enviar(c: ContagemResumo) {
    if (ocupado) return
    setOcupado(c.id)
    setAviso(null)
    try {
      const completa = await carregarContagem(c.id)
      const resultado = await enviarPdfWhatsApp(completa.linhas, {
        nome: completa.nome,
        data: new Date(completa.criadaEm),
      })
      if (resultado === 'vazio') {
        setAviso({ tipo: 'erro', texto: 'Esta contagem não tem itens para enviar.' })
      } else if (resultado === 'baixado') {
        setAviso({
          tipo: 'ok',
          texto: 'PDF baixado. Abra o WhatsApp e anexe o arquivo.',
          whatsapp: true,
        })
      }
    } catch (e) {
      console.error(e)
      setAviso({ tipo: 'erro', texto: 'Não foi possível abrir esta contagem.' })
    } finally {
      setOcupado(null)
    }
  }

  // joga a contagem salva na tela de contagem, para continuar contando
  async function reabrir(c: ContagemResumo) {
    setConfirmacao(null)
    if (ocupado) return
    setOcupado(c.id)
    setAviso(null)
    try {
      const completa = await carregarContagem(c.id)
      localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(completa.linhas))
      router.push('/contagem')
    } catch (e) {
      console.error(e)
      setAviso({ tipo: 'erro', texto: 'Não foi possível reabrir esta contagem.' })
      setOcupado(null)
    }
  }

  async function excluir(c: ContagemResumo) {
    setConfirmacao(null)
    if (ocupado) return
    setOcupado(c.id)
    setAviso(null)
    try {
      await excluirContagem(c.id)
      setContagens((atual) => atual.filter((x) => x.id !== c.id))
    } catch (e) {
      console.error(e)
      setAviso({ tipo: 'erro', texto: 'Não foi possível excluir.' })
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
                  onClick={() => visualizar(c)}
                  disabled={ocupado === c.id}
                  className="flex items-center gap-1.5 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-gray-50 disabled:opacity-60"
                >
                  <Eye className="size-4" />
                  Visualizar
                </button>
                <button
                  type="button"
                  onClick={() => enviar(c)}
                  disabled={ocupado === c.id}
                  className="flex items-center gap-1.5 rounded-md border border-[#079C9C] px-2.5 py-1.5 text-sm font-semibold text-[#079C9C] active:scale-95 disabled:opacity-60"
                >
                  <Send className="size-4" />
                  Enviar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmacao({ tipo: 'reabrir', c })}
                  disabled={ocupado === c.id}
                  className="flex items-center gap-1.5 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-gray-50 disabled:opacity-60"
                >
                  <Pencil className="size-4" />
                  Reabrir
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmacao({ tipo: 'excluir', c })}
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

      {previa && (
        <PreviaContagem
          linhas={previa.linhas}
          nome={previa.nome}
          data={new Date(previa.criadaEm)}
          onFechar={() => setPrevia(null)}
        />
      )}

      {confirmacao?.tipo === 'reabrir' && (
        <Dialogo titulo="Reabrir contagem?" onFechar={() => setConfirmacao(null)}>
          <p className="text-sm text-slate-600">
            O que estiver na tela de contagem agora será substituído.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmacao(null)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => reabrir(confirmacao.c)}
              className="rounded-md bg-[#079C9C] px-3 py-1.5 text-sm font-semibold text-white"
            >
              Reabrir
            </button>
          </div>
        </Dialogo>
      )}

      {confirmacao?.tipo === 'excluir' && (
        <Dialogo titulo="Excluir contagem?" onFechar={() => setConfirmacao(null)}>
          <p className="text-sm text-slate-600">
            Excluir &quot;{confirmacao.c.nome}&quot;? Isso não pode ser desfeito.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmacao(null)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => excluir(confirmacao.c)}
              className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
            >
              Excluir
            </button>
          </div>
        </Dialogo>
      )}
    </div>
  )
}