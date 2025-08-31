// Types communs pour tous les services d'APIs scientifiques

export interface Author {
  name: string;
  affiliation?: string;
  orcid?: string;
  email?: string;
}

export interface Journal {
  name: string;
  issn?: string;
  eissn?: string;
  publisher?: string;
}

// Interface commune pour tous les articles normalisés
export interface NormalizedArticle {
  title: string;
  authors: Author[];
  abstract?: string;
  doi?: string;
  pmid?: string;
  year?: number;
  month?: number;
  publishedDate?: Date;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  pdfUrl?: string;
  fullTextUrl?: string;
  sourceApi: string;
  rawData: any; // Données brutes de l'API source
}

// Configuration pour les requêtes d'APIs
export interface SearchQuery {
  query: string;
  limit?: number;
  offset?: number;
  filters?: {
    year?: { min?: number; max?: number };
    journal?: string;
    author?: string;
    doi?: string;
    pmid?: string;
  };
}

// Réponse standardisée des services d'APIs
export interface ApiResponse {
  articles: NormalizedArticle[];
  totalResults: number;
  nextOffset?: number;
  hasMore: boolean;
  source: string;
  query: string;
  executionTime: number; // en ms
}

// Interface de base pour tous les services d'APIs
export interface ApiService {
  name: string;
  baseUrl: string;
  rateLimit: { requests: number; perSeconds: number };
  search(query: SearchQuery): Promise<ApiResponse>;
  getById(id: string): Promise<NormalizedArticle | null>;
  isHealthy(): Promise<boolean>;
}

// Types d'erreurs spécifiques aux APIs
export class ApiError extends Error {
  constructor(
    message: string,
    public service: string,
    public statusCode?: number,
    public originalError?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class RateLimitError extends ApiError {
  constructor(service: string, retryAfter?: number) {
    super(`Rate limit exceeded for ${service}`, service, 429);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
  
  public retryAfter?: number;
}

// Utilitaires pour la gestion des requêtes
export interface RequestConfig {
  timeout?: number; // en ms
  retries?: number;
  retryDelay?: number; // en ms
  cacheKey?: string;
  cacheTtl?: number; // en secondes
}