import { useState, useMemo, useRef, useEffect } from 'react'
import { Brain, Send, Bot, User, Sparkles } from 'lucide-react'
import { useApp } from '../context/AppContext'
import gerarId from '../utils/id'
import { dadosDoAssistente } from '../utils/assistente'

function fmt(v) {
  return 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function nomeMes(num) {
  return ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][num]
}

const sugestoes = [
  { categoria: '💰 Financeiro', perguntas: [
    'Qual foi o faturamento este mês?',
    'Como está minha margem de lucro?',
    'Qual o ticket médio das OS?',
    'Qual foi o mês mais lucrativo?',
  ]},
  { categoria: '🔧 Operacional', perguntas: [
    'Quantas OS estão em aberto?',
    'Qual mecânico é mais produtivo?',
    'Qual serviço é mais realizado?',
    'Qual a taxa de conversão dos orçamentos?',
  ]},
  { categoria: '👥 Clientes', perguntas: [
    'Quais são meus clientes mais valiosos?',
    'Quais clientes estão inativos há mais de 90 dias?',
    'Quantos clientes novos tive este mês?',
    'Qual veículo aparece mais na oficina?',
  ]},
  { categoria: '📦 Estoque', perguntas: [
    'Quais itens estão em falta ou críticos?',
    'Qual o valor total do meu estoque?',
  ]},
  { categoria: '📅 Agenda', perguntas: [
    'Quantos agendamentos tenho hoje?',
  ]},
]

// Lista comprida vira parede de texto no balão — mostra o começo e diz quantos faltam.
function listar(itens, linha, limite = 10) {
  let t = itens.slice(0, limite).map(i => linha(i) + '\n').join('')
  if (itens.length > limite) t += `... e mais ${itens.length - limite}.\n`
  return t
}

const medalha = (i) => ['🥇', '🥈', '🥉'][i] || `${i + 1}º`

function DigitandoDots() {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
    </span>
  )
}

function TextoAnimado({ texto }) {
  const [visivel, setVisivel] = useState('')
  useEffect(() => {
    let i = 0
    setVisivel('')
    const timer = setInterval(() => {
      i++
      setVisivel(texto.slice(0, i))
      if (i >= texto.length) clearInterval(timer)
    }, 12)
    return () => clearInterval(timer)
  }, [texto])
  return <span style={{ whiteSpace: 'pre-line' }}>{visivel}</span>
}

