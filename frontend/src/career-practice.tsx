import { useState } from 'react'
import type { Trail } from './trails'
import { careerContext } from './career-context'
import { GlassCard } from './visuals'

const exercises: Record<Trail['id'], readonly [string, string, string]> = {
  tecnologia: ['Um aplicativo repete registros de usuários. Como você investigaria a origem?', 'Pense em um exemplo de entrada, nos passos de reprodução e em como testar a correção.', 'Raciocínio lógico e testes'],
  saude: ['Uma campanha fictícia quer melhorar o acesso a informações de prevenção. Como você identificaria o que falta?', 'Compare avaliações da compreensão antes e depois e use fontes confiáveis.', 'Leitura de dados e comunicação científica'],
  direito: ['Duas pessoas discordam sobre o prazo de uma entrega. Como você organizaria os argumentos?', 'Separe fatos, interpretações e documentos. Explique o que cada parte pode sustentar com evidências.', 'Interpretação e argumentação'],
  engenharia: ['Uma ponte de papel sustenta pouco peso. Como você compararia duas estruturas?', 'Use o mesmo material, mantenha o vão constante e aumente a carga em etapas iguais.', 'Prototipagem e controle de variáveis'],
  negocios: ['Uma feira escolar tem orçamento limitado. Como você decidiria entre comprar material e divulgar a feira?', 'Defina um objetivo, compare custos e explique o critério de prioridade.', 'Planejamento e tomada de decisão'],
  educacao: ['Uma turma tem dificuldade em entender frações. Proponha uma explicação prática.', 'Use uma representação concreta e planeje uma pergunta para verificar o entendimento.', 'Didática e comunicação'],
  psicologia: ['Duas pessoas relatam vivências diferentes na mesma conversa. Como você faria uma escuta inicial?', 'Faça perguntas abertas, separe o relato de sua interpretação e evite atribuir rótulos.', 'Escuta e análise de perspectivas'],
  design: ['Esboce a organização visual de um cartaz de orientação para uma biblioteca.', 'Priorize hierarquia, legibilidade e sinais compreensíveis por públicos diferentes.', 'Composição e acessibilidade'],
  comunicacao: ['Escolha como divulgar uma campanha de leitura para dois públicos diferentes.', 'Adapte o canal e a linguagem a cada público e defina como observar o alcance.', 'Pesquisa de público e comunicação'],
  humanas: ['Dois relatos sobre a história de um bairro têm versões diferentes. Como compará-los?', 'Identifique autoria, época e contexto. Procure fontes independentes e registre as lacunas.', 'Análise de fontes e contexto'],
  exatas: ['Uma escola registra a quantidade de leitores por dia. Como compararia semanas com dias de aula diferentes?', 'Use uma medida por dia e verifique se valores extremos mudam sua interpretação.', 'Estatística e modelagem'],
  biologicas: ['Como observar se diferentes quantidades de luz afetam o crescimento de mudas?', 'Planeje a comparação, mantenha água e condições semelhantes e registre medidas ao longo do tempo.', 'Método científico e ecologia'],
  agrarias: ['Planeje uma horta escolar que use pouca água. O que você investigaria primeiro?', 'Observe o solo, a disponibilidade de água e a exposição à luz antes de escolher plantas e irrigação.', 'Planejamento e recursos naturais'],
}

export function CareerPractice({ trail }: { trail: Trail }) {
  const key = 'proficiencia:pratica:' + trail.id
  const [completed, setCompleted] = useState(() => {
    try { return sessionStorage.getItem(key) === 'feito' } catch { return false }
  })
  const [prompt, feedback, skills] = exercises[trail.id]
  const context = careerContext[trail.id]
  return <>
    <GlassCard className="dimension-panel">
      <h2>Rotina e preparação na área</h2>
      <p>{context.routine}</p><p><strong>Ambientes de atuação:</strong> {context.settings}</p>
      <p><strong>Conhecimentos escolares:</strong> {context.study}</p>
    </GlassCard>
    <GlassCard className="dimension-panel">
    <h2>Experiência prática introdutória</h2>
    <p>{prompt}</p>
    <p>Conhecimentos envolvidos: {skills}.</p>
    <details><summary>Ver critérios e feedback educativo</summary><p>{feedback}</p></details>
    <div className="result-actions"><button type="button" className="secondary" aria-pressed={completed} onClick={() => {
      try { sessionStorage.setItem(key, completed ? '' : 'feito') } catch { /* Optional storage. */ }
      setCompleted(!completed)
    }}>{completed ? 'Atividade marcada como explorada' : 'Marcar atividade como explorada'}</button></div>
    <p>Atividade aberta, sem pontuação. Use os critérios para revisar sua proposta.</p>
    </GlassCard>
  </>
}

