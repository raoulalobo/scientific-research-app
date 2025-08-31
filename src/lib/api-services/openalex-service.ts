import { BaseApiService } from './base-service';
import { SearchQuery, ApiResponse, NormalizedArticle, Author, ApiError } from './types';

// Interface pour les données brutes d'OpenAlex
interface OpenAlexWork {
  id: string;
  title: string;
  display_name: string;
  authorships: Array<{
    author: {
      id: string;
      display_name: string;
      orcid?: string;
    };
    institutions: Array<{
      id: string;
      display_name: string;
      country_code?: string;
    }>;
  }>;
  abstract_inverted_index?: { [key: string]: number[] };
  publication_year?: number;
  publication_date?: string;
  primary_location?: {
    source?: {
      id: string;
      display_name: string;
      issn_l?: string;
      issn?: string[];
    };
  };
  host_venue?: {
    id: string;
    display_name: string;
    issn_l?: string;
    issn?: string[];
  };
  biblio?: {
    volume?: string;
    issue?: string;
    first_page?: string;
    last_page?: string;
  };
  ids?: {
    openalex?: string;
    doi?: string;
    pmid?: string;
    pmcid?: string;
  };
  open_access?: {
    is_oa: boolean;
    oa_url?: string;
    any_repository_has_fulltext?: boolean;
  };
  cited_by_count?: number;
  updated_date?: string;
  created_date?: string;
}

interface OpenAlexResponse {
  results: OpenAlexWork[];
  meta: {
    count: number;
    db_response_time_ms: number;
    page: number;
    per_page: number;
  };
}

export class OpenAlexService extends BaseApiService {
  public name = 'OpenAlex';
  public baseUrl = 'https://api.openalex.org';
  public rateLimit = { requests: 100, perSeconds: 1 }; // 100 requêtes par seconde

  public async search(query: SearchQuery): Promise<ApiResponse> {
    const startTime = Date.now();
    
    try {
      // Construire l'URL de recherche
      const params = new URLSearchParams({
        search: query.query,
        per_page: (query.limit || 50).toString(),
        page: Math.floor((query.offset || 0) / (query.limit || 50)) + 1 + '',
        mailto: 'research@scientifichub.com', // Recommandé par OpenAlex
      });

      // Ajouter des filtres si spécifiés
      const filters: string[] = [];
      
      if (query.filters?.year?.min || query.filters?.year?.max) {
        const minYear = query.filters.year.min || 1900;
        const maxYear = query.filters.year.max || new Date().getFullYear();
        filters.push(`publication_year:${minYear}-${maxYear}`);
      }
      
      if (query.filters?.doi) {
        filters.push(`doi:${query.filters.doi}`);
      }

      if (filters.length > 0) {
        params.set('filter', filters.join(','));
      }

      const url = `${this.baseUrl}/works?${params}`;
      const cacheKey = this.generateCacheKey('search', { query: query.query, params: params.toString() });

      const response = await this.makeRequest<OpenAlexResponse>(
        url,
        {},
        {
          cacheKey,
          cacheTtl: 3600, // Cache pendant 1 heure
          timeout: 30000, // Timeout de 30 secondes
          retries: 2,
          retryDelay: 1000,
        }
      );

      // Normaliser les résultats
      const articles = response.results.map(work => this.normalizeWork(work));
      const totalResults = response.meta.count;
      const currentPage = response.meta.page;
      const perPage = response.meta.per_page;
      
      return {
        articles,
        totalResults,
        nextOffset: currentPage * perPage < totalResults ? currentPage * perPage : undefined,
        hasMore: currentPage * perPage < totalResults,
        source: this.name,
        query: query.query,
        executionTime: Date.now() - startTime,
      };

    } catch (error) {
      console.error(`OpenAlex search error:`, error);
      throw error instanceof ApiError ? error : new ApiError(
        error instanceof Error ? error.message : 'Unknown error',
        this.name,
        undefined,
        error
      );
    }
  }

