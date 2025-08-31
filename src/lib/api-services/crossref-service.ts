import { BaseApiService } from './base-service';
import { SearchQuery, ApiResponse, NormalizedArticle, Author, ApiError } from './types';

// Interface pour les données brutes de Crossref
interface CrossrefWork {
  DOI: string;
  title?: string[];
  subtitle?: string[];
  author?: Array<{
    given?: string;
    family?: string;
    name?: string;
    ORCID?: string;
    affiliation?: Array<{
      name: string;
    }>;
  }>;
  abstract?: string;
  'published-print'?: {
    'date-parts': number[][];
  };
  'published-online'?: {
    'date-parts': number[][];
  };
  issued?: {
    'date-parts': number[][];
  };
  'container-title'?: string[];
  'short-container-title'?: string[];
  publisher?: string;
  volume?: string;
  issue?: string;
  page?: string;
  URL?: string;
  link?: Array<{
    URL: string;
    'content-type': string;
    'content-version': string;
    'intended-application': string;
  }>;
  type?: string;
  subject?: string[];
  'is-referenced-by-count'?: number;
  'references-count'?: number;
  score?: number;
}

interface CrossrefResponse {
  status: string;
  'message-type': string;
  'message-version': string;
  message: {
    'total-results': number;
    'items-per-page': number;
    query: {
      'start-index': number;
      'search-terms': string;
    };
    items: CrossrefWork[];
    facets?: any;
  };
}

export class CrossrefService extends BaseApiService {
  public name = 'Crossref';
  public baseUrl = 'https://api.crossref.org';
  public rateLimit = { requests: 50, perSeconds: 1 }; // Plus conservateur pour respecter leur API

  private readonly politeHeaders = {
    'User-Agent': 'Scientific-Research-App/1.0 (mailto:research@scientifichub.com)',
  };

