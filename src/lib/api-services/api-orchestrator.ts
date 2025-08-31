import { OpenAlexService } from './openalex-service';
import { CrossrefService } from './crossref-service';
import { PubMedService } from './pubmed-service';
import { 
  ApiService, 
  SearchQuery, 
  ApiResponse, 
  NormalizedArticle, 
  ApiError 
} from './types';
import { cacheService, queueService } from '../redis';

// Configuration pour l'orchestrateur
interface OrchestrationConfig {
  enabledServices: string[];
  parallelExecution: boolean;
  maxConcurrentRequests: number;
  timeoutMs: number;
  enableEnrichment: boolean;
  enableDeduplication: boolean;
}

interface CollectionResult {
  success: boolean;
  service: string;
  articles: NormalizedArticle[];
  totalResults: number;
  executionTime: number;
  error?: Error;
}

interface CollectionSummary {
  totalArticles: number;
  totalResults: number;
  servicesUsed: string[];
  executionTime: number;
  errors: Array<{ service: string; error: string }>;
  deduplicationStats?: {
    duplicatesFound: number;
    uniqueArticles: number;
  };
}

export class ApiOrchestrator {
  private services: Map<string, ApiService> = new Map();
  private defaultConfig: OrchestrationConfig = {
    enabledServices: ['OpenAlex', 'Crossref', 'PubMed'],
    parallelExecution: true,
    maxConcurrentRequests: 3,
    timeoutMs: 60000, // 1 minute par service
    enableEnrichment: true,
    enableDeduplication: true,
  };

  constructor() {
    // Initialiser les services disponibles
    this.services.set('OpenAlex', new OpenAlexService());
    this.services.set('Crossref', new CrossrefService());
    this.services.set('PubMed', new PubMedService());
  }

  // Recherche coordonnée sur tous les services activés
  public async searchAll(
    query: SearchQuery,
    config: Partial<OrchestrationConfig> = {}
  ): Promise<{
    results: CollectionResult[];
    summary: CollectionSummary;
    combinedArticles: NormalizedArticle[];
  }> {
    const finalConfig = { ...this.defaultConfig, ...config };
    const startTime = Date.now();
    const errors: Array<{ service: string; error: string }> = [];

    console.log(`Starting orchestrated search for: "${query.query}"`);
    console.log(`Enabled services: ${finalConfig.enabledServices.join(', ')}`);

    try {
      // Filtrer les services activés et disponibles
      const activeServices = finalConfig.enabledServices
        .map(name => ({ name, service: this.services.get(name) }))
        .filter(({ service }) => service !== undefined);

      if (activeServices.length === 0) {
        throw new Error('No active services configured');
      }

      // Exécuter les recherches
      const results = finalConfig.parallelExecution
        ? await this.executeParallelSearch(activeServices, query, finalConfig)
        : await this.executeSequentialSearch(activeServices, query, finalConfig);

      // Collecter tous les articles
      const allArticles: NormalizedArticle[] = [];
      let totalResults = 0;

      for (const result of results) {
        if (result.success) {
          allArticles.push(...result.articles);
          totalResults += result.totalResults;
        } else if (result.error) {
          errors.push({
            service: result.service,
            error: result.error.message,
          });
        }
      }

      console.log(`Collected ${allArticles.length} articles from ${results.length} services`);

      // Dédoublonnage si activé
      let finalArticles = allArticles;
      let deduplicationStats = undefined;

      if (finalConfig.enableDeduplication && allArticles.length > 0) {
        const deduplicationResult = await this.deduplicateArticles(allArticles);
        finalArticles = deduplicationResult.articles;
        deduplicationStats = {
          duplicatesFound: allArticles.length - finalArticles.length,
          uniqueArticles: finalArticles.length,
        };
        console.log(`Deduplication: ${deduplicationStats.duplicatesFound} duplicates removed`);
      }

      // Filtrage post-API par date si spécifié
      if (query.filters?.year && (query.filters.year.min || query.filters.year.max)) {
        const beforeFilter = finalArticles.length;
        finalArticles = this.filterArticlesByYear(finalArticles, query.filters.year);
        const afterFilter = finalArticles.length;
        if (beforeFilter !== afterFilter) {
          console.log(`Post-API date filtering: ${beforeFilter} -> ${afterFilter} articles (${beforeFilter - afterFilter} removed)`);
        }
      }

      // Enrichissement si activé
      if (finalConfig.enableEnrichment && finalArticles.length > 0) {
        finalArticles = await this.enrichArticles(finalArticles);
        console.log(`Enriched ${finalArticles.length} articles with additional metadata`);
      }

      const executionTime = Date.now() - startTime;

      const summary: CollectionSummary = {
        totalArticles: finalArticles.length,
        totalResults,
        servicesUsed: results.filter(r => r.success).map(r => r.service),
        executionTime,
        errors,
        deduplicationStats,
      };

      console.log(`Orchestrated search completed in ${executionTime}ms`);

      return {
        results,
        summary,
        combinedArticles: finalArticles,
      };

    } catch (error) {
      console.error('Orchestration error:', error);
      throw new ApiError(
        error instanceof Error ? error.message : 'Unknown orchestration error',
        'Orchestrator',
        undefined,
        error
      );
    }
  }

