// "Quem é este número?": acha o cliente pelo telefone que chamou no WhatsApp.
//
// O mesmo telefone aparece escrito de muitos jeitos: "+55 92 9321-9199" no
// WhatsApp, "(92) 99321-9199" no cadastro, "993219199" numa ficha antiga. O
// caso que mais engana é o nono dígito: o WhatsApp ainda mostra muita conta
// antiga SEM ele, e comparar os números como texto diria "não achei" de um
// cliente que está cadastrado.
//
// Funções puras — sem React, testáveis em Node.

import { parseDataBR, momentoEntrada } from './datas.js'
import { normalizarBusca } from './busca.js'
import { SITUACOES_OS, situacaoPorId, naSituacao } from './filtroLista.js'

// Lê o telefone colado. Devolve `null` quando ainda não dá um telefone inteiro.
//   { ddd, local }  número do Brasil; `local` já com o nono dígito
//   { outro }       número de fora do Brasil, ou que não reconheço
export function lerFone(texto) {
  const bruto = String(texto ?? '')
  let d = bruto.replace(/\D/g, '')
  const deFora = /\+\s*\d/.test(bruto) && !d.startsWith('55')
  if (!deFora) {
    d = d.replace(/^0+/, '')
    // 55 + (0) + DDD + número. Com 11 dígitos ou menos o 55 é o DDD de Santa
    // Maria, e não o código do Brasil.
    if (d.length >= 12 && d.length <= 14 && d.startsWith('55')) d = d.slice(2).replace(/^0+/, '')
    const temDDD = d.length === 10 || d.length === 11
    if (temDDD || d.length === 8 || d.length === 9) {
      const ddd = temDDD ? d.slice(0, 2) : ''
      const local = comNonoDigito(temDDD ? d.slice(2) : d)
      if (local && !ddd.includes('0')) return { ddd, local }
    }
  }
  return d.length >= 8 && d.length <= 15 ? { outro: d } : null
}

// Celular antigo (8 dígitos começando de 6 a 9) ganha o 9 da frente. Fixo
// (2 a 5) fica como está. Devolve '' quando não é telefone do Brasil.
function comNonoDigito(local) {
  if (local.length === 9) return local[0] === '9' ? local : ''
  if (/^[6-9]/.test(local)) return '9' + local
  return /^[2-5]/.test(local) ? local : ''
}

// 'certo': é o mesmo telefone. 'provavel': os 8 últimos batem, mas um dos dois
// está sem DDD, ou um parece fixo e o outro celular — a tela pede para conferir
// pelo nome. '': não é.
export function compararFones(a, b) {
  if (!a || !b) return ''
  if (a.outro || b.outro) return a.outro && a.outro === b.outro ? 'certo' : ''
  if (a.ddd && b.ddd && a.ddd !== b.ddd) return ''
  if (a.local === b.local) return a.ddd && b.ddd ? 'certo' : 'provavel'
  return a.local.slice(-8) === b.local.slice(-8) ? 'provavel' : ''
}

// "(92) 99321-9199": o jeito que o cadastro grava.
export function escreverFone(fone) {
  if (!fone) return ''
  if (fone.outro) return fone.outro
  const { ddd, local } = fone
  const corte = local.length - 4
  return `${ddd ? `(${ddd}) ` : ''}${local.slice(0, corte)}-${local.slice(corte)}`
}

const fonesDoCliente = (c) => [c?.telefone, c?.telefone2, c?.celular].filter(Boolean)

// Orçamento que já virou OS não entra: a OS dele já está na lista.
const ORDEM_ORC = { Pendente: 0, Aprovado: 1, Recusado: 2 }
const orcamentoVale = (o) => !o.osId && o.status !== 'Convertido'

const osAberta = (o) => ['abertas', 'prontas'].some(id => naSituacao(situacaoPorId(SITUACOES_OS, id), o.status))

// O que interessa para responder o cliente vem primeiro: carro que está na
// oficina, depois a visita mais nova.
function ordenarOS(lista) {
  return [...lista].sort((a, b) => (osAberta(b) - osAberta(a)) || (momentoEntrada(b) - momentoEntrada(a)))
}
function ordenarOrcamentos(lista) {
  return lista.filter(orcamentoVale)
    .sort((a, b) => ((ORDEM_ORC[a.status] ?? 9) - (ORDEM_ORC[b.status] ?? 9)) || (parseDataBR(b.data) - parseDataBR(a.data)))
}

