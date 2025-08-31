'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Search,
  CheckCircle,
  AlertCircle,
  Clock,
  ArrowRight,
  Database,
  FileText,
  TrendingUp,
  DownloadIcon
} from 'lucide-react';

import AdvancedSearchForm, { AdvancedSearchParams } from '@/components/search/advanced-search-form';
import { NormalizedArticle } from '@/lib/api-services/types';
import { useEffect } from 'react';
import ExportDialog from '@/components/export/export-dialog';
import { ScientificArticle } from '@/lib/types/article-schema';

// États de la recherche
type SearchState = 'form' | 'searching' | 'results' | 'error';

// Résultats de la collecte
interface CollectionResults {
  articles: NormalizedArticle[];
  summary: {
    totalArticles: number;
    totalResults: number;
    servicesUsed: string[];
    executionTime: number;
    errors: Array<{ service: string; error: string }>;
    deduplicationStats?: {
      duplicatesFound: number;
      uniqueArticles: number;
    };
  };
  searchParams: AdvancedSearchParams;
}

export default function SearchPage() {
  const [searchState, setSearchState] = useState<SearchState>('form');
  const [searchProgress, setSearchProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [results, setResults] = useState<CollectionResults | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [initialSearchParams, setInitialSearchParams] = useState<Partial<AdvancedSearchParams> | undefined>();
  const [projectInfo, setProjectInfo] = useState<any>(null);
  const [showExportDialog, setShowExportDialog] = useState(false);

  // Charger les paramètres de recherche depuis un projet si applicable
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const fromProject = urlParams.get('from') === 'project';
    
    if (fromProject) {
      // Récupérer les paramètres de recherche depuis sessionStorage
      const searchParamsStr = sessionStorage.getItem('projectSearchParams');
      const projectDataStr = sessionStorage.getItem('currentProject');
      
      if (searchParamsStr) {
        try {
          const searchParams = JSON.parse(searchParamsStr);
          setInitialSearchParams(searchParams);
          console.log('Paramètres de recherche chargés depuis le projet:', searchParams);
        } catch (error) {
          console.error('Erreur lors du chargement des paramètres de recherche:', error);
        }
      }
      
      if (projectDataStr) {
        try {
          const projectData = JSON.parse(projectDataStr);
          setProjectInfo(projectData);
        } catch (error) {
          console.error('Erreur lors du chargement des données du projet:', error);
        }
      }
    }
  }, []);

  // Conversion des paramètres avancés vers le format de l'API
  const convertToApiQuery = (params: AdvancedSearchParams) => {
    // Construire la requête principale à partir des mots-clés
    const queryParts: string[] = [];
    
    // Tous ces mots (AND)
    if (params.keywords.all.length > 0) {
      queryParts.push(params.keywords.all.join(' '));
    }
    
    // Au moins un de ces mots (OR) - pour simplifier, on les ajoute aussi
    if (params.keywords.any.length > 0) {
      queryParts.push(params.keywords.any.join(' '));
    }
    
    // Phrases exactes
    if (params.keywords.exact.length > 0) {
      queryParts.push(params.keywords.exact.map(phrase => `"${phrase}"`).join(' '));
    }
    
    // Ajouter les critères PICO s'ils sont renseignés
    const picoTerms: string[] = [];
    if (params.pico.population) picoTerms.push(params.pico.population);
    if (params.pico.intervention) picoTerms.push(params.pico.intervention);
    if (params.pico.comparison) picoTerms.push(params.pico.comparison);
    if (params.pico.outcome) picoTerms.push(params.pico.outcome);
    
    if (picoTerms.length > 0) {
      queryParts.push(picoTerms.join(' '));
    }
    
    const mainQuery = queryParts.join(' ').trim();
    
    // Construire les filtres temporels
    const yearFilters: any = {};
    if (params.temporal.startYear) yearFilters.min = params.temporal.startYear;
    if (params.temporal.endYear) yearFilters.max = params.temporal.endYear;
    if (params.temporal.lastNYears) {
      const currentYear = new Date().getFullYear();
      yearFilters.min = currentYear - params.temporal.lastNYears;
      yearFilters.max = currentYear;
    }
    
    return {
      query: mainQuery,
      limit: params.limits.resultsPerSource,
      year: yearFilters
    };
  };

  // Lancer la recherche
  const handleSearch = async (params: AdvancedSearchParams) => {
    setSearchState('searching');
    setError(null);
    setSearchProgress(0);
    
    try {
      // Convertir les paramètres
      const apiQuery = convertToApiQuery(params);
      
      if (!apiQuery.query || apiQuery.query.trim() === '') {
        throw new Error('Aucun terme de recherche fourni');
      }
      
      // Simuler les étapes de progression
      const steps = [
        'Préparation de la requête...',
        'Interrogation des APIs...',
        'Collecte des résultats...',
        'Normalisation des données...',
        'Dédoublonnage...',
        'Enrichissement...',
        'Finalisation...'
      ];
      
      for (let i = 0; i < steps.length; i++) {
        setCurrentStep(steps[i]);
        setSearchProgress((i / steps.length) * 80); // Jusqu'à 80%
        
        // Petite pause pour l'effet visuel
        if (i < steps.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
      
      setCurrentStep('Exécution de la recherche...');
      setSearchProgress(85);
      
      // Appel à l'API
      const searchParams: any = {
        query: apiQuery.query,
        limit: apiQuery.limit.toString()
      };
      
      // Ajouter les filtres de date si définis
      if (apiQuery.year.min) {
        searchParams.year_min = apiQuery.year.min.toString();
      }
      if (apiQuery.year.max) {
        searchParams.year_max = apiQuery.year.max.toString();
      }
      
      const response = await fetch('/api/search?' + new URLSearchParams(searchParams));
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erreur lors de la recherche');
      }
      
      const data = await response.json();
      
      setSearchProgress(100);
      setCurrentStep('Recherche terminée !');
      
      // Traiter les résultats avec vérification défensive
      const articles = data.data?.articles || data.articles || [];
      const meta = data.meta || {};
      
      console.log('API Response structure:', data);
      console.log('Articles found:', articles.length);
      
      const collectionResults: CollectionResults = {
        articles: articles,
        summary: {
          totalArticles: articles.length,
          totalResults: meta.totalArticles || articles.length,
          servicesUsed: meta.servicesUsed || ['OpenAlex', 'Crossref', 'PubMed'],
          executionTime: meta.executionTime || 0,
          errors: data.data?.summary?.errors || [],
          deduplicationStats: data.data?.summary?.deduplicationStats
        },
        searchParams: params
      };
      
      setResults(collectionResults);
      setSearchState('results');
      
    } catch (err) {
      console.error('Erreur de recherche:', err);
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
      setSearchState('error');
    }
  };

  // Démarrer le screening
  const startScreening = () => {
    if (!results) return;
    
    // Stocker les résultats dans sessionStorage pour les passer au screening
    sessionStorage.setItem('searchResults', JSON.stringify(results));
    
    // Naviguer vers le screening
    window.location.href = '/screening?from=search';
  };

  // Nouvelle recherche
  const startNewSearch = () => {
    setSearchState('form');
    setResults(null);
    setError(null);
    setSearchProgress(0);
    setCurrentStep('');
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* En-tête */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {projectInfo ? `Projet: ${projectInfo.config.general.name}` : 'Recherche Scientifique'}
          </h1>
          <p className="text-gray-600 mt-2">
            {projectInfo 
              ? `${projectInfo.config.general.type.replace('_', ' ')} - ${projectInfo.config.general.domain}`
              : 'Collectez des articles depuis plusieurs bases de données scientifiques'
            }
          </p>
        </div>
        
        {searchState === 'results' && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={startNewSearch}>
              Nouvelle recherche
            </Button>
            <Button 
              onClick={startScreening}
              className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
            >
              <ArrowRight className="h-4 w-4 mr-2" />
              Commencer le screening
            </Button>
          </div>
        )}
      </div>

      {/* Interface selon l'état */}
      {searchState === 'form' && (
        <AdvancedSearchForm 
          onSearch={handleSearch} 
          initialParams={initialSearchParams}
        />
      )}

      {searchState === 'searching' && (
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardContent className="p-8 text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-orange-600 mx-auto mb-6"></div>
              <h3 className="text-xl font-semibold mb-2">Recherche en cours</h3>
              <p className="text-gray-600 mb-6">{currentStep}</p>
              <Progress value={searchProgress} className="w-full" />
              <p className="text-sm text-gray-500 mt-2">{searchProgress.toFixed(0)}%</p>
            </CardContent>
          </Card>
        </div>
      )}

      {searchState === 'error' && (
        <div className="max-w-2xl mx-auto">
          <Alert className="border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              <div className="font-medium mb-2">Erreur lors de la recherche</div>
              <div>{error}</div>
            </AlertDescription>
          </Alert>
          <div className="text-center mt-4">
            <Button onClick={startNewSearch}>
              Réessayer
            </Button>
          </div>
        </div>
      )}

      {searchState === 'results' && results && (
        <div className="space-y-6">
          {/* Résumé de la collecte */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Collecte terminée avec succès
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-center">
                <div>
                  <div className="text-2xl font-bold text-orange-600">{results.summary.totalArticles}</div>
                  <div className="text-sm text-gray-600">Articles collectés</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-rose-600">{results.summary.servicesUsed.length}</div>
                  <div className="text-sm text-gray-600">Sources utilisées</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-600">
                    {(results.summary.executionTime / 1000).toFixed(1)}s
                  </div>
                  <div className="text-sm text-gray-600">Temps d'exécution</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-600">
                    {results.summary.deduplicationStats ? 
                      results.summary.deduplicationStats.duplicatesFound : 0}
                  </div>
                  <div className="text-sm text-gray-600">Doublons supprimés</div>
                </div>
              </div>
              
              {/* Sources utilisées */}
              <div className="mt-6">
                <h4 className="font-medium mb-3">Sources interrogées :</h4>
                <div className="flex flex-wrap gap-2">
                  {results.summary.servicesUsed.map(service => (
                    <Badge key={service} variant="secondary">
                      <Database className="h-3 w-3 mr-1" />
                      {service}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Erreurs éventuelles */}
              {results.summary.errors.length > 0 && (
                <div className="mt-6">
                  <Alert className="border-yellow-200 bg-yellow-50">
                    <AlertCircle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription className="text-yellow-800">
                      <div className="font-medium mb-2">Avertissements :</div>
                      <ul className="text-sm space-y-1">
                        {results.summary.errors.map((error, index) => (
                          <li key={index}>• {error.service}: {error.error}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Aperçu des articles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Aperçu des articles collectés
              </CardTitle>
              <p className="text-sm text-gray-600">
                Voici un échantillon des articles trouvés. Cliquez sur "Commencer le screening" pour débuter l'évaluation systématique.
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {results.articles.slice(0, 5).map((article, index) => (
                  <div key={article.id || `article-${index}`} className="border-l-4 border-orange-200 pl-4 py-2">
                    <h4 className="font-medium text-lg mb-2">{article.title}</h4>
                    <div className="flex flex-wrap gap-2 text-sm text-gray-600 mb-2">
                      <span>
                        <strong>Auteurs:</strong> {article.authors.map(a => a.name).slice(0, 3).join(', ')}
                        {article.authors.length > 3 && ` et ${article.authors.length - 3} autres`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                      {article.journal && <span><strong>Journal:</strong> {article.journal}</span>}
                      {article.year && <span><strong>Année:</strong> {article.year}</span>}
                      {article.doi && <span><strong>DOI:</strong> {article.doi}</span>}
                    </div>
                    <div className="mt-2">
                      <Badge variant="outline" className="text-xs">
                        {article.sourceApi}
                      </Badge>
                    </div>
                  </div>
                ))}
                
                {results.articles.length > 5 && (
                  <div className="text-center text-sm text-gray-600 pt-4 border-t">
                    ... et {results.articles.length - 5} autres articles
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Prochaines étapes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Prochaines étapes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-semibold text-orange-600">1</span>
                  </div>
                  <div>
                    <h4 className="font-medium">Screening systématique</h4>
                    <p className="text-sm text-gray-600">
                      Évaluez chaque article selon vos critères d'inclusion/exclusion
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-rose-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-semibold text-rose-600">2</span>
                  </div>
                  <div>
                    <h4 className="font-medium">Export des résultats</h4>
                    <p className="text-sm text-gray-600">
                      Exportez vos articles sélectionnés dans différents formats (CSV, RIS, BibTeX)
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-semibold text-blue-600">3</span>
                  </div>
                  <div>
                    <h4 className="font-medium">Analyse et rédaction</h4>
                    <p className="text-sm text-gray-600">
                      Utilisez vos résultats pour votre revue systématique ou méta-analyse
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="mt-6 pt-6 border-t">
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button 
                    onClick={startScreening}
                    size="lg"
                    className="flex-1 bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
                  >
                    <ArrowRight className="h-4 w-4 mr-2" />
                    Commencer le screening des {results.summary.totalArticles} articles
                  </Button>
                  
                  <Button
                    onClick={() => setShowExportDialog(true)}
                    size="lg"
                    variant="outline"
                    className="flex-1 sm:flex-none"
                  >
                    <DownloadIcon className="h-4 w-4 mr-2" />
                    Exporter les articles ({results.summary.totalArticles})
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Dialogue d'export */}
      <ExportDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
        articles={results?.articles?.map(article => ({
          id: article.id,
          title: article.title,
          abstract: article.abstract,
          authors: article.authors,
          journal: article.journal,
          publicationDate: article.publicationDate,
          doi: article.doi,
          pmid: article.pmid,
          url: article.url,
          source: article.sourceApi,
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