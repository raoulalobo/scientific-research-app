import { BaseApiService } from './base-service';
import { SearchQuery, ApiResponse, NormalizedArticle, Author, ApiError } from './types';
import { parseString } from 'xml2js';
import { promisify } from 'util';

const parseXML = promisify(parseString);

// Interface pour les données brutes de PubMed
interface PubMedArticle {
  MedlineCitation: [{
    PMID: [string];
    Article: [{
      ArticleTitle: [string];
      Abstract?: [{
        AbstractText: [string] | [{ _: string; $: any }];
      }];
      AuthorList?: [{
        Author: Array<{
          LastName?: [string];
          ForeName?: [string];
          Initials?: [string];
          CollectiveName?: [string];
          Identifier?: Array<{
            _: string;
            $: { Source: string };
          }>;
          AffiliationInfo?: Array<{
            Affiliation: [string];
          }>;
        }>;
      }];
      Journal: [{
        Title: [string];
        ISOAbbreviation: [string];
        ISSN?: [{ _: string; $: { IssnType: string } }];
        JournalIssue: [{
          Volume?: [string];
          Issue?: [string];
          PubDate: [{
            Year?: [string];
            Month?: [string];
            Day?: [string];
            MedlineDate?: [string];
          }];
        }];
      }];
      Pagination?: [{
        MedlinePgn?: [string];
        StartPage?: [string];
        EndPage?: [string];
      }];
      ELocationID?: Array<{
        _: string;
        $: { EIdType: string; ValidYN: string };
      }>;
      ArticleIdList?: [{
        ArticleId: Array<{
          _: string;
          $: { IdType: string };
        }>;
      }];
    }];
    DateCompleted?: [{
      Year: [string];
      Month: [string];
      Day: [string];
    }];
    DateRevised?: [{
      Year: [string];
      Month: [string];
      Day: [string];
    }];
  }];
  PubmedData?: [{
    ArticleIdList?: [{
      ArticleId: Array<{
        _: string;
        $: { IdType: string };
      }>;
    }];
    PublicationStatus?: [string];
  }];
}

interface ESearchResult {
  eSearchResult: {
    Count: [string];
    RetMax: [string];
    RetStart: [string];
    IdList: [{
      Id: string[];
    }];
    TranslationSet?: any;
    QueryTranslation?: [string];
  };
}

interface EFetchResult {
  PubmedArticleSet: {
    PubmedArticle: PubMedArticle[];
  };
}

export class PubMedService extends BaseApiService {
  public name = 'PubMed';
  public baseUrl = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
  public rateLimit = { requests: 10, perSeconds: 1 }; // NCBI recommande max 3/sec sans API key, 10/sec avec

  private apiKey: string;

  constructor() {
    super();
    this.apiKey = process.env.PUBMED_KEY || '';
  }

