import type { Institution } from './institution-search'

type Course = readonly [name: string, degree?: string, url?: string]
const ufmgCatalog = 'https://www.ufmg.br/prograd/belo-horizonte/'
const ufscCatalog = 'https://guiadecursos.ufsc.br/listagem/'
const uspCatalog = 'https://www5.usp.br/ensino/graduacao/'

function offers(code: string, name: string, city: string | null, state: string, catalog: string,
  courses: readonly Course[], modality: string | null = null): Institution[] {
  return courses.map(([course, degree, website], index) => ({
    id: 'official-' + code + '-' + (index + 1), name, course, city, state, category: 'Pública',
    ...(code === 'ufmg-bh' ? { ies_code: '575', city_code: '3106200', acronym: 'UFMG' } : {}),
    modality, degree: degree ?? null, campus: null, status: null, admission: null,
    cutoff: null, cutoff_edition: null, cutoff_category: null, cutoff_source: null,
    website: website ?? catalog,
  }))
}

export const verifiedInstitutions: Institution[] = [
  ...offers('ufmg-bh', 'Universidade Federal de Minas Gerais (UFMG)', 'Belo Horizonte', 'MG', ufmgCatalog, [
    ['Sistemas de Informação', 'Bacharelado'], ['Ciência da Computação', 'Bacharelado'],
    ['Medicina', 'Bacharelado'], ['Enfermagem', 'Bacharelado'], ['Fisioterapia', 'Bacharelado'],
    ['Direito', 'Bacharelado'], ['Engenharia Civil', 'Bacharelado'], ['Engenharia Mecânica', 'Bacharelado'],
    ['Engenharia Elétrica', 'Bacharelado'], ['Administração', 'Bacharelado'],
    ['Ciências Contábeis', 'Bacharelado'], ['Ciências Econômicas', 'Bacharelado'],
    ['Pedagogia', 'Licenciatura'], ['Letras', 'Bacharelado e licenciatura'],
    ['Licenciatura em Matemática', 'Licenciatura'], ['Psicologia', 'Bacharelado'],
    ['Design', 'Bacharelado'], ['Artes Visuais', 'Bacharelado', 'https://www.ufmg.br/curso/graduacao-artes-visuais-bacharelado/'],
    ['Jornalismo', 'Bacharelado'], ['Publicidade e Propaganda', 'Bacharelado'],
    ['História', 'Bacharelado e licenciatura'], ['Ciências Sociais', 'Bacharelado e licenciatura'],
    ['Filosofia', 'Bacharelado e licenciatura'], ['Matemática', 'Bacharelado'],
    ['Física', 'Bacharelado e licenciatura'], ['Estatística', 'Bacharelado'],
    ['Ciências Biológicas', 'Bacharelado e licenciatura'],
    ['Biomedicina', 'Bacharelado', 'https://www.ufmg.br/curso/graduacao-biomedicina-bacharelado/'],
  ], 'Presencial'),
  ...offers('ufsc-floripa', 'Universidade Federal de Santa Catarina (UFSC)', 'Florianópolis', 'SC', ufscCatalog, [
    ['Design', 'Bacharelado'], ['Design de Produto', 'Bacharelado'], ['Agronomia', 'Bacharelado'],
  ], 'Presencial'),
  ...offers('ufsc-curitibanos', 'Universidade Federal de Santa Catarina (UFSC)', 'Curitibanos', 'SC', ufscCatalog, [
    ['Engenharia Florestal', 'Bacharelado'], ['Agronomia', 'Bacharelado'],
  ], 'Presencial'),
  ...offers('usp-sp', 'Universidade de São Paulo (USP)', 'São Paulo', 'SP', uspCatalog, [
    ['Artes Visuais', 'Bacharelado e licenciatura', 'https://www.eca.usp.br/graduacao/artes-visuais'],
    ['Marketing', 'Bacharelado', 'https://www5.usp.br/ensino/graduacao/cursos-oferecidos/marketing/'],
    ['Biotecnologia', 'Bacharelado', 'https://portalservicos.usp.br/jupiterweb/jupCursoLista?codcg=86&tipo=N'],
  ], 'Presencial'),
  ...offers('usp-pirassununga', 'Universidade de São Paulo (USP)', 'Pirassununga', 'SP', uspCatalog, [
    ['Zootecnia'],
  ], 'Presencial'),
  ...offers('unb', 'Universidade de Brasília (UnB)', null, 'DF', 'https://unb.br/graduacao/cursos', [
    ['Engenharia de Software', undefined, 'https://software.unb.br/apresentacao-2/'],
  ]),
]

// Publicação institucional complementar, mantida separada dos registros do Censo.
export const uniriosOffer: Institution = {
  id: 'official-unirios-73140', ies_code: '2222', course_code: '73140', acronym: 'UniRios',
  name: 'Centro Universitário do Rio São Francisco (UniRios)', course: 'Sistema de Informação',
  city: 'Paulo Afonso', city_code: '2924009', state: 'BA', category: 'Privada',
  modality: 'Presencial', degree: 'Bacharelado', duration: '8 semestres (4 anos)',
  campus: null, status: null, admission: null, cutoff: null, cutoff_edition: null, cutoff_category: null, cutoff_source: null,
  website: 'https://www.unirios.edu.br/graduacao/sistema-de-informacao',
}
