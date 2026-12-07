'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../../components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogTrigger,
} from '../../../../components/ui/dialog'
import {
    Plus,
    Minus,
    Search,
    Loader2,
    X,
    Trash2,
    ChevronDown,
    CornerDownLeft,
    ClipboardList,
    StickyNote,
    Pencil,
} from 'lucide-react'

import { Product } from '../services/listService'
import BuscaCatalogo from '@/features/catalogo/components/buscarCatalogo'

type NovoProduto = Omit<Product, 'id' | 'created_at'>
type Item = NovoProduto & { key: number }

interface BotaoAddProps {
    addProducts: (products: NovoProduto[]) => Promise<Product[]>
}

const PRIORIDADES = ['Baixa', 'Média', 'Alta']

// false: produto repetido é ignorado (e o usuário é avisado)
// true: produto repetido soma a quantidade no item que já está na lista
const SOMAR_QUANTIDADE_DUPLICADO = false

const COR_PRIORIDADE: Record<string, { dot: string; borda: string }> = {
    Baixa: { dot: 'bg-slate-400', borda: 'border-l-slate-300' },
    Média: { dot: 'bg-amber-500', borda: 'border-l-amber-500' },
    Alta: { dot: 'bg-red-500', borda: 'border-l-red-500' },
}

// text-base (16px) nos inputs evita o zoom automático do iOS ao focar
const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base outline-none transition placeholder:text-slate-400 focus:border-[#079C9C] focus:ring-2 focus:ring-[#079C9C]/20'

// alvo de toque de 36px na lista, 44px no compositor
const stepperClass =
    'flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition active:scale-90 active:bg-slate-100'

// "10 cimento" ou "10x cimento" -> quantidade 10
function interpretar(texto: string): { name: string; quantity: number | null } {
    const t = texto.trim().replace(/^[-•*]\s*/, '')
    const m = t.match(/^(\d+)\s*x\s*(.+)$/i) || t.match(/^(\d+)\s+(.+)$/)
    if (m) {
        const q = Number(m[1])
        if (q >= 1) return { name: m[2].trim(), quantity: q }
    }
    return { name: t, quantity: null }
}

const normalizar = (s: string) =>
    s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim()

function mesmoProduto(
    a: Pick<NovoProduto, 'name' | 'catalog_code'>,
    b: Pick<NovoProduto, 'name' | 'catalog_code'>
) {
    if (a.catalog_code && b.catalog_code) return a.catalog_code === b.catalog_code
    return normalizar(a.name) === normalizar(b.name)
}

// Altura/posição da área realmente visível (descontando o teclado).
// No iOS o teclado NÃO redimensiona o layout, então 100vh engole o compositor.
function useVisualViewport(ativo: boolean) {
    const [vp, setVp] = useState<{ h: number; top: number } | null>(null)

    useEffect(() => {
        if (!ativo) return
        const vv = window.visualViewport
        if (!vv) return
        const mobile = window.matchMedia('(max-width: 639px)')

        const atualizar = () => {
            const h = Math.round(vv.height)
            const top = Math.round(vv.offsetTop)
            setVp((prev) => {
                if (!mobile.matches) return prev === null ? prev : null
                if (prev && prev.h === h && prev.top === top) return prev
                return { h, top }
            })
        }

        atualizar()
        vv.addEventListener('resize', atualizar)
        vv.addEventListener('scroll', atualizar)
        return () => {
            vv.removeEventListener('resize', atualizar)
            vv.removeEventListener('scroll', atualizar)
            setVp(null)
        }
    }, [ativo])

    return vp
}

export default function BotaoAdd({ addProducts }: BotaoAddProps) {
    const [open, setOpen] = useState(false)

    const [nome, setNome] = useState('')
    const [prioridade, setPrioridade] = useState('Média')
    const [manual, setManual] = useState(false)
    const [buscaKey, setBuscaKey] = useState(0)

    const [itens, setItens] = useState<Item[]>([])
    const [abertos, setAbertos] = useState<Set<number>>(new Set())

    const [isSaving, setIsSaving] = useState(false)
    const [errorMessage, setErrorMessage] = useState('')
    const [aviso, setAviso] = useState('')

    const nomeRef = useRef<HTMLInputElement>(null)
    const listaRef = useRef<HTMLDivElement>(null)
    const composerRef = useRef<HTMLDivElement>(null)
    const contador = useRef(0)
    const avisoTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

    const vp = useVisualViewport(open)

    const nomePendente = interpretar(nome).name
    const temNomePendente =
        nomePendente !== '' &&
        !itens.some((i) => mesmoProduto(i, { name: nomePendente, catalog_code: null }))
    const total = itens.length + (temNomePendente ? 1 : 0)

    // novo item entra embaixo, colado no campo de digitação: rola até ele
    useEffect(() => {
        const el = listaRef.current
        if (el) el.scrollTop = el.scrollHeight
    }, [itens.length])

    const focarEntrada = () => {
        // espera o React montar a barra ativa antes de focar
        setTimeout(() => {
            if (manual) nomeRef.current?.focus()
            else composerRef.current?.querySelector('input')?.focus()
        }, 0)
    }

    const alternarModo = () => {
        setManual((v) => !v)
        setTimeout(() => {
            // após a troca, a barra nova já está montada
            nomeRef.current?.focus()
            if (!nomeRef.current) composerRef.current?.querySelector('input')?.focus()
        }, 50)
    }

    const mostrarAviso = (texto: string) => {
        setAviso(texto)
        clearTimeout(avisoTimer.current)
        avisoTimer.current = setTimeout(() => setAviso(''), 1800)
    }

    const criarItem = (dados: Partial<NovoProduto> & { name: string }): Item => ({
        key: ++contador.current,
        quantity: 1,
        priority: prioridade,
        status: 'Pendente',
        notes: '',
        unit: null,
        catalog_code: null,
        ...dados,
    })

    const adicionar = (novos: Item[]) => {
        if (novos.length === 0) return

        const repetidos = novos.filter((n) => itens.some((i) => mesmoProduto(i, n)))
        if (repetidos.length > 0) {
            mostrarAviso(
                repetidos.length === 1
                    ? `"${repetidos[0].name}" já está na lista`
                    : `${repetidos.length} itens já estavam na lista`
            )
        }

        setItens((prev) => {
            const lista = [...prev]
            for (const novo of novos) {
                const idx = lista.findIndex((i) => mesmoProduto(i, novo))
                if (idx >= 0) {
                    if (SOMAR_QUANTIDADE_DUPLICADO) {
                        lista[idx] = {
                            ...lista[idx],
                            quantity: lista[idx].quantity + novo.quantity,
                        }
                    }
                    continue
                }
                lista.push(novo)
            }
            return lista
        })
        setErrorMessage('')
        navigator.vibrate?.(8)
    }

    const adicionarDigitado = () => {
        const { name, quantity } = interpretar(nome)
        if (!name) return
        adicionar([criarItem({ name, quantity: quantity ?? 1 })])
        setNome('')
        // mantém o foco: o teclado não fecha entre um item e outro
        focarEntrada()
    }

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const texto = e.clipboardData.getData('text')
        if (!texto.includes('\n')) return
        e.preventDefault()

        const novos = texto
            .split('\n')
            .map((linha) => interpretar(linha))
            .filter((x) => x.name)
            .map((x) => criarItem({ name: x.name, quantity: x.quantity ?? 1 }))

        adicionar(novos)
    }

    const atualizar = (key: number, dados: Partial<NovoProduto>) =>
        setItens((prev) => prev.map((i) => (i.key === key ? { ...i, ...dados } : i)))

    const remover = (key: number) => {
        setItens((prev) => prev.filter((i) => i.key !== key))
        setAbertos((prev) => {
            const novo = new Set(prev)
            novo.delete(key)
            return novo
        })
    }

    const alternarDetalhes = (key: number) =>
        setAbertos((prev) => {
            const novo = new Set(prev)
            if (novo.has(key)) novo.delete(key)
            else novo.add(key)
            return novo
        })

    const reiniciar = () => {
        setItens([])
        setAbertos(new Set())
        setNome('')
        setManual(false)
        setBuscaKey((k) => k + 1)
    }

    const handleSalvar = async () => {
        const lista: Item[] = [...itens]

        if (temNomePendente) {
            const { name, quantity } = interpretar(nome)
            if (name) lista.push(criarItem({ name, quantity: quantity ?? 1 }))
        }

        if (lista.length === 0) {
            setErrorMessage('Adicione pelo menos um produto.')
            return
        }
        if (lista.some((i) => !i.name.trim())) {
            setErrorMessage('Há itens sem nome. Preencha ou remova.')
            return
        }

        setIsSaving(true)
        setErrorMessage('')

        try {
            await addProducts(
                lista.map(({ key, ...resto }) => ({
                    ...resto,
                    name: resto.name.trim(),
                    quantity: resto.quantity >= 1 ? resto.quantity : 1,
                }))
            )
            setOpen(false)
            reiniciar()
        } catch (error: unknown) {
            setErrorMessage((error as Error).message || 'Erro ao salvar produtos')
        } finally {
            setIsSaving(false)
        }
    }

    const chipsPrioridade = (
        <div role="radiogroup" aria-label="Prioridade dos próximos itens" className="flex gap-1">
            {PRIORIDADES.map((p) => {
                const ativo = prioridade === p
                return (
                    <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={ativo}
                        // onMouseDown evita que o botão roube o foco e feche o teclado
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setPrioridade(p)}
                        className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
                            ativo
                                ? 'border-[#079C9C] bg-[#079C9C]/10 text-[#079C9C]'
                                : 'border-slate-200 text-slate-500'
                        }`}
                    >
                        <span className={`size-1.5 rounded-full ${COR_PRIORIDADE[p].dot}`} />
                        {p}
                    </button>
                )
            })}
        </div>
    )

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    className="relative flex w-full items-center justify-center gap-2 rounded-full
                    bg-[#079C9C] px-6 py-6 text-base font-semibold text-white
                    shadow-lg shadow-[#079C9C]/30 transition active:scale-95 active:bg-[#079C9C]/90
                    md:w-auto md:flex-1 md:rounded-md md:py-5 md:font-medium md:shadow-none
                    md:duration-200 md:hover:bg-slate-50 md:hover:text-[#079C9C]"
                >
                    <Plus className="h-5 w-5" />
                    Adicionar Produtos
                </Button>
            </DialogTrigger>

            {/* Mobile: tela cheia acompanhando a área visível (acima do teclado).
                Desktop: modal centralizado de 520px. */}
            <DialogContent
                onOpenAutoFocus={(e) => {
                    // abre já com o teclado pronto para digitar
                    e.preventDefault()
                    setTimeout(() => composerRef.current?.querySelector('input')?.focus(), 50)
                }}
                style={vp ? { top: vp.top, height: vp.h } : undefined}
                className="flex flex-col gap-0 overflow-hidden border-0 bg-slate-50 p-0
                    max-sm:left-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:w-full max-sm:max-w-none
                    max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none
                    sm:h-[80vh] sm:max-h-[640px] sm:max-w-[520px]
                    [&>button]:hidden"
            >
                {/* Cabeçalho: o Salvar fica aqui, sempre visível mesmo com o teclado aberto */}
                <DialogHeader className="flex shrink-0 flex-row items-center gap-2 bg-[#079C9C] px-3 py-2.5 text-left">
                    <button
                        type="button"
                        aria-label="Fechar"
                        onClick={() => setOpen(false)}
                        disabled={isSaving}
                        className="flex size-10 shrink-0 items-center justify-center rounded-full text-white active:bg-white/20"
                    >
                        <X className="size-5" />
                    </button>

                    <div className="min-w-0 flex-1">
                        <DialogTitle className="truncate text-base font-bold text-white">
                            Novos produtos
                        </DialogTitle>
                        <DialogDescription className="truncate text-xs text-white/80">
                            {total === 0
                                ? 'Digite e toque em Enter para listar'
                                : `${total} ${total === 1 ? 'item' : 'itens'} na lista`}
                        </DialogDescription>
                    </div>

                    <Button
                        type="button"
                        onClick={handleSalvar}
                        disabled={isSaving || total === 0}
                        className="h-10 shrink-0 gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-[#079C9C] hover:bg-white/90 active:scale-95 disabled:bg-white/40 disabled:text-white"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="size-4 animate-spin" />
                                Salvando
                            </>
                        ) : (
                            `Salvar${total > 0 ? ` (${total})` : ''}`
                        )}
                    </Button>
                </DialogHeader>

                {/* Lista: ocupa todo o espaço livre e rola */}
                <div
                    ref={listaRef}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3"
                >
                    {itens.length === 0 ? (
                        <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2 text-center">
                            <div className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                                <ClipboardList className="size-5" />
                            </div>
                            <p className="text-sm font-medium text-slate-600">Nenhum item ainda</p>
                            <p className="max-w-[280px] text-xs text-slate-400">
                                Digite "10 cimento" para já definir a quantidade. Cole várias linhas de
                                uma vez e cada linha vira um item.
                            </p>
                        </div>
                    ) : (
                        <ul className="space-y-2">
                            {itens.map((item) => {
                                const aberto = abertos.has(item.key)
                                return (
                                    <li
                                        key={item.key}
                                        className={`rounded-xl border border-l-4 border-slate-200 bg-white shadow-sm ${
                                            COR_PRIORIDADE[item.priority]?.borda ?? 'border-l-slate-300'
                                        }`}
                                    >
                                        <div className="flex items-center gap-1.5 p-2">
                                            <input
                                                value={item.name}
                                                onChange={(e) => atualizar(item.key, { name: e.target.value })}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault()
                                                        focarEntrada()
                                                    }
                                                }}
                                                aria-label="Nome do produto"
                                                className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1.5 text-base font-semibold text-slate-900 outline-none focus:bg-slate-50"
                                            />

                                            {/* Com quantidade 1, o "−" vira lixeira: remover em um toque */}
                                            <div className="flex shrink-0 items-center gap-1">
                                                {item.quantity <= 1 ? (
                                                    <button
                                                        type="button"
                                                        aria-label={`Remover ${item.name}`}
                                                        onClick={() => remover(item.key)}
                                                        className={`${stepperClass} size-9 border-red-100 text-red-500 active:bg-red-50`}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        aria-label={`Diminuir ${item.name}`}
                                                        onClick={() =>
                                                            atualizar(item.key, { quantity: item.quantity - 1 })
                                                        }
                                                        className={`${stepperClass} size-9`}
                                                    >
                                                        <Minus className="size-4" />
                                                    </button>
                                                )}
                                                <span className="min-w-[2.5rem] text-center text-sm font-bold text-[#079C9C]">
                                                    {item.quantity}
                                                    {item.unit ? ` ${item.unit}` : ''}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label={`Aumentar ${item.name}`}
                                                    onClick={() => atualizar(item.key, { quantity: item.quantity + 1 })}
                                                    className={`${stepperClass} size-9`}
                                                >
                                                    <Plus className="size-4" />
                                                </button>
                                            </div>

                                            <button
                                                type="button"
                                                aria-label="Prioridade e nota"
                                                aria-expanded={aberto}
                                                onClick={() => alternarDetalhes(item.key)}
                                                className="relative flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 active:bg-slate-100"
                                            >
                                                <ChevronDown
                                                    className={`size-4 transition-transform ${aberto ? 'rotate-180' : ''}`}
                                                />
                                                {item.notes && (
                                                    <span className="absolute right-1 top-1 size-2 rounded-full bg-[#079C9C]" />
                                                )}
                                            </button>
                                        </div>

                                        {/* Detalhes: só aparecem quando você precisa */}
                                        {aberto && (
                                            <div className="space-y-2 border-t border-slate-100 p-2 pt-2.5">
                                                <div
                                                    role="radiogroup"
                                                    aria-label="Prioridade"
                                                    className="grid grid-cols-3 gap-1.5"
                                                >
                                                    {PRIORIDADES.map((p) => {
                                                        const ativo = item.priority === p
                                                        return (
                                                            <button
                                                                key={p}
                                                                type="button"
                                                                role="radio"
                                                                aria-checked={ativo}
                                                                onClick={() => atualizar(item.key, { priority: p })}
                                                                className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border text-sm font-medium transition active:scale-95 ${
                                                                    ativo
                                                                        ? 'border-[#079C9C] bg-[#079C9C]/10 text-[#079C9C]'
                                                                        : 'border-slate-200 bg-white text-slate-500'
                                                                }`}
                                                            >
                                                                <span className={`size-2 rounded-full ${COR_PRIORIDADE[p].dot}`} />
                                                                {p}
                                                            </button>
                                                        )
                                                    })}
                                                </div>
                                                <div className="relative">
                                                    <StickyNote className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                                                    <input
                                                        value={item.notes ?? ''}
                                                        onChange={(e) => atualizar(item.key, { notes: e.target.value })}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault()
                                                                focarEntrada()
                                                            }
                                                        }}
                                                        placeholder="Observação deste item"
                                                        className={`${inputClass} h-11 pl-9`}
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => remover(item.key)}
                                                    className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-red-600 active:bg-red-50"
                                                >
                                                    <Trash2 className="size-4" />
                                                    Remover item
                                                </button>
                                            </div>
                                        )}
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </div>

                {/* Compositor: fixo embaixo. Catálogo é a barra principal e pode
                    crescer até 70% da área visível para mostrar bem os resultados. */}
                <div
                    ref={composerRef}
                    className="relative z-10 flex shrink-0 flex-col border-t border-slate-200 bg-white pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-4px_12px_rgba(0,0,0,0.04)]"
                >
                    {(aviso || errorMessage) && (
                        <p
                            role="status"
                            className={`mx-3 mt-2 shrink-0 rounded-lg px-3 py-1.5 text-sm ${
                                errorMessage
                                    ? 'border border-red-200 bg-red-50 text-red-600'
                                    : 'bg-amber-50 text-amber-700'
                            }`}
                        >
                            {errorMessage || aviso}
                        </p>
                    )}

                    {/* Prioridade dos próximos itens + atalho para digitar manualmente */}
                    <div className="flex shrink-0 items-center gap-1.5 px-3 pt-2">
                        <span className="text-xs text-slate-500">Prioridade:</span>
                        {chipsPrioridade}
                        {!manual && (
                            <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={alternarModo}
                                className="ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#079C9C] active:bg-[#079C9C]/10"
                            >
                                <Pencil className="size-3.5" />
                                Digitar item
                            </button>
                        )}
                    </div>

                    {manual ? (
                        <div className="flex shrink-0 items-center gap-2 px-3 pb-1 pt-2">
                            <button
                                type="button"
                                aria-label="Voltar ao catálogo"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={alternarModo}
                                className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition active:scale-90"
                            >
                                <Search className="size-5" />
                            </button>

                            <input
                                ref={nomeRef}
                                value={nome}
                                onChange={(e) => setNome(e.target.value)}
                                onPaste={handlePaste}
                                onKeyDown={(e) => {
                                    if (e.key !== 'Enter') return
                                    e.preventDefault()
                                    adicionarDigitado()
                                }}
                                enterKeyHint="send"
                                autoCapitalize="sentences"
                                autoComplete="off"
                                className={`${inputClass} h-12 min-w-0 flex-1`}
                                placeholder="Ex.: 10 cimento"
                            />

                            <button
                                type="button"
                                aria-label="Adicionar à lista"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={adicionarDigitado}
                                disabled={nomePendente === ''}
                                className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#079C9C] text-white shadow-sm transition active:scale-90 disabled:opacity-40"
                            >
                                <CornerDownLeft className="size-5" />
                            </button>
                        </div>
                    ) : (
                        <div
                            // sem espaço reservado: os resultados abrem PARA CIMA, por cima da lista
                            onMouseDown={(e) => {
                                // só o campo de texto pode receber foco; resultados não roubam o foco
                                if (!(e.target as HTMLElement).closest('input')) e.preventDefault()
                            }}
                            style={{ ['--alt-res' as string]: `${(vp?.h ?? 600) - 190}px` }}
                            className="relative shrink-0 px-3 pb-1 pt-2 [&_[role=listbox]]:absolute [&_[role=listbox]]:inset-x-0 [&_[role=listbox]]:bottom-full [&_[role=listbox]]:top-auto [&_[role=listbox]]:z-30 [&_[role=listbox]]:max-h-[var(--alt-res)] [&_[role=listbox]]:overflow-y-auto"
                        >
                            <BuscaCatalogo
                                key={buscaKey}
                                manterAberto
                                jaAdicionado={(item) => itens.some((i) => i.catalog_code === item.code)}
                                onSelect={(item) =>
                                    adicionar([
                                        criarItem({
                                            name: item.name,
                                            unit: item.unit,
                                            catalog_code: item.code,
                                            quantity: 1,
                                        }),
                                    ])
                                }
                            />
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}