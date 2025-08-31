'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SearchIcon, CheckCircleIcon, XCircleIcon, ClockIcon } from 'lucide-react';

interface HealthStatus {
  status: string;
  services: {
    apis: { [key: string]: boolean };
    redis: boolean;
    database: boolean;
  };
  summary: {
    total: number;
    healthy: number;
  };
  executionTime: number;
}

interface SearchResult {
  success: boolean;
  data?: {
    articles: any[];
    summary: {
      totalArticles: number;
      executionTime: number;
      servicesUsed: string[];
      errors: Array<{ service: string; error: string }>;
      deduplicationStats?: {
        duplicatesFound: number;
        uniqueArticles: number;
      };
    };
    serviceResults: Array<{
      service: string;
      success: boolean;
      articleCount: number;
      executionTime: number;
      error?: string;
    }>;
  };
  error?: string;
}

export default function TestPage() {
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
  const [searchQuery, setSearchQuery] = useState('machine learning');
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const checkHealth = async () => {
    setIsLoadingHealth(true);
    try {
      const response = await fetch('/api/health');
      const data = await response.json();
      setHealthStatus(data);
    } catch (error) {
      console.error('Health check failed:', error);
      setHealthStatus({
        status: 'error',
        services: { apis: {}, redis: false, database: false },
        summary: { total: 0, healthy: 0 },
        executionTime: 0,
      });
    } finally {
      setIsLoadingHealth(false);
    }
  };

  const performSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    try {
      const response = await fetch(`/api/search?query=${encodeURIComponent(searchQuery)}&limit=5`);
      const data = await response.json();
      setSearchResult(data);
    } catch (error) {
      console.error('Search failed:', error);
      setSearchResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSearching(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600';
      case 'degraded': return 'text-yellow-600';
      case 'error': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getServiceIcon = (isHealthy: boolean) => {
    return isHealthy 
      ? <CheckCircleIcon className="h-4 w-4 text-green-600" />
      : <XCircleIcon className="h-4 w-4 text-red-600" />;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Test des Services d'APIs
          </h1>
          <p className="text-xl text-gray-600">
            Vérifiez la santé des services et testez les fonctionnalités de recherche
          </p>
        </div>

        {/* Health Check Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <ClockIcon className="h-5 w-5 text-orange-600" />
              <span>Vérification de Santé</span>
            </CardTitle>
            <CardDescription>
              Statut des services d'APIs, Redis et PostgreSQL
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              onClick={checkHealth} 
              disabled={isLoadingHealth}
              className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
            >
              {isLoadingHealth ? 'Vérification...' : 'Vérifier la Santé'}
            </Button>

            {healthStatus && (
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <Badge 
                    variant={healthStatus.status === 'healthy' ? 'default' : 'destructive'}
                    className="text-sm"
                  >
                    {healthStatus.status.toUpperCase()}
                  </Badge>
                  <span className="text-sm text-gray-600">
                    {healthStatus.summary.healthy}/{healthStatus.summary.total} services opérationnels
                  </span>
                  <span className="text-sm text-gray-500">
                    ({healthStatus.executionTime}ms)
                  </span>
                </div>

                <Progress 
                  value={(healthStatus.summary.healthy / healthStatus.summary.total) * 100} 
                  className="w-full"
                />

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {/* Services d'APIs */}
                  {Object.entries(healthStatus.services.apis).map(([service, healthy]) => (
                    <div key={service} className="flex items-center space-x-2">
                      {getServiceIcon(healthy)}
                      <span className="text-sm font-medium">{service}</span>
                    </div>
                  ))}
                  
                  {/* Redis */}
                  <div className="flex items-center space-x-2">
                    {getServiceIcon(healthStatus.services.redis)}
                    <span className="text-sm font-medium">Redis</span>
                  </div>
                  
                  {/* Database */}
                  <div className="flex items-center space-x-2">
                    {getServiceIcon(healthStatus.services.database)}
                    <span className="text-sm font-medium">PostgreSQL</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Search Test Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <SearchIcon className="h-5 w-5 text-rose-600" />
              <span>Test de Recherche</span>
            </CardTitle>
            <CardDescription>
              Testez la recherche orchestrée sur tous les services d'APIs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex space-x-4">
              <Input
                placeholder="Entrez votre requête de recherche..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && performSearch()}
                className="flex-1"
              />
              <Button 
                onClick={performSearch} 
                disabled={isSearching || !searchQuery.trim()}
                className="bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600"
              >
                {isSearching ? 'Recherche...' : 'Rechercher'}
              </Button>
            </div>

            {searchResult && (
              <div className="space-y-4">
                {searchResult.success ? (
                  <>
                    {/* Résumé */}
                    <Alert>
                      <AlertDescription>
                        <strong>{searchResult.data?.summary.totalArticles}</strong> articles trouvés 
                        en <strong>{searchResult.data?.summary.executionTime}ms</strong> 
                        depuis <strong>{searchResult.data?.summary.servicesUsed.join(', ')}</strong>
                        {searchResult.data?.summary.deduplicationStats && (
                          <span className="block mt-1 text-sm">
                            Dédoublonnage: {searchResult.data.summary.deduplicationStats.duplicatesFound} doublons supprimés
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>

                    {/* Résultats par service */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {searchResult.data?.serviceResults.map((result) => (
                        <Card key={result.service} className="border-2">
                          <CardHeader className="pb-2">
                            <CardTitle className="flex items-center justify-between text-lg">
                              <span>{result.service}</span>
                              {result.success ? (
                                <CheckCircleIcon className="h-5 w-5 text-green-600" />
                              ) : (
                                <XCircleIcon className="h-5 w-5 text-red-600" />
                              )}
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {result.success ? (
                              <div className="space-y-2">
                                <div className="text-sm">
                                  <strong>{result.articleCount}</strong> articles
                                </div>
                                <div className="text-xs text-gray-500">
                                  {result.executionTime}ms
                                </div>
                              </div>
                            ) : (
                              <div className="text-sm text-red-600">
                                {result.error || 'Erreur inconnue'}
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    {/* Erreurs s'il y en a */}
                    {searchResult.data?.summary.errors && searchResult.data.summary.errors.length > 0 && (
                      <Alert variant="destructive">
                        <AlertDescription>
                          <strong>Erreurs:</strong>
                          <ul className="mt-1 ml-4 list-disc">
                            {searchResult.data.summary.errors.map((error, idx) => (
                              <li key={idx}>
                                <strong>{error.service}:</strong> {error.error}
                              </li>
                            ))}
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Aperçu des articles */}
                    {searchResult.data?.articles && searchResult.data.articles.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-semibold">Aperçu des Articles:</h4>
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {searchResult.data.articles.slice(0, 3).map((article, idx) => (
                            <Card key={idx} className="p-4">
                              <div className="space-y-2">
                                <h5 className="font-medium text-sm">{article.title}</h5>
                                <div className="flex flex-wrap gap-1">
                                  <Badge variant="outline" className="text-xs">
                                    {article.sourceApi}
                                  </Badge>
                                  {article.year && (
                                    <Badge variant="secondary" className="text-xs">
                                      {article.year}
                                    </Badge>
                                  )}
                                  {article.journal && (
                                    <Badge variant="secondary" className="text-xs">
                                      {article.journal}
                                    </Badge>
                                  )}
                                </div>
                                {article.authors && article.authors.length > 0 && (
                                  <p className="text-xs text-gray-600">
                                    Auteurs: {article.authors.slice(0, 3).map((a: any) => a.name).join(', ')}
                                    {article.authors.length > 3 && ' et al.'}
                                  </p>
                                )}
                              </div>
                            </Card>
                          ))}
                          {searchResult.data.articles.length > 3 && (
                            <div className="text-center text-sm text-gray-500">
                              ... et {searchResult.data.articles.length - 3} autres articles
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <Alert variant="destructive">
                    <AlertDescription>
                      <strong>Erreur de recherche:</strong> {searchResult.error}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}