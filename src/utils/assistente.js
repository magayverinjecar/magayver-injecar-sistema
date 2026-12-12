// As contas do Assistente Financeiro.
//
// POR QUE SAÍRAM DA TELA.
//
// O Assistente tinha as próprias regras, escritas antes de o sistema crescer, e
// foi ficando para trás: procurava OS em "Em andamento" e "Aguardando peças",
// status que não existem mais, e respondia "0 OS abertas" com o pátio cheio.
// Cada resposta discordava da tela que cuida daquele assunto.
//
// Aqui ele só PERGUNTA para quem já sabe: o Financeiro (`periodo.js`), a lista
// de OS (`filtroLista.js`), a Gestão (`gestao.js`), a Origem do cliente. Mudou
// a regra lá, a resposta daqui muda junto.
//
// Função pura — sem React, testável em Node.

import { parseValorBR, cent } from './numero.js'
import { parseDataBR, momentoEntrada } from './datas.js'
import { intervaloDe, periodoAnteriorDe, resumirFinanceiro, variacao } from './periodo.js'
import { SITUACOES_OS, situacaoPorId, naSituacao } from './filtroLista.js'
import { ordensDoPeriodo, rankingServicos, rankingClientes, dinheiroParado } from './gestao.js'
import { primeiraVisitaPorCliente } from './origemCliente.js'
import { ehServico } from './reparador.js'
import { pecaAtiva, pecaEmFalta } from './pecas.js'

const DIA = 86400000

// Orçamento que o cliente aceitou. `Convertido` é o aprovado que já virou OS —
// o caminho normal. Contando só `Aprovado`, a taxa CAÍA a cada orçamento que
// virava serviço.
const ORC_FECHADO = ['Aprovado', 'Convertido']

