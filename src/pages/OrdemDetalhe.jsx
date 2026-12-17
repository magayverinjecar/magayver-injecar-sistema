import { useState, useRef, useEffect, Fragment } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Pencil, Printer, Receipt, MessageCircle, FileText, Trash2, Plus, ChevronDown, X, Camera, ZoomIn, ChevronLeft, ChevronRight, CheckCircle2, AlertTriangle, Banknote, Smartphone, CreditCard, ArrowRightLeft, Wrench, Eye, Save, ImagePlus, PenTool, ClipboardList, Loader2, ThumbsUp, ThumbsDown, Copy, Check, ShieldCheck } from 'lucide-react'
import { custoHoraDaOficina } from '../utils/capacidade'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import gerarId from '../utils/id'
import { STATUS_OS, statusColor } from './OrdensServico'
import { imprimirOS, imprimirOrcamento, imprimirOrdemExecucao, podeImprimirOrdemExecucao, imprimirAvaliacaoTecnica } from '../utils/print'
import { temAvaliacao, itensDaAvaliacao, resumoDaAvaliacao, recomendacoesDaAvaliacao, fotosNumeradas } from '../utils/avaliacao'
import { separarItens } from '../utils/itensOS'
import { nomeVeiculo } from '../utils/datas'
import { TIPOS_ATENDIMENTO } from '../utils/tipoAtendimento'
import PecasDoReparador from '../components/PecasDoReparador'
import DefeitosDoReparador from '../components/DefeitosDoReparador'
import { defeitosParaOrcamento, servicoDoDefeito } from '../utils/defeitosDaAvaliacao'
import { pecasParaLancar } from '../utils/pecasPorArea'
import PedidoCotacao from '../components/PedidoCotacao'
import CustoNaLinha from '../components/CustoNaLinha'
import TrocarPorCadastro from '../components/TrocarPorCadastro'
import { podeTrocarPorCadastro, itemDaTroca } from '../utils/trocaPeca'
import { margemDaConfig, vendaPelaMargem, valorParaCampo, mostrarMargem, margemSobreCusto } from '../utils/margemPeca'
import { custoDaPeca } from '../utils/margem'
import { comprimirImagem, ACEITA_IMAGEM } from '../utils/imagem'
import { uploadFoto, motivoDoErroDeFoto } from '../supabase'
import SeletorMaquina from '../components/ui/SeletorMaquina'
import MargemDaOS from '../components/MargemDaOS'
import PainelAdicionarItem from '../components/PainelAdicionarItem'
import SeletorKit from '../components/SeletorKit'
import { avisoDeFalta, pecaSemEstoque } from '../utils/kits'
import { ehPecaDeEstoque, itemBaixado, STATUS_RESERVA } from '../utils/reserva'
import { maquinaPadrao, ehCartao } from '../utils/cartao'
import {
  CATEGORIAS_FOTO, STATUS_INSP, normalizarInspecao,
  MOMENTO_ENTRADA, fotosDaEntrada, fotosDoReparo, linkVistoria,
} from '../utils/vistoria'
import { parseValorBR } from '../utils/numero'

const fmt = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
// Parser unico em utils/numero.js — cada tela tinha a propria copia, e a
// versao antiga lia "1.500" como 1,5.
const pNum = parseValorBR
// Quantidade aceita vírgula ("1,5" litros de óleo) — Number() sozinho devolveria NaN
function parseQtd(v) { const n = pNum(v); return n > 0 ? n : 1 }

// % de acréscimo com que a OS começa, até alguém mudar nela.
const ACRESCIMO_PADRAO = '10'

// Status em que o serviço está sendo executado — daqui o carro vai para
// conferência, nunca direto para "pronto para retirada".
const EM_EXECUCAO = ['Em Execução', 'Aguardando Peça', 'Aberta', 'Aprovada', 'Em Andamento', 'Aprovado']

const MODELOS_IMPRESSAO = [
  { id: 'termica80', nome: 'Térmica 80mm (cupom)', desc: 'Impressoras térmicas 80mm — fonte grande, alto contraste' },
  { id: 'termica58', nome: 'Térmica 58mm (cupom estreito)', desc: 'Impressoras térmicas 58mm — fonte compacta, sem bordas' },
  { id: 'a4det', nome: 'A4 Detalhado (completo)', desc: 'Folha A4 com cabeçalho, assinaturas e PIX' },
  { id: 'a4comp', nome: 'A4 Compacto (1 página)', desc: 'A4 enxuto — apenas dados essenciais' },
  { id: 'a5', nome: 'A5 Resumido (meia folha)', desc: 'Metade de A4 — economia de papel' },
]

const ABAS = ['Dados', 'Entrada', 'Diagnóstico', 'Orçamento', 'Fotos e Vistoria', 'Histórico']

const DIAGNOSTICO_ITENS = [
  { id: 'bateria',          label: 'Bateria',                    unidade: 'V' },
  { id: 'compressao',       label: 'Compressão Relativa',        unidade: '%' },
  { id: 'af_alcool',        label: 'Porcentagem de Álcool (AF)', unidade: '%' },
  { id: 'pressao_coletor',  label: 'Pressão do Coletor',         unidade: 'kPa' },
  { id: 'pressao_bomba',    label: 'Pressão / Vazão da Bomba',   unidade: 'bar' },
  { id: 'valvula_canister', label: 'Válvula do Canister',        unidade: '' },
  { id: 'entrada_ar',       label: 'Entrada de Ar Falsa',        unidade: '' },
  { id: 'ignicao',          label: 'Ignição nos Cilindros',      unidade: '' },
  { id: 'sonda_pre',        label: 'Sonda Pré Catalisador',      unidade: 'V' },
  { id: 'sonda_pos',        label: 'Sonda Pós Catalisador',      unidade: 'V' },
  { id: 'eficiencia_cat',   label: 'Eficiência Catalítica',      unidade: '%' },
  { id: 'sincronismo',      label: 'Sincronismo do Motor',       unidade: '' },
]

const STATUS_DIAG = {
  normal:   { label: 'Normal',   cls: 'bg-green-100 text-green-700 border-green-300' },
  atencao:  { label: 'Atenção',  cls: 'bg-amber-100 text-amber-700 border-amber-300' },
  problema: { label: 'Problema', cls: 'bg-red-100 text-red-700 border-red-300' },
}

