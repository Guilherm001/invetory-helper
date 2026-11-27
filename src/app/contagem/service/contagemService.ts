import { supabase } from '@/lib/supabase' // ajuste: onde está o seu client do Supabase

// chave do rascunho no navegador (usada pela página e pelo histórico)
export const CHAVE_RASCUNHO = 'contagem-estoque'

export interface LinhaContagem {
  id: string // id do item no catálogo
  code: string
  name: string
  unit?: string | null
  estoqueSistema?: number | null
  parcelas: number[] // cada "somar" vira uma parcela
}

export const totalLinha = (l: LinhaContagem) =>
  l.parcelas.reduce((a, b) => a + b, 0)

export interface ContagemResumo {
  id: string
  nome: string
  criadaEm: string
  totalItens: number
}

export interface ContagemSalva {
  id: string
  nome: string
  criadaEm: string
  linhas: LinhaContagem[]
}

// Salva uma contagem nova (só os itens que têm quantidade)
export async function salvarContagem(
  nome: string,
  linhas: LinhaContagem[]
): Promise<string> {
  const contados = linhas.filter((l) => l.parcelas.length > 0)
  if (contados.length === 0) throw new Error('Nenhum item contado para salvar.')

  const { data: contagem, error } = await supabase
    .from('contagens')
    .insert({ nome })
    .select('id')
    .single()

  if (error || !contagem) throw error ?? new Error('Não foi possível salvar.')

  const { error: erroItens } = await supabase.from('contagem_itens').insert(
    contados.map((l) => ({
      contagem_id: contagem.id,
      item_id: l.id,
      code: l.code,
      name: l.name,
      unit: l.unit ?? null,
      estoque_sistema: l.estoqueSistema ?? null,
      parcelas: l.parcelas,
    }))
  )

  if (erroItens) {
    // não deixa uma contagem vazia pendurada
    await supabase.from('contagens').delete().eq('id', contagem.id)
    throw erroItens
  }

  return contagem.id
}

// Lista as contagens salvas, da mais recente para a mais antiga
export async function listarContagens(): Promise<ContagemResumo[]> {
  const { data, error } = await supabase
    .from('contagens')
    .select('id, nome, criada_em, contagem_itens(count)')
    .order('criada_em', { ascending: false })

  if (error) throw error

  return (data ?? []).map((c: any) => ({
    id: c.id,
    nome: c.nome,
    criadaEm: c.criada_em,
    totalItens: c.contagem_itens?.[0]?.count ?? 0,
  }))
}

// Carrega uma contagem com todos os itens
export async function carregarContagem(id: string): Promise<ContagemSalva> {
  const { data, error } = await supabase
    .from('contagens')
    .select(
      'id, nome, criada_em, contagem_itens(item_id, code, name, unit, estoque_sistema, parcelas)'
    )
    .eq('id', id)
    .single()

  if (error || !data) throw error ?? new Error('Contagem não encontrada.')

  const linhas: LinhaContagem[] = ((data as any).contagem_itens ?? []).map(
    (i: any) => ({
      id: i.item_id,
      code: i.code,
      name: i.name,
      unit: i.unit,
      estoqueSistema: i.estoque_sistema == null ? null : Number(i.estoque_sistema),
      parcelas: (i.parcelas ?? []).map(Number),
    })
  )

  return {
    id: data.id,
    nome: data.nome,
    criadaEm: data.criada_em,
    linhas,
  }
}

export async function excluirContagem(id: string): Promise<void> {
  const { error } = await supabase.from('contagens').delete().eq('id', id)
  if (error) throw error
}