  // Exécution parallèle des recherches
  private async executeParallelSearch(
    services: Array<{ name: string; service: ApiService }>,
    query: SearchQuery,
    config: OrchestrationConfig
  ): Promise<CollectionResult[]> {
    const promises = services.map(({ name, service }) =>
      this.executeServiceSearch(name, service, query, config)
    );

    // Utiliser Promise.allSettled pour ne pas échouer si un service échoue
    const results = await Promise.allSettled(promises);

    return results.map((result, index) => {
      const serviceName = services[index].name;
      
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          success: false,
          service: serviceName,
          articles: [],
          totalResults: 0,
          executionTime: 0,
          error: result.reason,
        };
      }
    });
  }

  // Exécution séquentielle des recherches
  private async executeSequentialSearch(
    services: Array<{ name: string; service: ApiService }>,
    query: SearchQuery,
    config: OrchestrationConfig
  ): Promise<CollectionResult[]> {
    const results: CollectionResult[] = [];

    for (const { name, service } of services) {
      try {
        const result = await this.executeServiceSearch(name, service, query, config);
        results.push(result);
        
        // Petit délai entre les services pour éviter la surcharge
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        results.push({
          success: false,
          service: name,
          articles: [],
          totalResults: 0,
          executionTime: 0,
          error: error instanceof Error ? error : new Error('Unknown error'),
        });
      }
    }

    return results;
  }

  // Exécution d'une recherche sur un service spécifique
  private async executeServiceSearch(
    serviceName: string,
    service: ApiService,
    query: SearchQuery,
    config: OrchestrationConfig
  ): Promise<CollectionResult> {
    const startTime = Date.now();

    try {
      console.log(`Starting search on ${serviceName}...`);

      // Créer un timeout pour ce service
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error(`Timeout after ${config.timeoutMs}ms`)), config.timeoutMs);
      });

      // Exécuter la recherche avec timeout
      const searchPromise = service.search(query);
      const response = await Promise.race([searchPromise, timeoutPromise]) as ApiResponse;

      console.log(`${serviceName} returned ${response.articles.length} articles`);

      return {
        success: true,
        service: serviceName,
        articles: response.articles,
        totalResults: response.totalResults,
        executionTime: Date.now() - startTime,
      };

    } catch (error) {
      console.error(`${serviceName} search failed:`, error);
      
      return {
        success: false,
        service: serviceName,
        articles: [],
        totalResults: 0,
        executionTime: Date.now() - startTime,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  // Dédoublonnage avancé des articles
  private async deduplicateArticles(articles: NormalizedArticle[]): Promise<{
    articles: NormalizedArticle[];
    duplicates: Array<{ original: NormalizedArticle; duplicate: NormalizedArticle }>;
    advancedStats?: any;
  }> {
    // Importer le déduplicateur avancé dynamiquement
    try {
      const { AdvancedDeduplicator, DEFAULT_CONFIG, DEFAULT_FUZZY_OPTIONS } = await import('../deduplication');
      const deduplicator = new AdvancedDeduplicator(DEFAULT_CONFIG, DEFAULT_FUZZY_OPTIONS);
      
      const result = await deduplicator.deduplicate(articles);
      
      console.log(`Advanced deduplication results:`, {
        original: result.statistics.totalArticles,
        unique: result.statistics.uniqueArticles,
        duplicates: result.statistics.duplicatesFound,
        groups: result.statistics.duplicateGroups,
        methods: result.statistics.byMethod,
        confidence: result.statistics.byConfidence,
        time: result.statistics.processingTime
      });

      // Convertir le format pour compatibilité avec l'interface existante
      const duplicates: Array<{ original: NormalizedArticle; duplicate: NormalizedArticle }> = [];
      
      result.duplicateGroups.forEach(group => {
        const [original, ...duplicateArticles] = group.articles;
        duplicateArticles.forEach(duplicate => {
          duplicates.push({ original, duplicate });
        });
      });

      return {
        articles: result.uniqueArticles,
        duplicates,
        advancedStats: result.statistics
      };

    } catch (error) {
      console.error('Advanced deduplication failed, falling back to basic deduplication:', error);
      
      // Fallback vers le dédoublonnage basique en cas d'erreur
      return this.basicDeduplicateArticles(articles);
    }
  }

  // Dédoublonnage basique (fallback)
  private async basicDeduplicateArticles(articles: NormalizedArticle[]): Promise<{
    articles: NormalizedArticle[];
    duplicates: Array<{ original: NormalizedArticle; duplicate: NormalizedArticle }>;
  }> {
    const unique = new Map<string, NormalizedArticle>();
    const duplicates: Array<{ original: NormalizedArticle; duplicate: NormalizedArticle }> = [];

    for (const article of articles) {
      // Utiliser le DOI comme clé principale pour le dédoublonnage
      if (article.doi) {
        const key = article.doi.toLowerCase().trim();
        if (unique.has(key)) {
          duplicates.push({
            original: unique.get(key)!,
            duplicate: article,
          });
          continue;
        }
        unique.set(key, article);
        continue;
      }

      // Fallback sur PMID si pas de DOI
      if (article.pmid) {
        const key = `pmid:${article.pmid}`;
        if (unique.has(key)) {
          duplicates.push({
            original: unique.get(key)!,
            duplicate: article,
          });
          continue;
        }
        unique.set(key, article);
        continue;
      }

      // Fallback sur titre + premier auteur (moins fiable)
      const firstAuthor = article.authors[0]?.name || '';
      const titleKey = `title:${article.title.toLowerCase().trim()}:${firstAuthor.toLowerCase().trim()}`;
      
      if (unique.has(titleKey)) {
        duplicates.push({
          original: unique.get(titleKey)!,
          duplicate: article,
        });
        continue;
      }
      unique.set(titleKey, article);
    }

    return {
      articles: Array.from(unique.values()),
      duplicates,
    };
  }

  // Enrichissement des articles avec Crossref
  private async enrichArticles(articles: NormalizedArticle[]): Promise<NormalizedArticle[]> {
    const crossrefService = this.services.get('Crossref') as CrossrefService;
    if (!crossrefService) {
      return articles;
    }

    const enrichedArticles: NormalizedArticle[] = [];
    
    // Traiter les articles par petits lots pour éviter la surcharge
    const batchSize = 10;
    for (let i = 0; i < articles.length; i += batchSize) {
      const batch = articles.slice(i, i + batchSize);
      
      const enrichmentPromises = batch.map(async (article) => {
        try {
          if (article.doi && article.sourceApi !== 'Crossref') {
            return await crossrefService.enrichArticle(article);
          }
          return article;
        } catch (error) {
          console.warn(`Failed to enrich article ${article.doi || article.title}:`, error);
          return article;
        }
      });

      const enrichedBatch = await Promise.allSettled(enrichmentPromises);
      enrichedBatch.forEach(result => {
        if (result.status === 'fulfilled') {
          enrichedArticles.push(result.value);
        }
      });

      // Petit délai entre les lots
      if (i + batchSize < articles.length) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    return enrichedArticles;
  }

  // Recherche par DOI spécifique sur tous les services
  public async findByDoi(doi: string): Promise<NormalizedArticle | null> {
    const cleanDoi = doi.replace('https://doi.org/', '').replace('doi:', '');
    
    // Essayer Crossref en premier (plus rapide pour les DOI)
    const crossrefService = this.services.get('Crossref') as CrossrefService;
    if (crossrefService) {
      try {
        const article = await crossrefService.getById(cleanDoi);
        if (article) {
          return article;
        }
      } catch (error) {
        console.warn('Crossref DOI search failed:', error);
      }
    }

    // Essayer les autres services
    const otherServices = ['OpenAlex', 'PubMed'];
    for (const serviceName of otherServices) {
      const service = this.services.get(serviceName);
      if (service) {
        try {
          const article = await service.getById(cleanDoi);
          if (article) {
            return article;
          }
        } catch (error) {
          console.warn(`${serviceName} DOI search failed:`, error);
        }
      }
    }

    return null;
  }

  // Vérifier la santé de tous les services
  public async healthCheck(): Promise<{ [serviceName: string]: boolean }> {
    const healthStatus: { [serviceName: string]: boolean } = {};
    
    const checks = Array.from(this.services.entries()).map(async ([name, service]) => {
      try {
        const isHealthy = await service.isHealthy();
        healthStatus[name] = isHealthy;
      } catch (error) {
        console.error(`Health check failed for ${name}:`, error);
        healthStatus[name] = false;
      }
    });

    await Promise.allSettled(checks);
    return healthStatus;
  }

  // Obtenir des statistiques de recherche
  public async getSearchStatistics(query: string): Promise<{
    estimatedResults: { [serviceName: string]: number };
    executionTime: number;
  }> {
    const startTime = Date.now();
    const estimatedResults: { [serviceName: string]: number } = {};

    // Faire des requêtes rapides pour obtenir juste le nombre de résultats
    const estimationPromises = Array.from(this.services.entries()).map(async ([name, service]) => {
      try {
        const response = await service.search({ query, limit: 1 });
        estimatedResults[name] = response.totalResults;
      } catch (error) {
        console.error(`Failed to get estimation from ${name}:`, error);
        estimatedResults[name] = 0;
      }
    });

    await Promise.allSettled(estimationPromises);

    return {
      estimatedResults,
      executionTime: Date.now() - startTime,
    };
  }

  // Filtrage défensif des articles par année
  private filterArticlesByYear(
    articles: NormalizedArticle[], 
    yearFilter: { min?: number; max?: number }
  ): NormalizedArticle[] {
    return articles.filter(article => {
      // Extraire l'année de l'article de manière robuste
      let articleYear: number | null = null;
      
      // Priorité 1: champ year direct
      if (article.year && typeof article.year === 'number') {
        articleYear = article.year;
      }
      // Priorité 2: extraire depuis publishedDate
      else if (article.publishedDate) {
        try {
          articleYear = new Date(article.publishedDate).getFullYear();
        } catch (e) {
          // Ignorer les erreurs de parsing
        }
      }
      // Priorité 3: extraire depuis publicationDate 
      else if (article.publicationDate) {
        try {
          articleYear = new Date(article.publicationDate).getFullYear();
        } catch (e) {
          // Ignorer les erreurs de parsing
        }
      }
      
      // Si aucune année trouvée, log et exclure l'article
      if (!articleYear || articleYear < 1900 || articleYear > new Date().getFullYear() + 1) {
        console.log(`Article excluded (invalid year): "${article.title}" - year: ${articleYear}`);
        return false;
      }
      
      // Appliquer les filtres
      const passesMinFilter = !yearFilter.min || articleYear >= yearFilter.min;
      const passesMaxFilter = !yearFilter.max || articleYear <= yearFilter.max;
      
      if (!passesMinFilter || !passesMaxFilter) {
        console.log(`Article excluded (date filter): "${article.title}" - year: ${articleYear}, range: ${yearFilter.min}-${yearFilter.max}`);
        return false;
      }
      
      return true;
    });
  }
}