// Moteur de screening pour l'analyse systématique des articles

import { 
  ScreeningWorkflow, 
  ScreeningDecisionRecord, 
  ArticleScreeningResult, 
  ScreeningDecision, 
  ScreeningPhase, 
  ScreeningCriteria,
  ScreeningStats,
  ScreeningTask,
  MLScreeningAssistant
} from './types';
import { NormalizedArticle } from '../api-services/types';

export class ScreeningEngine {
  private workflow: ScreeningWorkflow;
  private results: Map<string, ArticleScreeningResult> = new Map();
  private mlAssistant?: MLScreeningAssistant;

  constructor(workflow: ScreeningWorkflow) {
    this.workflow = workflow;
  }

  // Configuration de l'assistant ML
  public setMLAssistant(assistant: MLScreeningAssistant): void {
    this.mlAssistant = assistant;
  }

  // Soumettre une décision de screening
  public async submitDecision(
    articleId: string,
    reviewerId: string,
    phase: ScreeningPhase,
    decision: ScreeningDecision,
    appliedCriteria: string[],
    notes?: string,
    confidence: 'high' | 'medium' | 'low' = 'medium',
    timeSpent?: number
  ): Promise<ArticleScreeningResult> {
    // Créer l'enregistrement de décision
    const decisionRecord: ScreeningDecisionRecord = {
      id: `decision_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      articleId,
      reviewerId,
      phase,
      decision,
      appliedCriteria,
      notes,
      confidence,
      createdAt: new Date(),
      timeSpent
    };

    // Obtenir ou créer le résultat de screening pour l'article
    let result = this.results.get(articleId);
    if (!result) {
      throw new Error(`Article ${articleId} not found in screening workflow`);
    }

    // Ajouter la décision
    result.decisions.push(decisionRecord);
    result.metadata.lastUpdated = new Date();

    // Vérifier s'il y a un conflit
    await this.checkForConflicts(result);

    // Déterminer la décision finale si possible
    await this.determineFinalDecision(result);

    // Avancer à la phase suivante si nécessaire
    await this.advancePhaseIfReady(result);

    this.results.set(articleId, result);

    console.log(`Décision soumise: ${decision} pour l'article ${articleId} en phase ${phase}`);
    return result;
  }

  // Initialiser le screening d'un lot d'articles
  public async initializeScreening(
    articles: NormalizedArticle[],
    assignedReviewers: string[]
  ): Promise<void> {
    console.log(`Initialisation du screening pour ${articles.length} articles`);

    for (const article of articles) {
      const result: ArticleScreeningResult = {
        articleId: article.id,
        article,
        currentPhase: 'title', // Commencer par le screening des titres
        decisions: [],
        hasConflict: false,
        completedPhases: [],
        metadata: {
          assignedReviewers,
          priority: this.calculateArticlePriority(article),
          tags: this.generateArticleTags(article),
          lastUpdated: new Date()
        }
      };

      this.results.set(article.id, result);
    }

    // Générer des suggestions ML si disponible
    if (this.mlAssistant?.enabled) {
      await this.generateMLSuggestions(articles);
    }
  }

  // Obtenir les tâches de screening pour un reviewer
  public getTasksForReviewer(reviewerId: string, phase?: ScreeningPhase): ScreeningTask[] {
    const tasks: ScreeningTask[] = [];

    for (const [articleId, result] of this.results) {
      // Vérifier si le reviewer est assigné à cet article
      if (!result.metadata.assignedReviewers.includes(reviewerId)) continue;

      // Filtrer par phase si spécifiée
      if (phase && result.currentPhase !== phase) continue;

      // Vérifier si le reviewer a déjà soumis une décision pour cette phase
      const hasDecision = result.decisions.some(
        d => d.reviewerId === reviewerId && d.phase === result.currentPhase
      );

      if (!hasDecision) {
        tasks.push({
          id: `task_${articleId}_${reviewerId}`,
          articleId,
          reviewerId,
          phase: result.currentPhase,
          assignedAt: new Date(), // Simplification - devrait être stocké
          priority: result.metadata.priority,
          status: 'assigned',
          estimatedDuration: this.estimateScreeningDuration(result.currentPhase)
        });
      }
    }

    // Trier par priorité et date d'assignation
    return tasks.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  // Appliquer automatiquement les critères d'exclusion évidents
  public async applyAutomaticCriteria(articleId: string): Promise<{
    applied: ScreeningCriteria[];
    suggestedDecision?: ScreeningDecision;
    reasons: string[];
  }> {
    const result = this.results.get(articleId);
    if (!result) throw new Error(`Article ${articleId} not found`);

    const article = result.article;
    const currentPhase = result.currentPhase;
    const appliedCriteria: ScreeningCriteria[] = [];
    const reasons: string[] = [];
    let suggestedDecision: ScreeningDecision | undefined;

    // Obtenir les critères pour la phase actuelle
    const phaseConfig = this.workflow.phases.find(p => p.phase === currentPhase);
    if (!phaseConfig) return { applied: [], reasons: [] };

    for (const criteria of phaseConfig.criteria) {
      const isApplicable = await this.evaluateCriteria(article, criteria);
      
      if (isApplicable.applies) {
        appliedCriteria.push(criteria);
        reasons.push(...isApplicable.reasons);

        if (criteria.type === 'exclusion' && criteria.isRequired) {
          suggestedDecision = 'exclude';
        }
      }
    }

    // Vérifications spécifiques par phase
    if (currentPhase === 'title') {
      const titleAnalysis = this.analyzeTitleRelevance(article.title);
      if (titleAnalysis.score < 0.3) {
        reasons.push(`Titre peu pertinent (score: ${titleAnalysis.score.toFixed(2)})`);
        if (!suggestedDecision) suggestedDecision = 'exclude';
      }
    }

    if (currentPhase === 'abstract' && article.abstract) {
      const abstractAnalysis = this.analyzeAbstractRelevance(article.abstract);
      if (abstractAnalysis.score < 0.4) {
        reasons.push(`Résumé peu pertinent (score: ${abstractAnalysis.score.toFixed(2)})`);
        if (!suggestedDecision) suggestedDecision = 'exclude';
      }
    }

    return { applied: appliedCriteria, suggestedDecision, reasons };
  }

  // Obtenir les statistiques de screening
  public getStatistics(): ScreeningStats {
    const stats: ScreeningStats = {
      totalArticles: this.results.size,
      byPhase: {
        title: { total: 0, completed: 0, included: 0, excluded: 0, uncertain: 0, pending: 0, conflicts: 0 },
        abstract: { total: 0, completed: 0, included: 0, excluded: 0, uncertain: 0, pending: 0, conflicts: 0 },
        fulltext: { total: 0, completed: 0, included: 0, excluded: 0, uncertain: 0, pending: 0, conflicts: 0 }
      },
      byReviewer: {},
      overallProgress: 0,
      qualityMetrics: {
        interRaterAgreement: 0,
        consistencyScore: 0
      }
    };

    // Calculer les statistiques par phase
    for (const result of this.results.values()) {
      const phaseStats = stats.byPhase[result.currentPhase];
      phaseStats.total++;

      if (result.finalDecision) {
        phaseStats.completed++;
        phaseStats[result.finalDecision]++;
      } else {
        phaseStats.pending++;
      }

      if (result.hasConflict) {
        phaseStats.conflicts++;
      }

      // Statistiques par reviewer
      for (const decision of result.decisions) {
        if (!stats.byReviewer[decision.reviewerId]) {
          stats.byReviewer[decision.reviewerId] = {
            assigned: 0,
            completed: 0,
            averageTime: 0,
            agreementRate: 0
          };
        }
        stats.byReviewer[decision.reviewerId].completed++;
      }
    }

    // Calculer le progrès global
    const totalCompleted = Object.values(stats.byPhase).reduce((sum, phase) => sum + phase.completed, 0);
    stats.overallProgress = (totalCompleted / (this.results.size * 3)) * 100; // 3 phases par article

    return stats;
  }

  // Résoudre un conflit entre reviewers
  public async resolveConflict(
    articleId: string,
    resolution: ScreeningDecision,
    resolvedBy: string,
    method: 'consensus' | 'third_reviewer' | 'auto'
  ): Promise<ArticleScreeningResult> {
    const result = this.results.get(articleId);
    if (!result || !result.hasConflict) {
      throw new Error(`No conflict found for article ${articleId}`);
    }

    // Mettre à jour les détails du conflit
    if (result.conflictDetails) {
      result.conflictDetails.resolutionMethod = method;
      result.conflictDetails.resolvedBy = resolvedBy;
      result.conflictDetails.resolvedAt = new Date();
    }

    // Appliquer la résolution
    result.finalDecision = resolution;
    result.hasConflict = false;
    result.metadata.lastUpdated = new Date();

    // Avancer à la phase suivante si nécessaire
    await this.advancePhaseIfReady(result);

    this.results.set(articleId, result);
    console.log(`Conflit résolu pour l'article ${articleId}: ${resolution}`);

    return result;
  }

  // Exporter les résultats de screening
  public exportResults(format: 'csv' | 'json' | 'excel' = 'json'): any {
    const exportData = Array.from(this.results.values()).map(result => ({
      articleId: result.articleId,
      title: result.article.title,
      authors: result.article.authors.map(a => a.name).join('; '),
      journal: result.article.journal,
      year: result.article.year,
      doi: result.article.doi,
      currentPhase: result.currentPhase,
      finalDecision: result.finalDecision,
      hasConflict: result.hasConflict,
      completedPhases: result.completedPhases,
      decisions: result.decisions.map(d => ({
        reviewer: d.reviewerId,
        phase: d.phase,
        decision: d.decision,
        confidence: d.confidence,
        notes: d.notes,
        timeSpent: d.timeSpent,
        createdAt: d.createdAt
      })),
      tags: result.metadata.tags,
      priority: result.metadata.priority
    }));

    if (format === 'json') {
      return {
        workflow: this.workflow.name,
        exportedAt: new Date().toISOString(),
        statistics: this.getStatistics(),
        results: exportData
      };
    }

    // Pour CSV/Excel, aplatir la structure
    return exportData.map(result => ({
      'Article ID': result.articleId,
      'Titre': result.title,
      'Auteurs': result.authors,
      'Journal': result.journal,
      'Année': result.year,
      'DOI': result.doi,
      'Phase actuelle': result.currentPhase,
      'Décision finale': result.finalDecision,
      'Conflit': result.hasConflict ? 'Oui' : 'Non',
      'Phases complétées': result.completedPhases.join(', '),
      'Tags': result.tags.join(', '),
      'Priorité': result.priority,
      'Nombre de décisions': result.decisions.length
    }));
  }

  // Méthodes privées

  private async checkForConflicts(result: ArticleScreeningResult): Promise<void> {
    const currentPhaseDecisions = result.decisions.filter(d => d.phase === result.currentPhase);
    
    if (currentPhaseDecisions.length < 2) return;

    // Vérifier s'il y a des décisions divergentes
    const decisions = currentPhaseDecisions.map(d => d.decision);
    const uniqueDecisions = [...new Set(decisions)];

    if (uniqueDecisions.length > 1 && !uniqueDecisions.every(d => d === 'uncertain')) {
      result.hasConflict = true;
      result.conflictDetails = {
        reviewers: currentPhaseDecisions.map(d => d.reviewerId),
        decisions: decisions,
        resolutionMethod: this.workflow.conflictResolution
      };
      console.log(`Conflit détecté pour l'article ${result.articleId}: ${decisions.join(' vs ')}`);
    }
  }

  private async determineFinalDecision(result: ArticleScreeningResult): Promise<void> {
    const currentPhaseDecisions = result.decisions.filter(d => d.phase === result.currentPhase);
    const phaseConfig = this.workflow.phases.find(p => p.phase === result.currentPhase);
    
    if (!phaseConfig || currentPhaseDecisions.length < phaseConfig.minReviewers) return;

    // Si pas de conflit, prendre la décision majoritaire
    if (!result.hasConflict) {
      const decisionCounts = currentPhaseDecisions.reduce((acc, d) => {
        acc[d.decision] = (acc[d.decision] || 0) + 1;
        return acc;
      }, {} as Record<ScreeningDecision, number>);

      const majorityDecision = Object.entries(decisionCounts)
        .sort(([,a], [,b]) => b - a)[0][0] as ScreeningDecision;

      result.finalDecision = majorityDecision;
    }
  }

  private async advancePhaseIfReady(result: ArticleScreeningResult): Promise<void> {
    if (!result.finalDecision) return;

    const phaseConfig = this.workflow.phases.find(p => p.phase === result.currentPhase);
    if (!phaseConfig?.autoAdvanceOnConsensus) return;

    // Marquer la phase comme complétée
    if (!result.completedPhases.includes(result.currentPhase)) {
      result.completedPhases.push(result.currentPhase);
    }

    // Si exclu, arrêter le processus
    if (result.finalDecision === 'exclude') {
      console.log(`Article ${result.articleId} exclu en phase ${result.currentPhase}`);
      return;
    }

    // Avancer à la phase suivante
    const phaseOrder: ScreeningPhase[] = ['title', 'abstract', 'fulltext'];
    const currentIndex = phaseOrder.indexOf(result.currentPhase);
    
    if (currentIndex < phaseOrder.length - 1) {
      const nextPhase = phaseOrder[currentIndex + 1];
      const nextPhaseConfig = this.workflow.phases.find(p => p.phase === nextPhase);
      
      if (nextPhaseConfig?.enabled) {
        result.currentPhase = nextPhase;
        result.finalDecision = undefined; // Réinitialiser pour la nouvelle phase
        console.log(`Article ${result.articleId} avancé à la phase ${nextPhase}`);
      }
    }
  }

  private async evaluateCriteria(
    article: NormalizedArticle, 
    criteria: ScreeningCriteria
  ): Promise<{ applies: boolean; reasons: string[] }> {
    const reasons: string[] = [];
    let applies = false;

    // Évaluation par mots-clés
    if (criteria.keywords && criteria.keywords.length > 0) {
      const text = `${article.title} ${article.abstract || ''}`.toLowerCase();
      const foundKeywords = criteria.keywords.filter(keyword => 
        text.includes(keyword.toLowerCase())
      );

      if (foundKeywords.length > 0) {
        applies = true;
        reasons.push(`Mots-clés trouvés: ${foundKeywords.join(', ')}`);
      }
    }

    // Évaluation par année
    if (criteria.yearRange && article.year) {
      const { min, max } = criteria.yearRange;
      if ((min && article.year < min) || (max && article.year > max)) {
        applies = true;
        reasons.push(`Année hors critères: ${article.year} (autorisé: ${min}-${max})`);
      }
    }

    // Évaluation par types d'études
    if (criteria.studyTypes && criteria.studyTypes.length > 0) {
      const text = `${article.title} ${article.abstract || ''}`.toLowerCase();
      const foundTypes = criteria.studyTypes.filter(type => 
        text.includes(type.toLowerCase())
      );

      if (foundTypes.length > 0) {
        applies = true;
        reasons.push(`Types d'étude trouvés: ${foundTypes.join(', ')}`);
      }
    }

    return { applies, reasons };
  }

  private calculateArticlePriority(article: NormalizedArticle): 'high' | 'medium' | 'low' {
    let score = 0;

    // Facteurs augmentant la priorité
    if (article.doi) score += 2;
    if (article.abstract && article.abstract.length > 200) score += 2;
    if (article.authors.length > 0) score += 1;
    if (article.year && article.year >= 2020) score += 2;
    if (article.journal) score += 1;

    if (score >= 6) return 'high';
    if (score >= 3) return 'medium';
    return 'low';
  }

  private generateArticleTags(article: NormalizedArticle): string[] {
    const tags: string[] = [];

    if (article.doi) tags.push('has-doi');
    if (article.abstract) tags.push('has-abstract');
    if (article.year && article.year >= 2020) tags.push('recent');
    if (article.authors.length > 5) tags.push('many-authors');

    return tags;
  }

  private analyzeTitleRelevance(title: string): { score: number; reasons: string[] } {
    // Analyse simplifiée de la pertinence du titre
    const keywords = ['study', 'research', 'analysis', 'clinical', 'trial', 'systematic', 'meta-analysis'];
    const titleLower = title.toLowerCase();
    
    let score = 0;
    const reasons: string[] = [];

    for (const keyword of keywords) {
      if (titleLower.includes(keyword)) {
        score += 0.15;
        reasons.push(`Mot-clé pertinent: ${keyword}`);
      }
    }

    return { score: Math.min(score, 1), reasons };
  }

  private analyzeAbstractRelevance(abstract: string): { score: number; reasons: string[] } {
    // Analyse simplifiée de la pertinence du résumé
    const methodKeywords = ['method', 'approach', 'technique', 'procedure'];
    const resultKeywords = ['result', 'finding', 'outcome', 'conclusion'];
    const abstractLower = abstract.toLowerCase();
    
    let score = 0;
    const reasons: string[] = [];

    for (const keyword of methodKeywords) {
      if (abstractLower.includes(keyword)) {
        score += 0.2;
        reasons.push(`Section méthodes identifiée`);
        break;
      }
    }

    for (const keyword of resultKeywords) {
      if (abstractLower.includes(keyword)) {
        score += 0.2;
        reasons.push(`Section résultats identifiée`);
        break;
      }
    }

    if (abstract.length > 150) {
      score += 0.1;
      reasons.push('Résumé détaillé');
    }

    return { score: Math.min(score, 1), reasons };
  }

  private estimateScreeningDuration(phase: ScreeningPhase): number {
    // Durées estimées en minutes
    const durations = {
      title: 2,
      abstract: 5,
      fulltext: 15
    };

    return durations[phase];
  }

  private async generateMLSuggestions(articles: NormalizedArticle[]): Promise<void> {
    if (!this.mlAssistant?.enabled) return;

    console.log(`Génération de suggestions ML pour ${articles.length} articles`);

    // Implémentation simplifiée - dans un vrai système, cela ferait appel à un modèle ML
    const suggestions = articles.map(article => {
      const titleRelevance = this.analyzeTitleRelevance(article.title);
      const abstractRelevance = article.abstract ? this.analyzeAbstractRelevance(article.abstract) : { score: 0, reasons: [] };
      
      const overallScore = (titleRelevance.score + abstractRelevance.score) / 2;
      
      let suggestedDecision: ScreeningDecision;
      if (overallScore > 0.6) suggestedDecision = 'include';
      else if (overallScore > 0.3) suggestedDecision = 'uncertain';
      else suggestedDecision = 'exclude';

      return {
        articleId: article.id,
        suggestedDecision,
        confidence: overallScore,
        reasoning: [...titleRelevance.reasons, ...abstractRelevance.reasons]
      };
    });

    this.mlAssistant.suggestions = suggestions;
    console.log(`${suggestions.length} suggestions ML générées`);
  }

  // Obtenir les articles inclus
  public getIncludedArticles(): NormalizedArticle[] {
    return Array.from(this.results.values())
      .filter(r => r.finalDecision === 'include')
      .map(r => r.article);
  }

  // Obtenir les articles exclus
  public getExcludedArticles(): NormalizedArticle[] {
    return Array.from(this.results.values())
      .filter(r => r.finalDecision === 'exclude')
      .map(r => r.article);
  }

  // Obtenir tous les articles
  public getAllArticles(): NormalizedArticle[] {
    return Array.from(this.results.values())
      .map(r => r.article);
  }

  // Navigation entre les articles
  public getNextArticleToScreen(currentArticleId?: string): ArticleScreeningResult | null {
    const allResults = Array.from(this.results.values());
    
    if (!currentArticleId) {
      // Retourner le premier article non terminé
      return allResults.find(r => !r.finalDecision) || null;
    }
    
    // Trouver l'index de l'article actuel
    const currentIndex = allResults.findIndex(r => r.articleId === currentArticleId);
    if (currentIndex === -1) return null;
    
    // Chercher le prochain article non terminé après l'actuel
    for (let i = currentIndex + 1; i < allResults.length; i++) {
      if (!allResults[i].finalDecision) {
        return allResults[i];
      }
    }
    
    // Si aucun trouvé après, chercher avant l'actuel
    for (let i = 0; i < currentIndex; i++) {
      if (!allResults[i].finalDecision) {
        return allResults[i];
      }
    }
    
    return null; // Tous les articles sont terminés
  }

  // Obtenir un article spécifique
  public getArticleResult(articleId: string): ArticleScreeningResult | null {
    return this.results.get(articleId) || null;
  }

  // Obtenir la liste de tous les résultats de screening
  public getAllResults(): ArticleScreeningResult[] {
    return Array.from(this.results.values());
  }

  // Compter les articles par statut
  public getScreeningProgress(): {
    total: number;
    pending: number;
    included: number;
    excluded: number;
    uncertain: number;
  } {
    const allResults = Array.from(this.results.values());
    return {
      total: allResults.length,
      pending: allResults.filter(r => !r.finalDecision).length,
      included: allResults.filter(r => r.finalDecision === 'include').length,
      excluded: allResults.filter(r => r.finalDecision === 'exclude').length,
      uncertain: allResults.filter(r => r.finalDecision === 'uncertain').length,
    };
  }
}