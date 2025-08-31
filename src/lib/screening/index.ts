// Export des modules de screening

export * from './types';
export { ScreeningEngine } from './screening-engine';
export { CriteriaBuilder } from './criteria-builder';

// Configuration par défaut pour les workflows de screening
export const DEFAULT_SCREENING_CONFIG = {
  phases: [
    {
      phase: 'title' as const,
      enabled: true,
      requiresMultipleReviewers: true,
      minReviewers: 2,
      criteria: [],
      autoAdvanceOnConsensus: true
    },
    {
      phase: 'abstract' as const,
      enabled: true,
      requiresMultipleReviewers: true,
      minReviewers: 2,
      criteria: [],
      autoAdvanceOnConsensus: true
    },
    {
      phase: 'fulltext' as const,
      enabled: true,
      requiresMultipleReviewers: true,
      minReviewers: 2,
      criteria: [],
      autoAdvanceOnConsensus: false // Nécessite validation manuelle pour le texte intégral
    }
  ],
  conflictResolution: 'third_reviewer' as const,
  qualityAssurance: {
    enableRandomChecks: true,
    checkPercentage: 10,
    enableTrainingArticles: true,
    trainingArticleIds: []
  },
  settings: {
    allowUncertainDecisions: true,
    requireNotes: false,
    enableTimeTracking: true,
    blindReviewing: false
  }
};

// Templates de workflows prédéfinis
export const WORKFLOW_TEMPLATES = {
  // Revue systématique standard (médicale)
  systematic_medical: {
    name: 'Revue Systématique - Médecine',
    description: 'Workflow standard pour revues systématiques médicales',
    phases: [
      {
        phase: 'title' as const,
        enabled: true,
        requiresMultipleReviewers: true,
        minReviewers: 2,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'abstract' as const,
        enabled: true,
        requiresMultipleReviewers: true,
        minReviewers: 2,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'fulltext' as const,
        enabled: true,
        requiresMultipleReviewers: true,
        minReviewers: 2,
        criteria: [],
        autoAdvanceOnConsensus: false
      }
    ],
    conflictResolution: 'third_reviewer' as const,
    settings: {
      allowUncertainDecisions: true,
      requireNotes: true,
      enableTimeTracking: true,
      blindReviewing: true
    }
  },

  // Revue rapide (titre + résumé uniquement)
  rapid_review: {
    name: 'Revue Rapide',
    description: 'Workflow accéléré pour revues rapides',
    phases: [
      {
        phase: 'title' as const,
        enabled: true,
        requiresMultipleReviewers: true,
        minReviewers: 2,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'abstract' as const,
        enabled: true,
        requiresMultipleReviewers: false,
        minReviewers: 1,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'fulltext' as const,
        enabled: false,
        requiresMultipleReviewers: false,
        minReviewers: 0,
        criteria: [],
        autoAdvanceOnConsensus: false
      }
    ],
    conflictResolution: 'consensus' as const,
    settings: {
      allowUncertainDecisions: false,
      requireNotes: false,
      enableTimeTracking: true,
      blindReviewing: false
    }
  },

  // Scoping review
  scoping_review: {
    name: 'Scoping Review',
    description: 'Workflow pour scoping reviews avec critères plus flexibles',
    phases: [
      {
        phase: 'title' as const,
        enabled: true,
        requiresMultipleReviewers: false,
        minReviewers: 1,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'abstract' as const,
        enabled: true,
        requiresMultipleReviewers: true,
        minReviewers: 2,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'fulltext' as const,
        enabled: true,
        requiresMultipleReviewers: false,
        minReviewers: 1,
        criteria: [],
        autoAdvanceOnConsensus: true
      }
    ],
    conflictResolution: 'consensus' as const,
    settings: {
      allowUncertainDecisions: true,
      requireNotes: false,
      enableTimeTracking: false,
      blindReviewing: false
    }
  }
};

// Utilitaires pour la création de workflows
export const WorkflowUtils = {
  // Créer un workflow personnalisé
  createCustomWorkflow(
    name: string,
    enabledPhases: Array<'title' | 'abstract' | 'fulltext'>,
    multipleReviewers: boolean = true,
    blindReviewing: boolean = false
  ) {
    const phases = [
      {
        phase: 'title' as const,
        enabled: enabledPhases.includes('title'),
        requiresMultipleReviewers: multipleReviewers,
        minReviewers: multipleReviewers ? 2 : 1,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'abstract' as const,
        enabled: enabledPhases.includes('abstract'),
        requiresMultipleReviewers: multipleReviewers,
        minReviewers: multipleReviewers ? 2 : 1,
        criteria: [],
        autoAdvanceOnConsensus: true
      },
      {
        phase: 'fulltext' as const,
        enabled: enabledPhases.includes('fulltext'),
        requiresMultipleReviewers: multipleReviewers,
        minReviewers: multipleReviewers ? 2 : 1,
        criteria: [],
        autoAdvanceOnConsensus: false
      }
    ];

    return {
      name,
      description: `Workflow personnalisé: ${name}`,
      phases,
      conflictResolution: multipleReviewers ? 'third_reviewer' as const : 'auto' as const,
      settings: {
        allowUncertainDecisions: true,
        requireNotes: false,
        enableTimeTracking: true,
        blindReviewing
      }
    };
  },

  // Valider un workflow
  validateWorkflow(workflow: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!workflow.name || !workflow.name.trim()) {
      errors.push('Le nom du workflow est requis');
    }

    if (!workflow.phases || !Array.isArray(workflow.phases)) {
      errors.push('Les phases du workflow sont requises');
    } else {
      const enabledPhases = workflow.phases.filter((p: any) => p.enabled);
      if (enabledPhases.length === 0) {
        errors.push('Au moins une phase doit être activée');
      }

      for (const phase of workflow.phases) {
        if (phase.enabled && (!phase.minReviewers || phase.minReviewers < 1)) {
          errors.push(`Nombre minimum de reviewers invalide pour la phase ${phase.phase}`);
        }
      }
    }

    if (!['auto', 'consensus', 'third_reviewer'].includes(workflow.conflictResolution)) {
      errors.push('Méthode de résolution de conflit invalide');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  },

  // Estimer le temps nécessaire pour un workflow
  estimateWorkflowDuration(
    articleCount: number,
    workflow: any,
    reviewerCount: number = 2
  ): {
    totalHours: number;
    byPhase: Record<string, number>;
    perReviewer: number;
  } {
    const baseDurations = {
      title: 2, // minutes par article
      abstract: 5,
      fulltext: 20
    };

    const byPhase: Record<string, number> = {};
    let totalMinutes = 0;

    for (const phase of workflow.phases) {
      if (!phase.enabled) continue;

      const phaseMinutes = articleCount * baseDurations[phase.phase as keyof typeof baseDurations];
      byPhase[phase.phase] = phaseMinutes / 60; // Convertir en heures
      totalMinutes += phaseMinutes;
    }

    const totalHours = totalMinutes / 60;
    const perReviewer = totalHours / Math.max(reviewerCount, 1);

    return {
      totalHours,
      byPhase,
      perReviewer
    };
  }
};