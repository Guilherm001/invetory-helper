import {
  BarChart3,
  Banknote,
  Calculator,
  ClipboardCheck,
  ClipboardList,
  Contact,
  FileText,
  LayoutDashboard,
  Library,
  Lightbulb,
  LineChart,
  Package,
  PackageCheck,
  Scale,
  Send,
  Store,
  Truck,
  Users,
  Wallet,
  ListChecks,
  type LucideIcon,
} from 'lucide-react'

export type GrupoId = 'loja' | 'estoque' | 'compras' | 'gestao' | 'sistema'

// ordem em que os grupos aparecem no menu (do dia a dia para o mais raro)
export const GRUPOS: { id: GrupoId; label: string }[] = [
  { id: 'loja', label: 'Loja' },
  { id: 'estoque', label: 'Estoque' },
  { id: 'compras', label: 'Compras' },
  { id: 'gestao', label: 'Gestão' },
  { id: 'sistema', label: 'Sistema' },
]

export interface NavLink {
  href: string
  label: string
  curto?: string // rótulo menor para a barra do celular
  icon: LucideIcon
  grupo: GrupoId // em qual seção do menu aparece
  principal: boolean // true = barra de baixo (máx. 4) | false = dentro do "Mais"
  ordemBarra?: number // posição na barra de baixo do celular (menor = mais à esquerda)
  soDono?: boolean // true = só o dono vê
  soFuncionario?: boolean // true = só o funcionário vê
}

export const LINKS: NavLink[] = [
  // ---- Loja: o balcão, do atendimento ao caixa ----
  { href: '/loja', label: 'Vendas', curto: 'Loja', icon: Store, grupo: 'loja', principal: true, ordemBarra: 2 },
  { href: '/orcamentos', label: 'Orçamentos', icon: FileText, grupo: 'loja', principal: false },
  { href: '/pedidos', label: 'Pedidos', icon: ClipboardList, grupo: 'loja', principal: true, ordemBarra: 3 },
  { href: '/caixa', label: 'Caixa', icon: Banknote, grupo: 'loja', principal: false },
  { href: '/clientes', label: 'Clientes', icon: Contact, grupo: 'loja', principal: false },
  { href: '/calculator', label: 'Calculadora', icon: Calculator, grupo: 'loja', principal: true, ordemBarra: 1 },
  { href: '/contagem', label: 'Contagem', icon: ListChecks, grupo: 'estoque', principal: false },

  // ---- Estoque: o que tem na prateleira e o que chega ----
  { href: '/catalogo', label: 'Catálogo', icon: Library, grupo: 'estoque', principal: true, ordemBarra: 4, soDono: true },
  { href: '/recebimento', label: 'Recebimento', icon: PackageCheck, grupo: 'estoque', principal: false },

  // ---- Compras: o que falta, quanto custa e de quem comprar ----
  { href: '/compras', label: 'Painel de compras', curto: 'Painel', icon: LayoutDashboard, grupo: 'compras', principal: false, soDono: true },
  { href: '/dashboard', label: 'Produtos em falta', icon: Package, grupo: 'compras', principal: false, soDono: true },
  { href: '/cotacoes', label: 'Cotações', icon: Send, grupo: 'compras', principal: false, soDono: true },
  { href: '/comparar-precos', label: 'Comparar preços', curto: 'Comparar', icon: Scale, grupo: 'compras', principal: false, soDono: true },
  { href: '/historico-precos', label: 'Histórico de preços', curto: 'Histórico', icon: LineChart, grupo: 'compras', principal: false, soDono: true },
  { href: '/pedidos-compra', label: 'Pedidos de compra', curto: 'Compras', icon: ClipboardCheck, grupo: 'compras', principal: false, soDono: true },
  { href: '/fornecedores', label: 'Fornecedores', icon: Truck, grupo: 'compras', principal: false, soDono: true },

  // ---- Gestão (só o dono) ----
  { href: '/financeiro', label: 'Financeiro', icon: Wallet, grupo: 'gestao', principal: false, soDono: true },
  { href: '/relatorios', label: 'Relatórios', icon: BarChart3, grupo: 'gestao', principal: false, soDono: true },
  { href: '/equipe', label: 'Equipe', icon: Users, grupo: 'gestao', principal: false, soDono: true },

  // ---- Sistema ----
  { href: '/ideias', label: 'Ideias', icon: Lightbulb, grupo: 'sistema', principal: false, soDono: true },
]

// links que a pessoa pode ver
export const linksVisiveis = (ehDono: boolean) =>
  LINKS.filter((l) => (ehDono ? !l.soFuncionario : !l.soDono))

// links visíveis separados por grupo (grupos vazios ficam de fora)
export const linksPorGrupo = (ehDono: boolean) => {
  const visiveis = linksVisiveis(ehDono)
  return GRUPOS.map((g) => ({
    ...g,
    links: visiveis.filter((l) => l.grupo === g.id),
  })).filter((g) => g.links.length > 0)
}

export const estaAtivo = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`)

// só o link mais específico fica marcado (ex.: /catalogo/importar não acende dois itens)
export const hrefAtivo = (pathname: string, ehDono: boolean) =>
  linksVisiveis(ehDono)
    .filter((l) => estaAtivo(pathname, l.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href