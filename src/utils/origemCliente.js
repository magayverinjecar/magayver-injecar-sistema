// De onde vêm os clientes — e qual canal traz DINHEIRO.
//
// A pergunta que isto responde é de administrador, não de recepção: "onde eu
// coloco o dinheiro de anúncio no mês que vem?". Contar cliente por canal
// responde metade; a outra metade é quanto cada canal faturou. Os dois números
// quase nunca são iguais, e é a diferença entre eles que decide o orçamento:
// um canal pode trazer 40% dos clientes e 12% do faturamento (serviço pequeno,
// gente que pesquisa preço) enquanto outro traz 15% dos clientes e 35% do
// faturamento (indicação, que já chega decidida). Só a contagem faria fechar o
// canal errado.
//
// Funções puras — sem React, sem estado, testáveis em Node.

import { momentoEntrada } from './datas.js'
import { cent } from './numero.js'
import { dentroDoPeriodo } from './periodo.js'

// Os canais, na ordem em que aparecem na tela de entrada.
//
// A lista é curta de propósito. Quem preenche é a recepção com o cliente na
// frente: vinte opções viram "Outro" em toda entrada, e aí o relatório não diz
// nada. Também não há sobreposição — "Anúncio" foi deixado de fora porque
// anúncio dele roda no Google e no Instagram, e a pessoa não saberia qual
// marcar. Mexer aqui muda a tela e o relatório ao mesmo tempo, que é o ponto
// de a lista viver num arquivo só.
export const ORIGENS_CLIENTE = [
  'Google',
  'Instagram',
  'Facebook',
  'WhatsApp',
  'Indicação de amigo',
  'Indicação de oficina',
  'Passou em frente',
  'Cliente antigo',
  'Outro',
]

// O que aparece quando o cliente foi cadastrado sem a pergunta. Não é um canal:
// é a medida de quanto do relatório ainda é chute.
export const SEM_ORIGEM = 'Não informado'

export function origemDoCliente(cliente) {
  const v = String(cliente?.origem || '').trim()
  return v || SEM_ORIGEM
}

// ── Qual anúncio trouxe o cliente ───────────────────────────────────────────
//
// O canal diz "veio do Instagram"; o dono precisa saber QUAL VÍDEO trouxe, para
// decidir qual anúncio continua rodando. Por isso o anúncio é um segundo nível
// DENTRO do canal, e não mais uma opção em ORIGENS_CLIENTE: o mesmo vídeo roda
// no Facebook, no Instagram e chama no WhatsApp, e a recepção não saberia se
// marca o canal ou o vídeo (é o motivo de "Anúncio" ter ficado fora de lá).
//
// O que NÃO entra aqui é o gasto de cada anúncio. Ele está na Meta e muda todo
// dia; o custo por cliente é calculado na revisão das campanhas, juntando o
// gasto de lá com a contagem e o faturamento daqui.

// "Não sei qual" é resposta, não lacuna: o cliente disse que veio de anúncio e
// não lembra o vídeo. Fica num nome próprio porque o relatório a põe no fim da
// tabela, junto com quem ficou sem resposta.
export const ANUNCIO_NAO_SEI = 'Não sei qual'

// Os anúncios, na ordem em que aparecem na tela. O nome é o começo do vídeo
// (ou o tema dele), que é o que o cliente lembra e repete no balcão. Anúncio
// novo entra aqui; anúncio que saiu do ar pode sair da lista sem medo — quem já
// foi marcado com ele continua com o nome gravado na ficha e continua aparecendo
// no relatório.
export const ANUNCIOS = [
  'Óleo do câmbio (mito ou verdade)',
  'Arrefecimento Celta',
  'Correia dentada',
  'Revisão: Essa peça suja',
  'Tá vendo esse carro aqui?',
  'Aqui a gente resolve',
  'Se você está em busca de uma empresa',
  ANUNCIO_NAO_SEI,
]

// Os canais por onde anúncio chega. Só neles a pergunta aparece: perguntar
// "qual anúncio?" para quem passou em frente seria uma pergunta a mais sem
// resposta possível, e a recepção pararia de olhar o campo.
export const ORIGENS_COM_ANUNCIO = ['Facebook', 'Instagram', 'WhatsApp']

// Quem chegou por um desses canais e está sem anúncio marcado. Não é o mesmo
// que "Não sei qual": aqui pode ser alguém que só achou o perfil ou o número,
// sem anúncio nenhum, ou alguém a quem não perguntaram.
export const SEM_ANUNCIO = 'Sem anúncio marcado'