  public async search(query: SearchQuery): Promise<ApiResponse> {
    const startTime = Date.now();
    
    try {
      // Construire l'URL de recherche
      const params = new URLSearchParams({
        query: query.query,
        rows: (query.limit || 50).toString(),
        offset: (query.offset || 0).toString(),
        sort: 'relevance', // ou 'published', 'indexed', 'is-referenced-by-count'
      });

      // Ajouter des filtres si spécifiés
      const filters: string[] = [];
      
      if (query.filters?.year?.min || query.filters?.year?.max) {
        const minYear = query.filters.year.min || 1900;
        const maxYear = query.filters.year.max || new Date().getFullYear();
        filters.push(`from-pub-date:${minYear}`);
        filters.push(`until-pub-date:${maxYear}`);
      }
      
      if (query.filters?.doi) {
        // Pour une recherche par DOI spécifique, utiliser l'endpoint direct
        return this.searchByDoi(query.filters.doi);
      }

      if (query.filters?.journal) {
        filters.push(`container-title:"${query.filters.journal}"`);
      }

      if (filters.length > 0) {
        params.set('filter', filters.join(','));
      }

      const url = `${this.baseUrl}/works?${params}`;
      const cacheKey = this.generateCacheKey('search', { query: query.query, params: params.toString() });

      const response = await this.makeRequest<CrossrefResponse>(
        url,
        { headers: this.politeHeaders },
        {
          cacheKey,
          cacheTtl: 3600, // Cache pendant 1 heure
          timeout: 30000,
          retries: 2,
          retryDelay: 2000, // Plus long délai pour Crossref
        }
      );

      if (response.status !== 'ok') {
        throw new ApiError(`Crossref API error: ${response.status}`, this.name);
      }

      // Normaliser les résultats
      const articles = response.message.items.map(work => this.normalizeWork(work));
      const totalResults = response.message['total-results'];
      const itemsPerPage = response.message['items-per-page'];
      const currentOffset = response.message.query['start-index'] || 0;
      
      return {
        articles,
        totalResults,
        nextOffset: currentOffset + itemsPerPage < totalResults ? currentOffset + itemsPerPage : undefined,
        hasMore: currentOffset + itemsPerPage < totalResults,
        source: this.name,
        query: query.query,
        executionTime: Date.now() - startTime,
      };

    } catch (error) {
      console.error(`Crossref search error:`, error);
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
      // Crossref utilise le DOI comme identifiant principal
      const doi = id.replace('https://doi.org/', '').replace('doi:', '');
      const url = `${this.baseUrl}/works/${doi}`;
      const cacheKey = this.generateCacheKey('work', doi);

      const response = await this.makeRequest<{ message: CrossrefWork }>(
        url,
        { headers: this.politeHeaders },
        {
          cacheKey,
          cacheTtl: 7200, // Cache pendant 2 heures (données stables)
          timeout: 15000,
          retries: 2,
        }
      );

      return this.normalizeWork(response.message);

    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  private normalizeWork(work: CrossrefWork): NormalizedArticle {
    // Construire le titre
    const title = work.title?.[0] || 'Titre non disponible';
    const subtitle = work.subtitle?.[0];
    const fullTitle = subtitle ? `${title}: ${subtitle}` : title;

    // Extraire les auteurs
    const authors: Author[] = work.author?.map(author => {
      const name = author.name || 
                   (author.given && author.family ? `${author.given} ${author.family}` : 
                    author.family || author.given || 'Auteur inconnu');
      
      return {
        name,
        orcid: author.ORCID?.replace('http://orcid.org/', ''),
        affiliation: author.affiliation?.[0]?.name,
      };
    }) || [];

    // Extraire les dates de publication
    const publishedDate = work['published-print']?.['date-parts']?.[0] || 
                         work['published-online']?.['date-parts']?.[0] || 
                         work.issued?.['date-parts']?.[0];
    
    const year = publishedDate?.[0];
    const month = publishedDate?.[1];

    // Journal
    const journal = work['container-title']?.[0] || work['short-container-title']?.[0];

    // URLs d'accès
    const pdfUrl = work.link?.find(link => 
      link['content-type'] === 'application/pdf' || 
      link['intended-application'] === 'text-mining'
    )?.URL;

    const fullTextUrl = work.URL || pdfUrl;

    return {
      title: this.cleanText(fullTitle) || 'Titre non disponible',
      authors,
      abstract: this.cleanText(work.abstract),
      doi: work.DOI,
      pmid: undefined, // Crossref ne fournit pas directement les PMID
      year,
      month,
      publishedDate: publishedDate ? new Date(publishedDate[0], (publishedDate[1] || 1) - 1, publishedDate[2] || 1) : undefined,
      journal,
      volume: work.volume,
      issue: work.issue,
      pages: work.page,
      pdfUrl,
      fullTextUrl,
      sourceApi: this.name,
      rawData: work,
    };
  }

  // Recherche spécifique par DOI (plus efficace)
  public async searchByDoi(doi: string): Promise<ApiResponse> {
    try {
      const article = await this.getById(doi);
      return {
        articles: article ? [article] : [],
        totalResults: article ? 1 : 0,
        hasMore: false,
        source: this.name,
        query: `DOI: ${doi}`,
        executionTime: 0, // Sera mis à jour par getById
      };
    } catch (error) {
      console.error(`Crossref DOI search error for ${doi}:`, error);
      return {
        articles: [],
        totalResults: 0,
        hasMore: false,
        source: this.name,
        query: `DOI: ${doi}`,
        executionTime: 0,
      };
    }
  }

  // Enrichir un article existant avec les données Crossref
  public async enrichArticle(article: NormalizedArticle): Promise<NormalizedArticle> {
    if (!article.doi) {
      console.warn('Cannot enrich article without DOI');
      return article;
    }

    try {
      const crossrefArticle = await this.getById(article.doi);
      if (!crossrefArticle) {
        return article;
      }

      // Fusionner les données en privilégiant les données Crossref quand elles sont plus complètes
      return {
        ...article,
        // Garder le titre original s'il existe, sinon utiliser Crossref
        title: article.title || crossrefArticle.title,
        // Enrichir les auteurs si Crossref a plus d'informations
        authors: crossrefArticle.authors.length > article.authors.length 
          ? crossrefArticle.authors 
          : article.authors,
        // Utiliser l'abstract de Crossref s'il existe et que l'original n'en a pas
        abstract: article.abstract || crossrefArticle.abstract,
        // Enrichir les métadonnées de publication
        journal: article.journal || crossrefArticle.journal,
        volume: article.volume || crossrefArticle.volume,
        issue: article.issue || crossrefArticle.issue,
        pages: article.pages || crossrefArticle.pages,
        year: article.year || crossrefArticle.year,
        month: article.month || crossrefArticle.month,
        publishedDate: article.publishedDate || crossrefArticle.publishedDate,
        // Enrichir les URLs
        pdfUrl: article.pdfUrl || crossrefArticle.pdfUrl,
        fullTextUrl: article.fullTextUrl || crossrefArticle.fullTextUrl,
        // Fusionner les données brutes
        rawData: {
          ...article.rawData,
          crossref_enrichment: crossrefArticle.rawData,
        },
      };

    } catch (error) {
      console.error(`Failed to enrich article ${article.doi}:`, error);
      return article;
    }
  }

  // Recherche par journal
  public async searchByJournal(journalName: string, limit = 50): Promise<ApiResponse> {
    const query: SearchQuery = {
      query: '',
      filters: { journal: journalName },
      limit,
    };

    return this.search(query);
  }

  // Obtenir des statistiques sur un journal
  public async getJournalStats(journalIssn: string): Promise<{
    totalWorks: number;
    recentWorks: number; // Dernière année
    publisher?: string;
  }> {
    const currentYear = new Date().getFullYear();
    
    const params = new URLSearchParams({
      filter: `issn:${journalIssn}`,
      rows: '0', // Juste pour les métadonnées
    });

    const response = await this.makeRequest<CrossrefResponse>(
      `${this.baseUrl}/works?${params}`,
      { headers: this.politeHeaders },
      { timeout: 15000 }
    );

    // Recherche des travaux récents
    const recentParams = new URLSearchParams({
      filter: `issn:${journalIssn},from-pub-date:${currentYear}`,
      rows: '0',
    });

    const recentResponse = await this.makeRequest<CrossrefResponse>(
      `${this.baseUrl}/works?${recentParams}`,
      { headers: this.politeHeaders },
      { timeout: 15000 }
    );

    return {
      totalWorks: response.message['total-results'],
      recentWorks: recentResponse.message['total-results'],
      publisher: response.message.items[0]?.publisher,
    };
  }
}