/* ==========================================================================
   search/types.ts — o formato de um item da busca global. Fica separado do
   índice para que quem só precisa do tipo (a paleta, a home) não arraste o
   conteúdo de todas as ferramentas para o próprio pedaço do bundle.
   ========================================================================== */

export interface SearchEntry {
  /** Para onde o resultado leva; também é a chave dos recentes e fixados. */
  path: string
  title: string
  /** A linha de baixo: ferramenta e seção ("Estadiador · Tórax"). */
  context: string
  /** Id da ferramenta em `data/tools.ts`, para o ícone. */
  toolId: string
  /** A própria ferramenta (página de entrada) ou algo dentro dela. */
  kind: 'tool' | 'item'
  /** Outros nomes pelos quais se procura. */
  aka: string[]
  /** Desempate a favor dos destinos de navegação (calculadoras, roteiros). */
  weight?: number
}

export interface SearchIndex {
  entries: SearchEntry[]
  byPath: Map<string, SearchEntry>
  /** `boost` soma pontos por caminho — a paleta usa para subir o que a pessoa já usa. */
  search: (query: string, options?: { limit?: number; boost?: (path: string) => number }) => SearchEntry[]
}