export default function OrdemDetalhe() {
  const { id } = useParams()
  const osId = decodeURIComponent(id)
  const navigate = useNavigate()
  const {
    ordens, getCliente, getVeiculo, getFuncionario, funcionarios, servicos, estoque, reservadoDe,
    setClientes, setVeiculos,
    atualizarOrdem, adicionarItemOrdem, adicionarItensOrdem, trocarItemOrdem, removerItemOrdem, editarItemOrdem, mudarStatusOrdem,
    excluirOrdem, subtotalOrdem, totalOrdem, caixaTurno, caixaCarregado, registrarVendaCaixa, pagarOrdem, reabrirOrdem,
    concluirOrdem, entregarOrdem, salvarDiagnostico, salvarVistoria,
    aprovarOrcamento, recusarOrcamento, fecharRecusa, concluirReparo, entregarSemCobrar,
    config, setConfig, gastos,
  } = useApp()
  const { currentUser, temPermissao, podeVerPrecos } = useAuth()

  const os = ordens.find(o => o.id === osId)
  const [aba, setAba] = useState('Dados')
  const [modalCliente, setModalCliente] = useState(false)
  // Painel de lançar item — embutido no quadro de itens, não é mais popup
  const [painelItem, setPainelItem] = useState(false)
  // A peça avulsa que está sendo trocada por uma do cadastro (a busca abre
  // embaixo da linha dela). Uma por vez.
  const [trocandoItemId, setTrocandoItemId] = useState(null)
  const [menuImpressao, setMenuImpressao] = useState(false)
  const [escolhaAvaliacao, setEscolhaAvaliacao] = useState(false)
  const [fotoAmpliada, setFotoAmpliada] = useState(null)
  const [modalFinalizar, setModalFinalizar] = useState(false)
  const [pgtos, setPgtos] = useState([])
  const [modalReabrir, setModalReabrir] = useState(false)
  const [editandoItem, setEditandoItem] = useState(null)
  // Aviso depois do "Lançar no orçamento" (quantas entraram, quantas já estavam)
  const [avisoLancar, setAvisoLancar] = useState('')
  // Aviso depois de lançar os defeitos da inspeção técnica no orçamento
  const [avisoDefeitos, setAvisoDefeitos] = useState('')

  const [diagnosticoLocal, setDiagnosticoLocal] = useState(null)
  const [inspecaoLocal, setInspecaoLocal] = useState(null)
  const [fotosLocal, setFotosLocal] = useState(null)
  const [categoriaFoto, setCategoriaFoto] = useState('Frente')
  const [obsTecnicasLocal, setObsTecnicasLocal] = useState(null)
  const [salvandoDiag, setSalvandoDiag] = useState(false)
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const [descontoLocal, setDescontoLocal] = useState(null)
  const [obsOrcLocal, setObsOrcLocal] = useState(null)
  const [salvandoVistoria, setSalvandoVistoria] = useState(false)
  const [processandoAcao, setProcessandoAcao] = useState(false)
  const [linkAssinCopiado, setLinkAssinCopiado] = useState(false)
  const [modalRecusa, setModalRecusa] = useState(false)
  const [motivoRecusa, setMotivoRecusa] = useState('')
  const [valorDiagnostico, setValorDiagnostico] = useState('')
  const [formaDiag, setFormaDiag] = useState('PIX')
  const [maquinaDiag, setMaquinaDiag] = useState(null)
  // Acabou de aprovar nesta tela: oferece o papel do reparador na hora. É uma
  // faixa com botão, e não um confirm() seguido da impressão — o navegador
  // bloqueia a janela de impressão que não nasce de um clique.
  const [ofertaOrdem, setOfertaOrdem] = useState(false)
  const inputFotoRef = useRef(null)
  const inputGaleriaRef = useRef(null)

  // Rascunho em memória: enquanto qualquer um destes não for null, existe trabalho
  // digitado que ainda não foi para o banco. Fica antes do return de "OS não
  // encontrada" porque hook não pode ficar depois de saída antecipada.
  const diagPendente = diagnosticoLocal !== null || obsTecnicasLocal !== null
  const vistoriaPendente = inspecaoLocal !== null || fotosLocal !== null
  const temPendencia = diagPendente || vistoriaPendente

  // Fechar a aba ou recarregar com trabalho não salvo
  useEffect(() => {
    if (!temPendencia) return
    const avisar = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [temPendencia])

  if (!os) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-400">OS não encontrada.</p>
        <button onClick={() => navigate('/ordens-servico')} className="mt-3 text-primary-500 text-sm">Voltar para lista</button>
      </div>
    )
  }

  const cliente = getCliente(os.clienteId)
  const veiculo = getVeiculo(os.veiculoId)
  // O % de acréscimo é de cada OS e fica gravado nela. Antes era um número só
  // da tela: mudar numa OS e abrir outra levava o mesmo número junto, e
  // recarregar voltava para 10. OS que nunca mexeu começa em 10%.
  const taxaPct = String(os.acrescimoPct ?? ACRESCIMO_PADRAO)
  const mudarTaxaPct = (v) => atualizarOrdem(os.id, { acrescimoPct: v })
  // O carro que vai em cima da lista de peças copiada para o fornecedor.
  const carroDasPecas = {
    nome: nomeVeiculo(veiculo, os), placa: veiculo?.placa || os.veiculoPlaca,
    ano: veiculo?.ano, motor: veiculo?.motor,
  }
  // Piso para conferir o preço do serviço. Fica `null` enquanto os gastos fixos
  // e a capacidade não estiverem preenchidos — e aí o painel simplesmente não
  // mostra régua nenhuma, em vez de mostrar uma errada.
  const custoHoraOficina = custoHoraDaOficina({ gastos, config })
  const mecanico = os.mecanicoId ? getFuncionario(os.mecanicoId) : null
  const subtotal = subtotalOrdem(os)
  const descGeral = pNum(os.descontoGeral)

  // Mão de obra e peça separadas. `separarItens` usa a MESMA conta do
  // subtotalOrdem, então a soma dos dois grupos fecha com o subtotal da OS.
  const { servicos: itensServico, pecas: itensPeca, totalServicos, totalPecas } = separarItens(os.itens)
  // Com só um tipo na OS, o cabeçalho de grupo vira ruído: não há o que separar.
  const agrupar = itensServico.length > 0 && itensPeca.length > 0
  const total = totalOrdem(os)

  // Imprime o orçamento DESTA OS — não cria um orçamento novo.
  //
  // Antes o botão levava para a tela de Orçamentos e criava um registro avulso a
  // partir da OS: os mesmos itens passavam a viver em dois lugares, e aquele
  // orçamento ficava para sempre "pendente" na taxa de conversão, mesmo depois
  // de o serviço ser fechado na OS. Orçamento avulso é para quem AINDA não tem
  // OS; com a OS aberta, o orçamento é só um documento dela.
  function gerarOrcamento() {
    imprimirOrcamento({
      id: os.id,
      itens: os.itens || [],
      observacoes: os.observacoes || '',
      validade: os.validadeOrcamento || '',
      descontoGeral: os.descontoGeral || '',
    }, cliente, veiculo)
  }

  function whatsapp() {
    const tel = (cliente?.telefone || '').replace(/\D/g, '')
    const texto = `Olá ${cliente?.nome || ''}! Sobre a OS ${os.id} do veículo ${veiculo?.placa || ''}: status atual *${os.status}*. Total: ${fmt(total)}.`
    window.open(`https://wa.me/55${tel}?text=${encodeURIComponent(texto)}`, '_blank')
  }

  // Autorização do diagnóstico — o cliente assina pelo próprio celular
  function linkAssinatura() {
    return `${window.location.origin}/assinar/${encodeURIComponent(os.id)}`
  }

  function copiarLinkAssinatura() {
    navigator.clipboard.writeText(linkAssinatura()).then(() => {
      setLinkAssinCopiado(true)
      setTimeout(() => setLinkAssinCopiado(false), 2000)
    })
  }

  function enviarLinkAssinatura() {
    const tel = (cliente?.telefone || '').replace(/\D/g, '')
    const texto = `*Magayver Injecar*\nOlá ${cliente?.nome || ''}! Para darmos início ao diagnóstico do seu ${nomeVeiculo(veiculo, os)}${veiculo?.placa ? ` (${veiculo.placa})` : ''}, precisamos da sua autorização.\n\nAcesse o link e assine pelo celular:\n${linkAssinatura()}`
    const href = tel
      ? `https://wa.me/55${tel}?text=${encodeURIComponent(texto)}`
      : `https://wa.me/?text=${encodeURIComponent(texto)}`
    window.open(href, '_blank')
  }

  // Link único da vistoria: mostra ao cliente como o carro chegou e o serviço
  // executado, em blocos separados.
  function enviarFotosAoCliente() {
    const url = linkVistoria(os.id)
    const tel = (cliente?.telefone || '').replace(/\D/g, '')
    const temReparo = fotosReparoOS.length > 0
    const texto = temReparo
      ? `*Magayver Injecar*\nOlá ${cliente?.nome || ''}! Seguem as fotos do serviço executado no seu ${nomeVeiculo(veiculo, os)}${veiculo?.placa ? ` (${veiculo.placa})` : ''}, incluindo as peças substituídas.\n\nPara acessar, informe o número cadastrado:\n${url}`
      : `*Magayver Injecar*\nOlá ${cliente?.nome || ''}! Seguem as fotos e a vistoria do seu ${nomeVeiculo(veiculo, os)}${veiculo?.placa ? ` (${veiculo.placa})` : ''}.\n\nPara acessar, informe o número cadastrado:\n${url}`
    const href = tel
      ? `https://wa.me/55${tel}?text=${encodeURIComponent(texto)}`
      : `https://wa.me/?text=${encodeURIComponent(texto)}`
    window.open(href, '_blank')
  }

  function imprimir(modelo) {
    setMenuImpressao(false)
    imprimirOS(os, cliente, veiculo, mecanico, total, modelo)
  }

  // A aba mostra e edita as fotos de entrada; as do reparo têm tela própria e
  // aparecem aqui só para consulta.
  const todasFotosOS = fotosLocal ?? os.fotos ?? []
  const fotosOS = fotosDaEntrada(todasFotosOS)
  const fotosReparoOS = fotosDoReparo(todasFotosOS)
  // Completa com a lista padrão os itens que faltarem, preservando o que já foi marcado
  const vistoriaItens = inspecaoLocal ?? normalizarInspecao(os.inspecaoVisual)
  const diagItens = diagnosticoLocal ?? (os.diagnosticoItens?.length > 0 ? os.diagnosticoItens : DIAGNOSTICO_ITENS.map(i => ({ ...i, value: '', status: 'normal' })))
  const obsTecnicas = obsTecnicasLocal ?? os.observacoesTecnicas ?? ''

  // A que conjunto pertence a foto ampliada — entrada ou reparo.
  //
  // A lupa navegava SEMPRE dentro das fotos de entrada. Ampliar uma foto de
  // reparo dava `findIndex` = -1: o contador mostrava "0 / N" e a seta seguinte
  // pulava para dentro das fotos de entrada, misturando os dois momentos na
  // cara de quem estava conferindo o serviço.
  const conjuntoDaFoto = (f) =>
    fotosReparoOS.some(x => x.id === f?.id) ? fotosReparoOS : fotosOS

  function navegarFoto(direcao) {
    const lista = conjuntoDaFoto(fotoAmpliada)
    const idx = lista.findIndex(f => f.id === fotoAmpliada.id)
    const novo = idx + direcao
    if (novo >= 0 && novo < lista.length) setFotoAmpliada(lista[novo])
  }

  function setValorDiag(itemId, field, value) {
    const updated = diagItens.map(d => d.id === itemId ? { ...d, [field]: value } : d)
    setDiagnosticoLocal(updated)
  }

  function setStatusInsp(itemId, status) {
    const updated = vistoriaItens.map(i => i.id === itemId ? { ...i, status } : i)
    setInspecaoLocal(updated)
  }

  async function adicionarFotoOS(e) {
    const arquivos = Array.from(e.target.files || [])
    e.target.value = ''
    if (arquivos.length === 0) return
    setEnviandoFoto(true)
    const novas = []
    for (const arquivo of arquivos) {
      try {
        // Comprime e sobe para o Storage — guardar base64 no JSONB inchava a linha da OS
        const blob = await comprimirImagem(arquivo)
        const caminho = `fotos/ordens/${os.id}/${gerarId()}.jpg`
        const url = await uploadFoto(blob, caminho)
        novas.push({
          id: gerarId(), url, categoria: categoriaFoto,
          momento: MOMENTO_ENTRADA,
          timestamp: new Date().toLocaleString('pt-BR'),
        })
      } catch (err) {
        console.error('Erro ao enviar foto:', err)
        alert(`Não foi possível enviar "${arquivo.name}".\n\n` + motivoDoErroDeFoto(err))
      }
    }
    // fotosLocal guarda o array COMPLETO — mexer só no subconjunto de entrada
    // apagaria as fotos do reparo ao salvar.
    if (novas.length > 0) setFotosLocal(prev => [...(prev ?? todasFotosOS), ...novas])
    setEnviandoFoto(false)
  }

  function removerFotoOS(fotoId) {
    setFotosLocal(prev => (prev ?? todasFotosOS).filter(f => f.id !== fotoId))
  }

  function salvarDiagLocal(novoStatus) {
    setSalvandoDiag(true)
    const agora = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    salvarDiagnostico(os.id, {
      diagnosticoItens: diagItens,
      falhasScanner: os.falhasScanner,
      observacoesTecnicas: obsTecnicas,
      tecnicoId: currentUser?.id || null,
      tecnicoNome: currentUser?.nome || '',
      diagnosticadoEm: agora,
    })
    salvarVistoria(os.id, { inspecaoVisual: vistoriaItens, fotos: todasFotosOS })
    // Zera o rascunho local: o que estava aqui agora vive na OS
    setDiagnosticoLocal(null); setObsTecnicasLocal(null)
    setInspecaoLocal(null); setFotosLocal(null)
    if (novoStatus) mudarStatusOrdem(os.id, novoStatus)
    setTimeout(() => setSalvandoDiag(false), 600)
  }

  function salvarVistoriaLocal() {
    salvarVistoria(os.id, { inspecaoVisual: vistoriaItens, fotos: todasFotosOS })
    setInspecaoLocal(null); setFotosLocal(null)
    setSalvandoVistoria(true)
    setTimeout(() => setSalvandoVistoria(false), 2500)
  }

  function excluir() {
    // OS já entregue tem lançamento no caixa — exige uma confirmação a mais
    const finalizada = os.status === 'Entregue' || os.pago
    const aviso = finalizada
      ? `ATENÇÃO: a OS ${os.id} já foi paga/entregue.\n\nExcluir vai remover também o lançamento do financeiro e a venda do caixa, e devolver as peças ao estoque.\n\nConfirma a exclusão?`
      : `Excluir a OS ${os.id}? Esta ação não pode ser desfeita.`
    if (!confirm(aviso)) return
    if (finalizada && !confirm('Confirma novamente? Esta ação altera o fechamento do caixa.')) return
    excluirOrdem(os.id)
    navigate('/ordens-servico')
  }

  // Troca de status pelo dropdown — avisa quando a mudança dispara estorno
  function trocarStatus(novoStatus) {
    if (novoStatus === os.status) return
    const finalizada = ['Entregue', 'Concluída'].includes(os.status) || os.pago
    const voltaParaAtivo = !['Entregue', 'Concluída'].includes(novoStatus)
    if (finalizada && voltaParaAtivo) {
      const ok = confirm(
        `A OS está em "${os.status}".\n\nMudar para "${novoStatus}" vai ESTORNAR o pagamento: ` +
        `o lançamento do financeiro e a venda do caixa serão removidos.\n\nDeseja continuar?`
      )
      if (!ok) return
    }
    mudarStatusOrdem(os.id, novoStatus)
    // A equipe aprova por aqui, pelo seletor, bem mais do que pelo botão
    // "Cliente aprovou".
    if (novoStatus === 'Aprovado') setOfertaOrdem(true)
  }

  // Papel do reparador: o que o cliente autorizou, sem valores, com o QR das
  // fotos do reparo (utils/print.js).
  function imprimirOrdemReparador() {
    imprimirOrdemExecucao(os, veiculo, funcionarios)
    setOfertaOrdem(false)
  }

  // A avaliação técnica por áreas, para o cliente (sem valores). Na janela de
  // impressão dá para imprimir ou "Salvar como PDF".
  // Com fotos na avaliação, pergunta antes: com ou sem fotos.
  function imprimirAvaliacao() {
    if (fotosNumeradas(itensDaAvaliacao(os)).total > 0) { setEscolhaAvaliacao(true); return }
    imprimirAvaliacaoTecnica(os, veiculo, cliente)
  }
  function imprimirAvaliacaoCom(fotos) {
    setEscolhaAvaliacao(false)
    imprimirAvaliacaoTecnica(os, veiculo, cliente, { fotos })
  }

  // Aumentar a quantidade de uma peça consome mais estoque. Só o ACRÉSCIMO
  // precisa caber no disponível (saldo − reservado em outras OS) — a quantidade
  // atual do item já está reservada ou baixada por esta OS. Falta AVISA, não
  // bloqueia (bloco 02): o item entra e a compra da peça é o próximo passo.
  const avisoEdicaoEstoque = (() => {
    if (!editandoItem || editandoItem.tipo !== 'peca' || !editandoItem.produtoId) return null
    const produto = estoque.find(p => String(p.id) === String(editandoItem.produtoId))
    if (!produto) return null
    const original = os.itens?.find(i => i.id === editandoItem.id)
    const acrescimo = parseQtd(editandoItem.quantidade) - parseQtd(original?.quantidade)
    if (acrescimo <= 0) return null
    const saldo = Number(produto.estoque) || 0
    const reservadas = reservadoDe(produto.id)
    const disp = saldo - reservadas
    if (acrescimo > disp) return `Você está aumentando ${acrescimo} e só há ${disp} disponível (${saldo} em saldo${reservadas > 0 ? `, ${reservadas} já reservadas em OS ainda não aprovadas` : ''}). Entra mesmo assim — registre a compra em Compras.`
    return null
  })()

  // Uma linha de item. Extraída do map para os dois grupos usarem exatamente
  // a mesma linha — duas cópias divergiriam, e neste projeto já aconteceu
  // três vezes de um defeito viver só numa das cópias.
  function linhaDoItem(it) {
                  // Peça com a prateleira zerada fica em vermelho — vale para
                  // qualquer item, tenha vindo de kit ou lançado na mão. É o que
                  // evita mandar o orçamento sem perceber que falta peça.
                  // Valor derivado: entrou a peça em Compras, o vermelho some.
                  const zerada = it.tipo === 'peca' && pecaSemEstoque(estoque, it.produtoId)
                  // Estado da peça no estoque (bloco 02): antes da aprovação ela
                  // está só reservada; depois, baixada. Derivado da marca no item.
                  const estadoPeca = !ehPecaDeEstoque(it) ? null
                    : itemBaixado(it, os) ? 'baixada'
                    : STATUS_RESERVA.includes(os.status) ? 'reservada'
                    : null  // OS encerrada sem usar a peça: nem reservada nem baixada
                  // Peça avulsa (sem ligação com o cadastro): ganha a marca e o
                  // atalho para virar a peça do cadastro no mesmo lugar.
                  const avulsa = podeTrocarPorCadastro(it)
                  return (
                  <Fragment key={it.id}>
                  <tr className={zerada ? 'bg-red-50' : ''}>
                    <td className="py-2.5">
                      <span className={`text-sm ${zerada ? 'text-red-700 font-medium' : 'text-slate-700'}`}>{it.descricao} </span>
                      <span className={`text-xs px-1.5 py-0.5 rounded ${it.tipo === 'servico' ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'}`}>{it.tipo === 'servico' ? 'serviço' : 'peça'}</span>
                      {avulsa && (
                        <span title="Peça sem ligação com o cadastro: não reserva nem baixa do estoque"
                          className="ml-1 text-[10px] px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-500">avulsa</span>
                      )}
                      {zerada && (
                        <span className="ml-1 inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 font-medium">
                          <AlertTriangle size={11} />sem estoque
                        </span>
                      )}
                      {estadoPeca && (
                        <span
                          title={estadoPeca === 'baixada' ? 'Já saiu do saldo do estoque' : 'Separada para esta OS; sai do saldo na aprovação'}
                          className={`ml-1 text-[10px] px-1.5 py-0.5 rounded border ${estadoPeca === 'baixada' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                          {estadoPeca}
                        </span>
                      )}
                      {it.tipo === 'servico' && it.mecanicoId && (
                        <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-purple-100 text-purple-600">{getFuncionario(it.mecanicoId)?.nome || ''}</span>
                      )}
                      {avulsa && !osFinalizada && trocandoItemId !== it.id && (
                        <button type="button" onClick={() => setTrocandoItemId(it.id)}
                          title="Troca esta peça avulsa por uma peça do cadastro, no mesmo lugar"
                          className="mt-1 flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700">
                          <ArrowRightLeft size={12} />Trocar por peça do cadastro
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 text-center text-sm text-slate-600">{it.quantidade}</td>
                    <td className="py-2.5 text-right text-sm text-slate-600">
                      {/* Peça sem preço (ex.: lançada da lista do reparador):
                          o preço se resolve aqui mesmo, sem abrir a edição.
                          Peça AVULSA pede o custo e a venda sai com a margem;
                          peça do cadastro já tem o custo congelado, então
                          continua pedindo o preço de venda direto. */}
                      {(it.tipo === 'peca' || it.tipo === 'servico') && !(pNum(it.valorUnitario) > 0) && !osFinalizada ? (
                        it.tipo === 'peca' && !it.produtoId ? (
                          <CustoNaLinha descricao={it.descricao} margem={margemPeca}
                            onSalvar={custo => custoNaLinha(it, custo)} />
                        ) : (
                          <input type="text" inputMode="decimal" placeholder="preço" defaultValue=""
                            aria-label={`Preço de ${it.descricao}`} title="Digite o preço e aperte Enter"
                            onBlur={e => precoNaLinha(it, e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') precoNaLinha(it, e.currentTarget.value) }}
                            className="w-24 text-right border border-amber-300 bg-amber-50 rounded-md px-2 py-1 text-sm placeholder:text-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-300" />
                        )
                      ) : (
                        <>
                          {fmt(pNum(it.valorUnitario))}
                          {/* O custo da peça embaixo do preço — avulsa ou do
                              cadastro: quem monta o orçamento confere a margem
                              sem abrir nada. O custo é o congelado no item (ou,
                              nas peças antigas, o do cadastro), a mesma regra da
                              margem da OS. Só para quem vê preços: é a mesma
                              trava que esconde o custo do reparador. */}
                          {it.tipo === 'peca' && podeVerPrecos && custoDaPeca(it, estoque) > 0 && (
                            <span className="block text-[11px] text-slate-400 tabular-nums">custo {fmt(custoDaPeca(it, estoque))}</span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="py-2.5 text-right text-sm text-slate-500">{pNum(it.desconto) > 0 ? fmt(pNum(it.desconto)) : '—'}</td>
                    <td className="py-2.5 text-right text-sm font-semibold text-slate-700">{fmt(pNum(it.valorUnitario) * (Number(it.quantidade) || 1) - pNum(it.desconto))}</td>
                    <td className="py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => aplicarTaxaItem(it)} disabled={osFinalizada} aria-label={`Aplicar acréscimo de ${taxaPct}%`} title={`+${taxaPct}%`} className="p-1 rounded hover:bg-amber-50 text-slate-500 hover:text-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition-colors">%</button>
                        <button onClick={() => setEditandoItem({ ...it, quantidade: String(it.quantidade), valorUnitario: String(it.valorUnitario), desconto: String(it.desconto || '0'), mecanicoId: it.mecanicoId || '', custoEdit: pNum(it.custoUnitario) > 0 ? String(it.custoUnitario) : '' })} disabled={osFinalizada} aria-label="Editar item" className="p-1 rounded hover:bg-blue-50 text-slate-500 hover:text-blue-600 disabled:opacity-40 disabled:cursor-not-allowed"><Pencil size={14} /></button>
                        <button onClick={() => { if (confirm(`Remover "${it.descricao}" da OS?`)) removerItemOrdem(os.id, it.id) }} disabled={osFinalizada} aria-label="Remover item" className="p-1 rounded hover:bg-red-50 text-slate-500 hover:text-red-600 disabled:opacity-40 disabled:cursor-not-allowed"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                  {avulsa && trocandoItemId === it.id && !osFinalizada && (
                    <tr>
                      <td colSpan={6} className="pb-3">
                        <TrocarPorCadastro avulsa={it} estoque={estoque} reservadoDe={reservadoDe}
                          onCancelar={() => setTrocandoItemId(null)}
                          onEscolher={produto => trocarPorCadastro(it, produto)} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                  )
  }

  // Peça avulsa → peça do cadastro, no mesmo lugar (utils/trocaPeca). Quem
  // grava é o contexto, com id novo: assim o estoque trata a peça do cadastro
  // como recém-lançada (reserva ou baixa pelo status da OS) e o avulso some
  // sem movimento nenhum.
  function trocarPorCadastro(avulsa, produto) {
    trocarItemOrdem(os.id, avulsa.id, itemDaTroca(avulsa, produto))
    setTrocandoItemId(null)
  }

  // Mesma regra de quem adiciona: serviço não fica sem dono. Sem isto daria
  // para adicionar com reparador e tirar na edição logo depois.
  const edicaoSemReparador = editandoItem?.tipo === 'servico' && !editandoItem?.mecanicoId

  function salvarItemEditado() {
    if (edicaoSemReparador) {
      alert('Escolha o reparador deste serviço.\n\nSem dono, o trabalho não entra na produtividade de ninguém e o faturamento fica sem responsável.')
      return
    }
    editarItemOrdem(os.id, editandoItem.id, {
      // MAIUSCULO tambem na edicao. O painel de adicionar ja gravava assim, e a
      // edicao nao — bastava alguem corrigir uma letra de um item para ele
      // passar a destoar de todos os outros na lista, na impressao e no
      // historico de preco, que compara descricao com descricao.
      descricao: editandoItem.descricao.toUpperCase().trim(),
      quantidade: parseQtd(editandoItem.quantidade),
      valorUnitario: editandoItem.valorUnitario,
      desconto: editandoItem.desconto,
      mecanicoId: editandoItem.tipo === 'servico' ? (editandoItem.mecanicoId || null) : null,
      // Preço de custo da peça: corrige o custo congelado NESTE item (a margem
      // da OS e o "lucro por OS" passam a usar ele). Só grava valor de verdade
      // — campo em branco deixa o custo como estava. Na peça do cadastro, o
      // custo do Estoque não muda: é o custo desta OS.
      ...(edicaoPedeCusto && pNum(editandoItem.custoEdit) > 0
        ? { custoUnitario: valorParaCampo(pNum(editandoItem.custoEdit)) }
        : {}),
    })
    setEditandoItem(null)
  }

  // O campo de custo na edição: só peça, e só para quem vê preços (a mesma
  // trava que esconde o custo do reparador na lista).
  const edicaoPedeCusto = editandoItem?.tipo === 'peca' && podeVerPrecos
  // O custo do cadastro, para lembrar na edição da peça que ainda não tem
  // custo próprio gravado.
  const custoDoCadastroNaEdicao = edicaoPedeCusto && editandoItem?.produtoId
    ? pNum(estoque.find(p => String(p.id) === String(editandoItem.produtoId))?.precoCusto)
    : 0

  const AVISO_PENDENCIA = 'Há alterações não salvas no diagnóstico ou na vistoria.\n\nSe sair agora, elas serão perdidas. Deseja sair mesmo assim?'

  function trocarAba(nova) {
    if (nova === aba) return
    const saindoDeAbaComRascunho =
      (aba === 'Diagnóstico' && diagPendente) ||
      (aba === 'Fotos e Vistoria' && vistoriaPendente)
    if (saindoDeAbaComRascunho && !confirm(AVISO_PENDENCIA)) return
    setAba(nova)
  }

  function voltarParaLista() {
    if (temPendencia && !confirm(AVISO_PENDENCIA)) return
    navigate('/ordens-servico')
  }

  function confirmarAprovacao() {
    if (!confirm(`Confirmar que o cliente aprovou o orçamento de ${fmt(total)}?\n\nO veículo fica liberado para o reparador iniciar o reparo.`)) return
    comProtecao(() => aprovarOrcamento(os.id))
    setOfertaOrdem(true)
  }

  function abrirRecusa() {
    setMotivoRecusa('')
    setValorDiagnostico('')
    setFormaDiag('PIX')
    setMaquinaDiag(maquinaPadrao(config)?.id ?? null)
    setModalRecusa(true)
  }

  // Cliente recusou o reparo: o diagnóstico pode ou não ser cobrado, e fica
  // registrado qual foi a escolha e quem decidiu.
  function confirmarRecusa(cobrar) {
    if (cobrar && pNum(valorDiagnostico) <= 0) {
      alert('Informe o valor do diagnóstico para cobrar.')
      return
    }
    recusarOrcamento(os.id, motivoRecusa)
    fecharRecusa(os.id, {
      cobrar,
      valorDiagnostico: cobrar ? valorDiagnostico : 0,
      pagamentos: cobrar
        ? [{
            forma: formaDiag,
            valor: String(pNum(valorDiagnostico)),
            // Cobrança do diagnóstico paga no cartão tem taxa como qualquer outra
            ...(ehCartao(formaDiag) ? { maquinaId: maquinaDiag, parcelas: 1 } : {}),
          }]
        : [],
      clienteNome: cliente?.nome || 'Cliente',
    })
    setModalRecusa(false)
  }

  // Ações que geram efeito financeiro não podem disparar duas vezes seguidas
  function comProtecao(fn) {
    if (processandoAcao) return
    setProcessandoAcao(true)
    try { fn() } finally { setTimeout(() => setProcessandoAcao(false), 1200) }
  }

  const osFinalizada = ['Entregue', 'Cancelada'].includes(os.status)

  // Cobrar não depende mais de a OS estar em "Concluída": com o cliente no
  // balcão, a recepção precisa fechar na hora. A "Rejeitada" tem o botão dela
  // ("Fechar recusa e entregar"), que cobra só o diagnóstico.
  const semConferencia = !os.conferencia?.aprovado
  // Mais recente primeiro. OS antiga pode ter só o registro único `conferencia`.
  const conferencias = (os.conferencias?.length ? [...os.conferencias].reverse()
    : os.conferencia ? [os.conferencia] : [])
  const podeCobrar = !osFinalizada && os.status !== 'Rejeitada' && !os.pago && total > 0

  const FORMAS_PGTO = [
    { label: 'PIX', icon: Smartphone },
    { label: 'Dinheiro', icon: Banknote },
    { label: 'Cartão Débito', icon: CreditCard },
    { label: 'Cartão Crédito', icon: CreditCard },
    { label: 'Transferência', icon: ArrowRightLeft },
    { label: 'Boleto', icon: FileText },
  ]

  function addPgto() {
    const soma = pgtos.reduce((s, p) => s + pNum(p.valor), 0)
    const restante = Math.max(0, total - soma)
    setPgtos(ps => [...ps, { id: gerarId(), forma: 'PIX', valor: restante.toFixed(2).replace('.', ','), parcelas: '1' }])
  }

  function removePgto(id) {
    setPgtos(ps => ps.filter(p => p.id !== id))
  }

  function updatePgto(id, field, value) {
    setPgtos(ps => ps.map(p => {
      if (p.id !== id) return p
      const novo = { ...p, [field]: value }
      // Trocar para cartão sem máquina escolhida entraria sem taxa e sem aviso.
      // Com uma máquina só cadastrada, escolher seria digitação à toa.
      if (field === 'forma' && ehCartao(value) && !novo.maquinaId) {
        novo.maquinaId = maquinaPadrao(config)?.id ?? null
      }
      return novo
    }))
  }

  // Grava o desconto do fechamento e reacerta o pagamento.
  //
  // TRES COISAS ACONTECEM AQUI, e a ordem importa:
  //
  // 1. GRAVA NA OS. `entregarOrdem` lê a ordem gravada, não esta tela — sem
  //    gravar antes, o caixa registraria o valor CHEIO e o desconto viraria
  //    ficção: a OS diria um número e o dinheiro seria outro.
  // 2. O total recalcula sozinho, porque sai de `totalOrdem(os)`.
  // 3. O pagamento já digitado deixa de fechar com o novo total. Com UMA forma
  //    de pagamento, o valor é reacertado — é o que a pessoa faria na mão. Com
  //    várias, NÃO se mexe: quem dividiu decide onde o desconto entra, e o
  //    aviso de "faltam R$ X" já mostra a diferença.
  function aplicarDescontoFechamento() {
    if (descontoLocal === null) return
    const valor = pNum(descontoLocal)
    if (valor > subtotal) {
      alert(`O desconto (${fmt(valor)}) é maior que o subtotal da OS (${fmt(subtotal)}).`)
      setDescontoLocal(null)
      return
    }
    atualizarOrdem(os.id, { descontoGeral: descontoLocal })
    setDescontoLocal(null)
    const novoTotal = Math.max(0, subtotal - valor)
    if (pgtos.length === 1) {
      setPgtos(ps => ps.map(p => ({ ...p, valor: novoTotal.toFixed(2).replace('.', ',') })))
    }
  }

  async function confirmarPagarEntregar(comImprimir) {
    const somaPgtos = pgtos.reduce((s, p) => s + pNum(p.valor), 0)
    if (Math.abs(somaPgtos - total) > 0.01) {
      alert(`A soma dos pagamentos (${fmt(somaPgtos)}) deve ser igual ao total da OS (${fmt(total)}).`)
      return
    }
    const pagFormatados = pgtos.map(p => {
      const pg = { forma: p.forma, valor: String(pNum(p.valor)) }
      // A máquina e as parcelas seguem junto: é delas que saem a taxa, o valor
      // líquido e a data em que o dinheiro cai. Quem calcula é o AppContext.
      if (ehCartao(p.forma)) {
        pg.maquinaId = p.maquinaId ?? null
        if (p.forma === 'Cartão Crédito') pg.parcelas = Number(p.parcelas) || 1
      }
      return pg
    })
    // Entregar e cobrar e operacao critica: espera a confirmacao do banco antes
    // de fechar o modal e imprimir. Fechar antes deixava a recepcao entregando o
    // carro com a tela dizendo "pago" sobre uma gravacao que podia nao existir.
    const resEntrega = await entregarOrdem(os.id, pagFormatados, cliente?.nome || 'Cliente')
    if (!resEntrega?.ok) {
      alert('A entrega NAO foi gravada no servidor.\n\nNao entregue o veiculo ainda: confira o aviso no topo da tela e tente de novo.')
      return
    }
    setModalFinalizar(false)
    if (comImprimir) {
      // O `os` desta closure ainda é o de antes da entrega — o recibo sairia como
      // "Concluída" e não paga. Monta a versão entregue para imprimir.
      const osEntregue = {
        ...os,
        status: 'Entregue',
        pago: true,
        dataConclusao: os.dataConclusao || new Date().toLocaleDateString('pt-BR'),
        pagamentos: pagFormatados,
      }
      setTimeout(() => imprimirOS(osEntregue, cliente, veiculo, mecanico, total, 'a4det'), 300)
    }
  }

  // Grava no cadastro do cliente e do veículo. A OS guarda cópias do nome, do
  // modelo e da placa (para OS antiga e para o link do cliente): sem atualizar
  // essas cópias, a tela mostrava o dado corrigido e a nota impressa o antigo.
  function salvarClienteVeiculo(c, v) {
    if (os.clienteId != null) {
      setClientes(prev => prev.map(x => x.id === os.clienteId ? { ...x, ...c } : x))
    }
    if (os.veiculoId != null) {
      setVeiculos(prev => prev.map(x => x.id === os.veiculoId ? { ...x, ...v } : x))
    }
    const modeloCompleto = [v.marca, v.modelo].filter(Boolean).join(' ').trim()
    atualizarOrdem(os.id, {
      clienteNome: c.nome,
      clienteTelefone: c.telefone,
      veiculoModelo: modeloCompleto || v.modelo,
      veiculoPlaca: v.placa,
      combustivel: v.combustivel || os.combustivel,
      historico: [
        { id: gerarId(), texto: `Dados do cliente/veículo corrigidos por ${currentUser?.nome || 'usuário'}`, data: new Date().toLocaleString('pt-BR') },
        ...(os.historico || []),
      ],
    })
  }

  function confirmarReabrir() {
    reabrirOrdem(os.id)
    setModalReabrir(false)
  }

  function aplicarTaxaItem(item) {
    const pct = parseFloat(taxaPct) || 0
    if (!pct) return
    editarItemOrdem(os.id, item.id, { valorUnitario: (pNum(item.valorUnitario) * (1 + pct / 100)).toFixed(2).replace('.', ','), quantidade: item.quantidade })
  }

  // "Lançar no orçamento": as peças que o reparador pediu entram de uma vez
  // como peça avulsa (não mexe no estoque) e sem preço — a oficina só digita o
  // preço de cada uma na própria linha. Peça que já está no orçamento é pulada.
  const lancamento = pecasParaLancar(os.pecasNecessarias, os.itens)
  const semPreco = (os.itens || []).filter(i => !(pNum(i.valorUnitario) > 0)).length
  function lancarPecasDoReparador() {
    const { novas, jaEstavam } = lancamento
    if (novas.length === 0) return
    adicionarItensOrdem(os.id, novas)
    setAvisoLancar(
      `${novas.length} ${novas.length === 1 ? 'peça lançada' : 'peças lançadas'} sem preço — digite o custo de cada uma na lista abaixo; a venda sai com ${mostrarMargem(margemPeca)}% em cima.`
      + (jaEstavam ? ` ${jaEstavam} já ${jaEstavam === 1 ? 'estava' : 'estavam'} no orçamento.` : ''),
    )
    setTimeout(() => setAvisoLancar(''), 8000)
  }

  // Os defeitos que o reparador marcou nos setores da inspeção técnica (antes
  // só iam para o papel do cliente). Entram como serviço: com o preço do
  // catálogo quando o nome bate, senão sem preço — a linha pede o valor. O
  // dono do serviço é quem fez a inspeção. Já lançado não entra de novo.
  const defeitos = defeitosParaOrcamento(os)
  function lancarDefeitos(lista) {
    const novos = (lista || []).filter(d => !d.jaNoOrcamento)
      .map(d => servicoDoDefeito(d, { servicos, funcionarios, tecnicoId: os.tecnicoId }))
    if (novos.length === 0) return
    adicionarItensOrdem(os.id, novos)
    const semValor = novos.filter(n => !(pNum(n.valorUnitario) > 0)).length
    const comValor = novos.length - semValor
    const semDono = novos.filter(n => !n.mecanicoId).length
    setAvisoDefeitos(
      `${novos.length} ${novos.length === 1 ? 'serviço lançado' : 'serviços lançados'} no orçamento.`
      + (comValor ? ` ${comValor} com o preço do catálogo.` : '')
      + (semValor ? ` ${semValor} sem preço — digite o valor na lista abaixo.` : '')
      + (semDono ? ' Escolha o reparador no lápis de cada um.' : ''),
    )
    setTimeout(() => setAvisoDefeitos(''), 8000)
  }

  // Preço digitado direto na linha da peça sem preço. Só grava quando é um
  // valor de verdade; em branco, a linha continua pedindo o preço.
  function precoNaLinha(item, texto) {
    const v = pNum(texto)
    if (!(v > 0)) return
    editarItemOrdem(os.id, item.id, { valorUnitario: String(texto).trim(), quantidade: item.quantidade })
  }

  // Margem da peça avulsa (utils/margemPeca): uma só para a oficina, em cima
  // do custo. O painel de adicionar muda; a linha abaixo usa a que estiver.
  const margemPeca = margemDaConfig(config)
  function mudarMargemPeca(m) {
    setConfig(c => ({ ...c, margemPecaAvulsa: m }))
  }

  // Custo digitado na linha da peça avulsa sem preço: grava o custo (a margem
  // da OS fica completa) e a venda com a margem, de uma vez só.
  function custoNaLinha(item, texto) {
    const custo = pNum(texto)
    if (!(custo > 0)) return
    editarItemOrdem(os.id, item.id, {
      custoUnitario: valorParaCampo(custo),
      valorUnitario: valorParaCampo(vendaPelaMargem(custo, margemPeca)),
      quantidade: item.quantidade,
    })
  }

  function aplicarTaxaTodos() {
    const pct = parseFloat(taxaPct) || 0
    if (!pct || !os.itens?.length) return
    os.itens.forEach(item => {
      editarItemOrdem(os.id, item.id, { valorUnitario: (pNum(item.valorUnitario) * (1 + pct / 100)).toFixed(2).replace('.', ','), quantidade: item.quantidade })
    })
  }

  // Kit lançado item por item, pelo MESMO caminho do painel de adicionar. É o
  // que preserva o congelamento do custo da peça; reservar ou baixar é a regra
  // em setOrdens que decide, pelo status da OS.
  function aplicarKit({ itens, faltando }) {
    // Só interrompe quando há o que avisar: peça faltando. Kit completo entra
    // em um clique, que é o motivo de ele existir.
    if (faltando.length && !confirm(avisoDeFalta(faltando))) return
    adicionarItensOrdem(os.id, itens)
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-start gap-3">
          <button onClick={voltarParaLista} aria-label="Voltar para a lista de OS" className="mt-1 text-slate-400 hover:text-slate-600"><ArrowLeft size={18} /></button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-800">OS {os.id}</h2>
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor[os.status] || 'bg-slate-100 text-slate-600'}`}>{os.status}</span>
              {temPendencia && (
                <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-amber-100 text-amber-700 border border-amber-200">
                  <AlertTriangle size={11} /> Não salvo
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500">{cliente?.nome || os.clienteNome || '—'} • {[veiculo?.placa || os.veiculoPlaca, nomeVeiculo(veiculo, os)].filter(x => x && x !== '—').join(' ') || '—'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-nowrap">
          <button onClick={() => navigate(`/ordens-servico/${encodeURIComponent(os.id)}/editar`)} disabled={osFinalizada}
            title={osFinalizada ? 'OS finalizada — reabra a OS para editar' : ''}
            className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap flex-shrink-0"><Pencil size={14} />Editar</button>
          <button onClick={() => imprimir('a4det')} className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap flex-shrink-0"><Printer size={14} />Nota de Serviço</button>
          {temAvaliacao(os) && (
            <button onClick={imprimirAvaliacao}
              title="O que o reparador verificou em cada área e o que recomendamos — sem valores. Imprime ou salva em PDF."
              className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap flex-shrink-0"><ClipboardList size={14} />Avaliação técnica</button>
          )}
          {podeImprimirOrdemExecucao(os) && (
            <button onClick={imprimirOrdemReparador}
              title="O que o cliente autorizou, sem valores, com o QR das fotos do reparo"
              className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap flex-shrink-0"><ClipboardList size={14} />Ordem p/ reparador</button>
          )}
          <div className="relative flex-shrink-0">
            <button onClick={() => setMenuImpressao(v => !v)} className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"><Receipt size={14} />Recibo<ChevronDown size={14} /></button>
            {menuImpressao && (
              <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuImpressao(false)} />
              <div className="absolute right-0 mt-1 w-72 bg-white rounded-xl shadow-xl border border-slate-100 z-20 overflow-hidden">
                <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase">Escolha o modelo de impressão</p>
                {MODELOS_IMPRESSAO.map(m => (
                  <button key={m.id} onClick={() => imprimir(m.id)} className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition-colors border-t border-slate-50">
                    <p className="text-sm font-medium text-slate-700">{m.nome}</p>
                    <p className="text-xs text-slate-400">{m.desc}</p>
                  </button>
                ))}
              </div>
              </>
            )}
          </div>
          <button onClick={whatsapp} className="flex items-center gap-1.5 border border-green-200 text-green-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-green-50 transition-colors whitespace-nowrap flex-shrink-0"><MessageCircle size={14} />WhatsApp</button>
          {(fotosOS.length > 0 || fotosReparoOS.length > 0) && (
            <button onClick={enviarFotosAoCliente}
              title="Enviar ao cliente o link com as fotos do veículo"
              className="flex items-center gap-1.5 border border-cyan-200 text-cyan-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-cyan-50 transition-colors whitespace-nowrap flex-shrink-0">
              <Camera size={14} />Enviar fotos
            </button>
          )}
          <button onClick={gerarOrcamento} className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap flex-shrink-0"><FileText size={14} />Gerar Orçamento</button>
          {os.status === 'Aguardando Aprovação' && (
            <>
              <button onClick={confirmarAprovacao} disabled={processandoAcao}
                className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
                <ThumbsUp size={14} />Cliente aprovou
              </button>
              <button onClick={abrirRecusa} disabled={processandoAcao}
                className="flex items-center gap-1.5 border border-slate-300 text-slate-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap flex-shrink-0">
                <ThumbsDown size={14} />Cliente recusou
              </button>
            </>
          )}
          {os.status === 'Rejeitada' && (
            <button onClick={abrirRecusa} disabled={processandoAcao}
              className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-800 disabled:bg-slate-300 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
              <Banknote size={14} />Fechar recusa e entregar
            </button>
          )}
          {EM_EXECUCAO.includes(os.status) && (
            <button onClick={() => comProtecao(() => concluirReparo(os.id))} disabled={processandoAcao}
              title="O veículo vai para conferência antes de ser liberado"
              className="flex items-center gap-1.5 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
              {processandoAcao ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}Reparo concluído
            </button>
          )}
          {os.status === 'Em Conferência' && (
            temPermissao('conferir-os') ? (
              <button onClick={() => navigate(`/conferencia/${encodeURIComponent(os.id)}`)}
                className="flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
                <ClipboardList size={14} />Conferir veículo
              </button>
            ) : (
              <span className="text-xs text-slate-500 px-3 py-2 whitespace-nowrap">Aguardando conferência</span>
            )
          )}
          {podeCobrar && (
            <button onClick={() => { setPgtos([{ id: 1, forma: 'PIX', valor: total.toFixed(2).replace('.', ','), parcelas: '1' }]); setModalFinalizar(true) }} disabled={processandoAcao} className="flex items-center gap-1.5 bg-green-500 hover:bg-green-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
              <Banknote size={14} />Pagar e entregar
            </button>
          )}
          {/* OS que não tem como ser cobrada ficava sem saída para "Entregue":
              paga esconde o "Pagar e entregar" (cobraria de novo) e sem valor o
              modal nem abre — caso das fichas migradas, que vieram sem itens e
              sem a marca de pagas. Esta é a saída, sem tocar no caixa. */}
          {!osFinalizada && os.status !== 'Rejeitada' && !podeCobrar && (
            <button onClick={() => {
              const pergunta = os.pago
                ? 'Esta OS já está paga. Marcar como entregue SEM lançar nada no caixa?\n\nFica registrado no histórico que você liberou.'
                : 'Esta OS não tem valor lançado. Use se o veículo já foi pago e entregue no sistema antigo, ou se não há nada a cobrar.\n\nVira "Entregue" sem lançar nada no caixa, e fica registrado que você liberou. Confirmar?'
              if (!confirm(pergunta)) return
              comProtecao(() => entregarSemCobrar(os.id))
            }} disabled={processandoAcao}
              className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
              <CheckCircle2 size={14} />{os.pago ? 'Entregar (já paga)' : 'Entregar sem cobrança'}
            </button>
          )}
          {os.status === 'Concluída' && (
            <button onClick={() => setModalReabrir(true)} disabled={processandoAcao} className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
              <ArrowRightLeft size={14} />Reabrir OS
            </button>
          )}
          {os.status === 'Entregue' && (
            <button onClick={() => setModalReabrir(true)} disabled={processandoAcao} className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0">
              <ArrowRightLeft size={14} />Reabrir OS
            </button>
          )}
          <button onClick={excluir} disabled={processandoAcao} className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0"><Trash2 size={14} />Excluir</button>
        </div>
      </div>

      {ofertaOrdem && podeImprimirOrdemExecucao(os) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-green-50 border border-green-300 rounded-xl px-4 py-3">
          <p className="flex-1 text-sm text-green-800">
            <strong className="font-semibold">OS aprovada.</strong> Imprima a ordem para o reparador: só o que o cliente autorizou, sem valores, com o QR das fotos do reparo.
          </p>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={imprimirOrdemReparador}
              className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap">
              <Printer size={14} />Imprimir agora
            </button>
            <button onClick={() => setOfertaOrdem(false)}
              className="px-3 py-2 rounded-lg text-sm font-medium text-green-800 hover:bg-green-100 transition-colors whitespace-nowrap">
              Agora não
            </button>
          </div>
        </div>
      )}

      {/* Alterar status */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-slate-600 whitespace-nowrap">Alterar Status:</label>
        <select value={os.status} onChange={e => trocarStatus(e.target.value)}
          className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
          {STATUS_OS.filter(s => s !== 'Concluída' && s !== 'Entregue' && s !== 'Cancelada').map(s => <option key={s}>{s}</option>)}
          {/* OS antigas têm status que saíram do fluxo ("Aberta", "Em Andamento").
              Sem esta linha o seletor exibia "Recepção" — um status que não era o
              real — e quem encostasse nele movia a OS sem perceber. */}
          {!STATUS_OS.includes(os.status) && <option>{os.status}</option>}
          {['Concluída', 'Entregue', 'Cancelada'].includes(os.status) && <option>{os.status}</option>}
        </select>
        {(os.pago || os.status === 'Entregue') && (
          <span className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
            <AlertTriangle size={12} /> OS paga — mudar o status estorna o caixa
          </span>
        )}
      </div>

      {/* Abas */}
      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {ABAS.map(a => {
          const pendente = (a === 'Diagnóstico' && diagPendente) || (a === 'Fotos e Vistoria' && vistoriaPendente)
          return (
            <button key={a} onClick={() => trocarAba(a)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap flex-shrink-0 flex items-center gap-1.5 ${aba === a ? 'border-primary-500 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
              {a}
              {/* Sem o contador ninguém descobria que a OS tinha foto — era
                  preciso abrir a aba e rolar até o fim para ver as do reparo. */}
              {a === 'Fotos e Vistoria' && todasFotosOS.length > 0 && (
                <span className="text-[10px] font-bold bg-cyan-100 text-cyan-700 px-1.5 py-0.5 rounded-full">
                  {todasFotosOS.length}
                </span>
              )}
              {pendente && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Alterações não salvas" />}
            </button>
          )
        })}
      </div>

      {/* ===== DADOS ===== */}
      {aba === 'Dados' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
            <h3 className="font-semibold text-slate-800 mb-4">Informações</h3>
            {/* O que o cliente veio fazer, marcado na entrada. Dá para corrigir
                aqui se a recepção marcou errado — é o que o reparador vê na
                fila e o que decide se a avaliação abre completa. */}
            <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-50">
              <span className="text-sm text-slate-400">Tipo de atendimento</span>
              <select value={os.tipoAtendimento || ''} onChange={e => atualizarOrdem(os.id, { tipoAtendimento: e.target.value })}
                aria-label="Tipo de atendimento"
                className={`text-sm font-medium text-right border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500 ${os.tipoAtendimento ? 'text-slate-700' : 'text-slate-400'}`}>
                <option value="">Não informado</option>
                {TIPOS_ATENDIMENTO.map(t => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
              </select>
            </div>
            <Linha label="Data Entrada" valor={os.dataEntrada || os.data} />
            <Linha label="Data Conclusão" valor={os.dataConclusao || '—'} />
            <Linha label="KM Entrada" valor={os.kmEntrada || '—'} />
            <Linha label="Mecânico Responsável" valor={mecanico?.nome || '—'} />
            {os.descricaoProblema && <div className="pt-3 mt-1 border-t border-slate-50"><p className="text-xs text-slate-400 mb-1">Descrição do Problema</p><p className="text-sm text-slate-600">{os.descricaoProblema}</p></div>}
            {os.diagnostico && <div className="pt-3 mt-2 border-t border-slate-50"><p className="text-xs text-slate-400 mb-1">Diagnóstico</p><p className="text-sm text-slate-600">{os.diagnostico}</p></div>}
            {/* O que o reparador anotou só aparecia na aba Orçamento, longe de
                quem abre a OS para entender o que foi feito no carro. */}
            {os.observacoesTecnicas && (
              <div className="pt-3 mt-2 border-t border-slate-50">
                <p className="text-xs text-slate-400 mb-1">
                  Anotações do reparador{os.tecnicoNome ? ` — ${os.tecnicoNome}` : ''}
                </p>
                <p className="text-sm text-slate-600 whitespace-pre-line">{os.observacoesTecnicas}</p>
              </div>
            )}
            {os.pecasNecessarias?.length > 0 && (
              <div className="pt-3 mt-2 border-t border-slate-50">
                {/* Separadas pela área da avaliação em que o reparador lançou. */}
                <PecasDoReparador pecas={os.pecasNecessarias} carro={carroDasPecas}
                  titulo="Peças que ele pediu" classeTitulo="text-xs text-slate-400" />
              </div>
            )}
          </div>
          {/* A recepção coleta documento, endereço completo, 2º telefone, e-mail,
              motor e combustível — nada disso aparecia aqui, e não havia por onde
              corrigir quando alguém digitava errado na entrada. */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-800">Cliente / Veículo</h3>
              <button onClick={() => setModalCliente(true)}
                className="flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700">
                <Pencil size={13} />Corrigir dados
              </button>
            </div>

            <p className="text-xs text-slate-400 uppercase tracking-wide font-medium mb-1">Cliente</p>
            <Linha label="Nome" valor={cliente?.nome || os.clienteNome || '—'} />
            <Linha label="CPF / CNPJ" valor={cliente?.cpfCnpj || cliente?.cpf || '—'} />
            <Linha label="Telefone" valor={cliente?.telefone || '—'} />
            {cliente?.telefone2 && <Linha label="Telefone 2" valor={cliente.telefone2} />}
            <Linha label="E-mail" valor={cliente?.email || '—'} />
            <Linha label="Endereço" valor={[cliente?.endereco, cliente?.numero].filter(Boolean).join(', ') || '—'} />
            <Linha label="Bairro" valor={cliente?.bairro || '—'} />
            <Linha label="Cidade / UF" valor={cliente?.cidadeEstado || '—'} />
            <Linha label="CEP" valor={cliente?.cep || '—'} />

            <p className="text-xs text-slate-400 uppercase tracking-wide font-medium mt-4 mb-1 pt-3 border-t border-slate-50">Veículo</p>
            <Linha label="Placa" valor={veiculo?.placa || os.veiculoPlaca || '—'} />
            <Linha label="Marca / Modelo" valor={nomeVeiculo(veiculo, os)} />
            <Linha label="Ano" valor={veiculo?.ano || '—'} />
            <Linha label="Cor" valor={veiculo?.cor || '—'} />
            <Linha label="Motor" valor={veiculo?.motor || '—'} />
            <Linha label="Combustível" valor={veiculo?.combustivel || os.combustivel || '—'} />
            {os.ultimaRevisao && <Linha label="Última revisão" valor={os.ultimaRevisao} />}
            {os.numCondutores && <Linha label="Nº de condutores" valor={os.numCondutores} />}
          </div>

          {/* A conferência de entrega era gravada e nunca lida: não havia como
              saber quem liberou o carro, quando, nem o que foi checado. */}
          {conferencias.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 lg:col-span-2">
              <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <ShieldCheck size={15} className="text-cyan-500" />Conferência de entrega
              </h3>
              <div className="space-y-4">
                {conferencias.map((c, i) => {
                  const problemas = (c.itens || []).filter(it => it.status === 'problema')
                  const ok = (c.itens || []).filter(it => it.status === 'ok').length
                  const na = (c.itens || []).filter(it => it.status === 'na').length
                  return (
                    <div key={c.conferidoEm + i} className={`rounded-xl border p-4 ${c.aprovado ? 'border-green-200 bg-green-50/40' : 'border-red-200 bg-red-50/40'}`}>
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.aprovado ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {c.aprovado ? 'Liberado para entrega' : 'Devolvido para reparo'}
                        </span>
                        <span className="text-sm text-slate-700 font-medium">{c.conferidoPorNome || '—'}</span>
                        <span className="text-xs text-slate-400">{c.conferidoEm}</span>
                        <span className="ml-auto text-xs text-slate-400">{ok} ok · {na} n/a · {problemas.length} problema(s)</span>
                      </div>
                      {problemas.length > 0 && (
                        <ul className="mb-2 space-y-1">
                          {problemas.map(p => (
                            <li key={p.id} className="text-sm text-red-700 flex gap-1.5">
                              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
                              <span><strong>{p.label}:</strong> {p.nota || 'sem descrição'}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {(c.itens || []).filter(it => it.status !== 'problema').map(it => (
                          <span key={it.id} className={`text-xs px-2 py-0.5 rounded-full ${
                            it.status === 'ok' ? 'bg-white text-slate-600 border border-slate-200' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {it.status === 'ok' ? '✓' : '—'} {it.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== ENTRADA ===== */}
      {aba === 'Entrada' && (
        <div className="space-y-4">
          {(os.relatoCliente || os.falhasScanner || (os.luzesPainel && os.luzesPainel.length > 0)) && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
              <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><ClipboardList size={15} className="text-blue-500" />Relato do Cliente</h3>
              <div className="space-y-3">
                {os.relatoCliente && (
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wide font-medium mb-1">Queixa</p>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{os.relatoCliente}</p>
                  </div>
                )}
                {os.falhasScanner && (
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wide font-medium mb-1">Falhas / Scanner</p>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap font-mono bg-slate-50 rounded-lg p-3">{os.falhasScanner}</p>
                  </div>
                )}
                {os.luzesPainel && os.luzesPainel.length > 0 && (
                  <div>
                    <p className="text-xs text-amber-600 uppercase tracking-wide font-medium mb-2">Luzes do Painel ({os.luzesPainel.length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {os.luzesPainel.map(l => (
                        <span key={l} className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full font-medium">{l}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Autorização do diagnóstico: comprovação interna de que o cliente
              assinou, com data e hora. Sem assinatura, mostra que está pendente
              em vez de simplesmente não aparecer. */}
          {os.assinatura ? (
            <div className="bg-white rounded-xl shadow-sm border border-green-200 p-5">
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <PenTool size={15} className="text-green-500" />
                <h3 className="font-semibold text-slate-800">Assinatura do Cliente</h3>
                <span className="ml-auto text-xs text-green-700 font-medium flex items-center gap-1 bg-green-50 border border-green-200 px-2 py-1 rounded-full">
                  <CheckCircle2 size={12} />Assinado
                </span>
              </div>
              {/* Fundo branco por estilo direto: a classe bg-white é reescrita
                  para cinza-escuro no modo escuro, a mesma cor do traço da
                  assinatura — o desenho sumia. */}
              <img src={os.assinatura} alt="Assinatura do cliente"
                style={{ backgroundColor: '#ffffff' }}
                className="max-h-24 border border-slate-200 rounded-lg p-2" />
              <p className="text-xs text-slate-500 mt-2">
                {os.assinaturaTempo
                  ? `Autorização do diagnóstico assinada em ${new Date(os.assinaturaTempo).toLocaleString('pt-BR')}`
                  : 'Autorização do diagnóstico assinada (sem registro de horário)'}
                {cliente?.nome ? ` · ${cliente.nome}` : ''}
              </p>
            </div>
          ) : (
            <div className="bg-amber-50 rounded-xl border border-amber-200 p-5">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <PenTool size={15} className="text-amber-600" />
                <h3 className="font-semibold text-amber-900">Cliente ainda não assinou</h3>
              </div>
              <p className="text-sm text-amber-800">
                A autorização do diagnóstico não foi assinada. Sem ela não há registro de que
                o cliente foi informado de que o diagnóstico é cobrado.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <button onClick={enviarLinkAssinatura}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors">
                  <MessageCircle size={15} /> Enviar link para assinar
                </button>
                <button onClick={copiarLinkAssinatura}
                  className="flex items-center gap-2 border border-amber-300 text-amber-800 px-4 py-2 rounded-lg text-sm font-medium hover:bg-amber-100 transition-colors">
                  {linkAssinCopiado ? <Check size={15} /> : <Copy size={15} />}
                  {linkAssinCopiado ? 'Copiado!' : 'Copiar link'}
                </button>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
            <h3 className="font-semibold text-slate-800 mb-4">Dados da Entrada</h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Linha label="Atendente" valor={os.atendente || '—'} />
              <Linha label="KM Entrada" valor={os.kmEntrada || '—'} />
              <Linha label="Combustível" valor={os.combustivel || '—'} />
              <Linha label="Nº Condutores" valor={os.numCondutores || '—'} />
              <Linha label="Última Revisão" valor={os.ultimaRevisao || '—'} />
              <Linha label="Data Entrada" valor={os.dataEntrada || os.data || '—'} />
            </div>
          </div>

          {!os.relatoCliente && !os.falhasScanner && (!os.luzesPainel || os.luzesPainel.length === 0) && !os.assinatura && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-10 text-center">
              <ClipboardList size={32} className="text-slate-300 mx-auto mb-3" />
              <p className="font-medium text-slate-600">Nenhum dado de entrada registrado</p>
              <p className="text-sm text-slate-400 mt-1">Os dados de entrada são preenchidos na tela de Nova Entrada.</p>
            </div>
          )}
        </div>
      )}

      {/* ===== DIAGNÓSTICO ===== */}
      {aba === 'Diagnóstico' && (
        <div className="space-y-4">
          {/* A avaliação por áreas é preenchida pelo reparador na tela dele;
              aqui o escritório vê o resumo e imprime o papel do cliente. */}
          {temAvaliacao(os) && (() => {
            const itensAval = itensDaAvaliacao(os)
            const r = resumoDaAvaliacao(itensAval)
            const recs = recomendacoesDaAvaliacao(os, itensAval)
            const nFotos = fotosNumeradas(itensAval).total
            return (
              <div className="bg-white rounded-xl shadow-sm border border-primary-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 text-sm text-slate-600">
                  <p className="font-semibold text-slate-800">Avaliação técnica por áreas</p>
                  <p className="text-xs mt-0.5">
                    {r.verificados} itens verificados · {r.ok} OK · <span className="text-amber-700">{r.atencao} atenção</span> · <span className="text-red-600">{r.problema} troca</span>
                    {recs.length > 0 && <> · {recs.length} recomendação(ões)</>}
                    {nFotos > 0 && <> · {nFotos} {nFotos === 1 ? 'foto' : 'fotos'}</>}
                  </p>
                </div>
                <button onClick={imprimirAvaliacao}
                  className="flex items-center justify-center gap-1.5 bg-primary-500 hover:bg-primary-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap">
                  <Printer size={14} />Imprimir / PDF
                </button>
              </div>
            )
          })()}
          {/* Os defeitos por setor, só para ver; lançar é na aba Orçamento. */}
          {defeitos.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <DefeitosDoReparador defeitos={defeitos} />
              <button type="button" onClick={() => trocarAba('Orçamento')}
                className="mt-2 text-xs font-semibold text-primary-600 hover:text-primary-700">
                Lançar no orçamento →
              </button>
            </div>
          )}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                <Wrench size={15} className="text-primary-500" />Diagnóstico Técnico
              </h3>
              {os.tecnicoNome && (
                <span className="text-xs text-blue-600 font-medium">{os.tecnicoNome} {os.diagnosticadoEm ? `· ${os.diagnosticadoEm}` : ''}</span>
              )}
            </div>
            <div className="space-y-3">
              {diagItens.map(item => (
                <div key={item.id} className="md:grid md:grid-cols-12 md:gap-3 md:items-center space-y-2 md:space-y-0 pb-3 md:pb-2 border-b border-slate-100 md:border-slate-50 last:border-0">
                  <div className="md:col-span-4">
                    <p className="text-sm font-medium text-slate-700">{item.label}</p>
                    {item.unidade && <p className="text-xs text-slate-400">{item.unidade}</p>}
                  </div>
                  <div className="md:col-span-4">
                    <input type="text" placeholder="Valor medido..."
                      aria-label={`Valor medido — ${item.label}`}
                      value={item.value || ''}
                      onChange={e => setValorDiag(item.id, 'value', e.target.value)}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 md:py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-200" />
                  </div>
                  <div className="md:col-span-4 flex gap-1.5">
                    {Object.entries(STATUS_DIAG).map(([key, { label, cls }]) => (
                      <button key={key}
                        onClick={() => setValorDiag(item.id, 'status', key)}
                        className={`flex-1 py-2 md:py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          item.status === key ? cls : 'border-slate-200 text-slate-400 hover:border-slate-300'
                        }`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="pt-2">
                <label className="block text-sm font-medium text-slate-700 mb-2">Observações gerais</label>
                <textarea rows={3} value={obsTecnicas}
                  onChange={e => setObsTecnicasLocal(e.target.value)}
                  placeholder="Conclusão do diagnóstico, serviços recomendados, peças necessárias..."
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 resize-none" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 justify-end">
            {diagPendente && (
              <span className="text-xs text-amber-700 font-medium flex items-center gap-1 mr-auto">
                <AlertTriangle size={13} /> Alterações ainda não salvas
              </span>
            )}
            <button onClick={() => salvarDiagLocal(null)} disabled={salvandoDiag}
              className="flex items-center gap-2 border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition-colors">
              <Save size={15} /> {salvandoDiag ? 'Salvando...' : 'Salvar Progresso'}
            </button>
            {os.status === 'Em Diagnóstico' && (
              <button onClick={() => salvarDiagLocal('Aguardando Aprovação')}
                className="flex items-center gap-2 bg-purple-500 hover:bg-purple-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors">
                <FileText size={15} /> Enviar Orçamento
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===== ORÇAMENTO ===== */}
      {aba === 'Orçamento' && (
        <div className="space-y-4">

        {/* Parecer do reparador — é a base para montar os itens abaixo */}
        {(os.observacoesTecnicas || os.pecasNecessarias?.length > 0 || defeitos.length > 0) && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <Wrench size={15} className="text-blue-600" />
              <h3 className="font-semibold text-blue-900 text-sm">O que o reparador concluiu</h3>
              {os.tecnicoNome && (
                <span className="text-xs text-blue-700 ml-auto">
                  {os.tecnicoNome}{os.diagnosticadoEm ? ` · ${os.diagnosticadoEm}` : ''}
                </span>
              )}
            </div>

            {/* O que ele marcou em cada setor da inspeção técnica vem
                primeiro: antes só ia para o papel do cliente, e um defeito
                ficou fora do orçamento. */}
            {defeitos.length > 0 && (
              <div className="mb-3">
                <DefeitosDoReparador defeitos={defeitos} onLancar={lancarDefeitos}
                  desabilitado={osFinalizada} motivoDesabilitado="OS finalizada — reabra a OS para alterar os itens" />
                {avisoDefeitos && (
                  <p className="mt-2 text-xs font-medium text-green-800 bg-green-50 border border-green-200 rounded-lg px-2.5 py-1.5">{avisoDefeitos}</p>
                )}
              </div>
            )}

            {os.observacoesTecnicas && (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{os.observacoesTecnicas}</p>
            )}

            {os.pecasNecessarias?.length > 0 && (
              <div className="mt-3 pt-3 border-t border-blue-200">
                {/* Separadas pela área da avaliação em que o reparador lançou,
                    com o "Copiar lista" para mandar ao fornecedor. */}
                <PecasDoReparador pecas={os.pecasNecessarias} carro={carroDasPecas} titulo="Peças que ele pediu"
                  extra={
                    <button type="button" onClick={lancarPecasDoReparador}
                      disabled={osFinalizada || lancamento.novas.length === 0}
                      title={osFinalizada ? 'OS finalizada — reabra a OS para alterar os itens'
                        : lancamento.novas.length === 0 ? 'Todas as peças do reparador já estão no orçamento'
                          : 'Lança todas como peça avulsa, sem preço — depois é só digitar o custo de cada uma (a venda sai com a margem)'}
                      className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap bg-primary-500 hover:bg-primary-600 text-white disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed">
                      <Plus size={13} />
                      {lancamento.novas.length === 0 ? 'Já estão no orçamento' : `Lançar no orçamento (${lancamento.novas.length})`}
                    </button>
                  } />
                {avisoLancar && (
                  <p className="mt-2 text-xs font-medium text-green-800 bg-green-50 border border-green-200 rounded-lg px-2.5 py-1.5">{avisoLancar}</p>
                )}
                <p className="text-xs text-blue-700 mt-2">
                  Lance cada uma como item abaixo para entrar no valor e sair do estoque.
                </p>
              </div>
            )}
          </div>
        )}

        {/* O pedido pronto para colar no ChatGPT: peças com preço e link e a
            mão de obra pela hora da oficina (Configurações). Só aparece quando
            o reparador deixou serviço ou peça para cotar. */}
        <PedidoCotacao os={os} veiculo={veiculo} valorHora={config?.valorHoraMaoObra} />

        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <div>
              <h3 className="font-semibold text-slate-800">Itens / Orçamento</h3>
              <p className="text-sm text-slate-500">
                Total: {fmt(total)}{descGeral > 0 ? ` (desc. ${fmt(descGeral)})` : ''}
                {/* Para nenhum orçamento sair com peça a R$ 0,00 sem ninguém ver. */}
                {semPreco > 0 && <span className="ml-1 font-semibold text-amber-700">· {semPreco} {semPreco === 1 ? 'item sem preço' : 'itens sem preço'}</span>}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                <span className="text-xs font-medium text-amber-700 whitespace-nowrap">Acréscimo:</span>
                <input type="number" value={taxaPct} onChange={e => mudarTaxaPct(e.target.value)} min="0" max="100" step="0.5"
                  aria-label="Percentual de acréscimo desta OS" title="Fica gravado nesta OS"
                  className="w-12 text-sm text-right focus:outline-none bg-transparent font-semibold text-amber-800" />
                <span className="text-sm font-semibold text-amber-700">%</span>
                <button onClick={aplicarTaxaTodos}
                  className="text-xs px-2 py-0.5 bg-amber-500 hover:bg-amber-600 text-white rounded font-medium transition-colors whitespace-nowrap">
                  Todos
                </button>
              </div>
              <SeletorKit onAplicar={aplicarKit} desabilitado={osFinalizada}
                titulo={osFinalizada ? 'OS finalizada — reabra a OS para alterar os itens' : 'Lança de uma vez as peças e a mão de obra do kit'} />
              <button onClick={() => setPainelItem(v => !v)} disabled={osFinalizada} aria-expanded={painelItem}
                title={osFinalizada ? 'OS finalizada — reabra a OS para alterar os itens' : ''}
                className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                <Plus size={15} />Adicionar item
              </button>
            </div>
          </div>

          {/* Painel embutido: abre aqui mesmo e continua aberto entre um item e
              outro — um orçamento real tem vários. */}
          {painelItem && !osFinalizada && (
            <div className="mb-4">
              {/* `ordens` liga a referencia de preco: o painel mostra quanto
                  esta oficina ja cobrou por aquele servico, separando este
                  modelo dos outros carros. `custoHora` liga a regua. */}
              <PainelAdicionarItem
                exigirReparador
                servicos={servicos}
                estoque={estoque}
                reservadoDe={reservadoDe}
                funcionarios={funcionarios}
                ordens={ordens}
                modeloAtual={nomeVeiculo(veiculo, os)}
                ignorarOS={os.id}
                custoHora={custoHoraOficina}
                getModeloDaOS={o => nomeVeiculo(getVeiculo(o.veiculoId), o)}
                onFechar={() => setPainelItem(false)}
                onAdd={item => adicionarItemOrdem(os.id, item)}
                margemPeca={margemPeca}
                onMudarMargem={mudarMargemPeca}
                exigirCusto
              />
            </div>
          )}

          {(!os.itens || os.itens.length === 0) ? (
            <p className="text-center text-sm text-slate-400 py-10">Nenhum item adicionado</p>
          ) : (
            <>
            {/* A pergunta "quanto é de mão de obra?" respondida sem ler a lista.
                Só aparece quando há os dois tipos: numa OS só de serviço, três
                cartões dizendo a mesma coisa é ruído. */}
            {agrupar && (
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-blue-50 rounded-xl px-3 py-2.5">
                  <p className="text-[11px] text-blue-700">Mão de obra</p>
                  <p className="text-base font-bold text-blue-900 tabular-nums">{fmt(totalServicos)}</p>
                </div>
                <div className="bg-orange-50 rounded-xl px-3 py-2.5">
                  <p className="text-[11px] text-orange-700">Peças</p>
                  <p className="text-base font-bold text-orange-900 tabular-nums">{fmt(totalPecas)}</p>
                </div>
                <div className="bg-slate-100 rounded-xl px-3 py-2.5">
                  <p className="text-[11px] text-slate-500">Total</p>
                  <p className="text-base font-bold text-slate-800 tabular-nums">{fmt(total)}</p>
                </div>
              </div>
            )}
            <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full min-w-[480px]">
              <thead>
                <tr className="border-y border-slate-100 text-xs text-slate-500 uppercase">
                  <th className="text-left py-2 font-semibold">Item</th>
                  <th className="text-center py-2 font-semibold">Qtd</th>
                  <th className="text-right py-2 font-semibold">Valor Un.</th>
                  <th className="text-right py-2 font-semibold">Desc.</th>
                  <th className="text-right py-2 font-semibold">Subtotal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {agrupar ? (
                  [
                    { chave: 'servico', rotulo: 'Mão de obra', itens: itensServico, total: totalServicos,
                      fundo: 'bg-blue-50', texto: 'text-blue-800' },
                    { chave: 'peca', rotulo: 'Peças', itens: itensPeca, total: totalPecas,
                      fundo: 'bg-orange-50', texto: 'text-orange-800' },
                  ].map(g => (
                    <Fragment key={g.chave}>
                      {/* O subtotal do grupo cai na MESMA coluna dos subtotais de
                          item: lê-se descendo o olho por uma linha só. */}
                      <tr className={g.fundo}>
                        <td colSpan={4} className={`py-1.5 px-2 text-xs font-semibold uppercase tracking-wide ${g.texto}`}>
                          {g.rotulo}
                        </td>
                        <td className={`py-1.5 px-2 text-right text-xs font-semibold ${g.texto}`}>{fmt(g.total)}</td>
                        <td className={g.fundo}></td>
                      </tr>
                      {g.itens.map(linhaDoItem)}
                    </Fragment>
                  ))
                ) : os.itens.map(linhaDoItem)}
              </tbody>
              <tfoot>
                {descGeral > 0 && (
                  <tr className="border-t border-slate-100">
                    <td colSpan={4} className="py-2 text-right text-sm text-slate-500">Subtotal</td>
                    <td className="py-2 text-right text-sm text-slate-500">{fmt(subtotal)}</td>
                    <td></td>
                  </tr>
                )}
                {/* O desconto NÃO se digita aqui.
                    Ele passou para o momento de fechar a nota, dentro de "Pagar e
                    entregar": desconto é decisão do fechamento, e dado ali ele
                    nasce junto do pagamento que o caixa vai registrar. Aqui a
                    linha só mostra o que já foi concedido, para o total continuar
                    se explicando sozinho. */}
                {descGeral > 0 && (
                  <tr>
                    <td colSpan={4} className="py-2 text-right text-sm text-slate-500">
                      Desconto concedido no fechamento
                    </td>
                    <td className="py-2 text-right text-sm text-red-500 font-medium">- {fmt(descGeral)}</td>
                    <td></td>
                  </tr>
                )}
                <tr className="border-t border-slate-200">
                  <td colSpan={4} className="py-3 text-right text-sm font-semibold text-slate-600">Total</td>
                  <td className="py-3 text-right font-bold text-slate-800">{fmt(total)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
            </div>
            </>
          )}
        </div>

        <MargemDaOS os={os} total={total} />

        {/* Observações e validade do orçamento — mesmos campos da tela de
            Orçamentos avulsa; saem na impressão. Salvam ao sair do campo. */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
          <h3 className="font-semibold text-slate-800 mb-3">Observações e validade do orçamento</h3>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-3">
            <label className="block">
              <span className="text-xs text-slate-500">Observações (saem na impressão)</span>
              <textarea rows={3}
                value={obsOrcLocal ?? os.observacoes ?? ''}
                onChange={e => setObsOrcLocal(e.target.value)}
                onBlur={() => {
                  if (obsOrcLocal === null || obsOrcLocal === (os.observacoes || '')) { setObsOrcLocal(null); return }
                  atualizarOrdem(os.id, { observacoes: obsOrcLocal })
                  setObsOrcLocal(null)
                }}
                disabled={osFinalizada}
                placeholder="Garantia, condições, prazo..."
                className="w-full mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none disabled:bg-slate-50 disabled:text-slate-400" />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Validade do orçamento</span>
              <select value={os.validadeOrcamento || ''}
                onChange={e => atualizarOrdem(os.id, { validadeOrcamento: e.target.value })}
                disabled={osFinalizada}
                className="w-full mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-slate-50 disabled:text-slate-400">
                <option value="">Sem validade</option>
                <option>7 dias</option>
                <option>15 dias</option>
                <option>30 dias</option>
                <option>60 dias</option>
              </select>
              <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                Sai na impressão enquanto a OS não for paga; some no recibo final.
              </p>
            </label>
          </div>
        </div>
        </div>
      )}

      {/* ===== FOTOS E VISTORIA ===== */}
      {aba === 'Fotos e Vistoria' && (
        <>
          {fotoAmpliada && (
            <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center" onClick={() => setFotoAmpliada(null)}>
              <button onClick={() => setFotoAmpliada(null)} className="absolute top-4 right-4 z-10 p-2 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors"><X size={24} /></button>
              {conjuntoDaFoto(fotoAmpliada).findIndex(f => f.id === fotoAmpliada.id) > 0 && (
                <button onClick={e => { e.stopPropagation(); navegarFoto(-1) }} className="absolute left-4 p-3 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors"><ChevronLeft size={28} /></button>
              )}
              <img src={fotoAmpliada.url || fotoAmpliada.dataUrl} alt="Foto ampliada" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" onClick={e => e.stopPropagation()} />
              {conjuntoDaFoto(fotoAmpliada).findIndex(f => f.id === fotoAmpliada.id) < conjuntoDaFoto(fotoAmpliada).length - 1 && (
                <button onClick={e => { e.stopPropagation(); navegarFoto(1) }} className="absolute right-4 p-3 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors"><ChevronRight size={28} /></button>
              )}
              <div className="absolute bottom-4 text-white/70 text-sm bg-black/50 px-4 py-1.5 rounded-full flex items-center gap-2">
                {/* Diz de QUAL bloco a foto veio: com os dois abertos na mesma
                    aba, "3 / 8" sozinho não diz se é entrada ou reparo. */}
                <span className="font-medium">
                  {conjuntoDaFoto(fotoAmpliada) === fotosReparoOS ? 'Reparo' : 'Entrada'}
                </span>
                <span>·</span>
                <span className="font-medium">{fotoAmpliada.categoria}</span>
                <span>·</span>
                <span>{conjuntoDaFoto(fotoAmpliada).findIndex(f => f.id === fotoAmpliada.id) + 1} / {conjuntoDaFoto(fotoAmpliada).length}</span>
              </div>
            </div>
          )}

          {/* As fotos do reparo (peça velha e nova) são a prova do serviço e é o
              que se procura aqui — ficavam no fim, atrás da grade de entrada, e
              pareciam não existir. Quando há fotos de reparo, elas vêm primeiro. */}
          <div className="flex flex-col gap-4">
            <div className={`bg-white rounded-xl shadow-sm border border-slate-100 p-5 ${fotosReparoOS.length > 0 ? 'order-2' : 'order-1'}`}>
              <div className="flex items-center gap-2 mb-4">
                <Camera size={15} className="text-cyan-500" />
                <h3 className="font-semibold text-slate-800">Fotos do Veículo</h3>
                <span className="text-xs text-slate-400">na entrada</span>
                <span className="ml-auto text-xs text-slate-400">{fotosOS.length} foto(s)</span>
              </div>

              <div className="flex items-center gap-3 mb-4">
                <select value={categoriaFoto} onChange={e => setCategoriaFoto(e.target.value)}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-200">
                  {CATEGORIAS_FOTO.map(c => <option key={c}>{c}</option>)}
                </select>
                <button onClick={() => inputFotoRef.current?.click()} disabled={enviandoFoto}
                  className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl text-sm font-semibold transition-colors">
                  {enviandoFoto
                    ? <><Loader2 size={15} className="animate-spin" /> Enviando...</>
                    : <><Camera size={15} /> Tirar foto</>}
                </button>
                {/* Sem o capture, o celular abre o seletor com a galeria — o campo
                    da câmera pula direto para ela e não deixava buscar foto já tirada. */}
                <button onClick={() => inputGaleriaRef.current?.click()} disabled={enviandoFoto}
                  className="flex items-center gap-2 border border-cyan-300 text-cyan-700 hover:bg-cyan-50 disabled:opacity-50 px-4 py-2 rounded-xl text-sm font-semibold transition-colors">
                  <ImagePlus size={15} /> Galeria
                </button>
                <input ref={inputFotoRef} type="file" accept={ACEITA_IMAGEM} multiple
                  onChange={adicionarFotoOS} className="hidden" capture="environment" />
                <input ref={inputGaleriaRef} type="file" accept={ACEITA_IMAGEM} multiple
                  onChange={adicionarFotoOS} className="hidden" />
              </div>

              {fotosOS.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-slate-200 rounded-xl text-center">
                  <Camera size={28} className="text-slate-300 mb-2" />
                  <p className="text-sm text-slate-400">Nenhuma foto adicionada</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {fotosOS.map(f => (
                    <div key={f.id}
                      className="relative group aspect-video bg-slate-100 rounded-xl overflow-hidden border border-slate-200 shadow-sm cursor-zoom-in"
                      onClick={() => setFotoAmpliada(f)}>
                      <img src={f.url || f.dataUrl} alt={f.categoria} className="w-full h-full object-cover" />
                      <div className="absolute top-1.5 left-1.5 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded pointer-events-none">{f.categoria}</div>
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between p-2">
                        <ZoomIn size={22} className="text-white" />
                        <button
                          aria-label="Remover foto"
                          onClick={e => { e.stopPropagation(); if (confirm('Remover esta foto da vistoria?')) removerFotoOS(f.id) }}
                          className="p-1.5 bg-red-500 text-white rounded-lg self-end"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* O bloco do reparo aparece SEMPRE, mesmo vazio.
                Antes ele sumia quando não havia foto, e quem estava conferindo
                não conseguia distinguir "o reparador não fotografou" de "esta
                tela não mostra foto de reparo". Conferir é justamente precisar
                enxergar a AUSÊNCIA — um bloco que some não prova nada. */}
            <div className={`bg-white rounded-xl shadow-sm p-5 ${fotosReparoOS.length > 0
              ? 'border-2 border-orange-200 order-1'
              : 'border border-dashed border-slate-300 order-2'}`}>
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <Wrench size={15} className={fotosReparoOS.length > 0 ? 'text-orange-500' : 'text-slate-400'} />
                <h3 className="font-semibold text-slate-800">Fotos do reparo</h3>
                <span className="text-xs text-slate-400">peça velha, peça nova, antes e depois</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${fotosReparoOS.length > 0
                  ? 'text-orange-700 bg-orange-50'
                  : 'text-slate-500 bg-slate-100'}`}>{fotosReparoOS.length} foto(s)</span>
                <button onClick={() => navigate(`/oficina/reparo/${encodeURIComponent(os.id)}`)}
                  className={`ml-auto text-xs font-medium hover:underline ${fotosReparoOS.length > 0 ? 'text-orange-700' : 'text-primary-600'}`}>
                  {fotosReparoOS.length > 0 ? 'Adicionar ou remover' : 'Anexar fotos do reparo'}
                </button>
              </div>

              {fotosReparoOS.length > 0 ? (
                <>
                  <p className="text-xs text-slate-500 mb-3">
                    O cliente vê estas fotos no link de "Enviar fotos", em um bloco separado das fotos de entrada.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {fotosReparoOS.map(f => (
                      <div key={f.id} className="relative aspect-video bg-slate-100 rounded-xl overflow-hidden border border-slate-200 cursor-zoom-in"
                        onClick={() => setFotoAmpliada(f)}>
                        <img src={f.url || f.dataUrl} alt={f.categoria} className="w-full h-full object-cover" />
                        <div className="absolute top-1.5 left-1.5 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">{f.categoria}</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500 leading-relaxed">
                  Nenhuma foto do reparo foi anexada ainda.
                  <span className="block text-xs text-slate-400 mt-1">
                    São a prova do serviço executado — peça removida, peça nova, antes e depois.
                  </span>
                </p>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 order-3">
              <div className="flex items-center gap-2 mb-4">
                <Eye size={15} className="text-slate-500" />
                <h3 className="font-semibold text-slate-800">Inspeção Visual</h3>
                <span className="ml-auto text-xs text-slate-400">
                  {vistoriaItens.filter(i => i.status).length}/{vistoriaItens.length} itens
                </span>
              </div>
              <div className="space-y-1">
                {vistoriaItens.map(item => (
                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2 border-b border-slate-50 last:border-0">
                    <span className="text-sm text-slate-700">{item.label}</span>
                    <div className="flex gap-1.5 flex-shrink-0">
                      {Object.entries(STATUS_INSP).map(([key, { label, cls }]) => (
                        <button key={key}
                          onClick={() => setStatusInsp(item.id, key)}
                          className={`flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            item.status === key ? cls + ' border-transparent' : 'border-slate-200 text-slate-400 hover:border-slate-300'
                          }`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 order-4">
              {vistoriaPendente && (
                <span className="text-xs text-amber-700 font-medium flex items-center gap-1 mr-auto">
                  <AlertTriangle size={13} /> Alterações ainda não salvas
                </span>
              )}
              {salvandoVistoria && (
                <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                  <CheckCircle2 size={13} /> Vistoria salva
                </span>
              )}
              <button onClick={salvarVistoriaLocal} disabled={enviandoFoto}
                className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors">
                <Save size={15} /> Salvar Vistoria
              </button>
            </div>
          </div>
        </>
      )}

      {/* ===== HISTÓRICO ===== */}
      {aba === 'Histórico' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
          <h3 className="font-semibold text-slate-800 mb-4">Histórico</h3>
          {(!os.historico || os.historico.length === 0) ? (
            <p className="text-sm text-slate-400">Sem histórico</p>
          ) : (
            <div className="space-y-3">
              {os.historico.map(h => (
                <div key={h.id} className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary-400 mt-1.5"></div>
                  <div>
                    <p className="text-sm text-slate-700">{h.texto}</p>
                    <p className="text-xs text-slate-400">{h.data}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Avaliação com fotos: com fotos para o PDF do WhatsApp; sem fotos para
          o papel, numa página só e sem gastar tinta com foto. */}
      {escolhaAvaliacao && (
        <ModalBase title="Imprimir a avaliação técnica" onClose={() => setEscolhaAvaliacao(false)}>
          <p className="text-sm text-slate-500 mb-3">Esta avaliação tem fotos. Como quer imprimir?</p>
          <div className="space-y-2">
            <button onClick={() => imprimirAvaliacaoCom(true)}
              className="w-full text-left border border-primary-300 bg-primary-50 hover:bg-primary-100 rounded-lg px-4 py-3 transition-colors">
              <p className="text-sm font-semibold text-primary-700 flex items-center gap-1.5"><Camera size={14} />Com fotos</p>
              <p className="text-xs text-slate-500">As fotos saem embaixo de cada área. Bom para salvar em PDF e mandar no WhatsApp.</p>
            </button>
            <button onClick={() => imprimirAvaliacaoCom(false)}
              className="w-full text-left border border-slate-200 hover:bg-slate-50 rounded-lg px-4 py-3 transition-colors">
              <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5"><Printer size={14} />Sem fotos</p>
              <p className="text-xs text-slate-500">O papel compacto, numa página só. Economiza tinta.</p>
            </button>
          </div>
        </ModalBase>
      )}

      {modalCliente && (
        <ModalEditarClienteVeiculo cliente={cliente} veiculo={veiculo} os={os}
          onClose={() => setModalCliente(false)}
          onSalvar={(c, v) => { salvarClienteVeiculo(c, v); setModalCliente(false) }} />
      )}
      {/* Modal Finalizar OS */}
      {modalFinalizar && (() => {
        const somaPgtos = pgtos.reduce((s, p) => s + pNum(p.valor), 0)
        const restante = total - somaPgtos
        const valido = Math.abs(restante) < 0.01
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/40" onClick={() => setModalFinalizar(false)} />
            <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
                <h3 className="font-semibold text-slate-800">Pagar e Entregar — OS {os.id}</h3>
                <button onClick={() => setModalFinalizar(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"><X size={18} /></button>
              </div>
              <div className="px-5 py-4 space-y-4">
                <div className="bg-slate-50 rounded-lg px-4 py-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Mão de obra</span>
                    <span className="text-sm text-slate-500">{fmt(totalServicos)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Peças</span>
                    <span className="text-sm text-slate-500">{fmt(totalPecas)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-1 mt-1">
                    <span className="text-sm text-slate-400">Subtotal</span>
                    <span className="text-sm text-slate-500">{fmt(subtotal)}</span>
                  </div>
                  {/* O desconto se dá AQUI, na hora de fechar. Gravar na OS na
                      hora (e não só no fim) é o que faz o caixa, o financeiro e
                      o DRE receberem o valor com desconto: quem cobra é
                      `entregarOrdem`, que lê a OS gravada, não esta tela. */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label htmlFor="desconto-fechamento" className="text-sm text-red-500">Desconto (R$)</label>
                    <input
                      id="desconto-fechamento"
                      type="text"
                      inputMode="decimal"
                      value={descontoLocal ?? os.descontoGeral ?? ''}
                      onChange={e => setDescontoLocal(e.target.value)}
                      onBlur={() => aplicarDescontoFechamento()}
                      placeholder="0,00"
                      className="w-28 text-right text-sm border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2 mt-1">
                    <span className="text-sm text-slate-500">Total da OS</span>
                    <span className="text-xl font-bold text-primary-600">{fmt(total)}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-700">Formas de Pagamento</label>
                    <button type="button" onClick={addPgto} className="flex items-center gap-1 text-xs text-primary-600 font-medium hover:text-primary-700">
                      <Plus size={13} />Adicionar
                    </button>
                  </div>

                  {pgtos.map(pg => {
                    const isC = pg.forma === 'Cartão Débito' || pg.forma === 'Cartão Crédito'
                    return (
                      <div key={pg.id} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50">
                        <div className="flex items-center gap-2">
                          <select value={pg.forma} onChange={e => updatePgto(pg.id, 'forma', e.target.value)}
                            className="flex-1 border border-slate-200 rounded-lg px-2 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                            {FORMAS_PGTO.map(f => <option key={f.label} value={f.label}>{f.label}</option>)}
                          </select>
                          <div className="flex items-center border border-slate-200 rounded-lg bg-white px-2">
                            <span className="text-xs text-slate-400">R$</span>
                            <input
                              type="text"
                              value={pg.valor}
                              onChange={e => updatePgto(pg.id, 'valor', e.target.value)}
                              className="w-24 py-2 text-sm font-medium text-right focus:outline-none bg-transparent"
                              placeholder="0,00"
                            />
                          </div>
                          {pgtos.length > 1 && (
                            <button type="button" onClick={() => removePgto(pg.id)} className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg transition-colors">
                              <X size={15} />
                            </button>
                          )}
                        </div>

                        {pg.forma === 'Cartão Crédito' && (
                          <div className="space-y-1">
                            <div className="grid grid-cols-6 gap-1">
                              {['1','2','3','4','5','6','7','8','9','10','11','12'].map(p => (
                                <button key={p} type="button" onClick={() => updatePgto(pg.id, 'parcelas', p)}
                                  className={`py-1 rounded border text-xs font-medium transition-colors ${pg.parcelas === p ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                                  {p}x
                                </button>
                              ))}
                            </div>
                            {Number(pg.parcelas) > 1 && (
                              <p className="text-xs text-slate-400 text-center">
                                {pg.parcelas}x de {fmt(pNum(pg.valor) / Number(pg.parcelas))}
                              </p>
                            )}
                          </div>
                        )}

                        {/* A máquina define o prazo e a taxa. Antes se perguntava
                            "na hora ou 1 dia útil?" a cada venda — informação que
                            é da maquininha, e que o sistema gravava sem usar. */}
                        {isC && (
                          <SeletorMaquina
                            forma={pg.forma}
                            valor={pg.valor}
                            parcelas={pg.parcelas}
                            maquinaId={pg.maquinaId}
                            onSelecionar={id => updatePgto(pg.id, 'maquinaId', id)}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>

                {pgtos.length > 1 && (
                  <div className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${valido ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                    <span>{valido ? '✓ Valores conferem' : 'Restante a distribuir'}</span>
                    {!valido && <span>{fmt(Math.abs(restante))}</span>}
                  </div>
                )}

                {semConferencia && (
                  <div className="flex items-start gap-2 bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs px-3 py-2 rounded-lg">
                    <ClipboardList size={14} className="flex-shrink-0 mt-0.5" />
                    <span>Este veículo não passou pela conferência. Pode entregar assim mesmo — vai ficar registrado no histórico que foi você quem liberou.</span>
                  </div>
                )}

                {/* Sem caixa aberto a venda era descartada em silêncio e só o
                    financeiro recebia o valor — o relatório do caixa nunca fechava. */}
                {caixaCarregado && !caixaTurno && (
                  <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
                    <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                    <span><strong>Caixa fechado.</strong> Abra o caixa antes de receber, senão este valor não entra no relatório do turno.</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => confirmarPagarEntregar(false)} disabled={!valido || (caixaCarregado && !caixaTurno)}
                    className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    Confirmar
                  </button>
                  <button type="button" onClick={() => confirmarPagarEntregar(true)} disabled={!valido || (caixaCarregado && !caixaTurno)}
                    className="flex-1 bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5">
                    <Printer size={15} />Confirmar e Imprimir
                  </button>
                </div>
                {caixaCarregado && !caixaTurno && (
                  <button type="button" onClick={() => navigate('/caixa')}
                    className="w-full bg-slate-800 hover:bg-slate-900 text-white py-2.5 rounded-lg text-sm font-semibold transition-colors">
                    Abrir o caixa agora
                  </button>
                )}

                {/* OS fechada na versão antiga: o dinheiro já entrou lá. Cobrar de
                    novo aqui dobraria a receita do dia. */}
                <button type="button" onClick={() => {
                  if (!confirm('Usar só se este veículo JÁ FOI PAGO no sistema antigo.\n\nA OS vira "Entregue" sem lançar nada no caixa nem no financeiro, e fica registrado que você liberou. Confirmar?')) return
                  setModalFinalizar(false)
                  comProtecao(() => entregarSemCobrar(os.id))
                }}
                  className="w-full text-center text-xs text-slate-500 hover:text-slate-700 underline underline-offset-2 pt-1">
                  Já foi paga no sistema antigo — entregar sem lançar no caixa
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Modal Editar Item */}
      {editandoItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setEditandoItem(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800">Editar Item</h3>
              <button onClick={() => setEditandoItem(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"><X size={18} /></button>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
                {/* `uppercase` aqui e so aparencia; quem grava maiusculo e o
                    salvarItemEditado. Os dois juntos: ve maiusculo e fica maiusculo. */}
                <input value={editandoItem.descricao} onChange={e => setEditandoItem(i => ({ ...i, descricao: e.target.value }))}
                  spellCheck lang="pt-BR"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Quantidade</label>
                  <input type="text" inputMode="decimal" value={editandoItem.quantidade} onChange={e => setEditandoItem(i => ({ ...i, quantidade: e.target.value }))}
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${avisoEdicaoEstoque ? 'border-amber-300 bg-amber-50' : 'border-slate-200'}`} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor Unit.</label>
                  <input value={editandoItem.valorUnitario} onChange={e => setEditandoItem(i => ({ ...i, valorUnitario: e.target.value }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Desconto</label>
                  <input value={editandoItem.desconto} onChange={e => setEditandoItem(i => ({ ...i, desconto: e.target.value }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
              {edicaoPedeCusto && (() => {
                const custo = pNum(editandoItem.custoEdit)
                const venda = pNum(editandoItem.valorUnitario)
                const sugerida = custo > 0 ? vendaPelaMargem(custo, margemPeca) : 0
                const sobre = margemSobreCusto(custo, venda)
                return (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700" htmlFor="editar-custo-item">Preço de custo (R$)</label>
                    <input id="editar-custo-item" type="text" inputMode="decimal" value={editandoItem.custoEdit}
                      onChange={e => setEditandoItem(i => ({ ...i, custoEdit: e.target.value }))}
                      placeholder={custoDoCadastroNaEdicao > 0 ? `do cadastro: ${valorParaCampo(custoDoCadastroNaEdicao)}` : '0,00'}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-right tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    {custo > 0 && venda > 0 && sobre != null && (
                      <p className={`text-xs font-medium ${venda >= custo ? 'text-green-700' : 'text-red-600'}`}>
                        Lucro: {fmt(venda - custo)} por unidade ({mostrarMargem(sobre)}% em cima do custo)
                      </p>
                    )}
                    {custo > 0 && Math.abs(sugerida - venda) >= 0.01 && (
                      <button type="button" onClick={() => setEditandoItem(i => ({ ...i, valorUnitario: valorParaCampo(sugerida) }))}
                        className="text-xs font-medium text-primary-600 hover:text-primary-700">
                        Usar a margem de {mostrarMargem(margemPeca)}%: venda {fmt(sugerida)}
                      </button>
                    )}
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {editandoItem.produtoId
                        ? 'Muda só o custo desta OS — o custo da peça no Estoque continua o mesmo.'
                        : 'Quanto você pagou nela. Sem o custo, o lucro desta OS fica incompleto.'}
                    </p>
                  </div>
                )
              })()}
              {editandoItem.tipo === 'servico' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Reparador</label>
                  <select value={editandoItem.mecanicoId || ''} onChange={e => setEditandoItem(i => ({ ...i, mecanicoId: e.target.value ? Number(e.target.value) : null }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">Sem reparador</option>
                    {funcionarios.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </div>
              )}
              {avisoEdicaoEstoque && (
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-lg">
                  <AlertTriangle size={14} className="flex-shrink-0" /> {avisoEdicaoEstoque}
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setEditandoItem(null)}
                  className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
                  Cancelar
                </button>
                <button type="button" onClick={salvarItemEditado}
                  className="flex-1 bg-primary-500 hover:bg-primary-600 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Recusa do cliente */}
      {modalRecusa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModalRecusa(false)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800">Cliente recusou o orçamento</h3>
              <button onClick={() => setModalRecusa(false)} aria-label="Fechar" className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"><X size={18} /></button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Motivo (opcional)</label>
                <input value={motivoRecusa} onChange={e => setMotivoRecusa(e.target.value)}
                  placeholder="Achou caro, vai fazer em outro lugar..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-sm font-medium text-slate-700 mb-1">O diagnóstico será cobrado?</p>
                <p className="text-xs text-slate-500 mb-3">
                  O cliente autorizou o diagnóstico na entrada, então ele costuma ser cobrado mesmo sem o reparo.
                  Fica registrado quem decidiu.
                </p>

                <div className="bg-slate-50 rounded-lg p-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-slate-200 rounded-lg bg-white px-2 flex-1">
                      <span className="text-xs text-slate-400">R$</span>
                      <input type="text" inputMode="decimal" value={valorDiagnostico}
                        onChange={e => setValorDiagnostico(e.target.value)} placeholder="0,00"
                        aria-label="Valor do diagnóstico"
                        className="w-full py-2 text-sm font-medium text-right focus:outline-none bg-transparent" />
                    </div>
                    <select value={formaDiag} onChange={e => setFormaDiag(e.target.value)}
                      aria-label="Forma de pagamento"
                      className="border border-slate-200 rounded-lg px-2 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                      {FORMAS_PGTO.map(f => <option key={f.label} value={f.label}>{f.label}</option>)}
                    </select>
                  </div>
                  {ehCartao(formaDiag) && (
                    <div className="mb-2">
                      <SeletorMaquina
                        forma={formaDiag}
                        valor={valorDiagnostico}
                        parcelas={1}
                        maquinaId={maquinaDiag}
                        onSelecionar={setMaquinaDiag}
                      />
                    </div>
                  )}
                  <button type="button" onClick={() => confirmarRecusa(true)} disabled={!caixaTurno}
                    className="w-full flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white py-2.5 rounded-lg text-sm font-semibold transition-colors">
                    <Banknote size={15} /> Cobrar diagnóstico e entregar
                  </button>
                </div>

                <button type="button" onClick={() => {
                  if (!confirm('Entregar o veículo sem cobrar o diagnóstico?\n\nVai ficar registrado que você liberou.')) return
                  confirmarRecusa(false)
                }}
                  className="w-full mt-2 border border-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
                  Liberar sem cobrar
                </button>
              </div>

              {caixaCarregado && !caixaTurno && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
                  <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                  <span><strong>Caixa fechado.</strong> Abra o caixa para cobrar o diagnóstico — "Liberar sem cobrar" continua disponível.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Reabrir OS */}
      {modalReabrir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModalReabrir(false)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm mx-4">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800">Reabrir OS {os.id}</h3>
              <button onClick={() => setModalReabrir(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"><X size={18} /></button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 rounded-lg">
                <AlertTriangle size={16} className="mt-0.5 flex-shrink-0 text-amber-500" />
                <div>
                  <p className="font-medium">Atenção: estorno será feito</p>
                  <p className="text-xs mt-0.5 text-amber-700">O lançamento financeiro e a venda do caixa desta OS serão removidos. A OS voltará para <strong>Em Execução</strong>.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalReabrir(false)}
                  className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
                  Cancelar
                </button>
                <button type="button" onClick={confirmarReabrir}
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                  Confirmar Reabertura
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Linha({ label, valor }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm font-medium text-slate-700 text-right">{valor}</span>
    </div>
  )
}

// Corrige o cadastro do cliente e do veículo sem sair da OS. Grava nas tabelas
// de origem, então a correção vale para todas as outras OS do mesmo cliente.
function ModalEditarClienteVeiculo({ cliente, veiculo, os, onClose, onSalvar }) {
  const [c, setC] = useState({
    nome: cliente?.nome || os.clienteNome || '', cpfCnpj: cliente?.cpfCnpj || cliente?.cpf || '',
    telefone: cliente?.telefone || '', telefone2: cliente?.telefone2 || '',
    email: cliente?.email || '', cep: cliente?.cep || '', endereco: cliente?.endereco || '',
    numero: cliente?.numero || '', bairro: cliente?.bairro || '', cidadeEstado: cliente?.cidadeEstado || '',
  })
  const [v, setV] = useState({
    placa: veiculo?.placa || os.veiculoPlaca || '', marca: veiculo?.marca || '',
    modelo: veiculo?.modelo || '', ano: veiculo?.ano || '', cor: veiculo?.cor || '',
    motor: veiculo?.motor || '', combustivel: veiculo?.combustivel || os.combustivel || '',
  })
  const campo = (label, valor, aoMudar, extra = {}) => (
    <label className="block">
      <span className="text-xs text-slate-500">{label}</span>
      <input value={valor} onChange={e => aoMudar(e.target.value)} {...extra}
        className="w-full mt-0.5 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
    </label>
  )
  return (
    <ModalBase title="Corrigir dados do cliente e do veículo" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Cliente</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">{campo('Nome completo', c.nome, x => setC({ ...c, nome: x }))}</div>
            {campo('CPF / CNPJ', c.cpfCnpj, x => setC({ ...c, cpfCnpj: x }))}
            {campo('Telefone', c.telefone, x => setC({ ...c, telefone: x }))}
            {campo('Telefone 2', c.telefone2, x => setC({ ...c, telefone2: x }))}
            {campo('CEP', c.cep, x => setC({ ...c, cep: x }))}
            <div className="col-span-2">{campo('E-mail', c.email, x => setC({ ...c, email: x }), { type: 'email' })}</div>
            <div className="col-span-2">{campo('Logradouro', c.endereco, x => setC({ ...c, endereco: x }))}</div>
            {campo('Número', c.numero, x => setC({ ...c, numero: x }))}
            {campo('Bairro', c.bairro, x => setC({ ...c, bairro: x }))}
            <div className="col-span-2">{campo('Cidade / UF', c.cidadeEstado, x => setC({ ...c, cidadeEstado: x }))}</div>
          </div>
        </div>
        <div className="pt-3 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Veículo</p>
          <div className="grid grid-cols-2 gap-3">
            {campo('Placa', v.placa, x => setV({ ...v, placa: x.toUpperCase() }))}
            {campo('Marca', v.marca, x => setV({ ...v, marca: x }))}
            {campo('Modelo', v.modelo, x => setV({ ...v, modelo: x }))}
            {campo('Ano', v.ano, x => setV({ ...v, ano: x }))}
            {campo('Cor', v.cor, x => setV({ ...v, cor: x }))}
            {campo('Motor', v.motor, x => setV({ ...v, motor: x }))}
            <div className="col-span-2">{campo('Combustível', v.combustivel, x => setV({ ...v, combustivel: x }))}</div>
          </div>
        </div>
        <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
          A correção vale para o cadastro, então aparece também nas outras OS deste cliente.
        </p>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 border border-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">Cancelar</button>
          <button onClick={() => onSalvar(c, v)} disabled={!c.nome.trim()}
            className="flex-1 bg-primary-500 hover:bg-primary-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white py-2.5 rounded-lg text-sm font-semibold transition-colors">
            Salvar correção
          </button>
        </div>
      </div>
    </ModalBase>
  )
}

function ModalBase({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"><X size={18} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

// A edicao da OS virou tela: `pages/OrdemEditar.jsx`. Sao oito campos, quatro
// deles textos longos — no popup ficavam com duas linhas cada, rolando dentro
// da caixa, justo onde se escreve o que aconteceu com o carro.
