import { NormalizedArticle } from '../api-services/types';

// Types pour le système de dédoublonnage avancé

export interface DuplicationScore {
  score: number; // 0-1, 1 = doublon certain
  confidence: 'high' | 'medium' | 'low';
  reasons: string[];
  method: 'exact' | 'fuzzy' | 'semantic' | 'hybrid';
}

export interface DuplicationMatch {
  article1: NormalizedArticle;
  article2: NormalizedArticle;
  score: DuplicationScore;
  recommendation: 'merge' | 'keep_both' | 'manual_review';
  mergeStrategy?: MergeStrategy;
}

export interface MergeStrategy {
  preferredSource: string; // Service d'API préféré pour les métadonnées
  fieldPreferences: {
    title: 'longest' | 'shortest' | 'most_complete' | 'source_priority';
    authors: 'most_complete' | 'merge_all' | 'source_priority';
    abstract: 'longest' | 'most_complete' | 'source_priority';
    journal: 'most_complete' | 'source_priority';
    year: 'most_recent' | 'source_priority';
    doi: 'valid_format' | 'source_priority';
  };
}

export interface DeduplicationResult {
  uniqueArticles: NormalizedArticle[];
  duplicateGroups: DuplicationGroup[];
  statistics: DeduplicationStats;
}

export interface DuplicationGroup {
  id: string;
  articles: NormalizedArticle[];
  mergedArticle: NormalizedArticle;
  confidence: 'high' | 'medium' | 'low';
  method: string;
}

export interface DeduplicationStats {
  totalArticles: number;
  uniqueArticles: number;
  duplicatesFound: number;
  duplicateGroups: number;
  byMethod: {
    exact: number;
    doi: number;
    pmid: number;
    fuzzyTitle: number;
    semantic: number;
  };
  byConfidence: {
    high: number;
    medium: number;
    low: number;
  };
  processingTime: number;
}

// Configuration pour l'algorithme de dédoublonnage
export interface DeduplicationConfig {
  enableExactMatching: boolean;
  enableFuzzyMatching: boolean;
  enableSemanticMatching: boolean;
  fuzzyThreshold: number; // 0-1, seuil pour considérer comme doublon
  semanticThreshold: number; // 0-1, seuil pour la similarité sémantique
  sourcePriority: string[]; // Ordre de priorité des sources d'API
  autoMergeThreshold: number; // Seuil au-delà duquel on merge automatiquement
  requireManualReview: boolean; // Si true, les doublons incertains sont marqués pour révision
}

export interface FuzzyMatchingOptions {
  titleWeight: number;
  authorWeight: number;
  journalWeight: number;
  yearWeight: number;
  abstractWeight: number;
  minWordLength: number; // Longueur minimale des mots pour la comparaison
  normalizeText: boolean; // Normaliser la casse, ponctuation, etc.
}