import { NormalizedArticle } from '../api-services/types';
import { TextSimilarity } from './text-similarity';
import {
  DeduplicationConfig,
  DeduplicationResult,
  DuplicationMatch,
  DuplicationGroup,
  DeduplicationStats,
  DuplicationScore,
  MergeStrategy,
  FuzzyMatchingOptions
} from './types';

export class AdvancedDeduplicator {
  private config: DeduplicationConfig;
  private fuzzyOptions: FuzzyMatchingOptions;

  constructor(
    config: Partial<DeduplicationConfig> = {},
    fuzzyOptions: Partial<FuzzyMatchingOptions> = {}
  ) {
    // Configuration par défaut
    this.config = {
      enableExactMatching: true,
      enableFuzzyMatching: true,
      enableSemanticMatching: false, // Nécessiterait une API d'embedding
      fuzzyThreshold: 0.8,
      semanticThreshold: 0.85,
      sourcePriority: ['Crossref', 'PubMed', 'OpenAlex', 'PLOS', 'DOAJ'],
      autoMergeThreshold: 0.95,
      requireManualReview: false,
      ...config
    };

    this.fuzzyOptions = {
      titleWeight: 0.4,
      authorWeight: 0.3,
      journalWeight: 0.15,
      yearWeight: 0.1,
      abstractWeight: 0.05,
      minWordLength: 3,
      normalizeText: true,
      ...fuzzyOptions
    };
  }

  // Point d'entrée principal pour le dédoublonnage
  public async deduplicate(articles: NormalizedArticle[]): Promise<DeduplicationResult> {
    const startTime = Date.now();
    
    console.log(`Starting advanced deduplication of ${articles.length} articles...`);

    // Étape 1: Dédoublonnage exact (DOI, PMID)
    const exactResult = await this.performExactMatching(articles);
    
    // Étape 2: Dédoublonnage fuzzy sur les articles restants
    const fuzzyResult = await this.performFuzzyMatching(exactResult.remaining);

    // Étape 3: Combinaison des résultats
    const allGroups = [...exactResult.groups, ...fuzzyResult.groups];
    const uniqueArticles = [
      ...exactResult.unique,
      ...fuzzyResult.unique,
      ...fuzzyResult.remaining
    ];

    // Étape 4: Génération des statistiques
    const statistics = this.generateStatistics(
      articles,
      uniqueArticles,
      allGroups,
      Date.now() - startTime
    );

    console.log(`Deduplication completed: ${articles.length} -> ${uniqueArticles.length} articles`);
    console.log(`Found ${allGroups.length} duplicate groups in ${statistics.processingTime}ms`);

    return {
      uniqueArticles,
      duplicateGroups: allGroups,
      statistics
    };
  }

  // Dédoublonnage exact par DOI/PMID
  private async performExactMatching(articles: NormalizedArticle[]): Promise<{
    unique: NormalizedArticle[];
    groups: DuplicationGroup[];
    remaining: NormalizedArticle[];
  }> {
    const groups: DuplicationGroup[] = [];
    const processed = new Set<number>();
    const unique: NormalizedArticle[] = [];

    // Index par DOI et PMID
    const doiMap = new Map<string, number[]>();
    const pmidMap = new Map<string, number[]>();

    articles.forEach((article, index) => {
      if (article.doi) {
        const doi = article.doi.toLowerCase().trim();
        if (!doiMap.has(doi)) doiMap.set(doi, []);
        doiMap.get(doi)!.push(index);
      }
      if (article.pmid) {
        const pmid = String(article.pmid).trim();
        if (!pmidMap.has(pmid)) pmidMap.set(pmid, []);
        pmidMap.get(pmid)!.push(index);
      }
    });

    // Créer des groupes de doublons par DOI
    for (const [doi, indices] of doiMap) {
      if (indices.length > 1) {
        const groupArticles = indices.map(i => articles[i]);
        const mergedArticle = this.mergeArticles(groupArticles, 'doi');
        
        groups.push({
          id: `doi-${doi}`,
          articles: groupArticles,
          mergedArticle,
          confidence: 'high',
          method: 'DOI exact match'
        });

        indices.forEach(i => processed.add(i));
      }
    }

    // Créer des groupes de doublons par PMID (seulement si pas déjà traités)
    for (const [pmid, indices] of pmidMap) {
      if (indices.length > 1) {
        const unprocessedIndices = indices.filter(i => !processed.has(i));
        if (unprocessedIndices.length > 1) {
          const groupArticles = unprocessedIndices.map(i => articles[i]);
          const mergedArticle = this.mergeArticles(groupArticles, 'pmid');
          
          groups.push({
            id: `pmid-${pmid}`,
            articles: groupArticles,
            mergedArticle,
            confidence: 'high',
            method: 'PMID exact match'
          });

          unprocessedIndices.forEach(i => processed.add(i));
        }
      }
    }

    // Articles restants pour le fuzzy matching
    const remaining = articles.filter((_, index) => !processed.has(index));

    return { unique, groups, remaining };
  }

