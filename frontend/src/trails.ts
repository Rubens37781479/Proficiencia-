import {
  Code, Laptop, Terminal, Cpu, Stethoscope, HeartPulse, Pill, Syringe,
  Scale, Gavel, BriefcaseBusiness, BookOpen, HardHat, Cog, Ruler, DraftingCompass,
  ChartColumn, Calculator, Wallet, GraduationCap, Pencil, Notebook, Brain, MessageCircle,
  Puzzle, Palette, Brush, Camera, Shapes, Megaphone, Mic, Newspaper, Globe,
  Landmark, Scroll, Compass, Atom, Sigma, FlaskConical, Microscope, Dna, Leaf,
  Bug, Sprout, Tractor, Wheat, Shovel,
} from 'lucide-react'

export const trails = [
  { id: 'tecnologia', name: 'Tecnologia e programação', color: '#183a91', icons: [Code, Laptop, Terminal, Cpu], summary: 'Crie softwares e resolva problemas com tecnologia.', courses: ['Sistemas de Informação', 'Ciência da Computação', 'Engenharia de Software'] },
  { id: 'saude', name: 'Medicina e saúde', color: '#075f5b', icons: [Stethoscope, HeartPulse, Pill, Syringe], summary: 'Explore o cuidado com as pessoas e a promoção da saúde.', courses: ['Medicina', 'Enfermagem', 'Fisioterapia'] },
  { id: 'direito', name: 'Direito', color: '#643849', icons: [Scale, Gavel, BriefcaseBusiness, BookOpen], summary: 'Investigue como as leis organizam a vida em sociedade.', courses: ['Direito'] },
  { id: 'engenharia', name: 'Engenharia', color: '#824419', icons: [HardHat, Cog, Ruler, DraftingCompass], summary: 'Projete soluções para desafios do mundo físico.', courses: ['Engenharia Civil', 'Engenharia Mecânica', 'Engenharia Elétrica'] },
  { id: 'negocios', name: 'Administração e negócios', color: '#245469', icons: [BriefcaseBusiness, ChartColumn, Calculator, Wallet], summary: 'Conheça o planejamento e a gestão de organizações.', courses: ['Administração', 'Ciências Contábeis', 'Ciências Econômicas'] },
  { id: 'educacao', name: 'Educação', color: '#374b83', icons: [GraduationCap, BookOpen, Pencil, Notebook], summary: 'Explore como as pessoas ensinam e aprendem.', courses: ['Pedagogia', 'Letras', 'Licenciatura em Matemática'] },
  { id: 'psicologia', name: 'Psicologia', color: '#64438d', icons: [Brain, MessageCircle, Puzzle, HeartPulse], summary: 'Conheça o estudo do comportamento e dos processos mentais.', courses: ['Psicologia'] },
  { id: 'design', name: 'Artes e design', color: '#87326d', icons: [Palette, Brush, Camera, Shapes], summary: 'Experimente formas de comunicar ideias por meio da criação.', courses: ['Design', 'Artes Visuais', 'Design de Produto'] },
  { id: 'comunicacao', name: 'Comunicação e marketing', color: '#8a3d34', icons: [Megaphone, Mic, Newspaper, MessageCircle], summary: 'Explore como mensagens chegam a públicos diferentes.', courses: ['Jornalismo', 'Publicidade e Propaganda', 'Marketing'] },
  { id: 'humanas', name: 'Ciências humanas', color: '#615037', icons: [Landmark, Scroll, Globe, Compass], summary: 'Investigue sociedades, culturas e suas transformações.', courses: ['História', 'Ciências Sociais', 'Filosofia'] },
  { id: 'exatas', name: 'Ciências exatas', color: '#35408f', icons: [Atom, Sigma, Calculator, FlaskConical], summary: 'Use modelos, números e experimentos para investigar fenômenos.', courses: ['Matemática', 'Física', 'Estatística'] },
  { id: 'biologicas', name: 'Ciências biológicas', color: '#196246', icons: [Microscope, Dna, Leaf, Bug], summary: 'Investigue seres vivos, ecossistemas e processos celulares.', courses: ['Ciências Biológicas', 'Biotecnologia', 'Biomedicina'] },
  { id: 'agrarias', name: 'Ciências agrárias', color: '#4d5a24', icons: [Sprout, Tractor, Wheat, Shovel], summary: 'Explore a produção rural e o manejo de recursos naturais.', courses: ['Agronomia', 'Zootecnia', 'Engenharia Florestal'] },
] as const

export type Trail = (typeof trails)[number]


