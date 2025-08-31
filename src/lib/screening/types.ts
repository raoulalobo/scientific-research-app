// Types pour le système de screening/criblage des articles scientifiques

import { NormalizedArticle } from '../api-services/types';

export type ScreeningPhase = 'title' | 'abstract' | 'fulltext';
export type ScreeningDecision = 'include' | 'exclude' | 'uncertain' | 'pending';
export type ConflictResolution = 'auto' | 'consensus' | 'third_reviewer';

// Critères d'inclusion/exclusion
export interface ScreeningCriteria {
  id: string;
  name: string;
  description: string;
  type: 'inclusion' | 'exclusion';
  phase: ScreeningPhase;
  isRequired: boolean;
  keywords?: string[];
  yearRange?: {
    min?: number;
    max?: number;
  };
  studyTypes?: string[];
  languages?: string[];
  customRules?: string; // Règles personnalisées en texte libre
}

// Décision de screening par un reviewer
export interface ScreeningDecisionRecord {
  id: string;
  articleId: string;
  reviewerId: string;
  phase: ScreeningPhase;
  decision: ScreeningDecision;
  appliedCriteria: string[]; // IDs des critères appliqués
  notes?: string;
  confidence: 'high' | 'medium' | 'low';
  createdAt: Date;
  timeSpent?: number; // Temps passé en secondes
}

// Résultat du screening d'un article
export interface ArticleScreeningResult {
  articleId: string;
  article: NormalizedArticle;
  currentPhase: ScreeningPhase;
  decisions: ScreeningDecisionRecord[];
  finalDecision?: ScreeningDecision;
  hasConflict: boolean;
  conflictDetails?: {
    reviewers: string[];
    decisions: ScreeningDecision[];
    resolutionMethod: ConflictResolution;
    resolvedBy?: string;
    resolvedAt?: Date;
  };
  completedPhases: ScreeningPhase[];
  metadata: {
    assignedReviewers: string[];
    priority: 'high' | 'medium' | 'low';
    tags: string[];
    lastUpdated: Date;
  };
}

// Configuration du workflow de screening
export interface ScreeningWorkflow {
  id: string;
  projectId: string;
  name: string;
  phases: {
    phase: ScreeningPhase;
    enabled: boolean;
    requiresMultipleReviewers: boolean;
    minReviewers: number;
    criteria: ScreeningCriteria[];
    autoAdvanceOnConsensus: boolean;
  }[];
  conflictResolution: ConflictResolution;
  qualityAssurance: {
    enableRandomChecks: boolean;
    checkPercentage: number;
    enableTrainingArticles: boolean;
    trainingArticleIds: string[];
  };
  settings: {
    allowUncertainDecisions: boolean;
    requireNotes: boolean;
    enableTimeTracking: boolean;
    blindReviewing: boolean; // Les reviewers ne voient pas les décisions des autres
  };
}

// Statistiques de screening
export interface ScreeningStats {
  totalArticles: number;
  byPhase: {
    [phase in ScreeningPhase]: {
      total: number;
      completed: number;
      included: number;
      excluded: number;
      uncertain: number;
      pending: number;
      conflicts: number;
    };
  };
  byReviewer: {
    [reviewerId: string]: {
      assigned: number;
      completed: number;
      averageTime: number;
      agreementRate: number; // Taux d'accord avec les autres reviewers
    };
  };
  overallProgress: number;
  estimatedTimeRemaining?: number;
  qualityMetrics: {
    interRaterAgreement: number; // Cohen's Kappa ou similaire
    consistencyScore: number;
  };
}

// Tâche de screening assignée à un reviewer
export interface ScreeningTask {
  id: string;
  articleId: string;
  reviewerId: string;
  phase: ScreeningPhase;
  assignedAt: Date;
  dueDate?: Date;
  priority: 'high' | 'medium' | 'low';
  status: 'assigned' | 'in_progress' | 'completed' | 'overdue';
  estimatedDuration?: number;
}

// Batch de screening (traitement par lots)
export interface ScreeningBatch {
  id: string;
  projectId: string;
  name: string;
  articles: string[]; // Article IDs
  assignedReviewers: string[];
  phase: ScreeningPhase;
  createdAt: Date;
  completedAt?: Date;
  status: 'active' | 'completed' | 'paused';
  progress: {
    total: number;
    completed: number;
    percentage: number;
  };
}

// Export des résultats de screening
export interface ScreeningExport {
  format: 'csv' | 'excel' | 'json' | 'prisma_flow';
  includeDecisions: boolean;
  includeNotes: boolean;
  includeMetadata: boolean;
  filterByPhase?: ScreeningPhase;
  filterByDecision?: ScreeningDecision;
  filterByReviewer?: string;
}

// Modèle d'apprentissage automatique pour l'assistance au screening
export interface MLScreeningAssistant {
  enabled: boolean;
  modelType: 'keyword_matching' | 'neural_network' | 'ensemble';
  confidence: number;
  suggestions: {
    articleId: string;
    suggestedDecision: ScreeningDecision;
    confidence: number;
    reasoning: string[];
  }[];
  trainingData: {
    includedArticles: string[];
    excludedArticles: string[];
    lastTrainedAt: Date;
  };
}