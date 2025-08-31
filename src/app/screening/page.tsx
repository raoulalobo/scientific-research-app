'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Eye,
  CheckCircle, 
  XCircle, 
  HelpCircle, 
  Clock,
  Users,
  BarChart3,
  FileText,
  Filter,
  ChevronRight,
  ChevronLeft,
  Star,
  AlertTriangle,
  DownloadIcon
} from 'lucide-react';

import { ScreeningEngine } from '@/lib/screening/screening-engine';
import { CriteriaBuilder } from '@/lib/screening/criteria-builder';
import { 
  ScreeningWorkflow, 
  ScreeningDecision, 
  ScreeningPhase,
  ArticleScreeningResult,
  ScreeningStats,
  ScreeningCriteria
} from '@/lib/screening/types';
import { DEFAULT_SCREENING_CONFIG, WORKFLOW_TEMPLATES } from '@/lib/screening';
import { NormalizedArticle } from '@/lib/api-services/types';
import ExportDialog from '@/components/export/export-dialog';
import { ScientificArticle } from '@/lib/types/article-schema';

export default function ScreeningPage() {
  const [engine, setEngine] = useState<ScreeningEngine | null>(null);
  const [currentArticle, setCurrentArticle] = useState<ArticleScreeningResult | null>(null);
  const [stats, setStats] = useState<ScreeningStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<ScreeningPhase>('title');
  const [selectedCriteria, setSelectedCriteria] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [confidence, setConfidence] = useState<'high' | 'medium' | 'low'>('medium');
  const [activeTab, setActiveTab] = useState('screening');
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [loadedArticles, setLoadedArticles] = useState<NormalizedArticle[]>([]);

  // Charger les articles depuis sessionStorage au démarrage
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const fromSearch = urlParams.get('from') === 'search';
    
    if (fromSearch) {
      // Charger depuis les résultats de recherche
      const searchResultsData = sessionStorage.getItem('searchResults');
      if (searchResultsData) {
        try {
          const searchResults = JSON.parse(searchResultsData);
          console.log('Articles chargés depuis la recherche:', searchResults.articles.length);
          setLoadedArticles(searchResults.articles);
        } catch (error) {
          console.error('Erreur de parsing des résultats de recherche:', error);
          setLoadedArticles(demoArticles); // Fallback vers articles de démo
        }
      } else {
        console.log('Aucun résultat de recherche trouvé, utilisation des articles de démo');
        setLoadedArticles(demoArticles);
      }
    } else {
      // Mode démo
      console.log('Mode démo activé');
      setLoadedArticles(demoArticles);
    }
  }, []);

  // Articles de démonstration
  const demoArticles: NormalizedArticle[] = [
    {
      id: 'demo1',
      title: 'Systematic review of machine learning applications in healthcare diagnosis',
      abstract: 'This systematic review examines the use of machine learning algorithms in medical diagnosis. We analyzed 150 studies published between 2020-2024. Results show significant improvements in diagnostic accuracy across multiple medical domains.',
      authors: [
        { name: 'Dr. Sarah Johnson', affiliation: 'Stanford Medical Center' },
        { name: 'Prof. Michael Chen', affiliation: 'MIT AI Lab' }
      ],
      journal: 'Nature Medicine',
      year: 2024,
      doi: '10.1038/s41591-024-01234-5',
      sourceApi: 'OpenAlex',
      rawData: {}
    },
    {
      id: 'demo2',
      title: 'Clinical trial of new diabetes medication in elderly patients',
      abstract: 'A randomized controlled trial evaluating the efficacy and safety of a novel diabetes medication in patients over 65 years. Primary outcomes include HbA1c reduction and adverse events.',
      authors: [
        { name: 'Dr. Emily Williams', affiliation: 'Johns Hopkins' }
      ],
      journal: 'The Lancet',
      year: 2023,
      doi: '10.1016/S0140-6736(23)01234-5',
      sourceApi: 'PubMed',
      rawData: {}
    },
    {
      id: 'demo3',
      title: 'Animal model study of cardiac regeneration using stem cells',
      abstract: 'We investigated cardiac regeneration in mouse models using induced pluripotent stem cells. The study demonstrates significant improvement in cardiac function after stem cell therapy.',
      authors: [
        { name: 'Dr. Robert Kim', affiliation: 'Harvard Medical School' }
      ],
      journal: 'Cell Stem Cell',
      year: 2023,
      pmid: '12345678',
      sourceApi: 'PubMed',
      rawData: {}
    }
  ];

  // Initialiser le moteur de screening
  useEffect(() => {
    const initializeEngine = async () => {
      setIsLoading(true);
      
      // Vérifier si on vient de la page de recherche
      const urlParams = new URLSearchParams(window.location.search);
      const fromSearch = urlParams.get('from') === 'search';
      
      // Attendre que les articles soient chargés
      if (loadedArticles.length === 0) {
        setIsLoading(false);
        return;
      }
      
      let articlesToProcess = loadedArticles;
      let workflowName = fromSearch ? 'Screening - Recherche personnalisée' : 'Démonstration Screening';
      
      console.log(`Initialisation du screening avec ${articlesToProcess.length} articles`);
      
      // Créer un workflow de screening
      const workflow: ScreeningWorkflow = {
        id: fromSearch ? 'search_workflow' : 'demo_workflow',
        projectId: fromSearch ? 'search_project' : 'demo_project',
        name: workflowName,
        phases: DEFAULT_SCREENING_CONFIG.phases,
        conflictResolution: 'third_reviewer',
        qualityAssurance: DEFAULT_SCREENING_CONFIG.qualityAssurance,
        settings: DEFAULT_SCREENING_CONFIG.settings
      };

      // Ajouter des critères d'exemple (adaptés au contexte si on vient de la recherche)
      const medicalCriteria = CriteriaBuilder.getTemplates().medical;
      workflow.phases[0].criteria = medicalCriteria.filter(c => c.phase === 'title');
      workflow.phases[1].criteria = medicalCriteria.filter(c => c.phase === 'abstract');

      const screeningEngine = new ScreeningEngine(workflow);
      
      // Initialiser avec les articles appropriés
      await screeningEngine.initializeScreening(articlesToProcess, ['reviewer1', 'reviewer2']);
      
      setEngine(screeningEngine);
      
      // Obtenir le premier article à screener (non encore traité)
      const firstResult = screeningEngine.getNextArticleToScreen();
      setCurrentArticle(firstResult);
      if (firstResult) {
        setCurrentPhase(firstResult.currentPhase);
      }
      
      setStats(screeningEngine.getStatistics());
      setIsLoading(false);

      // Log pour vérifier le nombre d'articles chargés
      const progress = screeningEngine.getScreeningProgress();
      console.log(`Screening initialized with ${progress.total} articles (${progress.pending} pending)`);
      console.log('All articles loaded:', screeningEngine.getAllResults().map(r => r.article.title));
    };

    initializeEngine();
  }, [loadedArticles]); // Se déclenche quand loadedArticles change

  // Soumettre une décision de screening
  const handleSubmitDecision = async (decision: ScreeningDecision) => {
    if (!engine || !currentArticle) return;

    setIsLoading(true);
    try {
      const result = await engine.submitDecision(
        currentArticle.articleId,
        'reviewer1', // ID du reviewer actuel
        currentPhase,
        decision,
        selectedCriteria,
        notes,
        confidence
      );

      setCurrentArticle(result);
      setStats(engine.getStatistics());
      
      // Passer à l'article suivant
      const nextArticle = engine.getNextArticleToScreen(result.articleId);
      if (nextArticle) {
        setCurrentArticle(nextArticle);
        setCurrentPhase(nextArticle.currentPhase);
        setSelectedCriteria([]);
        setNotes('');
        setConfidence('medium');
        console.log(`Moving to next article: ${nextArticle.article.title}`);
      } else {
        // Tous les articles sont terminés
        console.log('All articles have been screened!');
        const progress = engine.getScreeningProgress();
        alert(`Félicitations ! Vous avez terminé le screening de tous les articles.\n\nRésultats:\n- Inclus: ${progress.included}\n- Exclus: ${progress.excluded}\n- Incertains: ${progress.uncertain}`);
      }
      
      // Navigation automatique déjà gérée ci-dessus

    } catch (error) {
      console.error('Erreur lors de la soumission:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Appliquer les critères automatiques
  const handleApplyAutoCriteria = async () => {
    if (!engine || !currentArticle) return;

    const result = await engine.applyAutomaticCriteria(currentArticle.articleId);
    setSelectedCriteria(result.applied.map(c => c.id));
    
    if (result.suggestedDecision) {
      // Afficher la suggestion à l'utilisateur
      console.log(`Suggestion: ${result.suggestedDecision}`, result.reasons);
    }
  };

  const getDecisionColor = (decision: ScreeningDecision) => {
    switch (decision) {
      case 'include': return 'text-green-600 bg-green-50 border-green-200';
      case 'exclude': return 'text-red-600 bg-red-50 border-red-200';
      case 'uncertain': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'pending': return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getDecisionIcon = (decision: ScreeningDecision) => {
    switch (decision) {
      case 'include': return <CheckCircle className="h-4 w-4" />;
      case 'exclude': return <XCircle className="h-4 w-4" />;
      case 'uncertain': return <HelpCircle className="h-4 w-4" />;
      case 'pending': return <Clock className="h-4 w-4" />;
    }
  };

  if (isLoading && !engine) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Initialisation du screening...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* En-tête */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Screening Systématique</h1>
          <p className="text-gray-600 mt-2">
            Interface de screening pour la revue systématique de littérature
          </p>
        </div>
        
        {engine && (
          <div className="bg-white p-4 rounded-lg shadow border">
            <div className="text-sm text-gray-600">Progrès global</div>
            {(() => {
              const progress = engine.getScreeningProgress();
              const percentage = progress.total > 0 ? ((progress.total - progress.pending) / progress.total) * 100 : 0;
              return (
                <>
                  <div className="text-2xl font-bold text-orange-600">{percentage.toFixed(1)}%</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {progress.total - progress.pending}/{progress.total} articles
                  </div>
                  <Progress value={percentage} className="w-32 mt-2" />
                </>
              );
            })()}
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="screening">Screening</TabsTrigger>
          <TabsTrigger value="statistics">Statistiques</TabsTrigger>
          <TabsTrigger value="criteria">Critères</TabsTrigger>
          <TabsTrigger value="export">Export</TabsTrigger>
        </TabsList>

        {/* Interface de Screening */}
        <TabsContent value="screening" className="space-y-6">
          {currentArticle && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Article en cours */}
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">Article en cours de screening</CardTitle>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className={getDecisionColor(currentArticle.currentPhase)}>
                            Phase: {currentArticle.currentPhase}
                          </Badge>
                          <Badge variant="secondary">
                            {currentArticle.metadata.priority} priorité
                          </Badge>
                          {currentArticle.hasConflict && (
                            <Badge variant="destructive">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Conflit
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {/* Navigation entre les articles */}
                        {engine && (
                          <div className="flex items-center space-x-1 mr-4 text-sm text-gray-600">
                            <span>Article {engine.getAllResults().findIndex(r => r.articleId === currentArticle.articleId) + 1}</span>
                            <span>/</span>
                            <span>{engine.getAllResults().length}</span>
                          </div>
                        )}
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleApplyAutoCriteria}
                        >
                          <Filter className="h-4 w-4 mr-2" />
                          Auto-critères
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Titre */}
                    <div>
                      <h3 className="font-semibold text-lg mb-2">{currentArticle.article.title}</h3>
                    </div>

                    {/* Métadonnées */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Auteurs:</span>
                        <p>{currentArticle.article.authors.map(a => a.name).join(', ')}</p>
                      </div>
                      <div>
                        <span className="font-medium">Journal:</span>
                        <p>{currentArticle.article.journal}</p>
                      </div>
                      <div>
                        <span className="font-medium">Année:</span>
                        <p>{currentArticle.article.year}</p>
                      </div>
                      <div>
                        <span className="font-medium">DOI:</span>
                        <p className="text-blue-600">{currentArticle.article.doi}</p>
                      </div>
                    </div>

                    {/* Résumé (si phase abstract ou fulltext) */}
                    {(currentPhase === 'abstract' || currentPhase === 'fulltext') && currentArticle.article.abstract && (
                      <div>
                        <h4 className="font-medium mb-2">Résumé:</h4>
                        <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">
                          {currentArticle.article.abstract}
                        </p>
                      </div>
                    )}

                    {/* Décisions précédentes */}
                    {currentArticle.decisions.length > 0 && (
                      <div>
                        <h4 className="font-medium mb-2">Décisions précédentes:</h4>
                        <div className="space-y-2">
                          {currentArticle.decisions.map((decision, index) => (
                            <div key={index} className={`p-3 rounded border ${getDecisionColor(decision.decision)}`}>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {getDecisionIcon(decision.decision)}
                                  <span className="font-medium">{decision.decision}</span>
                                  <Badge variant="outline">{decision.phase}</Badge>
                                </div>
                                <span className="text-xs">{decision.createdAt.toLocaleString()}</span>
                              </div>
                              {decision.notes && (
                                <p className="text-sm mt-2">{decision.notes}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Panel de décision */}
              <div className="space-y-4">
                {/* Critères applicables */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Critères d'évaluation</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {engine && engine['workflow'].phases
                      .find(p => p.phase === currentPhase)?.criteria
                      .map(criteria => (
                        <div key={criteria.id} className="flex items-start space-x-2">
                          <Checkbox
                            checked={selectedCriteria.includes(criteria.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedCriteria([...selectedCriteria, criteria.id]);
                              } else {
                                setSelectedCriteria(selectedCriteria.filter(id => id !== criteria.id));
                              }
                            }}
                          />
                          <div className="text-sm">
                            <div className="font-medium">{criteria.name}</div>
                            <div className="text-gray-600">{criteria.description}</div>
                            {criteria.isRequired && (
                              <Badge variant="destructive" className="mt-1">Requis</Badge>
                            )}
                          </div>
                        </div>
                      )) || <p className="text-sm text-gray-500">Aucun critère défini pour cette phase</p>}
                  </CardContent>
                </Card>

                {/* Notes */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Notes (optionnel)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ajoutez vos commentaires sur cette décision..."
                      className="min-h-[80px]"
                    />
                  </CardContent>
                </Card>

                {/* Niveau de confiance */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Niveau de confiance</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Select value={confidence} onValueChange={(value: any) => setConfidence(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="high">Élevé</SelectItem>
                        <SelectItem value="medium">Moyen</SelectItem>
                        <SelectItem value="low">Faible</SelectItem>
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>

                {/* Boutons de décision */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Décision</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button
                      onClick={() => handleSubmitDecision('include')}
                      className="w-full bg-green-600 hover:bg-green-700"
                      disabled={isLoading}
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Inclure
                    </Button>
                    <Button
                      onClick={() => handleSubmitDecision('exclude')}
                      className="w-full bg-red-600 hover:bg-red-700"
                      disabled={isLoading}
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Exclure
                    </Button>
                    <Button
                      onClick={() => handleSubmitDecision('uncertain')}
                      variant="outline"
                      className="w-full"
                      disabled={isLoading}
                    >
                      <HelpCircle className="h-4 w-4 mr-2" />
                      Incertain
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {!currentArticle && (
            <Card>
              <CardContent className="text-center py-12">
                <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold">Screening terminé!</h3>
                <p className="text-gray-600 mt-2">Tous les articles ont été traités pour cette phase.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Statistiques */}
        <TabsContent value="statistics">
          {stats && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Vue d'ensemble */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Vue d'ensemble
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span>Total articles:</span>
                    <span className="font-semibold">{stats.totalArticles}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Progrès:</span>
                    <span className="font-semibold">{stats.overallProgress.toFixed(1)}%</span>
                  </div>
                  <Progress value={stats.overallProgress} />
                </CardContent>
              </Card>

              {/* Statistiques par phase */}
              {Object.entries(stats.byPhase).map(([phase, phaseStats]) => (
                <Card key={phase}>
                  <CardHeader>
                    <CardTitle className="capitalize">Phase {phase}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="text-green-600">
                        ✓ Inclus: {phaseStats.included}
                      </div>
                      <div className="text-red-600">
                        ✗ Exclus: {phaseStats.excluded}
                      </div>
                      <div className="text-yellow-600">
                        ? Incertain: {phaseStats.uncertain}
                      </div>
                      <div className="text-gray-600">
                        ⏳ En attente: {phaseStats.pending}
                      </div>
                    </div>
                    {phaseStats.conflicts > 0 && (
                      <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          {phaseStats.conflicts} conflit(s) détecté(s)
                        </AlertDescription>
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              ))}

              {/* Métriques de qualité */}
              <Card>
                <CardHeader>
                  <CardTitle>Qualité</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>Accord inter-évaluateurs</span>
                      <span>{(stats.qualityMetrics.interRaterAgreement * 100).toFixed(1)}%</span>
                    </div>
                    <Progress value={stats.qualityMetrics.interRaterAgreement * 100} className="mt-1" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>Score de cohérence</span>
                      <span>{(stats.qualityMetrics.consistencyScore * 100).toFixed(1)}%</span>
                    </div>
                    <Progress value={stats.qualityMetrics.consistencyScore * 100} className="mt-1" />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* Gestion des critères */}
        <TabsContent value="criteria">
          <Card>
            <CardHeader>
              <CardTitle>Gestion des critères</CardTitle>
              <p className="text-sm text-gray-600">
                Configurez les critères d'inclusion et d'exclusion pour votre revue systématique
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Alert>
                  <FileText className="h-4 w-4" />
                  <AlertDescription>
                    Les critères sont actuellement configurés avec des templates médicaux. 
                    Vous pouvez les personnaliser selon vos besoins.
                  </AlertDescription>
                </Alert>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(CriteriaBuilder.getTemplates()).map(([domain, criteria]) => (
                    <Card key={domain}>
                      <CardHeader>
                        <CardTitle className="text-base capitalize">{domain.replace('_', ' ')}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {criteria.slice(0, 3).map(c => (
                            <div key={c.id} className="text-sm">
                              <div className="font-medium">{c.name}</div>
                              <div className="text-gray-600">{c.description}</div>
                            </div>
                          ))}
                          {criteria.length > 3 && (
                            <div className="text-sm text-gray-500">
                              +{criteria.length - 3} autres critères
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Export */}
        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DownloadIcon className="h-5 w-5" />
                Export des articles
              </CardTitle>
              <p className="text-sm text-gray-600">
                Exportez vos articles dans différents formats bibliographiques
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Statistiques rapides */}
              {stats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Card className="p-4">
                    <div className="text-sm text-gray-500">Total articles</div>
                    <div className="text-2xl font-semibold text-green-600">
                      {stats.totalArticles}
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-sm text-gray-500">Inclus</div>
                    <div className="text-2xl font-semibold text-green-600">
                      {stats.includedArticles}
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-sm text-gray-500">Exclus</div>
                    <div className="text-2xl font-semibold text-red-600">
                      {stats.excludedArticles}
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-sm text-gray-500">En attente</div>
                    <div className="text-2xl font-semibold text-orange-600">
                      {stats.pendingArticles}
                    </div>
                  </Card>
                </div>
              )}

              {/* Boutons d'export */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-md font-semibold mb-3">Export des articles sélectionnés</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Button
                      onClick={() => setShowExportDialog(true)}
                      className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 h-12"
                      disabled={!engine?.getIncludedArticles().length}
                    >
                      <DownloadIcon className="h-4 w-4 mr-2" />
                      Exporter les articles inclus ({engine?.getIncludedArticles().length || 0})
                    </Button>
                    
                    <Button
                      variant="outline"
                      onClick={() => setShowExportDialog(true)}
                      disabled={!engine?.getAllArticles().length}
                      className="h-12"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Exporter tous les articles ({engine?.getAllArticles().length || 0})
                    </Button>
                  </div>
                </div>

                <Alert>
                  <Eye className="h-4 w-4" />
                  <AlertDescription>
                    L'export inclut les métadonnées complètes des articles (titre, auteurs, résumé, DOI, etc.) 
                    dans le format bibliographique de votre choix. Les articles inclus dans le screening 
                    sont recommandés pour la publication.
                  </AlertDescription>
                </Alert>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogue d'export */}
      <ExportDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
        articles={engine?.getIncludedArticles()?.map(article => ({
          id: article.id,
          title: article.title,
          abstract: article.abstract,
          authors: article.authors,
          journal: article.journal,
          publicationDate: article.publicationDate,
          doi: article.doi,
          pmid: article.pmid,
          url: article.url,
          source: article.source,
          publicationType: article.publicationType,
          language: article.language,
          citationCount: article.citationCount,
          altmetricScore: article.altmetricScore,
          references: article.references
        })) || []}
      />
    </div>
  );
}