  public async getById(id: string): Promise<NormalizedArticle | null> {
    try {
      // OpenAlex accepte différents types d'IDs (DOI, OpenAlex ID, etc.)
      const cleanId = id.startsWith('https://openalex.org/') ? id : `https://openalex.org/${id}`;
      const url = `${this.baseUrl}/works/${cleanId}`;
      const cacheKey = this.generateCacheKey('work', id);

      const work = await this.makeRequest<OpenAlexWork>(
        url,
        {},
        {
          cacheKey,
          cacheTtl: 7200, // Cache pendant 2 heures
          timeout: 15000,
          retries: 2,
        }
      );

      return this.normalizeWork(work);

    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  private normalizeWork(work: OpenAlexWork): NormalizedArticle {
    // Reconstituer l'abstract depuis l'index inversé
    const abstract = this.reconstructAbstract(work.abstract_inverted_index);
    
    // Extraire les auteurs et affiliations
    const authors: Author[] = work.authorships?.map(authorship => ({
      name: authorship.author.display_name,
      orcid: authorship.author.orcid?.replace('https://orcid.org/', ''),
      affiliation: authorship.institutions?.[0]?.display_name,
    })) || [];

    // Déterminer le journal
    const journal = work.primary_location?.source?.display_name || 
                   work.host_venue?.display_name;

    // Construire les pages
    const pages = work.biblio?.first_page && work.biblio?.last_page
      ? `${work.biblio.first_page}-${work.biblio.last_page}`
      : work.biblio?.first_page;

    // URLs d'accès
    const pdfUrl = work.open_access?.oa_url;
    const fullTextUrl = work.open_access?.is_oa ? work.open_access.oa_url : undefined;

    return {
      title: this.cleanText(work.display_name || work.title) || 'Titre non disponible',
      authors,
      abstract: this.cleanText(abstract),
      doi: work.ids?.doi?.replace('https://doi.org/', ''),
      pmid: work.ids?.pmid,
      year: work.publication_year,
      month: work.publication_date ? new Date(work.publication_date).getMonth() + 1 : undefined,
      publishedDate: this.parseDate(work.publication_date),
      journal,
      volume: work.biblio?.volume,
      issue: work.biblio?.issue,
      pages,
      pdfUrl,
      fullTextUrl,
      sourceApi: this.name,
      rawData: work,
    };
  }

  // Reconstituer l'abstract depuis l'index inversé d'OpenAlex
  private reconstructAbstract(invertedIndex?: { [key: string]: number[] }): string | undefined {
    if (!invertedIndex) return undefined;

    try {
      const words: Array<{ word: string; positions: number[] }> = [];
      
      for (const [word, positions] of Object.entries(invertedIndex)) {
        words.push({ word, positions });
      }

      // Créer un tableau pour reconstituer l'ordre des mots
      const maxPosition = Math.max(
        ...words.flatMap(w => w.positions)
      );
      
      const reconstructed = new Array(maxPosition + 1);
      
      for (const { word, positions } of words) {
        for (const position of positions) {
          reconstructed[position] = word;
        }
      }

      return reconstructed.filter(Boolean).join(' ');
      
    } catch (error) {
      console.warn('Failed to reconstruct abstract from inverted index:', error);
      return undefined;
    }
  }

  // Recherche spécifique par DOI
  public async searchByDoi(doi: string): Promise<NormalizedArticle | null> {
    const query: SearchQuery = {
      query: '',
      filters: { doi },
      limit: 1,
    };

    try {
      const response = await this.search(query);
      return response.articles[0] || null;
    } catch (error) {
      console.error(`OpenAlex DOI search error for ${doi}:`, error);
      return null;
    }
  }

  // Recherche par auteur
  public async searchByAuthor(authorName: string, limit = 50): Promise<ApiResponse> {
    // OpenAlex utilise une syntaxe spéciale pour la recherche par auteur
    const query: SearchQuery = {
      query: `author.display_name:"${authorName}"`,
      limit,
    };

    return this.search(query);
  }

  // Statistiques sur les résultats
  public async getSearchStats(query: string): Promise<{
    totalWorks: number;
    yearRange: { min: number; max: number } | null;
    topJournals: Array<{ name: string; count: number }>;
  }> {
    const params = new URLSearchParams({
      search: query,
      per_page: '0', // Juste pour obtenir les métadonnées
      group_by: 'primary_location.source.display_name',
      mailto: 'research@scientifichub.com',
    });

    const response = await this.makeRequest<any>(
      `${this.baseUrl}/works?${params}`,
      {},
      { timeout: 15000 }
    );

    return {
      totalWorks: response.meta.count,
      yearRange: null, // Nécessiterait une requête supplémentaire
      topJournals: response.group_by?.slice(0, 10).map((item: any) => ({
        name: item.key_display_name || item.key,
        count: item.count,
      })) || [],
    };
  }
}