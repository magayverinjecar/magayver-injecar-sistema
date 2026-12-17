// Desenhos-guia das fotos da vistoria de entrada: o quadro vazio de cada
// categoria mostra de que jeito tirar aquela foto (frente, lateral, painel…),
// com o nome e uma dica embaixo. Linha cinza em fundo branco; laranja só no
// que a foto precisa mostrar (a placa, o km, a roda certa).
//
// As chaves são as mesmas de CATEGORIAS_FOTO (utils/vistoria) — categoria sem
// desenho (as antigas, como "Rodas") continua com o quadro simples.
// Rodas: Roda 1 = dianteira esquerda (lado do motorista) e as outras no
// sentido do relógio, como combinado com a oficina em 12/2026.
//
// Os desenhos são texto SVG fixo, escrito aqui (nada vem de fora), por isso
// podem ir direto no innerHTML (components/DesenhoFoto). As cores ficam no
// index.css (.desenho-foto).

const CHAO = (y) => `<path class="chao" d="M14 ${y} L226 ${y}"/>`
const RODA_LADO = (cx, cy) => `
  <circle cx="${cx}" cy="${cy}" r="18"/><circle cx="${cx}" cy="${cy}" r="12" class="fino"/><circle cx="${cx}" cy="${cy}" r="3"/>
  ${[0,72,144,216,288].map(a => { const r = a * Math.PI / 180, s = Math.sin(r), c = Math.cos(r)
    return `<path class="fino" d="M${cx + 4.5*s} ${cy - 4.5*c} L${cx + 10.5*s} ${cy - 10.5*c}"/>` }).join('')}`
const LADO = `<g transform="translate(0,8)">
  <path d="M24 98 C18 97 15 92 15 84 L15 72 C15 62 19 55 26 51 C29 49 31 47 34 45 C44 37 54 30 68 28 C92 24 116 24 134 27 C146 31 157 41 167 50 C184 53 202 55 215 60 C222 63 226 69 226 76 L226 88 C226 94 224 97 220 98 L202 98 A22.6 22.6 0 1 0 158 98 L84 98 A22.6 22.6 0 1 0 40 98 Z"/>
  <path d="M46 49 C54 41 62 35 72 32 C92 29 112 29 128 31 C138 34 147 41 155 49 Z"/>
  <path d="M104 30 L104 49" class="grosso"/><path d="M66 49 L71 33" class="grosso"/>
  <path class="fino" d="M28 60 C80 57 150 56 212 61"/>
  <path class="fino" d="M157 51 C159 64 159 80 156 92 M104 51 L104 92 M66 51 C64 58 64 64 67 69"/>
  <path class="fino" d="M86 93 L156 93"/>
  <rect x="86" y="58" width="11" height="3" rx="1.5" class="fino"/><rect x="138" y="58" width="11" height="3" rx="1.5" class="fino"/>
  <path d="M156 46 C159 42 165 41 168 44 L169 49 L158 50 Z"/>
  <path d="M205 60 C212 61 220 63 224 67 L217 69 C212 67 208 65 205 63 Z" class="fino"/>
  <path d="M17 62 C20 58 24 55 28 53 L30 58 C25 60 21 63 18 66 Z" class="fino"/>
  ${RODA_LADO(62, 93)}${RODA_LADO(180, 93)}
  ${CHAO(111)}</g>`
const CORPO_FRENTE = `
  <rect x="46" y="94" width="24" height="17" rx="4"/><rect x="170" y="94" width="24" height="17" rx="4"/>
  <path d="M42 98 C37 98 35 95 35 90 L35 72 C35 64 40 58 50 55 C80 51 160 51 190 55 C200 58 205 64 205 72 L205 90 C205 95 203 98 198 98 Z"/>
  <path d="M62 55 C66 44 72 34 78 28 C82 25 88 24 96 24 L144 24 C152 24 158 25 162 28 C168 34 174 44 178 55"/>
  <path d="M62 50 C56 46 48 45 44 47 C42 49 43 53 46 54 L62 55"/><path d="M178 50 C184 46 192 45 196 47 C198 49 197 53 194 54 L178 55"/>
  ${CHAO(112)}`
