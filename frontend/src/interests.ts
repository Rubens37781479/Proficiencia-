export const questions = [
  { id: 'design', prompt: 'Criar uma identidade visual, uma ilustração ou um produto.' },
  { id: 'exatas', prompt: 'Resolver um problema usando números, fórmulas ou modelos.' },
  { id: 'saude', prompt: 'Entender como o corpo funciona e participar do cuidado com a saúde das pessoas.' },
  { id: 'direito', prompt: 'Analisar os dois lados de um conflito e usar leis para defender um argumento.' },
  { id: 'tecnologia', prompt: 'Criar um aplicativo ou automatizar uma tarefa com programação.' },
  { id: 'humanas', prompt: 'Investigar como acontecimentos, culturas e ideias transformam a sociedade.' },
  { id: 'agrarias', prompt: 'Encontrar maneiras de melhorar o cultivo e cuidar do solo e da água.' },
  { id: 'negocios', prompt: 'Planejar o orçamento e organizar as decisões de um negócio.' },
  { id: 'educacao', prompt: 'Explicar um assunto de formas diferentes até outra pessoa entender.' },
  { id: 'engenharia', prompt: 'Projetar uma estrutura ou máquina e testar se ela funciona como esperado.' },
  { id: 'comunicacao', prompt: 'Produzir uma reportagem ou campanha para alcançar um público específico.' },
  { id: 'biologicas', prompt: 'Investigar como os seres vivos funcionam e se relacionam com o ambiente.' },
  { id: 'psicologia', prompt: 'Investigar como as pessoas pensam, sentem e se comportam.' },
] as const

export const choices = [
  'Nenhum interesse',
  'Pouco interesse',
  'Interesse moderado',
  'Muito interesse',
  'Quero explorar',
] as const

export function scoreInterests(answers: readonly number[]) {
  if (answers.length !== questions.length || !questions.every((_, index) => (
    Number.isInteger(answers[index]) && answers[index] >= 0 && answers[index] < choices.length
  ))) return []

  return questions.map((question, index) => ({
    id: question.id,
    score: answers[index],
    reason: question.prompt,
  })).sort((first, second) => second.score - first.score)
}