  // Dédoublonnage fuzzy basé sur la similarité textuelle
  private async performFuzzyMatching(articles: NormalizedArticle[]): Promise<{
    unique: NormalizedArticle[];
    groups: DuplicationGroup[];
    remaining: NormalizedArticle[];
  }> {
    if (!this.config.enableFuzzyMatching) {
      return { unique: [], groups: [], remaining: articles };
    }

    const groups: DuplicationGroup[] = [];
    const processed = new Set<number>();

    // Comparaison pairwise de tous les articles
    for (let i = 0; i < articles.length; i++) {
      if (processed.has(i)) continue;

      const currentGroup = [articles[i]];
      const groupIndices = [i];

      for (let j = i + 1; j < articles.length; j++) {
        if (processed.has(j)) continue;

        const similarity = this.calculateArticleSimilarity(articles[i], articles[j]);
        
        if (similarity.score >= this.config.fuzzyThreshold) {
          currentGroup.push(articles[j]);
          groupIndices.push(j);
        }
      }

      if (currentGroup.length > 1) {
        const mergedArticle = this.mergeArticles(currentGroup, 'fuzzy');
        
        groups.push({
          id: `fuzzy-${i}`,
          articles: currentGroup,
          mergedArticle,
          confidence: this.determineFuzzyConfidence(currentGroup),
          method: 'Fuzzy text matching'
        });

        groupIndices.forEach(idx => processed.add(idx));
      }
    }

    // Articles uniques restants
    const remaining = articles.filter((_, index) => !processed.has(index));

    return { unique: [], groups, remaining };
  }