const FRENTE = CORPO_FRENTE + `
  <path d="M70 53 C74 44 79 36 84 31 C87 29 91 28 97 28 L143 28 C149 28 153 29 156 31 C161 36 166 44 170 53 C140 50 100 50 70 53 Z" class="fino"/>
  <path d="M42 66 C52 64 66 64 80 66 C78 70 74 72 68 72 C58 72 48 71 43 70 Z"/><path d="M198 66 C188 64 174 64 160 66 C162 70 166 72 172 72 C182 72 192 71 197 70 Z"/>
  <path d="M86 67 C100 66 140 66 154 67 L150 72 C135 71 105 71 90 72 Z" class="fino"/>
  <ellipse cx="120" cy="61" rx="4" ry="2.5" class="fino"/>
  <path d="M76 79 C100 77 140 77 164 79 L158 92 C135 93 105 93 82 92 Z"/>
  <rect x="104" y="83" width="32" height="7" rx="1.5" class="laranja"/>
  <rect x="45" y="82" width="15" height="5" rx="2.5" class="fino"/><rect x="180" y="82" width="15" height="5" rx="2.5" class="fino"/>`
const TRASEIRA = CORPO_FRENTE + `
  <path d="M74 52 C78 44 82 37 87 33 C90 31 94 30 99 30 L141 30 C146 30 150 31 153 33 C158 37 162 44 166 52 C140 50 100 50 74 52 Z" class="fino"/>
  <path d="M84 21 C100 18 140 18 156 21" class="grosso"/>
  <path d="M38 60 C48 58 64 58 78 61 L77 69 C64 70 50 70 40 68 C38 66 37 63 38 60 Z"/><path d="M202 60 C192 58 176 58 162 61 L163 69 C176 70 190 70 200 68 C202 66 203 63 202 60 Z"/>
  <rect x="102" y="63" width="36" height="9" rx="1.5" class="laranja"/>
  <path class="fino" d="M36 80 C80 82 160 82 204 80"/>
  <rect x="44" y="86" width="12" height="3" rx="1.5" class="fino"/><rect x="184" y="86" width="12" height="3" rx="1.5" class="fino"/>
  <ellipse cx="86" cy="95" rx="5" ry="2.5" class="fino"/>`


const MOTOR = `
  <rect x="46" y="94" width="24" height="17" rx="4"/><rect x="170" y="94" width="24" height="17" rx="4"/>
  <path d="M58 54 L72 9 C73 7 75 6 78 6 L162 6 C165 6 167 7 168 9 L182 54"/>
  <path class="fino" d="M80 13 L160 13"/><path class="fino" d="M66 52 L80 22"/>
  <path d="M42 98 C37 98 35 95 35 90 L35 72 C35 64 40 58 50 55 C80 51 160 51 190 55 C200 58 205 64 205 72 L205 90 C205 95 203 98 198 98 Z"/>
  <rect x="58" y="34" width="24" height="17" rx="2" class="cheio"/><path class="fino" d="M64 34 L64 31 M76 34 L76 31"/>
  <rect x="90" y="30" width="60" height="24" rx="7" class="cheio laranja"/><path class="fino laranja" d="M100 38 L140 38 M100 44 L140 44"/>
  <circle cx="168" cy="42" r="9" class="cheio"/><circle cx="168" cy="42" r="3.5" class="fino"/>
  <path d="M42 66 C52 64 66 64 80 66 C78 70 74 72 68 72 C58 72 48 71 43 70 Z"/><path d="M198 66 C188 64 174 64 160 66 C162 70 166 72 172 72 C182 72 192 71 197 70 Z"/>
  <path d="M76 79 C100 77 140 77 164 79 L158 92 C135 93 105 93 82 92 Z"/>
  <rect x="104" y="83" width="32" height="7" rx="1.5" class="fino"/>
  ${CHAO(112)}`