// Procura o telefone no cadastro, nas OS e nos orçamentos.
//
// O cadastro manda. O telefone anotado numa OS ou num orçamento só decide
// quando o cadastro não tem o número: é o cliente que trocou de telefone, ou o
// orçamento feito para quem nunca foi cadastrado.
//
// Devolve { certeza: 'certo' | 'provavel' | '', pessoas: [...] }. Pode vir mais
// de uma pessoa (casal, empresa), e nesse caso mostra todas em vez de escolher.
export function procurarPorFone(fone, { clientes = [], veiculos = [], ordens = [], orcamentos = [] }) {
  const vazio = { certeza: '', pessoas: [] }
  if (!fone) return vazio
  const clientePorId = new Map(clientes.map(c => [String(c.id), c]))
  const donoDe = (reg) => (reg.clienteId != null && reg.clienteId !== '' ? clientePorId.get(String(reg.clienteId)) : undefined)

  for (const nivel of ['certo', 'provavel']) {
    const bate = (texto) => compararFones(fone, lerFone(texto)) === nivel
    const noCadastro = clientes.filter(c => fonesDoCliente(c).some(bate))
    const osComFone = ordens.filter(o => bate(o.clienteTelefone))
    const orcComFone = orcamentos.filter(o => orcamentoVale(o) && bate(o.telefone))

    const achados = new Map()
    for (const c of noCadastro) achados.set(String(c.id), { cliente: c, anotadoEm: '' })
    if (noCadastro.length === 0) {
      for (const reg of [...osComFone, ...orcComFone]) {
        const c = donoDe(reg)
        if (c && !achados.has(String(c.id))) {
          achados.set(String(c.id), { cliente: c, anotadoEm: reg.numero ? `no orçamento ${reg.numero}` : `na OS ${reg.id}` })
        }
      }
    }

    const pessoas = [...achados.values()].map(({ cliente, anotadoEm }) => {
      const id = String(cliente.id)
      const dele = (reg) => String(reg.clienteId ?? '') === id
      return {
        chave: id, cliente, nome: cliente.nome || 'Cliente sem nome', anotadoEm,
        veiculos: veiculos.filter(dele), ordens: ordens.filter(dele), orcamentos: orcamentos.filter(dele),
      }
    })

    // Registros com este telefone e sem cliente no cadastro.
    const osSoltas = osComFone.filter(o => !donoDe(o))
    const orcSoltos = orcComFone.filter(o => !donoDe(o))
    if (pessoas.length === 1) {
      // Uma pessoa só com este telefone: o que está solto é dela.
      pessoas[0].ordens.push(...osSoltas)
      pessoas[0].orcamentos.push(...orcSoltos)
    } else {
      const porNome = new Map()
      const juntar = (nome, lista, reg) => {
        const chave = 'sem-cadastro:' + normalizarBusca(nome)
        if (!porNome.has(chave)) {
          porNome.set(chave, { chave, cliente: null, nome: String(nome || '').trim() || 'Sem nome', anotadoEm: '', veiculos: [], ordens: [], orcamentos: [] })
        }
        porNome.get(chave)[lista].push(reg)
      }
      osSoltas.forEach(o => juntar(o.clienteNome, 'ordens', o))
      orcSoltos.forEach(o => juntar(o.nome, 'orcamentos', o))
      pessoas.push(...porNome.values())
    }

    if (pessoas.length > 0) {
      return {
        certeza: nivel,
        pessoas: pessoas.map(p => ({ ...p, ordens: ordenarOS(p.ordens), orcamentos: ordenarOrcamentos(p.orcamentos) })),
      }
    }
  }
  return vazio
}

// Em que campo do cadastro o número novo entra. Os dois ocupados: só trocando o
// Telefone 2, e a tela avisa qual número sai. O Telefone 1 nunca é trocado
// aqui — é por ele que o cliente confirma quem é para assinar.
export function campoParaGuardar(cliente) {
  if (!String(cliente?.telefone || '').trim()) return { campo: 'telefone', rotulo: 'Telefone 1', sai: '' }
  return { campo: 'telefone2', rotulo: 'Telefone 2', sai: String(cliente?.telefone2 || '').trim() }
}