export function perguntaAnuncio(origem) {
  return ORIGENS_COM_ANUNCIO.includes(String(origem || '').trim())
}

// O anúncio que conta para o relatório, ou `null` quando o cliente não veio por
// um canal de anúncio. A origem manda: se ela foi corrigida de "Instagram" para
// "Google", o anúncio que ficou gravado na ficha deixa de valer, sem ninguém
// precisar lembrar de apagá-lo.
export function anuncioDoCliente(cliente) {
  if (!perguntaAnuncio(cliente?.origem)) return null
  const v = String(cliente?.anuncio || '').trim()
  return v || SEM_ANUNCIO
}

// As opções do seletor. Se a ficha tem um anúncio que já saiu da lista, ele
// entra no fim só para esta ficha: sem isso o seletor apareceria em branco e
// pareceria que ninguém respondeu.
export function opcoesAnuncio(atual) {
  const v = String(atual || '').trim()
  return v && !ANUNCIOS.includes(v) ? [...ANUNCIOS, v] : ANUNCIOS
}

// Quando cada cliente apareceu pela primeira vez.
//
// O cadastro do cliente não guarda data de criação, e mesmo que guardasse a data
// certa seria outra: o que interessa é quando o carro entrou, não quando alguém
// digitou o nome. Então a "captação" é a data da PRIMEIRA OS daquele cliente —
// inclusive OS que viraram orçamento recusado, porque o canal entregou o
// contato do mesmo jeito. Julgar canal só pelo que fechou esconde o canal que
// traz volume e é mal aproveitado no balcão.
//
// A data sai de `momentoEntrada`, e não de `dataEntrada` direto: a migração
// sobrescreveu o `dataEntrada` de toda OS antiga com a data em que a migração
// rodou, e só o id ('MIG-<timestamp>') preserva o momento verdadeiro. Lendo o
// campo cru, a carteira inteira seria contada como "captada" no mês da
// migração, e cada cliente sumiria do mês em que realmente chegou. É a mesma
// função que Veículos, Meus Serviços e as telas da oficina já usam para
// responder esta pergunta.
export function primeiraVisitaPorCliente(ordens) {
  const mapa = new Map()
  for (const o of ordens || []) {
    const id = String(o?.clienteId ?? '')
    if (!id || id === 'null' || id === 'undefined') continue
    // Zero = data ilegível. Essa OS não vira captação em período nenhum, nem em
    // "Tudo" — ao contrário de `dentroDoPeriodo`, que deixa passar lançamento
    // sem data. A diferença é de propósito: lá o valor já estava no total que o
    // dono vê; aqui, carimbar o cliente num mês inventado seria pior do que
    // deixá-lo de fora da comparação entre canais.
    const t = momentoEntrada(o)
    if (!t) continue
    const atual = mapa.get(id)
    if (atual == null || t < atual) mapa.set(id, t)
  }
  return mapa
}

// OS que já viraram receita. Mesma regra do ponto de equilíbrio e do DRE
// (`Concluída`/`Entregue`, data da conclusão) — se este painel usasse outro
// corte, o faturamento por canal não bateria com o faturamento da mesma tela
// logo acima, e o dono deixaria de acreditar nos dois.
function ehReceitaNoPeriodo(os, intervalo) {
  if (!['Concluída', 'Entregue'].includes(os?.status)) return false
  return dentroDoPeriodo(os.dataConclusao || os.data || os.dataEntrada || '', intervalo)
}

function linhaVazia(canal) {
  return { canal, novos: 0, ordens: 0, faturamento: 0, pctNovos: 0, pctFaturamento: 0 }
}