  // Calcul de similarité entre deux articles
  private calculateArticleSimilarity(article1: NormalizedArticle, article2: NormalizedArticle): DuplicationScore {
    const reasons: string[] = [];
    let totalScore = 0;
    let weightSum = 0;

    // Similarité des titres
    if (article1.title && article2.title) {
      const titleSim = TextSimilarity.titleSimilarity(article1.title, article2.title);
      totalScore += titleSim.score * this.fuzzyOptions.titleWeight;
      weightSum += this.fuzzyOptions.titleWeight;
      
      if (titleSim.score > 0.8) {
        reasons.push(`Titres similaires (${(titleSim.score * 100).toFixed(1)}%)`);
      }
    }

    // Similarité des auteurs
    if (article1.authors.length && article2.authors.length) {
      const authorNames1 = article1.authors.map(a => a.name);
      const authorNames2 = article2.authors.map(a => a.name);
      const authorSim = TextSimilarity.compareAuthorLists(authorNames1, authorNames2);
      
      totalScore += authorSim * this.fuzzyOptions.authorWeight;
      weightSum += this.fuzzyOptions.authorWeight;
      
      if (authorSim > 0.6) {
        reasons.push(`Auteurs similaires (${(authorSim * 100).toFixed(1)}%)`);
      }
    }

    // Similarité des journaux
    if (article1.journal && article2.journal) {
      const journalSim = TextSimilarity.journalSimilarity(article1.journal, article2.journal);
      totalScore += journalSim * this.fuzzyOptions.journalWeight;
      weightSum += this.fuzzyOptions.journalWeight;
      
      if (journalSim > 0.8) {
        reasons.push(`Journaux similaires (${(journalSim * 100).toFixed(1)}%)`);
      }
    }

    // Similarité des années
    if (article1.year && article2.year) {
      const yearSim = TextSimilarity.yearSimilarity(article1.year, article2.year);
      totalScore += yearSim * this.fuzzyOptions.yearWeight;
      weightSum += this.fuzzyOptions.yearWeight;
      
      if (yearSim > 0.8) {
        reasons.push(`Années similaires (${article1.year} vs ${article2.year})`);
      }
    }

    // Similarité des abstracts (si disponibles)
    if (article1.abstract && article2.abstract) {
      const abstractSim = TextSimilarity.jaccardSimilarity(article1.abstract, article2.abstract, 4);
      totalScore += abstractSim * this.fuzzyOptions.abstractWeight;
      weightSum += this.fuzzyOptions.abstractWeight;
      
      if (abstractSim > 0.6) {
        reasons.push(`Résumés similaires (${(abstractSim * 100).toFixed(1)}%)`);
      }
    }

    const finalScore = weightSum > 0 ? totalScore / weightSum : 0;

    // Déterminer la confiance
    let confidence: 'high' | 'medium' | 'low';
    if (finalScore > 0.9) {
      confidence = 'high';
    } else if (finalScore > 0.75) {
      confidence = 'medium';
    } else {
      confidence = 'low';
    }

    return {
      score: finalScore,
      confidence,
      reasons,
      method: 'fuzzy'
    };
  }

  // Fusion d'articles en doublon
  private mergeArticles(articles: NormalizedArticle[], method: string): NormalizedArticle {
    if (articles.length === 1) return articles[0];

    // Sélectionner l'article de référence selon la priorité des sources
    const referenceArticle = this.selectReferenceArticle(articles);
    
    // Créer l'article fusionné en commençant par la référence
    const merged: NormalizedArticle = { ...referenceArticle };

    // Strategy de merge pour chaque champ
    const mergeStrategy: MergeStrategy = {
      preferredSource: referenceArticle.sourceApi,
      fieldPreferences: {
        title: 'most_complete',
        authors: 'most_complete',
        abstract: 'longest',
        journal: 'most_complete',
        year: 'most_recent',
        doi: 'valid_format'
      }
    };

    // Appliquer la stratégie de merge
    merged.title = this.mergeField(articles, 'title', mergeStrategy.fieldPreferences.title);
    merged.authors = this.mergeAuthors(articles);
    merged.abstract = this.mergeField(articles, 'abstract', mergeStrategy.fieldPreferences.abstract);
    merged.journal = this.mergeField(articles, 'journal', mergeStrategy.fieldPreferences.journal);
    merged.year = this.mergeYear(articles);
    merged.doi = this.mergeDoi(articles);
    merged.pmid = this.mergeField(articles, 'pmid', 'source_priority');

    // Fusionner les données brutes
    merged.rawData = {
      mergeMethod: method,
      originalSources: articles.map(a => ({
        sourceApi: a.sourceApi,
        rawData: a.rawData
      })),
      mergedAt: new Date().toISOString()
    };

    return merged;
  }

  // Sélectionner l'article de référence selon la priorité des sources
  private selectReferenceArticle(articles: NormalizedArticle[]): NormalizedArticle {
    for (const source of this.config.sourcePriority) {
      const article = articles.find(a => a.sourceApi === source);
      if (article) return article;
    }
    
    // Fallback: prendre le premier article
    return articles[0];
  }

