'use client'

import Dialogo from './Dialogo'
import { formatarNumero, itensContados } from './enviarPdfWhatsApp'
import { totalLinha, type LinhaContagem } from './service/contagemService'

interface Props {
  linhas: LinhaContagem[]
  nome?: string
  data?: Date
  onFechar: () => void
}

// Prévia da contagem dentro da página (mesmo conteúdo do PDF), sem abrir nova aba
export default function PreviaContagem({ linhas, nome, data, onFechar }: Props) {
  const itens = itensContados(linhas)
  const titulo = nome?.trim() || 'Contagem de estoque'
  const quando = (data ?? new Date()).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })

  return (
    <Dialogo titulo={titulo} onFechar={onFechar} largo>
      <p className="text-xs text-slate-500">
        {quando} · {itens.length} {itens.length === 1 ? 'item' : 'itens'}
      </p>

      <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-md border">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-[#079C9C] text-white">
            <tr>
              <th className="px-2 py-1.5 font-semibold">Cód.</th>
              <th className="px-2 py-1.5 font-semibold">Item</th>
              <th className="px-2 py-1.5 text-right font-semibold">Qtd</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((l) => (
              <tr key={l.id} className="border-b last:border-b-0 align-top">
                <td className="px-2 py-2 text-slate-600">{l.code}</td>
                <td className="px-2 py-2 text-slate-900">
                  {l.unit ? `${l.name} (${l.unit})` : l.name}
                  {l.parcelas.length > 1 && (
                    <span className="block text-xs text-slate-500">
                      {l.parcelas.map(formatarNumero).join(' + ')}
                    </span>
                  )}
                </td>
                <td className="px-2 py-2 text-right font-bold text-slate-900">
                  {formatarNumero(totalLinha(l))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onFechar}
          className="rounded-md bg-[#079C9C] px-3 py-1.5 text-sm font-semibold text-white"
        >
          Fechar
        </button>
      </div>
    </Dialogo>
  )
}