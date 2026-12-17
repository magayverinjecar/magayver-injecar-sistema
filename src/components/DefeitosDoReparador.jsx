import { Plus, Check } from 'lucide-react'
import { defeitosParaLancarDeUmaVez } from '../utils/defeitosDaAvaliacao'

// Os defeitos que o reparador marcou nos setores da inspeção técnica, na tela
// INTERNA da OS (o cliente não vê isto). Com `onLancar`, cada um ganha o
// "+ Lançar" e há o botão de lançar todos; sem, é só a lista.
const STATUS = {
  problema: { rotulo: 'Trocar', cls: 'bg-red-100 text-red-700' },
  atencao: { rotulo: 'Atenção', cls: 'bg-amber-100 text-amber-800' },
}

export default function DefeitosDoReparador({ defeitos, onLancar = null, desabilitado = false, motivoDesabilitado = '' }) {
  if (!defeitos?.length) return null
  const deUmaVez = defeitosParaLancarDeUmaVez(defeitos)
  const faltam = defeitos.filter(d => !d.jaNoOrcamento).length
  const esperam = faltam - deUmaVez.length

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
        <p className="text-xs font-bold text-blue-800 uppercase tracking-wide">Defeitos que ele marcou nos setores ({defeitos.length})</p>
        {onLancar && (
          <button type="button" onClick={() => onLancar(deUmaVez)}
            disabled={desabilitado || deUmaVez.length === 0}
            title={desabilitado ? motivoDesabilitado
              : deUmaVez.length === 0 ? (faltam > 0 ? 'Só falta o que pode esperar — lance um por um se o cliente quiser' : 'Todos já estão no orçamento')
                : 'Lança os serviços no orçamento; o que não tem preço no catálogo entra sem preço, e é só digitar o valor na linha'}
            className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap bg-primary-500 hover:bg-primary-600 text-white disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed">
            <Plus size={13} />
            {deUmaVez.length === 0 ? (faltam > 0 ? 'Só falta o que pode esperar' : 'Já estão no orçamento') : `Lançar no orçamento (${deUmaVez.length})`}
          </button>
        )}
      </div>

      <ul className="space-y-1.5">
        {defeitos.map(d => {
          const st = STATUS[d.status]
          const esperar = d.urgencia === 'pode_esperar'
          return (
            <li key={d.chave}
              className={`flex items-start gap-3 bg-white border border-slate-200 rounded-lg px-3 py-2 ${esperar && !d.jaNoOrcamento ? 'opacity-75' : ''}`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1 mb-0.5">
                  {d.area && (
                    <span className="text-[10px] font-bold text-white bg-slate-600 rounded px-1.5 py-0.5">{d.area} · {d.nomeArea}</span>
                  )}
                  {st && <span className={`text-[10px] font-bold uppercase rounded px-1.5 py-0.5 ${st.cls}`}>{st.rotulo}</span>}
                  {esperar && <span className="text-[10px] font-semibold uppercase rounded px-1.5 py-0.5 bg-slate-100 text-slate-500">Pode esperar</span>}
                </div>
                <p className="text-sm font-semibold text-slate-800 break-words">{d.titulo}</p>
                {d.encontrado && <p className="text-xs text-slate-500 break-words">{d.encontrado}</p>}
              </div>
              {onLancar && (d.jaNoOrcamento ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded-lg px-2 py-1 whitespace-nowrap">
                  <Check size={12} />No orçamento
                </span>
              ) : (
                <button type="button" onClick={() => onLancar([d])} disabled={desabilitado}
                  title={desabilitado ? motivoDesabilitado : 'Lança este serviço no orçamento'}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg px-2 py-1 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed">
                  <Plus size={12} />Lançar
                </button>
              ))}
            </li>
          )
        })}
      </ul>
      {onLancar && esperam > 0 && (
        <p className="text-[11px] text-slate-500 mt-1.5">
          O que pode esperar não entra no "Lançar no orçamento". Lance um por um, se o cliente quiser.
        </p>
      )}
    </div>
  )
}