  // Fusionner un champ selon une stratégie
  private mergeField(articles: NormalizedArticle[], field: keyof NormalizedArticle, strategy: string): any {
    const values = articles.map(a => a[field]).filter(v => v != null && v !== '');
    
    if (values.length === 0) return undefined;
    if (values.length === 1) return values[0];

    switch (strategy) {
      case 'longest':
        return values.reduce((a, b) => String(a).length > String(b).length ? a : b);
      
      case 'most_complete':
        return values.find(v => v && String(v).trim().length > 0) || values[0];
      
      case 'source_priority':
        for (const source of this.config.sourcePriority) {
          const article = articles.find(a => a.sourceApi === source);
          if (article && article[field]) return article[field];
        }
        return values[0];
      
      default:
        return values[0];
    }
  }

  // Fusionner les auteurs (combiner les listes en évitant les doublons)
  private mergeAuthors(articles: NormalizedArticle[]): any[] {
    const allAuthors = articles.flatMap(a => a.authors || []);
    const uniqueAuthors = new Map<string, any>();

    allAuthors.forEach(author => {
      const key = TextSimilarity.normalizeText(author.name);
      if (!uniqueAuthors.has(key) || 
          (author.orcid && !uniqueAuthors.get(key)?.orcid)) {
        uniqueAuthors.set(key, author);
      }
    });

    return Array.from(uniqueAuthors.values());
  }

  // Fusionner les années (prendre la plus récente valide)
  private mergeYear(articles: NormalizedArticle[]): number | undefined {
    const years = articles
      .map(a => a.year)
      .filter(y => y && y > 1900 && y <= new Date().getFullYear());
    
    return years.length > 0 ? Math.max(...years) : undefined;
  }

  // Fusionner les DOI (valider le format)
  private mergeDoi(articles: NormalizedArticle[]): string | undefined {
    const dois = articles
      .map(a => a.doi)
      .filter(doi => doi && this.isValidDoi(doi));
    
    return dois[0]; // Prendre le premier DOI valide
  }

  // Valider le format DOI
  private isValidDoi(doi: string): boolean {
    const doiRegex = /^10\.\d+\/.+/;
    return doiRegex.test(doi);
  }

  // Déterminer la confiance pour le fuzzy matching
  private determineFuzzyConfidence(articles: NormalizedArticle[]): 'high' | 'medium' | 'low' {
    // Analyser les métadonnées disponibles
    const hasCompleteMetadata = articles.every(a => 
      a.title && a.authors.length > 0 && (a.doi || a.pmid)
    );
    
    const sameSource = articles.every(a => a.sourceApi === articles[0].sourceApi);
    
    if (hasCompleteMetadata && !sameSource) return 'high';
    if (hasCompleteMetadata || !sameSource) return 'medium';
    return 'low';
  }

  // Générer les statistiques de dédoublonnage
  private generateStatistics(
    originalArticles: NormalizedArticle[],
    uniqueArticles: NormalizedArticle[],
    groups: DuplicationGroup[],
    processingTime: number
  ): DeduplicationStats {
    const duplicatesFound = originalArticles.length - uniqueArticles.length;

    const byMethod = {
      exact: 0,
      doi: 0,
      pmid: 0,
      fuzzyTitle: 0,
      semantic: 0
    };

    const byConfidence = {
      high: 0,
      medium: 0,
      low: 0
    };

    groups.forEach(group => {
      if (group.method.includes('DOI')) byMethod.doi += group.articles.length - 1;
      else if (group.method.includes('PMID')) byMethod.pmid += group.articles.length - 1;
      else if (group.method.includes('Fuzzy')) byMethod.fuzzyTitle += group.articles.length - 1;

      byConfidence[group.confidence] += group.articles.length - 1;
    });

    return {
      totalArticles: originalArticles.length,
      uniqueArticles: uniqueArticles.length,
      duplicatesFound,
      duplicateGroups: groups.length,
      byMethod,
      byConfidence,
      processingTime
    };
  }
}