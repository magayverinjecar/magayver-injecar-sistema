import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Car, Check, ChevronRight, FileText, PhoneCall, Plus, Search, UserPlus, Wrench, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { statusColor } from '../pages/OrdensServico'
import { casaBusca } from '../utils/busca'
import { momentoEntrada, nomeVeiculo, parseDataBR } from '../utils/datas'
import { parseValorBR } from '../utils/numero'
import { campoParaGuardar, escreverFone, lerFone, procurarPorFone } from '../utils/quemEhNumero'
import Modal from './ui/Modal'

// Botão do topo: a pessoa cola o telefone que chamou no WhatsApp e vê quem é,
// os carros, as OS e os orçamentos, sem sair da tela em que está.
//
// Só aparece para quem tem a permissão de Clientes, porque mostra nome e
// telefone, o mesmo que a lista de clientes mostra. Os valores seguem a
// permissão "Ver preços", e cada "Abrir" só existe para quem pode abrir.
export default function QuemEhNumero() {
  const { temPermissao } = useAuth()
  const [aberto, setAberto] = useState(false)
  if (!temPermissao('clientes')) return null
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} aria-label="Quem é este número?" title="Quem é este número?"
        className="flex items-center gap-1.5 rounded-lg border border-primary-500 text-primary-600 hover:bg-primary-50 p-2 md:px-3 md:py-1.5 text-sm font-semibold transition-colors whitespace-nowrap">
        <PhoneCall size={16} />
        <span className="hidden md:inline">Quem é este número?</span>
      </button>
      {aberto && <Janela onClose={() => setAberto(false)} />}
    </>
  )
}

const STATUS_ORC = {
  Pendente: ['Sem resposta', 'bg-yellow-100 text-yellow-700'],
  Aprovado: ['Aprovado', 'bg-lime-100 text-lime-700'],
  Recusado: ['Recusado', 'bg-red-100 text-red-700'],
}

// "18/12", e com o ano quando não é deste ano.
function dia(ms) {
  if (!ms) return ''
  const d = new Date(ms)
  const opcoes = { day: '2-digit', month: '2-digit' }
  if (d.getFullYear() !== new Date().getFullYear()) opcoes.year = 'numeric'
  return d.toLocaleDateString('pt-BR', opcoes)
}

