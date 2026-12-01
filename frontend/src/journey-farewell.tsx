import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { Compass, Download, LogOut } from 'lucide-react'
import { CareerOrbit } from './career-horizon'
import type { Trail } from './trails'
import { AnimatedButton } from './visuals'

export function JourneyFarewell({ name, affinity, course, trail, style, still, onSave, onBack, onEnd }: {
  name: string; affinity: string; course: string; trail?: Trail; style?: CSSProperties; still: boolean
  onSave: () => void; onBack: () => void; onEnd: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog ref={dialog} className="journey-farewell" data-still={still} style={style}
    aria-labelledby="farewell-title" onCancel={(event) => { event.preventDefault(); onBack() }}>
    <div className="farewell-content">
      <p className="horizon-kicker">Jornada concluída</p>
      <h1 id="farewell-title">Seu futuro começa agora.</h1>
      <p>Você concluiu sua jornada de descoberta profissional. Continue explorando suas possibilidades e construindo o caminho para o seu futuro.</p>
      <p><strong>{name}</strong>{affinity && <> · {affinity}</>}{course && <> · {course}</>}</p>
      <p>Leve uma descoberta desta jornada para a próxima conversa sobre o seu futuro.</p>
      <div className="farewell-actions">
        <AnimatedButton className="primary" type="button" onClick={onSave}><Download size={17} aria-hidden="true" /> Salvar meu resumo</AnimatedButton>
        <AnimatedButton className="secondary" type="button" autoFocus onClick={onBack}>Voltar aos meus resultados</AnimatedButton>
        <AnimatedButton className="secondary" type="button" onClick={onEnd}><LogOut size={17} aria-hidden="true" /> Encerrar e liberar para o próximo estudante</AnimatedButton>
      </div>
    </div>
    <div className="farewell-orbit">{trail ? <CareerOrbit trail={trail} /> : <Compass size={90} aria-hidden="true" />}</div>
  </dialog>
}

export function EndingGlow({ trail, style }: { trail?: Trail; style?: CSSProperties }) {
  const Icon = trail?.icons[0] ?? Compass
  return <div className="ending-glow" aria-hidden="true" style={style}>
    <i /><i /><i />
    <span><Icon size={70} strokeWidth={1.25} /></span>
  </div>
}
