// Constructeur de critères de screening avec templates prédéfinis

import { ScreeningCriteria, ScreeningPhase } from './types';

export class CriteriaBuilder {
  private criteria: ScreeningCriteria[] = [];

  // Templates de critères prédéfinis selon le domaine de recherche
  public static getTemplates(): Record<string, ScreeningCriteria[]> {
    return {
      // Médecine/Santé publique
      medical: [
        {
          id: 'medical_human_studies',
          name: 'Études sur humains uniquement',
          description: 'Exclure les études animales et in vitro',
          type: 'exclusion',
          phase: 'title',
          isRequired: true,
          keywords: ['animal', 'rat', 'mouse', 'mice', 'in vitro', 'cell culture', 'laboratory']
        },
        {
          id: 'medical_peer_reviewed',
          name: 'Articles peer-reviewed',
          description: 'Inclure uniquement les articles publiés dans des journaux à comité de lecture',
          type: 'inclusion',
          phase: 'title',
          isRequired: true
        },
        {
          id: 'medical_language',
          name: 'Langue anglaise ou française',
          description: 'Articles en anglais ou français uniquement',
          type: 'inclusion',
          phase: 'title',
          isRequired: false,
          languages: ['en', 'fr']
        },
        {
          id: 'medical_recent',
          name: 'Publications récentes',
          description: 'Articles publiés dans les 10 dernières années',
          type: 'inclusion',
          phase: 'title',
          isRequired: false,
          yearRange: { min: 2014 }
        }
      ],

      // Sciences sociales
      social_sciences: [
        {
          id: 'social_empirical',
          name: 'Études empiriques',
          description: 'Inclure uniquement les études avec des données empiriques',
          type: 'inclusion',
          phase: 'abstract',
          isRequired: true,
          keywords: ['data', 'empirical', 'survey', 'interview', 'observation', 'experiment']
        },
        {
          id: 'social_theory_only',
          name: 'Exclure articles théoriques purs',
          description: 'Exclure les articles purement théoriques sans données',
          type: 'exclusion',
          phase: 'abstract',
          isRequired: false,
          keywords: ['theoretical', 'conceptual', 'review', 'opinion']
        },
        {
          id: 'social_population',
          name: 'Population adulte',
          description: 'Études sur population adulte (18+ ans)',
          type: 'inclusion',
          phase: 'abstract',
          isRequired: false,
          keywords: ['adult', 'adults', '18+', 'grown-up']
        }
      ],

      // Technologie/Informatique
      technology: [
        {
          id: 'tech_implementation',
          name: 'Études avec implémentation',
          description: 'Articles présentant une implémentation technique',
          type: 'inclusion',
          phase: 'abstract',
          isRequired: true,
          keywords: ['implementation', 'prototype', 'system', 'algorithm', 'framework', 'tool']
        },
        {
          id: 'tech_evaluation',
          name: 'Évaluation des performances',
          description: 'Études incluant une évaluation des performances',
          type: 'inclusion',
          phase: 'abstract',
          isRequired: false,
          keywords: ['evaluation', 'performance', 'benchmark', 'experiment', 'test', 'validation']
        },
        {
          id: 'tech_conference',
          name: 'Conférences et journaux reconnus',
          description: 'Publications dans des venues reconnues',
          type: 'inclusion',
          phase: 'title',
          isRequired: false
        }
      ],

      // Revue systématique générique
      systematic_review: [
        {
          id: 'sr_original_research',
          name: 'Recherche originale',
          description: 'Articles de recherche originale uniquement',
          type: 'inclusion',
          phase: 'title',
          isRequired: true,
          studyTypes: ['original research', 'primary study', 'experimental study']
        },
        {
          id: 'sr_exclude_reviews',
          name: 'Exclure autres revues',
          description: 'Exclure les revues systématiques et méta-analyses',
          type: 'exclusion',
          phase: 'title',
          isRequired: true,
          keywords: ['systematic review', 'meta-analysis', 'literature review', 'scoping review']
        },
        {
          id: 'sr_exclude_gray',
          name: 'Exclure littérature grise',
          description: 'Exclure thèses, rapports, communications',
          type: 'exclusion',
          phase: 'title',
          isRequired: false,
          keywords: ['thesis', 'dissertation', 'report', 'white paper', 'conference abstract']
        }
      ]
    };
  }

