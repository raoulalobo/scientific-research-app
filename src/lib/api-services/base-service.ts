import { ApiService, SearchQuery, ApiResponse, NormalizedArticle, ApiError, RateLimitError, RequestConfig } from './types';
import { cacheService } from '../redis';

// Classe de base pour tous les services d'APIs
export abstract class BaseApiService implements ApiService {
  public abstract name: string;
  public abstract baseUrl: string;
  public abstract rateLimit: { requests: number; perSeconds: number };

  // Compteur de requêtes pour la gestion du rate limiting
  private requestCounts = new Map<string, { count: number; resetTime: number }>();

  protected async makeRequest<T>(
    url: string,
    options: RequestInit = {},
    config: RequestConfig = {}
  ): Promise<T> {
    // Vérifier le rate limiting
    await this.checkRateLimit();

    // Vérifier le cache si une clé est fournie
    if (config.cacheKey) {
      const cached = await cacheService.get<T>(config.cacheKey);
      if (cached) {
        console.log(`Cache hit for ${this.name}: ${config.cacheKey}`);
        return cached;
      }
    }

    const controller = new AbortController();
    const timeoutId = config.timeout ? setTimeout(() => controller.abort(), config.timeout) : null;

    try {
      const startTime = Date.now();
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'User-Agent': 'Scientific-Research-App/1.0 (academic research tool)',
          'Accept': 'application/json',
          ...options.headers,
        },
      });

      if (timeoutId) clearTimeout(timeoutId);

      // Gestion des erreurs HTTP
      if (!response.ok) {
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          throw new RateLimitError(this.name, retryAfter ? parseInt(retryAfter) : undefined);
        }
        
        throw new ApiError(
          `HTTP ${response.status}: ${response.statusText}`,
          this.name,
          response.status
        );
      }

      let data: any;
      
      // Déterminer le type de contenu et parser en conséquence
      const contentType = response.headers.get('content-type') || '';
      
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else if (contentType.includes('application/xml') || contentType.includes('text/xml')) {
        data = await response.text(); // Retourner le XML brut pour parsing ultérieur
      } else {
        // Essayer JSON par défaut, fallback sur text si ça échoue
        try {
          data = await response.json();
        } catch {
          data = await response.text();
        }
      }
      
      // Mettre en cache si une clé et TTL sont fournis
      if (config.cacheKey && config.cacheTtl) {
        await cacheService.set(config.cacheKey, data, config.cacheTtl);
        console.log(`Cached response for ${this.name}: ${config.cacheKey}`);
      }

      // Enregistrer la requête pour le rate limiting
      await this.recordRequest();
      
      console.log(`${this.name} API call completed in ${Date.now() - startTime}ms`);
      return data;

    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      
      if (error instanceof ApiError || error instanceof RateLimitError) {
        throw error;
      }
      
      // Retry logic
      if (config.retries && config.retries > 0) {
        console.log(`Retrying ${this.name} request. Attempts remaining: ${config.retries - 1}`);
        await new Promise(resolve => setTimeout(resolve, config.retryDelay || 1000));
        return this.makeRequest(url, options, { ...config, retries: config.retries - 1 });
      }
      
      throw new ApiError(
        error instanceof Error ? error.message : 'Unknown error',
        this.name,
        undefined,
        error
      );
    }
  }

  // Gestion du rate limiting
  private async checkRateLimit(): Promise<void> {
    const now = Date.now();
    const key = `${this.name}-rate-limit`;
    
    // Utiliser Redis pour le compteur distribué
    const currentCount = await cacheService.incr(key, this.rateLimit.perSeconds);
    
    if (currentCount > this.rateLimit.requests) {
      const ttl = this.rateLimit.perSeconds;
      throw new RateLimitError(this.name, ttl);
    }
  }

  private async recordRequest(): Promise<void> {
    const key = `${this.name}-requests-${new Date().toISOString().slice(0, 16)}`; // Par minute
    await cacheService.incr(key, 3600); // Expirer après 1 heure
  }

  // Méthodes abstraites à implémenter par chaque service
  public abstract search(query: SearchQuery): Promise<ApiResponse>;
  public abstract getById(id: string): Promise<NormalizedArticle | null>;

  // Vérification de santé générique
  public async isHealthy(): Promise<boolean> {
    try {
      // Utiliser une requête GET simple sans attendre de JSON
      const response = await fetch(this.baseUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent': 'Scientific-Research-App/1.0 (health check)',
        },
      });
      
      // Considérer comme sain si le statut est OK (200-299)
      return response.ok;
    } catch (error) {
      console.error(`Health check failed for ${this.name}:`, error);
      return false;
    }
  }

  // Utilitaires pour la normalisation
  protected parseDate(dateStr: string | undefined): Date | undefined {
    if (!dateStr) return undefined;
    
    try {
      // Gestion de différents formats de date
      const date = new Date(dateStr);
      return isNaN(date.getTime()) ? undefined : date;
    } catch {
      return undefined;
    }
  }

  protected extractYear(dateStr: string | undefined): number | undefined {
    if (!dateStr) return undefined;
    
    const match = dateStr.match(/(\d{4})/);
    return match ? parseInt(match[1]) : undefined;
  }

  protected cleanText(text: string | undefined): string | undefined {
    if (!text) return undefined;
    
    return text
      .replace(/<[^>]*>/g, '') // Supprimer les balises HTML
      .replace(/\s+/g, ' ') // Normaliser les espaces
      .trim();
  }

  protected generateCacheKey(prefix: string, query: any): string {
    const queryStr = typeof query === 'string' ? query : JSON.stringify(query);
    return `${this.name}:${prefix}:${Buffer.from(queryStr).toString('base64').slice(0, 32)}`;
  }
}