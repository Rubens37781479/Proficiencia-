import { useEffect, useRef } from 'react'
import { LogOut } from 'lucide-react'
import * as m from 'motion/react-m'
import { useIsPresent } from 'motion/react'
import { AnimatedButton } from './visuals'

export function AssessmentExit({ still, onContinue, onExit }: {
  still: boolean; onContinue: () => void; onExit: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const present = useIsPresent()
  const continueButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const trigger = document.activeElement
    const element = dialog.current
    element?.showModal()
    continueButton.current?.focus()
    return () => {
      element?.close()
      const destination = trigger instanceof HTMLElement && trigger.isConnected
        ? trigger : document.getElementById('name')
      destination?.focus({ preventScroll: true })
    }
  }, [])

  return <m.dialog ref={dialog} className="assessment-exit" data-still={still} data-closing={!present}
    aria-labelledby="assessment-exit-title" aria-describedby="assessment-exit-message"
    initial={still ? false : { opacity: 0, scale: .92 }} animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: still ? 1 : .92 }} transition={{ duration: still ? 0 : .22 }}
    onCancel={(event) => { event.preventDefault(); onContinue() }}>
    <div className="assessment-exit-content">
      <span className="assessment-exit-icon"><LogOut size={27} aria-hidden="true" /></span>
      <h2 id="assessment-exit-title">Já vai embora?</h2>
      <p id="assessment-exit-message">Sua jornada ainda não terminou. Ao sair, suas respostas e seu progresso serão apagados.</p>
      <p className="assessment-exit-caption">Seu futuro está esperando por você.</p>
      <div className="assessment-exit-actions">
        <button ref={continueButton} className="primary" type="button" disabled={!present} onClick={onContinue}>Continuar minha avaliação</button>
        <AnimatedButton className="secondary" type="button" disabled={!present} onClick={onExit}>Sair da avaliação</AnimatedButton>
      </div>
    </div>
  </m.dialog>
}