const PAINEL = `
  <path d="M6 64 C60 44 180 44 234 64"/>
  <path class="fino" d="M6 96 C60 89 180 89 234 96"/>
  <path d="M52 60 C53 50 61 45 76 44 L104 44 C119 45 127 50 128 60"/>
  <rect x="58" y="51" width="64" height="22" rx="7" class="fino"/>
  <circle cx="73" cy="62" r="7.5" class="fino"/><circle cx="107" cy="62" r="7.5" class="fino"/>
  <path class="fino" d="M73 62 L77 58 M107 62 L103 58"/>
  <rect x="83" y="57" width="14" height="9" rx="1.5" class="laranja"/>
  <circle cx="90" cy="102" r="29" class="grosso"/><circle cx="90" cy="102" r="24" class="fino"/>
  <rect x="78" y="93" width="24" height="18" rx="7"/>
  <path d="M61 102 L78 102 M102 102 L119 102 M90 111 L90 126"/>
  <rect x="146" y="52" width="42" height="25" rx="4"/><path class="fino" d="M152 60 L172 60 M152 66 L166 66"/>
  <rect x="150" y="82" width="34" height="7" rx="3" class="fino"/><path class="fino" d="M158 82 L158 89 M167 82 L167 89 M176 82 L176 89"/>
  <rect x="204" y="64" width="20" height="11" rx="3" class="fino"/><path class="fino" d="M208 69.5 L220 69.5"/>`
const CHASSI = `
  <rect x="28" y="38" width="184" height="56" rx="9"/>
  <rect x="35" y="45" width="170" height="42" rx="6" class="fino"/>
  <circle cx="42" cy="52" r="2.2" class="fino"/><circle cx="198" cy="52" r="2.2" class="fino"/><circle cx="42" cy="80" r="2.2" class="fino"/><circle cx="198" cy="80" r="2.2" class="fino"/>
  <text x="120" y="72" text-anchor="middle" class="txt">9BW ZZZ37 7VT</text>`
const CARRO_CIMA = (teto) => `
  <path d="M-18 -50 C-8 -54 8 -54 18 -50 C23 -48 25 -43 25 -36 L25 38 C25 46 21 51 14 52 L-14 52 C-21 51 -25 46 -25 38 L-25 -36 C-25 -43 -23 -48 -18 -50 Z" class="cheio"/>
  <path class="fino" d="M-20 -22 C-8 -27 8 -27 20 -22 L17 -8 C6 -10 -6 -10 -17 -8 Z"/>
  <path class="${teto ? 'teto' : 'fino'}" d="M-17 -5 C-6 -7 6 -7 17 -5 L17 26 C6 27 -6 27 -17 26 Z"/>
  <path class="fino" d="M-17 30 C-6 31 6 31 17 30 L19 42 C6 45 -6 45 -19 42 Z"/>
  <path class="fino" d="M-22 -46 C-18 -50 -12 -51 -8 -51 L-10 -47 C-15 -47 -19 -45 -22 -43 Z M22 -46 C18 -50 12 -51 8 -51 L10 -47 C15 -47 19 -45 22 -43 Z"/>
  <path class="fino" d="M-25 -14 L-31 -15 C-33 -15 -33 -10 -31 -10 L-25 -10 M25 -14 L31 -15 C33 -15 33 -10 31 -10 L25 -10"/>`
const RODAS_CIMA = (alvo) => [['R1', -31, -40], ['R2', 24, -40], ['R3', 24, 18], ['R4', -31, 18]]
  .map(([k, x, y]) => `<rect x="${x}" y="${y}" width="7" height="18" rx="2.5" class="${k === alvo ? 'alvo' : 'cheio'}"/>`).join('')
const PNEU = (cx, cy) => `
  <circle cx="${cx}" cy="${cy}" r="33" class="cheio"/><circle cx="${cx}" cy="${cy}" r="26" class="fino"/><circle cx="${cx}" cy="${cy}" r="20"/>
  ${[0,72,144,216,288].map(a => { const r = a * Math.PI / 180, s = Math.sin(r), c = Math.cos(r), px = -c, py = -s
    return [-2.2, 2.2].map(o => `<path class="fino" d="M${cx + 6*s + o*px} ${cy - 6*c + o*py} L${cx + 18*s + o*px*1.6} ${cy - 18*c + o*py*1.6}"/>`).join('') }).join('')}
  <circle cx="${cx}" cy="${cy}" r="5"/>`