// Fecha a tabela "Por anúncio": valor médio, ordem e totais.
//
// "Não sei qual" e "Sem anúncio marcado" vão para o fim, nessa ordem, pelo mesmo
// motivo do "Não informado" na tabela por canal: no topo pareceriam o melhor
// anúncio da oficina. O primeiro ainda é gente que veio de anúncio; o segundo
// talvez nem isso.
//
// Cada linha leva junto a lista dos clientes dela (`clientes`), para a tela
// abrir "quem são" ao clicar no anúncio: quem fez mais serviço primeiro, e
// entre iguais o cliente novo antes do antigo, porque é o novo que o anúncio
// trouxe de fato.
function fecharAnuncios(porAnuncio) {
  const peso = (a) => (a === SEM_ANUNCIO ? 2 : a === ANUNCIO_NAO_SEI ? 1 : 0)
  const linhas = [...porAnuncio.values()]
    .map(({ porCliente, ...l }) => ({
      ...l,
      ticket: l.ordens > 0 ? cent(l.faturamento / l.ordens) : 0,
      clientes: [...porCliente.values()].sort((a, b) => {
        if (b.faturamento !== a.faturamento) return b.faturamento - a.faturamento
        if (a.novo !== b.novo) return a.novo ? -1 : 1
        return String(a.nome).localeCompare(String(b.nome), 'pt-BR')
      }),
    }))
    .sort((a, b) => {
      if (peso(a.anuncio) !== peso(b.anuncio)) return peso(a.anuncio) - peso(b.anuncio)
      if (b.faturamento !== a.faturamento) return b.faturamento - a.faturamento
      if (b.novos !== a.novos) return b.novos - a.novos
      return a.anuncio.localeCompare(b.anuncio, 'pt-BR')
    })
  let novosTotal = 0, ordensTotal = 0, faturamentoTotal = 0
  for (const l of linhas) {
    novosTotal += l.novos
    ordensTotal += l.ordens
    faturamentoTotal = cent(faturamentoTotal + l.faturamento)
  }
  return {
    linhas,
    novosTotal,
    ordensTotal,
    faturamentoTotal,
    semAnuncioNovos: porAnuncio.get(SEM_ANUNCIO)?.novos || 0,
  }
}

