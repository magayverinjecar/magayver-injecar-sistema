// Os defeitos que o reparador marcou nos setores da inspeção técnica, para
// quem monta o orçamento — tela INTERNA da OS. O papel do cliente (print.js)
// não usa nada daqui: ele continua lendo recomendacoesDaAvaliacao direto.
//
// Antes, o que ele marcava em cada setor só chegava ao papel do cliente; na
// OS apareciam só as observações e as peças, e um defeito (ex.: catalisador)
// ficou fora do orçamento.
//
// Funções puras, testáveis em Node.

import { itensDaAvaliacao, recomendacoesDaAvaliacao, nomeDaArea } from './avaliacao'
import { normalizarBusca } from './busca'

const chaveDoNome = (s) => normalizarBusca(s).replace(/\s+/g, ' ')

// [{ chave, area, nomeArea, status, titulo, encontrado, urgencia, descricao, jaNoOrcamento }]
// na mesma ordem do papel (urgência, depois setor). `status`: 'problema'
// (Trocar), 'atencao' ou null (recomendação que ele escreveu solta).
// `descricao` é o texto que entra no orçamento.
// "Já no orçamento": lançado por aqui (o item guarda `origemAvaliacao`) ou já
// existe um serviço com o mesmo nome (sem acento e sem maiúscula).
export function defeitosParaOrcamento(os) {
  const itens = itensDaAvaliacao(os)
  const porId = new Map(itens.map(i => [i.id, i]))
  const servicosDaOS = (os?.itens || []).filter(i => i?.tipo === 'servico')
  const lancados = new Set(servicosDaOS.map(i => i.origemAvaliacao).filter(Boolean))
  const nomesNaOS = new Set(servicosDaOS.map(i => chaveDoNome(i.descricao)))

  return recomendacoesDaAvaliacao(os, itens).map(r => {
    const item = r.itemId ? porId.get(r.itemId) : null
    const descricao = String(r.texto || '').trim().toUpperCase()
    return {
      chave: r.chave,
      area: r.area || '',
      nomeArea: nomeDaArea(r.area),
      status: item?.status || null,
      // Com serviço escolhido ("Trocar velas"), é ele que aparece; sem, o nome
      // do item. O que ele viu vai embaixo.
      titulo: item ? (r.servico || item.label) : r.texto,
      encontrado: item ? String(item.nota || '').trim() : '',
      urgencia: r.urgencia,
      descricao,
      jaNoOrcamento: lancados.has(r.chave) || nomesNaOS.has(chaveDoNome(descricao)),
    }
  })
}

// O item de serviço que entra no orçamento. Se o nome bate com um serviço do
// catálogo, entra ligado a ele e com o preço de lá; senão, sem preço (a linha
// pede o valor). O dono do serviço é quem fez a inspeção, quando ele está no
// cadastro de funcionários — serviço sem dono não entra na produtividade.
export function servicoDoDefeito(defeito, { servicos = [], funcionarios = [], tecnicoId = null } = {}) {
  const doCatalogo = (servicos || []).find(s => s?.nome && chaveDoNome(s.nome) === chaveDoNome(defeito.descricao))
  const preco = String(doCatalogo?.preco ?? '').trim()
  const dono = tecnicoId != null ? (funcionarios || []).find(f => String(f.id) === String(tecnicoId)) : null
  return {
    tipo: 'servico',
    produtoId: null,
    servicoId: doCatalogo ? doCatalogo.id : null,
    descricao: defeito.descricao,
    quantidade: 1,
    valorUnitario: preco || '0',
    desconto: '0',
    mecanicoId: dono ? dono.id : null,
    origemAvaliacao: defeito.chave,
  }
}

// O que o "Lançar no orçamento" põe de uma vez: os que ainda não estão lá,
// menos os "pode esperar" — esses entram um por um, se o cliente quiser.
export function defeitosParaLancarDeUmaVez(defeitos) {
  return (defeitos || []).filter(d => !d.jaNoOrcamento && d.urgencia !== 'pode_esperar')
}