  // Créer des critères basés sur PICO (Population, Intervention, Comparison, Outcome)
  public static createPICOCriteria(pico: {
    population?: string[];
    intervention?: string[];
    comparison?: string[];
    outcome?: string[];
  }): ScreeningCriteria[] {
    const criteria: ScreeningCriteria[] = [];

    if (pico.population && pico.population.length > 0) {
      criteria.push({
        id: 'pico_population',
        name: 'Population d\'intérêt',
        description: `Études portant sur: ${pico.population.join(', ')}`,
        type: 'inclusion',
        phase: 'abstract',
        isRequired: true,
        keywords: pico.population
      });
    }

    if (pico.intervention && pico.intervention.length > 0) {
      criteria.push({
        id: 'pico_intervention',
        name: 'Intervention d\'intérêt',
        description: `Interventions: ${pico.intervention.join(', ')}`,
        type: 'inclusion',
        phase: 'abstract',
        isRequired: true,
        keywords: pico.intervention
      });
    }

    if (pico.comparison && pico.comparison.length > 0) {
      criteria.push({
        id: 'pico_comparison',
        name: 'Comparateurs',
        description: `Comparé à: ${pico.comparison.join(', ')}`,
        type: 'inclusion',
        phase: 'abstract',
        isRequired: false,
        keywords: pico.comparison
      });
    }

    if (pico.outcome && pico.outcome.length > 0) {
      criteria.push({
        id: 'pico_outcome',
        name: 'Outcomes d\'intérêt',
        description: `Mesures de résultats: ${pico.outcome.join(', ')}`,
        type: 'inclusion',
        phase: 'abstract',
        isRequired: true,
        keywords: pico.outcome
      });
    }

    return criteria;
  }

  // Créer des critères par mots-clés personnalisés
  public static createKeywordCriteria(
    name: string,
    keywords: string[],
    type: 'inclusion' | 'exclusion',
    phase: ScreeningPhase = 'title',
    isRequired: boolean = false
  ): ScreeningCriteria {
    return {
      id: `custom_${name.toLowerCase().replace(/\s+/g, '_')}`,
      name,
      description: `${type === 'inclusion' ? 'Inclure' : 'Exclure'} les articles contenant: ${keywords.join(', ')}`,
      type,
      phase,
      isRequired,
      keywords
    };
  }

  // Créer des critères temporels
  public static createTemporalCriteria(
    yearRange: { min?: number; max?: number },
    phase: ScreeningPhase = 'title'
  ): ScreeningCriteria {
    const description = yearRange.min && yearRange.max 
      ? `Articles publiés entre ${yearRange.min} et ${yearRange.max}`
      : yearRange.min 
        ? `Articles publiés après ${yearRange.min}`
        : `Articles publiés avant ${yearRange.max}`;

    return {
      id: 'temporal_criteria',
      name: 'Critères temporels',
      description,
      type: 'inclusion',
      phase,
      isRequired: false,
      yearRange
    };
  }

  // Créer des critères par types d'études
  public static createStudyTypeCriteria(
    studyTypes: string[],
    type: 'inclusion' | 'exclusion' = 'inclusion',
    phase: ScreeningPhase = 'abstract'
  ): ScreeningCriteria {
    return {
      id: 'study_type_criteria',
      name: 'Types d\'études',
      description: `${type === 'inclusion' ? 'Inclure' : 'Exclure'} les types: ${studyTypes.join(', ')}`,
      type,
      phase,
      isRequired: false,
      studyTypes
    };
  }

  // Validation des critères
  public static validateCriteria(criteria: ScreeningCriteria[]): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Vérifications de base
    for (const criterion of criteria) {
      if (!criterion.name.trim()) {
        errors.push(`Critère sans nom: ${criterion.id}`);
      }

      if (!criterion.description.trim()) {
        warnings.push(`Critère sans description: ${criterion.name}`);
      }

      if (criterion.keywords && criterion.keywords.length === 0) {
        warnings.push(`Critère avec liste de mots-clés vide: ${criterion.name}`);
      }

      if (criterion.yearRange) {
        const { min, max } = criterion.yearRange;
        if (min && max && min > max) {
          errors.push(`Intervalle d'années invalide pour: ${criterion.name}`);
        }
        if (min && min < 1900) {
          warnings.push(`Année de début très ancienne pour: ${criterion.name}`);
        }
        if (max && max > new Date().getFullYear()) {
          warnings.push(`Année de fin dans le futur pour: ${criterion.name}`);
        }
      }
    }