const reais = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Janela({ onClose }) {
  const navigate = useNavigate()
  const { temPermissao } = useAuth()
  const { clientes, setClientes, veiculos, ordens, orcamentos, carregando } = useApp()
  const [texto, setTexto] = useState('')
  const [juntando, setJuntando] = useState(false)
  const [guardado, setGuardado] = useState('')

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onClose])

  const fone = useMemo(() => lerFone(texto), [texto])
  const { certeza, pessoas } = useMemo(
    () => procurarPorFone(fone, { clientes, veiculos, ordens, orcamentos }),
    [fone, clientes, veiculos, ordens, orcamentos])

  function mudarTexto(v) { setTexto(v); setJuntando(false); setGuardado('') }
  function ir(destino, state) { onClose(); navigate(destino, state ? { state } : undefined) }

  function guardarNumero(cliente) {
    const { campo, rotulo } = campoParaGuardar(cliente)
    const numero = escreverFone(fone)
    setClientes(prev => prev.map(c => c.id === cliente.id ? { ...c, [campo]: numero } : c))
    setJuntando(false)
    setGuardado(`${numero} guardado como ${rotulo} de ${cliente.nome}.`)
  }

  // Ninguém do cadastro tem este número: é aí que cabe cadastrar ou juntar.
  const semCadastro = fone && !carregando && !pessoas.some(p => p.cliente)

  return (
    <Modal title="Quem é este número?" onClose={onClose}>
      <div className="space-y-3">
        <div className="relative">
          <input autoFocus type="text" inputMode="tel" autoComplete="off" aria-label="Telefone"
            value={texto} onChange={e => mudarTexto(e.target.value)} placeholder="Cole o telefone aqui"
            className="w-full border-2 border-primary-500 rounded-xl pl-3.5 pr-10 py-2.5 text-base font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-primary-300" />
          {texto && (
            <button type="button" onClick={() => mudarTexto('')} aria-label="Limpar"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
              <X size={16} />
            </button>
          )}
        </div>

        {guardado && (
          <p role="status" className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-3 py-2">
            <Check size={15} className="flex-shrink-0" />{guardado}
          </p>
        )}

        {/* Enquanto os dados não chegaram, "não achei" seria mentira. */}
        {carregando ? (
          <p className="text-sm text-slate-500">Carregando os dados da oficina…</p>
        ) : !fone ? (
          <p className="text-sm text-slate-500">
            {texto.trim() ? 'Falta número: cole o telefone inteiro, com o DDD.' : 'Copie o telefone no WhatsApp e cole aqui. Pode vir com +55, traço ou espaço.'}
          </p>
        ) : (
          <>
            {certeza === 'provavel' && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                Pode ser {pessoas.length === 1 ? 'esta pessoa' : 'uma destas pessoas'}: o final do telefone é igual, mas não o número inteiro. Confira pelo nome.
              </p>
            )}
            {pessoas.length > 1 && (
              <p className="text-sm text-slate-500">{pessoas.length} pessoas com este telefone:</p>
            )}
            {pessoas.map(p => <Pessoa key={p.chave} pessoa={p} ir={ir} />)}
            {pessoas.length === 0 && (
              <p className="text-sm font-semibold text-slate-700">Não achei ninguém com este número.</p>
            )}
            {semCadastro && !juntando && (
              <div className="flex flex-col sm:flex-row gap-2">
                {temPermissao('checklist-novo') && (
                  <button type="button" onClick={() => ir('/nova-entrada', { telefone: escreverFone(fone) })}
                    className="flex-1 flex items-center justify-center gap-2 bg-primary-500 hover:bg-primary-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors">
                    <Plus size={16} />Nova Entrada
                  </button>
                )}
                <button type="button" onClick={() => setJuntando(true)}
                  className="flex-1 flex items-center justify-center gap-2 border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors">
                  <UserPlus size={16} />Juntar a um cliente
                </button>
              </div>
            )}
            {semCadastro && juntando && (
              <JuntarACliente numero={escreverFone(fone)} onGuardar={guardarNumero} onVoltar={() => setJuntando(false)} />
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

function Pessoa({ pessoa, ir }) {
  const { temPermissao, podeVerPrecos } = useAuth()
  const { getVeiculo } = useApp()
  const { cliente, nome, anotadoEm } = pessoa
  const podeOS = temPermissao('ordens-servico')
  const podeOrc = temPermissao('orcamentos')

  // Cores fixas no cartão do nome: o fundo claro continua claro no modo escuro,
  // e o cinza do resto da tela vira branco lá — o nome sumia.
  return (
    <section className="space-y-2">
      <div className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${cliente ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
        <div className="min-w-0">
          <p className={`text-base font-semibold break-words ${cliente ? 'text-green-900' : 'text-amber-900'}`}>{nome}</p>
          <p className={`text-xs ${cliente ? 'text-green-700' : 'text-amber-700'}`}>
            {!cliente ? 'Ainda sem cadastro' : anotadoEm ? `Cliente da oficina · achei este telefone ${anotadoEm}` : 'Cliente da oficina'}
          </p>
        </div>
        {cliente && <Abrir rotulo="Abrir ficha" onClick={() => ir('/clientes', { clienteId: cliente.id })} />}
      </div>

      {pessoa.veiculos.length > 0 && (
        <Lista itens={pessoa.veiculos} outros="carros" linha={v => (
          <Linha key={v.id} icone={Car} titulo={nomeVeiculo(v)} detalhe={v.placa ? `Placa ${v.placa}` : ''} />
        )} />
      )}

      {pessoa.ordens.length > 0 && (
        <Lista itens={pessoa.ordens} outros="OS" linha={o => (
          <Linha key={o.id} icone={Wrench}
            titulo={`OS ${o.id}${o.descricaoProblema || o.servico ? ` · ${o.descricaoProblema || o.servico}` : ''}`}
            detalhe={[momentoEntrada(o) ? `Entrou em ${dia(momentoEntrada(o))}` : '', pessoa.veiculos.length === 1 ? '' : carroDaOS(o, getVeiculo)].filter(Boolean).join(' · ')}
            selo={o.status} cor={statusColor[o.status]}
            onAbrir={podeOS ? () => ir(`/ordens-servico/${encodeURIComponent(o.id)}`) : undefined} />
        )} />
      )}

      {podeOrc && pessoa.orcamentos.length > 0 && (
        <Lista itens={pessoa.orcamentos} outros="orçamentos" linha={o => {
          const [selo, cor] = STATUS_ORC[o.status] || [o.status, '']
          return (
            <Linha key={o.id} icone={FileText}
              titulo={`Orçamento ${o.numero}${podeVerPrecos ? ` · ${reais(parseValorBR(o.total))}` : ''}`}
              detalhe={[parseDataBR(o.data) ? `Feito em ${dia(parseDataBR(o.data))}` : '', itensDoOrcamento(o), o.veiculo].filter(Boolean).join(' · ')}
              selo={selo} cor={cor}
              onAbrir={() => ir('/orcamentos', { abrirOrcamento: o.id })} />
          )
        }} />
      )}

      {pessoa.ordens.length === 0 && (!podeOrc || pessoa.orcamentos.length === 0) && (
        <p className="text-sm text-slate-500 px-1">{podeOrc ? 'Nenhuma OS e nenhum orçamento.' : 'Nenhuma OS.'}</p>
      )}
    </section>
  )
}

// Qual carro foi: só interessa quando o cliente não tem um carro só.
function carroDaOS(o, getVeiculo) {
  const nome = nomeVeiculo(getVeiculo(o.veiculoId), o)
  return nome === '—' ? '' : nome
}

// "Troca de amortecedor + 2 itens"
function itensDoOrcamento(o) {
  const itens = o.itens || []
  if (!itens[0]?.descricao) return ''
  const mais = itens.length - 1
  return itens[0].descricao + (mais > 0 ? ` + ${mais} ${mais === 1 ? 'item' : 'itens'}` : '')
}

// Os três primeiros à vista e o resto atrás de um toque: cliente antigo tem
// dezenas de OS, e o que responde a mensagem está no começo da lista.
const A_VISTA = 3
function Lista({ itens, linha, outros }) {
  const [tudo, setTudo] = useState(false)
  const escondidos = itens.length - A_VISTA
  return (
    <div className="space-y-2">
      {(tudo ? itens : itens.slice(0, A_VISTA)).map(linha)}
      {escondidos > 0 && !tudo && (
        <button type="button" onClick={() => setTudo(true)} className="text-xs font-semibold text-primary-600 hover:underline px-1 py-1">
          Ver mais {escondidos} {outros}
        </button>
      )}
    </div>
  )
}

function Linha({ icone: Icone, titulo, detalhe, selo, cor, onAbrir }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
      <Icone size={18} className="text-slate-400 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800 line-clamp-2 break-words">{titulo}</p>
        {detalhe && <p className="text-xs text-slate-500 line-clamp-2 break-words">{detalhe}</p>}
      </div>
      {(selo || onAbrir) && (
        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-2 flex-shrink-0">
          {selo && <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${cor || 'bg-slate-100 text-slate-600'}`}>{selo}</span>}
          {onAbrir && <Abrir rotulo="Abrir" onClick={onAbrir} sobre={titulo} />}
        </div>
      )}
    </div>
  )
}

function Abrir({ rotulo, onClick, sobre }) {
  return (
    <button type="button" onClick={onClick} aria-label={sobre ? `${rotulo} ${sobre}` : rotulo}
      className="flex items-center gap-0.5 text-sm font-semibold text-primary-600 hover:underline whitespace-nowrap flex-shrink-0 py-1">
      {rotulo}<ChevronRight size={15} />
    </button>
  )
}

// O cliente já existe, mas com outro telefone. Grava no cadastro, então sempre
// mostra antes em qual campo o número vai entrar e se algum número sai.
function JuntarACliente({ numero, onGuardar, onVoltar }) {
  const { clientes, veiculosPorCliente } = useApp()
  const [busca, setBusca] = useState('')
  const [escolhidoId, setEscolhidoId] = useState(null)
  const escolhido = escolhidoId == null ? null : clientes.find(c => c.id === escolhidoId)

  if (escolhido) {
    const { rotulo, sai } = campoParaGuardar(escolhido)
    return (
      <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
        <p className="text-sm text-slate-700">
          Guardar <strong>{numero}</strong> como <strong>{rotulo}</strong> de <strong>{escolhido.nome}</strong>?
        </p>
        {sai && (
          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Este cliente já tem dois telefones. O Telefone 2 de hoje, {sai}, vai sair do cadastro.
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => setEscolhidoId(null)} className="flex-1 border border-slate-200 text-slate-700 hover:bg-slate-50 py-2 rounded-lg text-sm font-medium transition-colors">Voltar</button>
          <button type="button" onClick={() => onGuardar(escolhido)} className="flex-1 bg-primary-500 hover:bg-primary-600 text-white py-2 rounded-lg text-sm font-semibold transition-colors">
            {sai ? 'Trocar e guardar' : 'Guardar'}
          </button>
        </div>
      </div>
    )
  }

  const achados = busca.trim().length < 2 ? []
    : clientes.filter(c => casaBusca(busca, [c.nome], veiculosPorCliente(c.id).map(v => v.placa)))
  return (
    <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-700">De qual cliente é este número?</p>
        <button type="button" onClick={onVoltar} className="text-xs font-semibold text-slate-500 hover:underline">Voltar</button>
      </div>
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input autoFocus type="text" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome ou placa…" aria-label="Nome ou placa do cliente"
          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
      </div>
      {busca.trim().length >= 2 && achados.length === 0 && <p className="text-sm text-slate-500 px-1">Nenhum cliente com este nome ou placa.</p>}
      <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
        {achados.slice(0, 20).map(c => {
          const carros = veiculosPorCliente(c.id)
          return (
            <button key={c.id} type="button" onClick={() => setEscolhidoId(c.id)} className="w-full text-left px-2 py-2 hover:bg-slate-50 rounded-lg">
              <p className="text-sm font-medium text-slate-800">{c.nome}</p>
              <p className="text-xs text-slate-500">{[c.telefone || 'sem telefone', carros[0] && [nomeVeiculo(carros[0]), carros[0].placa].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</p>
            </button>
          )
        })}
      </div>
      {achados.length > 20 && <p className="text-xs text-slate-500 px-1">Mostrando 20 de {achados.length}. Escreva mais do nome.</p>}
    </div>
  )
}
