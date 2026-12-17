import { DESENHOS_FOTO } from '../utils/desenhosFoto'

// O desenho-guia de uma categoria de foto da vistoria (utils/desenhosFoto).
// Sem desenho para a categoria, não mostra nada.
export default function DesenhoFoto({ categoria, className = '' }) {
  const d = DESENHOS_FOTO[categoria]
  if (!d) return null
  return (
    <svg viewBox="0 0 240 135" className={className} aria-hidden="true" focusable="false"
      dangerouslySetInnerHTML={{ __html: d.svg }} />
  )
}