export function dadosDoAssistente({
  clientes = [], veiculos = [], ordens = [], estoque = [], financeiro = [],
  funcionarios = [], orcamentos = [], agenda = [], totalOrdem, agora,
} = {}) {
  const hoje = agora instanceof Date ? agora : new Date()
  const tudo = intervaloDe('tudo')
  const mes = intervaloDe('mes', { agora: hoje })

  // ── Financeiro ──
  // A comparação é com o MESMO trecho do mês passado, igual ao Início: contra o
  // mês inteiro, todo começo de mês pareceria uma queda.
  const doMes = resumirFinanceiro(financeiro, mes)
  const doMesPassado = resumirFinanceiro(financeiro, periodoAnteriorDe('mes', { agora: hoje }))

  const meses = new Set()
  for (const l of financeiro) {
    if (!l || l.pendente || l.tipo !== 'receita') continue
    const t = parseDataBR(l.data)
    if (!t) continue
    const d = new Date(t)
    meses.add(new Date(d.getFullYear(), d.getMonth(), 1).getTime())
  }
  let melhorMes = null
  for (const inicio of meses) {
    const d = new Date(inicio)
    const { lucro } = resumirFinanceiro(financeiro, intervaloDe('mes', { agora: d }))
    if (!melhorMes || lucro > melhorMes.lucro) melhorMes = { mes: d.getMonth(), ano: d.getFullYear(), lucro }
  }

  // ── Ordens de serviço ──
  const daSituacao = (id) => {
    const s = situacaoPorId(SITUACOES_OS, id)
    return ordens.filter(o => naSituacao(s, o.status))
  }
  const osAbertas = daSituacao('abertas')
  const osAtrasadas = osAbertas.filter(o => {
    const t = momentoEntrada(o)
    return t > 0 && hoje.getTime() - t > 3 * DIA
  })
  const osConcluidas = ordensDoPeriodo(ordens, tudo)
  const valoresOS = osConcluidas.map(o => Number(totalOrdem(o)) || 0).filter(v => v > 0)

  // Quem fez o SERVIÇO, e não quem está no campo da OS: o fluxo de hoje grava o
  // reparador em cada serviço. Mesma regra da tela de Produtividade. Cada OS
  // conta uma vez por pessoa, mesmo com três serviços dela.
  const porMecanico = new Map()
  for (const os of osConcluidas) {
    const quem = new Set()
    for (const item of os.itens || []) {
      const id = ehServico(item) ? (item.mecanicoId || os.mecanicoId) : null
      if (id) quem.add(String(id))
    }
    for (const id of quem) porMecanico.set(id, (porMecanico.get(id) || 0) + 1)
  }
  const mecanicos = [...porMecanico]
    .map(([id, quantidade]) => ({ nome: funcionarios.find(f => String(f.id) === id)?.nome || 'Desconhecido', quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade)

  // A pergunta aqui é "o mais realizado" — quantidade. O ranking da Gestão vem
  // por dinheiro, que é outra pergunta.
  const servicoTop = rankingServicos(ordens, tudo, { limite: Infinity })
    .sort((a, b) => b.quantidade - a.quantidade || b.faturamento - a.faturamento)[0] || null

  const orcAprovados = orcamentos.filter(o => ORC_FECHADO.includes(o.status)).length

  // ── Clientes ──
  const ultimaVisita = new Map()
  for (const o of ordens) {
    const t = momentoEntrada(o)
    const id = String(o.clienteId ?? '')
    if (t && id && t > (ultimaVisita.get(id) || 0)) ultimaVisita.set(id, t)
  }
  // Quem nunca veio não "deixou de voltar". Fica contado à parte.
  const inativos = clientes.filter(c => {
    const t = ultimaVisita.get(String(c.id))
    return t && hoje.getTime() - t > 90 * DIA
  })
  const semVisita = clientes.filter(c => !ultimaVisita.has(String(c.id))).length

  const porId = new Map(clientes.map(c => [String(c.id), c]))
  const topClientes = rankingClientes(ordens.filter(o => porId.has(String(o.clienteId))), tudo, {
    limite: 5, totalOrdem, nomeDoCliente: o => porId.get(String(o.clienteId))?.nome,
  }).lista

  // O cadastro não guarda a data em que foi feito; cliente novo é o que veio
  // pela primeira vez — mesma regra do painel de Origem.
  const primeira = primeiraVisitaPorCliente(ordens)
  const clientesNovosMes = clientes.filter(c => {
    const t = primeira.get(String(c.id))
    return t && t >= mes.de && t <= mes.ate
  })

  const contModelos = new Map()
  for (const v of veiculos) {
    const m = String(v?.modelo || '').trim().toUpperCase()
    if (m) contModelos.set(m, (contModelos.get(m) || 0) + 1)
  }
  const modeloTop = [...contModelos].sort((a, b) => b[1] - a[1])[0] || null

  // ── Estoque ──
  const ativas = estoque.filter(pecaAtiva)
  // <= 0: desde o kardex o saldo pode ficar NEGATIVO (saiu mais peça do que o
  // sistema conhecia) — e esse é o caso mais urgente, não pode sumir da lista.
  // O negativo vem na frente.
  const itensSemEstoque = ativas.filter(i => Number(i.estoque) <= 0)
    .sort((a, b) => Number(a.estoque) - Number(b.estoque))
  const itensAbaixo = ativas.filter(i => Number(i.estoque) > 0 && pecaEmFalta(i))
  const estoqueVenda = cent(ativas.reduce((s, i) => s + parseValorBR(i.preco) * Math.max(0, Number(i.estoque) || 0), 0))

  const hojeStr = hoje.toLocaleDateString('pt-BR')

  return {
    doMes, doMesPassado,
    variacaoReceita: variacao(doMes.receitas, doMesPassado.receitas),
    margemLucro: doMes.receitas > 0 ? (doMes.lucro / doMes.receitas) * 100 : 0,
    melhorMes,
    osAbertas, osAtrasadas, osProntas: daSituacao('prontas'), osConcluidas,
    osMes: ordensDoPeriodo(ordens, mes),
    ticketMedio: valoresOS.length > 0 ? cent(valoresOS.reduce((a, b) => a + b, 0) / valoresOS.length) : 0,
    osComValor: valoresOS.length,
    mecanicos, servicoTop,
    orcTotal: orcamentos.length, orcAprovados,
    taxaConversao: orcamentos.length > 0 ? (orcAprovados / orcamentos.length) * 100 : null,
    inativos, semVisita, topClientes, clientesNovosMes, modeloTop,
    itensAtivos: ativas.length, itensSemEstoque, itensAbaixo,
    // O mesmo número do quadro "dinheiro parado" da Gestão.
    estoqueCusto: dinheiroParado({ estoque }).emEstoque, estoqueVenda,
    agendaHoje: agenda.filter(a => a.data === hojeStr),
  }
}