export default function AssistenteFinanceiro() {
  const { clientes, veiculos, ordens, estoque, financeiro, funcionarios, orcamentos, agenda, totalOrdem } = useApp()
  const [mensagens, setMensagens] = useState([
    { id: 0, tipo: 'bot', texto: 'Olá! Sou o Assistente Financeiro da sua oficina.\n\nAnaliso os dados do sistema em tempo real e respondo perguntas sobre finanças, clientes, estoque e operacional.\n\nEscolha uma categoria abaixo e clique em uma pergunta para começar.', animado: false },
  ])
  const [pensando, setPensando] = useState(false)
  const [categoriaSelecionada, setCategoriaSelecionada] = useState(0)
  const fimRef = useRef(null)

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens, pensando])

  // As contas moram em utils/assistente.js: esta tela só escreve a resposta.
  const dados = useMemo(
    () => dadosDoAssistente({ clientes, veiculos, ordens, estoque, financeiro, funcionarios, orcamentos, agenda, totalOrdem }),
    // `totalOrdem` é recriada a cada render e só depende da própria OS.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clientes, veiculos, ordens, estoque, financeiro, funcionarios, orcamentos, agenda],
  )

  function gerarTexto(pergunta) {
    const d = dados
    const hoje = new Date()

    if (pergunta.includes('faturamento este mês')) {
      let texto = `📊 Faturamento de ${nomeMes(hoje.getMonth())} de ${hoje.getFullYear()}:\n\n`
      texto += `• Entrou no mês: ${fmt(d.doMes.receitas)}\n`
      texto += `• OS concluídas no mês: ${d.osMes.length}\n`
      if (d.variacaoReceita !== null) {
        const sinal = d.variacaoReceita >= 0 ? '▲' : '▼'
        texto += `• Contra o mesmo período do mês passado: ${sinal} ${Math.abs(d.variacaoReceita).toFixed(1).replace('.', ',')}%\n`
        texto += `• Até este dia, no mês passado: ${fmt(d.doMesPassado.receitas)}\n`
      } else {
        texto += `• Sem dados do mês anterior para comparar.\n`
      }
      return texto
    }

    if (pergunta.includes('margem de lucro')) {
      if (d.doMes.receitas <= 0) return `Ainda não entrou nenhum dinheiro neste mês, então não há margem para calcular.\n\n• Despesas até agora: ${fmt(d.doMes.despesas)}`
      const status = d.margemLucro >= 30 ? '✅ Saudável' : d.margemLucro >= 10 ? '⚠️ Moderada' : '🚨 Baixa'
      let texto = `💰 Margem de lucro deste mês:\n\n`
      texto += `• Receita total: ${fmt(d.doMes.receitas)}\n`
      texto += `• Despesas: ${fmt(d.doMes.despesas)}\n`
      texto += `• Lucro líquido: ${fmt(d.doMes.lucro)}\n`
      texto += `• Margem: ${d.margemLucro.toFixed(1).replace('.', ',')}% — ${status}\n\n`
      if (d.margemLucro >= 30) texto += `O negócio está em boa situação financeira.`
      else if (d.margemLucro >= 10) texto += `Recomendo revisar as despesas para melhorar a margem.`
      else texto += `Atenção: as despesas estão consumindo a maior parte da receita.`
      return texto
    }

    if (pergunta.includes('ticket médio')) {
      let texto = `🔧 Ticket médio por OS:\n\n`
      texto += `• Valor médio: ${fmt(d.ticketMedio)}\n`
      texto += `• Baseado em: ${d.osComValor} OS concluída(s) ou entregue(s)\n\n`
      if (d.ticketMedio >= 200) texto += `✅ Ticket em bom nível.`
      else if (d.ticketMedio > 0) texto += `💡 Considere oferecer serviços adicionais para aumentar o valor por atendimento.`
      else texto += `Nenhuma OS concluída registrada ainda.`
      return texto
    }

    if (pergunta.includes('mês mais lucrativo')) {
      if (!d.melhorMes) return `Sem dados financeiros suficientes para calcular.`
      let texto = `⭐ Mês mais lucrativo:\n\n`
      texto += `• Mês: ${nomeMes(d.melhorMes.mes)} de ${d.melhorMes.ano}\n`
      texto += `• Lucro neste mês: ${fmt(d.melhorMes.lucro)}\n\n`
      texto += `Este foi o período com maior resultado líquido registrado no sistema.`
      return texto
    }

    if (pergunta.includes('OS estão em aberto')) {
      let texto = `📋 Situação das ordens de serviço:\n\n`
      texto += `• OS abertas no momento: ${d.osAbertas.length}\n`
      texto += `• Abertas há mais de 3 dias: ${d.osAtrasadas.length}\n`
      texto += `• Prontas, esperando o cliente: ${d.osProntas.length}\n`
      texto += `• Concluídas ou entregues no histórico: ${d.osConcluidas.length}\n`
      if (d.osAbertas.length > 0) texto += `\nOS abertas:\n` + listar(d.osAbertas, o => `  — ${o.id} · ${o.status}`, 5)
      return texto
    }

    if (pergunta.includes('mecânico é mais produtivo')) {
      if (d.mecanicos.length === 0) return `Nenhum serviço concluído tem reparador marcado ainda.\n\nEscolha quem fez cada serviço na OS para ver o ranking.`
      let texto = `👨‍🔧 OS concluídas por mecânico (todo o histórico):\n\n`
      d.mecanicos.forEach((m, i) => { texto += `${medalha(i)} ${m.nome}: ${m.quantidade} OS\n` })
      return texto
    }

    if (pergunta.includes('serviço é mais realizado')) {
      if (!d.servicoTop) return `Nenhum serviço concluído registrado ainda.`
      let texto = `🔩 Serviço mais realizado na oficina:\n\n`
      texto += `• Serviço: ${d.servicoTop.nome}\n`
      texto += `• Realizado: ${d.servicoTop.quantidade.toLocaleString('pt-BR')} vez(es)\n`
      texto += `• Faturou: ${fmt(d.servicoTop.faturamento)}\n\n`
      texto += `💡 Mantenha em estoque os itens utilizados neste serviço para agilizar os atendimentos.`
      return texto
    }

    if (pergunta.includes('taxa de conversão')) {
      if (d.taxaConversao === null) return `Nenhum orçamento registrado no sistema ainda.`
      let texto = `📄 Taxa de conversão de orçamentos:\n\n`
      texto += `• Total de orçamentos: ${d.orcTotal}\n`
      texto += `• Aprovados (inclui os que viraram OS): ${d.orcAprovados}\n`
      texto += `• Taxa de conversão: ${d.taxaConversao.toFixed(0)}%\n\n`
      if (d.taxaConversao >= 50) texto += `✅ Boa taxa — metade ou mais dos orçamentos viram serviço.`
      else texto += `💡 Taxa abaixo de 50%. Tente responder mais rápido ou revisar os preços.`
      return texto
    }

    if (pergunta.includes('clientes mais valiosos')) {
      if (d.topClientes.length === 0) return `Sem OS concluídas com clientes vinculados ainda.`
      let texto = `👑 Top clientes por valor gasto:\n\n`
      d.topClientes.forEach((c, i) => { texto += `${medalha(i)} ${c.nome}: ${fmt(c.faturamento)}\n` })
      return texto
    }

    if (pergunta.includes('inativos')) {
      const nuncaVieram = d.semVisita > 0 ? `\n${d.semVisita} cadastrado(s) sem nenhuma OS ficaram fora desta conta.\n` : ''
      if (d.inativos.length === 0) return `✅ Ótimo! Nenhum cliente está há mais de 90 dias sem voltar.\n${nuncaVieram}`
      let texto = `⏰ Clientes sem retorno há mais de 90 dias:\n\n`
      texto += `• Total: ${d.inativos.length} cliente(s)\n\n`
      texto += listar(d.inativos, c => `• ${c.nome} — ${c.telefone || 'sem telefone'}`, 8)
      texto += nuncaVieram
      texto += `\n💡 Uma mensagem simples pode trazer esses clientes de volta.`
      return texto
    }

    if (pergunta.includes('clientes novos')) {
      let texto = `🆕 Clientes novos em ${nomeMes(hoje.getMonth())}:\n\n`
      texto += `• Total: ${d.clientesNovosMes.length} cliente(s) que vieram pela primeira vez\n`
      if (d.clientesNovosMes.length > 0) texto += `\nNomes:\n` + listar(d.clientesNovosMes, c => `• ${c.nome}`, 15)
      return texto
    }

    if (pergunta.includes('veículo aparece mais')) {
      if (!d.modeloTop) return `Sem veículos cadastrados no sistema ainda.`
      let texto = `🚗 Veículo mais frequente na oficina:\n\n`
      texto += `• Modelo: ${d.modeloTop[0]}\n`
      texto += `• Quantidade cadastrada: ${d.modeloTop[1]} veículo(s)\n\n`
      texto += `💡 Considere manter peças comuns deste modelo sempre em estoque.`
      return texto
    }

    if (pergunta.includes('falta ou críticos')) {
      if (d.itensSemEstoque.length + d.itensAbaixo.length === 0) return `✅ Estoque em ordem! Nenhum item está no mínimo ou abaixo dele.`
      let texto = `📦 Itens com estoque crítico:\n\n`
      if (d.itensSemEstoque.length > 0) {
        texto += `🔴 ZERADOS OU NEGATIVOS (${d.itensSemEstoque.length}):\n`
        texto += listar(d.itensSemEstoque, i => `• ${i.nome}${Number(i.estoque) < 0 ? ` (saldo ${i.estoque} — acerte por ajuste)` : ''}`)
        texto += `\n`
      }
      if (d.itensAbaixo.length > 0) {
        texto += `🟡 NO MÍNIMO OU ABAIXO (${d.itensAbaixo.length}):\n`
        texto += listar(d.itensAbaixo, i => `• ${i.nome}: ${i.estoque} un (mín: ${i.minimo})`)
      }
      return texto
    }

    if (pergunta.includes('valor total do meu estoque')) {
      let texto = `📦 Valor total do estoque:\n\n`
      texto += `• Pelo preço de custo: ${fmt(d.estoqueCusto)}\n`
      texto += `• Pelo preço de venda: ${fmt(d.estoqueVenda)}\n`
      texto += `• Peças cadastradas: ${d.itensAtivos}\n`
      texto += `• No mínimo ou abaixo: ${d.itensAbaixo.length}\n`
      texto += `• Zeradas ou negativas: ${d.itensSemEstoque.length}`
      return texto
    }

    if (pergunta.includes('agendamentos tenho hoje')) {
      let texto = `📅 Agendamentos para hoje (${hoje.toLocaleDateString('pt-BR')}):\n\n`
      texto += `• Total: ${d.agendaHoje.length} agendamento(s)\n`
      if (d.agendaHoje.length > 0) {
        texto += `\nDetalhes:\n`
        texto += listar(d.agendaHoje, ag => {
          const nome = clientes.find(cl => cl.id === ag.clienteId)?.nome || ag.nomeCliente || 'Cliente'
          return `• ${ag.hora} — ${nome} · ${ag.servico || ag.tipo || ''}`
        }, 20)
      }
      return texto
    }

    return `Não encontrei dados para essa pergunta.`
  }

  function enviarPergunta(pergunta) {
    const idUser = gerarId()
    setMensagens(prev => [...prev, { id: idUser, tipo: 'user', texto: pergunta, animado: false }])
    setPensando(true)

    const delay = 1200 + Math.random() * 1000
    setTimeout(() => {
      const resposta = gerarTexto(pergunta)
      setPensando(false)
      setMensagens(prev => [...prev, { id: gerarId(), tipo: 'bot', texto: resposta, animado: true }])
    }, delay)
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] max-w-2xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 pb-4 flex-shrink-0">
        <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center shadow-sm">
          <Brain size={20} className="text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800">Assistente Financeiro</h2>
          <p className="text-xs text-slate-400 flex items-center gap-1"><Sparkles size={10} /> Análise inteligente • dados em tempo real</p>
        </div>
      </div>

      {/* Área de chat */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1">
        {mensagens.map(msg => (
          <div key={msg.id} className={`flex gap-3 ${msg.tipo === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${msg.tipo === 'bot' ? 'bg-primary-500' : 'bg-slate-200'}`}>
              {msg.tipo === 'bot' ? <Bot size={14} className="text-white" /> : <User size={14} className="text-slate-500" />}
            </div>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm text-sm leading-relaxed ${msg.tipo === 'bot' ? 'bg-white border border-slate-100 rounded-tl-sm text-slate-700' : 'bg-primary-500 text-white rounded-tr-sm'}`}>
              {msg.tipo === 'bot' && msg.animado
                ? <TextoAnimado texto={msg.texto} />
                : <span style={{ whiteSpace: 'pre-line' }}>{msg.texto}</span>
              }
            </div>
          </div>
        ))}

        {/* Indicador "pensando" */}
        {pensando && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-500 flex items-center justify-center flex-shrink-0 mt-1">
              <Bot size={14} className="text-white" />
            </div>
            <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-2">
              <span className="text-xs text-slate-400">Analisando dados</span>
              <DigitandoDots />
            </div>
          </div>
        )}

        <div ref={fimRef} />
      </div>

      {/* Sugestões */}
      <div className="flex-shrink-0 bg-white border border-slate-100 rounded-2xl shadow-sm p-3 space-y-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {sugestoes.map((s, i) => (
            <button
              key={i}
              onClick={() => setCategoriaSelecionada(i)}
              className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${categoriaSelecionada === i ? 'bg-primary-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {s.categoria}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-1">
          {sugestoes[categoriaSelecionada].perguntas.map((p, i) => (
            <button
              key={i}
              disabled={pensando}
              onClick={() => enviarPergunta(p)}
              className="text-left text-sm text-slate-700 bg-slate-50 hover:bg-primary-50 hover:text-primary-700 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-2 rounded-xl transition-colors flex items-center gap-2 group"
            >
              <Send size={12} className="text-slate-300 group-hover:text-primary-400 flex-shrink-0" />
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
