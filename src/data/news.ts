/* ==========================================================================
   news.ts — a faixa "Novidades" da home. Uma entrega que muda o que o
   patologista pode fazer ganha uma linha aqui, a mais nova em cima. A home
   mostra as primeiras; não precisa apagar as antigas.
   ========================================================================== */

export interface NewsItem {
  /** AAAA-MM-DD */
  date: string
  title: { 'pt-BR': string; en: string }
  /** Para onde o item leva, quando leva. */
  path?: string
}

export const NEWS: NewsItem[] = [
  {
    date: '2026-11-09',
    title: {
      'pt-BR': 'Menu mais enxuto: Calculadoras do laudo (pTNM, imuno e graduações) e Catálogos viraram uma entrada cada',
      en: 'A leaner menu: Report calculators (pTNM, IHC and grading) and Catalogues are now one entry each',
    },
    path: '/tools/stager',
  },
  {
    date: '2026-11-09',
    title: {
      'pt-BR': 'Busca global (Ctrl K), telas fixadas na home e as suas estatísticas de uso no perfil',
      en: 'Global search (Ctrl K), pinned screens on the home page and your usage stats in the profile',
    },
    path: '/profile?tab=stats',
  },
  {
    date: '2026-11-08',
    title: {
      'pt-BR': 'Painel de imuno: "pode ser metástase", sítios vizinhos e diagnósticos promovidos pela imuno',
      en: 'IHC panel: "could be a metastasis", neighbouring sites and diagnoses promoted by IHC',
    },
    path: '/tools/marcadores',
  },
  {
    date: '2026-11-08',
    title: {
      'pt-BR': 'Próstata: em tumor multifocal, a gradação segue o nódulo dominante',
      en: 'Prostate: in multifocal tumours, grading follows the dominant nodule',
    },
    path: '/tools/prostate',
  },
  {
    date: '2026-11-08',
    title: {
      'pt-BR': 'Conversor de campos: uma conversa só, conforme onde você lauda',
      en: 'Field converter: one conversation, branching on where you report',
    },
    path: '/tools/fields',
  },
  {
    date: '2026-10-04',
    title: {
      'pt-BR': 'Dermatoses: 175 verbetes por padrão, clínica e achado de lâmina',
      en: 'Dermatoses: 175 entries by pattern, clinical data and slide findings',
    },
    path: '/tools/peles-inflamatorias',
  },
  {
    date: '2026-10-04',
    title: {
      'pt-BR': 'Escores de imuno e Outras graduações, hoje abas das Calculadoras do laudo',
      en: 'IHC scores and Other grading systems, now tabs of the Report calculators',
    },
    path: '/tools/escores',
  },
  {
    date: '2026-10-02',
    title: {
      'pt-BR': 'Algoritmos diferenciais: neoplasias oncocíticas do rim',
      en: 'Differential algorithms: oncocytic renal neoplasms',
    },
    path: '/tools/algoritmos/oncociticos-renais',
  },
]