// A tabela do painel.
//
// `intervalo` vem do seletor de período da tela — é ele que dá o "mês a mês,
// ano a ano" sem este arquivo precisar saber o que é um mês.
export function tabularOrigem({ clientes, ordens, totalOrdem, intervalo }) {
  const porCanal = new Map()
  const linha = (canal) => {
    if (!porCanal.has(canal)) porCanal.set(canal, linhaVazia(canal))
    return porCanal.get(canal)
  }

  // A tabela "Por anúncio" é contada nos MESMOS laços da tabela por canal, e
  // não numa função à parte, de propósito: assim ela usa por construção o mesmo
  // período, a mesma data de captação e a mesma regra de faturamento. Duas
  // funções com a mesma regra copiada acabam discordando um dia, e o anúncio
  // passaria a mostrar um número que não fecha com o canal logo acima.
  // Só entra quem veio por canal de anúncio (`anuncioDoCliente` não nulo);
  // cliente que sumiu do cadastro e OS sem cliente ficam de fora, porque deles
  // não dá para dizer nem se vieram de anúncio.
  const porAnuncio = new Map()
  const linhaAnuncio = (anuncio) => {
    if (!porAnuncio.has(anuncio)) {
      porAnuncio.set(anuncio, { anuncio, novos: 0, ordens: 0, faturamento: 0, porCliente: new Map() })
    }
    return porAnuncio.get(anuncio)
  }
  // O cliente dentro da linha do anúncio: é o "cliente X veio do anúncio Y e
  // gastou tanto". `chegou` é a data da primeira entrada dele na oficina (zero
  // quando não tem OS), para a lista separar quem o anúncio trouxe agora de
  // quem já era cliente e voltou.
  const clienteDoAnuncio = (anuncio, clienteId) => {
    const pc = linhaAnuncio(anuncio).porCliente
    if (!pc.has(clienteId)) {
      pc.set(clienteId, {
        id: clienteId,
        nome: nomeDe.get(clienteId) || 'Sem nome',
        chegou: primeira.get(clienteId) || 0,
        novo: false,
        ordens: 0,
        faturamento: 0,
      })
    }
    return pc.get(clienteId)
  }

  const origemDe = new Map()
  const anuncioDe = new Map()
  const nomeDe = new Map()
  for (const c of clientes || []) {
    if (c?.id == null) continue
    origemDe.set(String(c.id), origemDoCliente(c))
    anuncioDe.set(String(c.id), anuncioDoCliente(c))
    nomeDe.set(String(c.id), String(c.nome || '').trim())
  }

  // ── Clientes captados no período ──────────────────────────────────────────
  const primeira = primeiraVisitaPorCliente(ordens)
  let novosTotal = 0
  for (const [clienteId, quando] of primeira) {
    if (!intervalo || (quando >= intervalo.de && quando <= intervalo.ate)) {
      // Cliente que existe nas OS mas sumiu do cadastro ainda foi captado por
      // algum canal — some do relatório se for ignorado, e o total deixa de
      // fechar com a realidade.
      linha(origemDe.get(clienteId) || SEM_ORIGEM).novos++
      novosTotal++
      const anuncio = anuncioDe.get(clienteId)
      if (anuncio) {
        linhaAnuncio(anuncio).novos++
        clienteDoAnuncio(anuncio, clienteId).novo = true
      }
    }
  }

  // Cadastro sem OS nenhuma não tem data de captação. Só entra quando não há
  // recorte de período ("Tudo"), pela mesma razão que `dentroDoPeriodo` deixa
  // passar lançamento sem data: não dá para fingir que é de julho.
  const semRecorte = intervalo && !Number.isFinite(intervalo.de) && !Number.isFinite(intervalo.ate)
  if (!intervalo || semRecorte) {
    for (const c of clientes || []) {
      if (c?.id == null) continue
      if (primeira.has(String(c.id))) continue
      linha(origemDoCliente(c)).novos++
      novosTotal++
      const anuncio = anuncioDoCliente(c)
      if (anuncio) {
        linhaAnuncio(anuncio).novos++
        clienteDoAnuncio(anuncio, String(c.id)).novo = true
      }
    }
  }

  // ── Faturamento do período, atribuído ao canal do cliente ─────────────────
  let faturamentoTotal = 0
  let ordensTotal = 0
  // Duas coisas diferentes, contadas separado: OS que nunca teve cliente (o
  // `novaOrdem` aceita clienteId nulo) e OS de cliente que saiu do cadastro.
  // Somadas numa contagem só, a frase da tela mentiria em metade dos casos e
  // mandaria o dono caçar um cliente apagado que nunca existiu.
  let ordensSemCliente = 0
  let ordensClienteSumido = 0
  for (const os of ordens || []) {
    if (!ehReceitaNoPeriodo(os, intervalo)) continue
    const id = String(os.clienteId ?? '')
    const temId = !!id && id !== 'null' && id !== 'undefined'
    const canal = temId ? origemDe.get(id) : undefined
    if (!temId) ordensSemCliente++
    else if (!canal) ordensClienteSumido++
    const valor = cent(Number(totalOrdem ? totalOrdem(os) : 0) || 0)
    const l = linha(canal || SEM_ORIGEM)
    l.ordens++
    l.faturamento = cent(l.faturamento + valor)
    faturamentoTotal = cent(faturamentoTotal + valor)
    ordensTotal++
    const anuncio = temId ? anuncioDe.get(id) : null
    if (anuncio) {
      const la = linhaAnuncio(anuncio)
      la.ordens++
      la.faturamento = cent(la.faturamento + valor)
      const ca = clienteDoAnuncio(anuncio, id)
      ca.ordens++
      ca.faturamento = cent(ca.faturamento + valor)
    }
  }

  // ── Percentuais ───────────────────────────────────────────────────────────
  const linhas = [...porCanal.values()].map(l => ({
    ...l,
    pctNovos: novosTotal > 0 ? cent((l.novos / novosTotal) * 100) : 0,
    pctFaturamento: faturamentoTotal > 0 ? cent((l.faturamento / faturamentoTotal) * 100) : 0,
    // Quanto vale, em média, um cliente vindo deste canal. É este número que
    // se compara com o custo do anúncio.
    ticket: l.ordens > 0 ? cent(l.faturamento / l.ordens) : 0,
  }))

  // Maior faturamento primeiro — é a coluna que decide orçamento. "Não
  // informado" vai sempre para o fim: não é um canal, é uma lacuna, e no topo
  // da tabela pareceria a melhor fonte de clientes da oficina.
  linhas.sort((a, b) => {
    if (a.canal === SEM_ORIGEM) return 1
    if (b.canal === SEM_ORIGEM) return -1
    if (b.faturamento !== a.faturamento) return b.faturamento - a.faturamento
    return b.novos - a.novos
  })

  const semOrigem = porCanal.get(SEM_ORIGEM) || linhaVazia(SEM_ORIGEM)
  return {
    linhas,
    novosTotal,
    faturamentoTotal,
    ordensTotal,
    ordensSemCliente,
    ordensClienteSumido,
    // Quanto do período já tem a pergunta respondida. Enquanto for baixo, os
    // percentuais são opinião — e a tela precisa dizer isso.
    cobertura: novosTotal > 0 ? cent(((novosTotal - semOrigem.novos) / novosTotal) * 100) : 0,
    semOrigemNovos: semOrigem.novos,
    anuncios: fecharAnuncios(porAnuncio),
  }
}

// Quantos cadastros do sistema inteiro já têm a pergunta respondida — o número
// que mede se vale a pena olhar o relatório ainda.
export function coberturaGeral(clientes) {
  const total = (clientes || []).length
  let comOrigem = 0
  for (const c of clientes || []) if (String(c?.origem || '').trim()) comOrigem++
  return { total, comOrigem, pct: total > 0 ? cent((comOrigem / total) * 100) : 0 }
}
