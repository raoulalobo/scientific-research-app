// Export des types
export * from './types';

// Export des utilitaires de similarité textuelle
export { TextSimilarity } from './text-similarity';

// Export du déduplicateur avancé
export { AdvancedDeduplicator } from './advanced-deduplicator';

// Configuration par défaut
export const DEFAULT_CONFIG = {
  enableExactMatching: true,
  enableFuzzyMatching: true,
  enableSemanticMatching: false,
  fuzzyThreshold: 0.82,
  sourcePriority: ['Crossref', 'PubMed', 'OpenAlex', 'PLOS', 'DOAJ'],
  autoMergeThreshold: 0.95,
  requireManualReview: false,
};

export const DEFAULT_FUZZY_OPTIONS = {
  titleWeight: 0.45,      // Titre très important pour les articles scientifiques
  authorWeight: 0.30,     // Auteurs importants
  journalWeight: 0.12,    // Journal aide à discriminer
  yearWeight: 0.08,       // Année moins critique (erreurs de saisie courantes)
  abstractWeight: 0.05,   // Abstract aide mais souvent incomplet
  minWordLength: 3,
  normalizeText: true,
};