  public async search(query: SearchQuery): Promise<ApiResponse> {
    const startTime = Date.now();
    
    try {
      // Étape 1: ESearch pour obtenir les IDs
      const searchIds = await this.searchIds(query);
      
      if (searchIds.length === 0) {
        return {
          articles: [],
          totalResults: 0,
          hasMore: false,
          source: this.name,
          query: query.query,
          executionTime: Date.now() - startTime,
        };
      }

      // Étape 2: EFetch pour obtenir les détails des articles
      const articles = await this.fetchArticleDetails(searchIds);

      return {
        articles,
        totalResults: searchIds.length, // Note: ESearch retourne le nombre total dans Count
        nextOffset: (query.offset || 0) + articles.length < searchIds.length 
          ? (query.offset || 0) + articles.length 
          : undefined,
        hasMore: (query.offset || 0) + articles.length < searchIds.length,
        source: this.name,
        query: query.query,
        executionTime: Date.now() - startTime,
      };

    } catch (error) {
      console.error(`PubMed search error:`, error);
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
      const pmid = id.replace('PMID:', '').replace('pmid:', '');
      const articles = await this.fetchArticleDetails([pmid]);
      return articles[0] || null;
      
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  // Recherche des IDs avec ESearch
  private async searchIds(query: SearchQuery): Promise<string[]> {
    const params = new URLSearchParams({
      db: 'pubmed',
      term: this.buildSearchTerm(query),
      retmax: (query.limit || 50).toString(),
      retstart: (query.offset || 0).toString(),
      retmode: 'xml',
      sort: 'relevance',
    });

    if (this.apiKey) {
      params.set('api_key', this.apiKey);
    }

    const url = `${this.baseUrl}/esearch.fcgi?${params}`;
    const cacheKey = this.generateCacheKey('search-ids', { 
      term: query.query, 
      limit: query.limit, 
      offset: query.offset 
    });

    const xmlResponse = await this.makeRequest<string>(
      url,
      {},
      {
        cacheKey,
        cacheTtl: 1800, // 30 minutes
        timeout: 20000,
        retries: 2,
        retryDelay: 2000,
      }
    );

    // S'assurer que la réponse est bien une chaîne XML
    const xmlString = typeof xmlResponse === 'string' ? xmlResponse : JSON.stringify(xmlResponse);
    const parsed = await parseXML(xmlString) as ESearchResult;
    const ids = parsed.eSearchResult.IdList?.[0]?.Id || [];
    
    return ids;
  }

  // Récupération des détails avec EFetch
  private async fetchArticleDetails(pmids: string[]): Promise<NormalizedArticle[]> {
    if (pmids.length === 0) return [];

    // PubMed permet jusqu'à 200 IDs par requête
    const chunks = this.chunkArray(pmids, 200);
    const allArticles: NormalizedArticle[] = [];

    for (const chunk of chunks) {
      const params = new URLSearchParams({
        db: 'pubmed',
        id: chunk.join(','),
        retmode: 'xml',
        rettype: 'abstract',
      });

      if (this.apiKey) {
        params.set('api_key', this.apiKey);
      }

      const url = `${this.baseUrl}/efetch.fcgi?${params}`;
      const cacheKey = this.generateCacheKey('fetch-articles', chunk.join(','));

      const xmlResponse = await this.makeRequest<string>(
        url,
        {},
        {
          cacheKey,
          cacheTtl: 7200, // 2 heures (données stables)
          timeout: 30000,
          retries: 2,
        }
      );

      // S'assurer que la réponse est bien une chaîne XML
      const xmlString = typeof xmlResponse === 'string' ? xmlResponse : JSON.stringify(xmlResponse);
      const parsed = await parseXML(xmlString) as EFetchResult;
      const articles = parsed.PubmedArticleSet?.PubmedArticle || [];
      
      const normalizedArticles = articles.map(article => this.normalizeArticle(article));
      allArticles.push(...normalizedArticles);

      // Petit délai entre les chunks pour respecter le rate limiting
      if (chunks.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    return allArticles;
  }

  private normalizeArticle(article: PubMedArticle): NormalizedArticle {
    const medlineCitation = article.MedlineCitation[0];
    const articleData = medlineCitation.Article[0];
    const journal = articleData.Journal[0];
    const journalIssue = journal.JournalIssue[0];
    
    // Extraire le PMID
    const pmid = medlineCitation.PMID[0];

    // Construire le titre
    const title = this.cleanText(articleData.ArticleTitle[0]) || 'Titre non disponible';

    // Extraire l'abstract
    const abstract = this.extractAbstract(articleData.Abstract);

    // Extraire les auteurs
    const authors = this.extractAuthors(articleData.AuthorList);

    // Extraire les dates
    const pubDate = journalIssue.PubDate[0];
    const year = pubDate.Year?.[0] ? parseInt(pubDate.Year[0]) : 
                 pubDate.MedlineDate?.[0] ? this.extractYear(pubDate.MedlineDate[0]) : undefined;
    const month = pubDate.Month?.[0] ? this.parseMonth(pubDate.Month[0]) : undefined;

    // Journal et volume info
    const journalTitle = journal.Title[0] || journal.ISOAbbreviation[0];
    const volume = journalIssue.Volume?.[0];
    const issue = journalIssue.Issue?.[0];
    const pages = articleData.Pagination?.[0]?.MedlinePgn?.[0];

    // Extraire le DOI et autres identifiants
    const doi = this.extractIdentifier(article, 'doi');
    const pmc = this.extractIdentifier(article, 'pmc');

    // URLs d'accès
    const fullTextUrl = doi ? `https://doi.org/${doi}` : undefined;
    const pdfUrl = pmc ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmc}/pdf/` : undefined;

    return {
      title,
      authors,
      abstract,
      doi,
      pmid,
      year,
      month,
      publishedDate: year ? new Date(year, (month || 1) - 1, 1) : undefined,
      journal: journalTitle,
      volume,
      issue,
      pages,
      pdfUrl,
      fullTextUrl,
      sourceApi: this.name,
      rawData: article,
    };
  }

  private extractAbstract(abstractData?: any): string | undefined {
    if (!abstractData || !abstractData[0]) return undefined;
    
    const abstractText = abstractData[0].AbstractText;
    if (!abstractText) return undefined;

    // PubMed peut avoir des abstracts structurés
    if (Array.isArray(abstractText)) {
      if (typeof abstractText[0] === 'string') {
        return this.cleanText(abstractText[0]);
      }
      
      // Abstract structuré avec des sections
      const sections = abstractText.map((section: any) => {
        if (typeof section === 'string') return section;
        if (section._ && section.$?.Label) {
          return `${section.$.Label}: ${section._}`;
        }
        return section._ || section;
      });
      
      return this.cleanText(sections.join(' '));
    }

    return this.cleanText(abstractText.toString());
  }

  private extractAuthors(authorList?: any): Author[] {
    if (!authorList || !authorList[0]?.Author) return [];
    
    return authorList[0].Author.map((author: any) => {
      // Nom collectif ou individuel
      const name = author.CollectiveName?.[0] || 
                   (author.LastName?.[0] && author.ForeName?.[0] 
                     ? `${author.ForeName[0]} ${author.LastName[0]}` 
                     : author.LastName?.[0] || 'Auteur inconnu');

      // ORCID si disponible
      const orcid = author.Identifier?.find((id: any) => 
        id.$ && id.$.Source === 'ORCID'
      )?._?.replace('https://orcid.org/', '');

      // Affiliation
      const affiliation = author.AffiliationInfo?.[0]?.Affiliation?.[0];

      return {
        name,
        orcid,
        affiliation,
      };
    });
  }

  private extractIdentifier(article: PubMedArticle, type: 'doi' | 'pmc' | 'pmid'): string | undefined {
    const idSources = [
      article.MedlineCitation[0].Article[0].ArticleIdList?.[0]?.ArticleId,
      article.PubmedData?.[0]?.ArticleIdList?.[0]?.ArticleId,
      article.MedlineCitation[0].Article[0].ELocationID,
    ].filter(Boolean);

    for (const source of idSources) {
      if (source) {
        const id = source.find((item: any) => 
          item.$ && (item.$.IdType === type || item.$.EIdType === type)
        );
        if (id) {
          return type === 'doi' ? id._.replace('https://doi.org/', '') : id._;
        }
      }
    }

    return undefined;
  }

  private buildSearchTerm(query: SearchQuery): string {
    let searchTerm = query.query;

    // Ajouter des filtres spécifiques à PubMed
    const filters: string[] = [];

    if (query.filters?.year?.min || query.filters?.year?.max) {
      const minYear = query.filters.year.min || 1900;
      const maxYear = query.filters.year.max || new Date().getFullYear();
      filters.push(`("${minYear}"[Date - Publication] : "${maxYear}"[Date - Publication])`);
    }

    if (query.filters?.journal) {
      filters.push(`"${query.filters.journal}"[Journal]`);
    }

    if (query.filters?.author) {
      filters.push(`"${query.filters.author}"[Author]`);
    }

    if (query.filters?.pmid) {
      filters.push(`${query.filters.pmid}[PMID]`);
    }

    if (filters.length > 0) {
      searchTerm = searchTerm ? `(${searchTerm}) AND ${filters.join(' AND ')}` : filters.join(' AND ');
    }

    return searchTerm;
  }

  private parseMonth(monthStr: string): number | undefined {
    const months: { [key: string]: number } = {
      'Jan': 1, 'Feb': 2, 'Mar': 3, 'Apr': 4, 'May': 5, 'Jun': 6,
      'Jul': 7, 'Aug': 8, 'Sep': 9, 'Oct': 10, 'Nov': 11, 'Dec': 12,
      'January': 1, 'February': 2, 'March': 3, 'April': 4, 'May': 5, 'June': 6,
      'July': 7, 'August': 8, 'September': 9, 'October': 10, 'November': 11, 'December': 12,
    };

    return months[monthStr] || parseInt(monthStr) || undefined;
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  // Recherche spécialisée pour les termes MeSH
  public async searchWithMeSH(meshTerms: string[], additionalQuery?: string): Promise<ApiResponse> {
    const meshQuery = meshTerms.map(term => `"${term}"[MeSH Terms]`).join(' OR ');
    const fullQuery = additionalQuery ? `(${meshQuery}) AND (${additionalQuery})` : meshQuery;

    return this.search({
      query: fullQuery,
      limit: 50,
    });
  }

  // Recherche par PMID spécifique
  public async searchByPmid(pmid: string): Promise<NormalizedArticle | null> {
    return this.getById(pmid);
  }

  // Obtenir les articles similaires (fonction Related Articles de PubMed)
  public async getRelatedArticles(pmid: string, limit = 20): Promise<ApiResponse> {
    const params = new URLSearchParams({
      db: 'pubmed',
      dbfrom: 'pubmed',
      cmd: 'neighbor',
      id: pmid,
      retmax: limit.toString(),
      retmode: 'xml',
    });

    if (this.apiKey) {
      params.set('api_key', this.apiKey);
    }

    const url = `${this.baseUrl}/elink.fcgi?${params}`;
    
    try {
      const xmlResponse = await this.makeRequest<string>(url, {}, { timeout: 15000 });
      
      // S'assurer que la réponse est bien une chaîne XML
      const xmlString = typeof xmlResponse === 'string' ? xmlResponse : JSON.stringify(xmlResponse);
      const parsed = await parseXML(xmlString) as any;
      
      // Extraire les IDs des articles similaires
      const linkSet = parsed.eLinkResult?.LinkSet?.[0];
      const relatedIds = linkSet?.LinkSetDb?.[0]?.Link?.map((link: any) => link.Id[0]) || [];
      
      if (relatedIds.length === 0) {
        return {
          articles: [],
          totalResults: 0,
          hasMore: false,
          source: this.name,
          query: `Related to PMID: ${pmid}`,
          executionTime: 0,
        };
      }

      // Récupérer les détails des articles similaires
      const articles = await this.fetchArticleDetails(relatedIds);
      
      return {
        articles,
        totalResults: articles.length,
        hasMore: false,
        source: this.name,
        query: `Related to PMID: ${pmid}`,
        executionTime: 0,
      };

    } catch (error) {
      console.error(`PubMed related articles error for ${pmid}:`, error);
      throw error;
    }
  }
}