    // Vérifications de cohérence
    const titleCriteria = criteria.filter(c => c.phase === 'title');
    const abstractCriteria = criteria.filter(c => c.phase === 'abstract');
    const fulltextCriteria = criteria.filter(c => c.phase === 'fulltext');

    if (titleCriteria.length === 0) {
      warnings.push('Aucun critère pour la phase titre');
    }

    if (abstractCriteria.length === 0) {
      warnings.push('Aucun critère pour la phase résumé');
    }

    // Vérifier les critères contradictoires
    const inclusionKeywords = criteria
      .filter(c => c.type === 'inclusion' && c.keywords)
      .flatMap(c => c.keywords || []);
    
    const exclusionKeywords = criteria
      .filter(c => c.type === 'exclusion' && c.keywords)
      .flatMap(c => c.keywords || []);

    const conflictingKeywords = inclusionKeywords.filter(k => 
      exclusionKeywords.includes(k)
    );

    if (conflictingKeywords.length > 0) {
      warnings.push(`Mots-clés contradictoires détectés: ${conflictingKeywords.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  // Optimiser les critères (regrouper, déduplication)
  public static optimizeCriteria(criteria: ScreeningCriteria[]): ScreeningCriteria[] {
    const optimized: ScreeningCriteria[] = [];
    const keywordGroups = new Map<string, ScreeningCriteria[]>();

    // Regrouper les critères similaires
    for (const criterion of criteria) {
      const key = `${criterion.type}-${criterion.phase}`;
      if (!keywordGroups.has(key)) {
        keywordGroups.set(key, []);
      }
      keywordGroups.get(key)!.push(criterion);
    }

    // Fusionner les critères avec des mots-clés similaires
    for (const [key, group] of keywordGroups) {
      if (group.length === 1) {
        optimized.push(group[0]);
        continue;
      }

      // Fusionner les critères avec uniquement des mots-clés
      const keywordCriteria = group.filter(c => 
        c.keywords && c.keywords.length > 0 && !c.yearRange && !c.studyTypes
      );

      if (keywordCriteria.length > 1) {
        const mergedKeywords = [...new Set(keywordCriteria.flatMap(c => c.keywords || []))];
        const [type, phase] = key.split('-') as [typeof criterion.type, ScreeningPhase];
        
        optimized.push({
          id: `merged_${type}_${phase}`,
          name: `Critères ${type === 'inclusion' ? 'd\'inclusion' : 'd\'exclusion'} - ${phase}`,
          description: `Critères fusionnés: ${mergedKeywords.join(', ')}`,
          type,
          phase,
          isRequired: keywordCriteria.some(c => c.isRequired),
          keywords: mergedKeywords
        });

        // Ajouter les critères non fusionnés
        const nonKeywordCriteria = group.filter(c => !keywordCriteria.includes(c));
        optimized.push(...nonKeywordCriteria);
      } else {
        optimized.push(...group);
      }
    }

    return optimized;
  }

  // Exporter les critères au format PRISMA-P
  public static exportToPRISMA(criteria: ScreeningCriteria[]): {
    inclusion: string[];
    exclusion: string[];
    searchStrategy: string;
  } {
    const inclusion: string[] = [];
    const exclusion: string[] = [];

    for (const criterion of criteria) {
      const description = criterion.description;
      if (criterion.type === 'inclusion') {
        inclusion.push(`• ${description}`);
      } else {
        exclusion.push(`• ${description}`);
      }
    }

    // Générer la stratégie de recherche
    const allKeywords = criteria
      .filter(c => c.keywords && c.keywords.length > 0)
      .flatMap(c => c.keywords || []);
    
    const searchStrategy = allKeywords.length > 0 
      ? `Mots-clés principaux: ${[...new Set(allKeywords)].join(', ')}`
      : 'Aucun mot-clé spécifique défini';

    return {
      inclusion,
      exclusion,
      searchStrategy
    };
  }
}