const RODA = (alvo) => {
  const esquerda = alvo === 'R1' || alvo === 'R4', frente = alvo === 'R1' || alvo === 'R2'
  const carX = esquerda ? 176 : 64, pneuX = esquerda ? 58 : 182, cy = 67
  const wx = carX + (esquerda ? -27.5 : 27.5), wy = cy + (frente ? -31 : 27)
  const bordaPneu = pneuX + (esquerda ? 33 : -33)
  return `${PNEU(pneuX, cy)}
    <path class="guia" d="M${bordaPneu} ${cy} L${wx + (esquerda ? -6 : 6)} ${wy}"/>
    <g transform="translate(${carX},${cy})">${RODAS_CIMA(alvo)}${CARRO_CIMA(false)}<path class="fino" d="M-5 -58 L0 -63 L5 -58"/></g>`
}
const TETO = `<g transform="translate(120,68) scale(1.1)">${RODAS_CIMA('')}${CARRO_CIMA(true)}<path class="fino" d="M-5 -55 L0 -60 L5 -55"/></g>`
const BANCO = (x) => `
  <rect x="${x-11}" y="12" width="22" height="15" rx="6"/><path class="fino" d="M${x-5} 27 L${x-5} 33 M${x+5} 27 L${x+5} 33"/>
  <path d="M${x-20} 36 C${x-23} 50 ${x-22} 66 ${x-18} 80 L${x+18} 80 C${x+22} 66 ${x+23} 50 ${x+20} 36 C${x+12} 32 ${x-12} 32 ${x-20} 36 Z" class="cheio"/>
  <path class="fino" d="M${x-12} 40 C${x-14} 54 ${x-13} 66 ${x-10} 78 M${x+12} 40 C${x+14} 54 ${x+13} 66 ${x+10} 78"/>
  <path d="M${x-25} 84 C${x-25} 81 ${x-23} 80 ${x-20} 80 L${x+20} 80 C${x+23} 80 ${x+25} 81 ${x+25} 84 L${x+23} 95 C${x+22} 97 ${x+20} 98 ${x+17} 98 L${x-17} 98 C${x-20} 98 ${x-22} 97 ${x-23} 95 Z" class="cheio"/>
  <rect x="${x-24}" y="104" width="48" height="9" rx="3" class="fino"/>`
const INTERIOR = `${BANCO(72)}${BANCO(168)}
  <path d="M104 66 L136 66 L139 112 L101 112 Z" class="cheio"/>
  <circle cx="120" cy="76" r="4.5" class="fino"/><path class="fino" d="M120 80.5 L120 92 M110 98 L130 98"/>
  ${CHAO(118)}`
const OUTROS = `
  <path d="M84 50 C84 46 87 43 91 43 L101 43 L107 33 C108 31 110 30 112 30 L128 30 C130 30 132 31 133 33 L139 43 L149 43 C153 43 156 46 156 50 L156 90 C156 94 153 97 149 97 L91 97 C87 97 84 94 84 90 Z"/>
  <circle cx="120" cy="70" r="17"/><circle cx="120" cy="70" r="10" class="fino"/>
  <rect x="139" y="50" width="9" height="5" rx="2" class="fino"/>
  <path class="laranja grosso" d="M170 30 L170 46 M162 38 L178 38"/>`
export const DESENHOS_FOTO = {
  'Frente': { dica: 'de frente, com a placa', svg: FRENTE },
  'Traseira': { dica: 'de trás, com a placa', svg: TRASEIRA },
  'Lateral Esq.': { dica: 'lado do motorista, inteiro', svg: `<g transform="translate(240,0) scale(-1,1)">${LADO}</g>` },
  'Lateral Dir.': { dica: 'lado do passageiro, inteiro', svg: LADO },
  'Painel': { dica: 'ligado: km e combustível', svg: PAINEL },
  'Motor': { dica: 'capô aberto, de frente', svg: MOTOR },
  'Chassi': { dica: 'número do chassi', svg: CHASSI },
  'Teto': { dica: 'de cima: amassados, granizo', svg: TETO },
  'Interior': { dica: 'bancos, forro e tapetes', svg: INTERIOR },
  'Roda 1': { dica: 'dianteira esquerda', svg: RODA('R1') },
  'Roda 2': { dica: 'dianteira direita', svg: RODA('R2') },
  'Roda 3': { dica: 'traseira direita', svg: RODA('R3') },
  'Roda 4': { dica: 'traseira esquerda', svg: RODA('R4') },
  'Outros': { dica: 'riscos, amassados, detalhes', svg: OUTROS },
}

export function temDesenho(categoria) {
  return Object.prototype.hasOwnProperty.call(DESENHOS_FOTO, categoria)
}
