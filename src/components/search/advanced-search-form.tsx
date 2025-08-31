'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { 
  Search, 
  Plus, 
  Minus, 
  Calendar,
  Database,
  Filter,
  BookOpen,
  Users,
  Activity,
  Target,
  AlertCircle,
  Info
} from 'lucide-react';

// Interface pour les paramètres de recherche avancée
export interface AdvancedSearchParams {
  // Termes de recherche
  keywords: {
    all: string[];      // Tous ces mots (AND)
    any: string[];      // Au moins un de ces mots (OR)  
    exact: string[];    // Phrase exacte
    exclude: string[];  // Exclure ces mots (NOT)
  };
  
  // Critères PICO
  pico: {
    population: string;
    intervention: string;
    comparison: string;
    outcome: string;
  };
  
  // Filtres temporels
  temporal: {
    startYear?: number;
    endYear?: number;
    lastNYears?: number;
  };
  
  // Filtres par source
  sources: {
    openAlex: boolean;
    crossref: boolean;
    pubmed: boolean;
    plos: boolean;
    doaj: boolean;
  };
  
  // Filtres par type de publication
  publicationTypes: string[];
  
  // Filtres par langue
  languages: string[];
  
  // Limites de résultats
  limits: {
    maxResults: number;
    resultsPerSource: number;
  };
  
  // Options avancées
  options: {
    includeAbstracts: boolean;
    includeCitations: boolean;
    includeReferences: boolean;
    includeMetrics: boolean;
    enableFuzzySearch: boolean;
    enableAutoComplete: boolean;
  };
}

const DEFAULT_SEARCH_PARAMS: AdvancedSearchParams = {
  keywords: {
    all: [],
    any: [],
    exact: [],
    exclude: []
  },
  pico: {
    population: '',
    intervention: '',
    comparison: '',
    outcome: ''
  },
  temporal: {},
  sources: {
    openAlex: true,
    crossref: true,
    pubmed: true,
    plos: false,
    doaj: false
  },
  publicationTypes: [],
  languages: ['en'],
  limits: {
    maxResults: 1000,
    resultsPerSource: 200
  },
  options: {
    includeAbstracts: true,
    includeCitations: false,
    includeReferences: false,
    includeMetrics: true,
    enableFuzzySearch: true,
    enableAutoComplete: true
  }
};

interface Props {
  onSearch: (params: AdvancedSearchParams) => void;
  isLoading?: boolean;
  initialParams?: Partial<AdvancedSearchParams>;
}

export default function AdvancedSearchForm({ onSearch, isLoading = false, initialParams }: Props) {
  const [params, setParams] = useState<AdvancedSearchParams>({
    ...DEFAULT_SEARCH_PARAMS,
    ...initialParams
  });
  
  const [activeTab, setActiveTab] = useState('keywords');

  // Mise à jour des paramètres
  const updateParams = <K extends keyof AdvancedSearchParams>(
    section: K,
    updates: Partial<AdvancedSearchParams[K]>
  ) => {
    setParams(prev => ({
      ...prev,
      [section]: { ...prev[section], ...updates }
    }));
  };

  // Gestion des listes de mots-clés
  const addKeyword = (type: keyof AdvancedSearchParams['keywords'], value: string) => {
    if (!value.trim()) return;
    const currentList = params.keywords[type];
    if (!currentList.includes(value.trim())) {
      updateParams('keywords', {
        [type]: [...currentList, value.trim()]
      });
    }
  };

  const removeKeyword = (type: keyof AdvancedSearchParams['keywords'], index: number) => {
    const currentList = params.keywords[type];
    updateParams('keywords', {
      [type]: currentList.filter((_, i) => i !== index)
    });
  };

  // Validation et soumission
  const handleSubmit = () => {
    // Validation de base
    const hasKeywords = Object.values(params.keywords).some(list => list.length > 0);
    const hasPico = Object.values(params.pico).some(field => field.trim() !== '');
    
    if (!hasKeywords && !hasPico) {
      alert('Veuillez saisir au moins un terme de recherche ou critère PICO');
      return;
    }

    onSearch(params);
  };

  // Génération d'une prévisualisation de la requête
  const generateQueryPreview = () => {
    const parts: string[] = [];
    
    if (params.keywords.all.length > 0) {
      parts.push(`(${params.keywords.all.join(' AND ')})`);
    }
    
    if (params.keywords.any.length > 0) {
      parts.push(`(${params.keywords.any.join(' OR ')})`);
    }
    
    if (params.keywords.exact.length > 0) {
      parts.push(params.keywords.exact.map(phrase => `"${phrase}"`).join(' AND '));
    }
    
    if (params.keywords.exclude.length > 0) {
      parts.push(`NOT (${params.keywords.exclude.join(' OR ')})`);
    }
    
    return parts.join(' AND ') || 'Aucune requête définie';
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Recherche Avancée</h2>
          <p className="text-gray-600 mt-1">
            Configurez votre recherche multicritères pour collecter des articles scientifiques
          </p>
        </div>
        <Button 
          onClick={handleSubmit} 
          disabled={isLoading}
          size="lg"
          className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
        >
          <Search className="h-4 w-4 mr-2" />
          {isLoading ? 'Recherche en cours...' : 'Lancer la recherche'}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="keywords">Mots-clés</TabsTrigger>
          <TabsTrigger value="pico">Critères PICO</TabsTrigger>
          <TabsTrigger value="filters">Filtres</TabsTrigger>
          <TabsTrigger value="sources">Sources</TabsTrigger>
          <TabsTrigger value="advanced">Avancé</TabsTrigger>
        </TabsList>

        {/* Onglet Mots-clés */}
        <TabsContent value="keywords" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5" />
                Termes de recherche
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Tous ces mots (AND) */}
              <div>
                <Label className="text-base font-semibold">Tous ces mots (AND)</Label>
                <p className="text-sm text-gray-600 mb-2">Les articles doivent contenir tous ces termes</p>
                <KeywordInput 
                  placeholder="intelligence artificielle, diagnostic médical..."
                  onAdd={(value) => addKeyword('all', value)}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {params.keywords.all.map((keyword, index) => (
                    <Badge key={index} variant="default" className="bg-blue-100 text-blue-800">
                      {keyword}
                      <button 
                        onClick={() => removeKeyword('all', index)}
                        className="ml-1 text-blue-600 hover:text-blue-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Au moins un de ces mots (OR) */}
              <div>
                <Label className="text-base font-semibold">Au moins un de ces mots (OR)</Label>
                <p className="text-sm text-gray-600 mb-2">Les articles peuvent contenir n'importe lequel de ces termes</p>
                <KeywordInput 
                  placeholder="traitement, thérapie, soin..."
                  onAdd={(value) => addKeyword('any', value)}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {params.keywords.any.map((keyword, index) => (
                    <Badge key={index} variant="default" className="bg-green-100 text-green-800">
                      {keyword}
                      <button 
                        onClick={() => removeKeyword('any', index)}
                        className="ml-1 text-green-600 hover:text-green-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Phrase exacte */}
              <div>
                <Label className="text-base font-semibold">Phrase exacte</Label>
                <p className="text-sm text-gray-600 mb-2">Rechercher cette phrase exacte dans les articles</p>
                <KeywordInput 
                  placeholder="machine learning in healthcare"
                  onAdd={(value) => addKeyword('exact', value)}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {params.keywords.exact.map((keyword, index) => (
                    <Badge key={index} variant="default" className="bg-purple-100 text-purple-800">
                      "{keyword}"
                      <button 
                        onClick={() => removeKeyword('exact', index)}
                        className="ml-1 text-purple-600 hover:text-purple-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Exclure ces mots */}
              <div>
                <Label className="text-base font-semibold">Exclure ces mots (NOT)</Label>
                <p className="text-sm text-gray-600 mb-2">Exclure les articles contenant ces termes</p>
                <KeywordInput 
                  placeholder="animal, rat, souris..."
                  onAdd={(value) => addKeyword('exclude', value)}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {params.keywords.exclude.map((keyword, index) => (
                    <Badge key={index} variant="default" className="bg-red-100 text-red-800">
                      NOT {keyword}
                      <button 
                        onClick={() => removeKeyword('exclude', index)}
                        className="ml-1 text-red-600 hover:text-red-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Onglet PICO */}
        <TabsContent value="pico" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Critères PICO
              </CardTitle>
              <p className="text-sm text-gray-600">
                Définissez votre question de recherche selon le modèle PICO (Population, Intervention, Comparison, Outcome)
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="text-base font-semibold flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Population
                  </Label>
                  <p className="text-sm text-gray-600 mb-2">Qui sont les sujets d'étude ?</p>
                  <Textarea
                    value={params.pico.population}
                    onChange={(e) => updateParams('pico', { population: e.target.value })}
                    placeholder="Ex: Patients adultes diabétiques de type 2..."
                    className="min-h-[80px]"
                  />
                </div>

                <div>
                  <Label className="text-base font-semibold flex items-center gap-2">
                    <Activity className="h-4 w-4" />
                    Intervention
                  </Label>
                  <p className="text-sm text-gray-600 mb-2">Quelle intervention est étudiée ?</p>
                  <Textarea
                    value={params.pico.intervention}
                    onChange={(e) => updateParams('pico', { intervention: e.target.value })}
                    placeholder="Ex: Traitement par intelligence artificielle..."
                    className="min-h-[80px]"
                  />
                </div>

                <div>
                  <Label className="text-base font-semibold flex items-center gap-2">
                    <Filter className="h-4 w-4" />
                    Comparaison
                  </Label>
                  <p className="text-sm text-gray-600 mb-2">À quoi est-elle comparée ?</p>
                  <Textarea
                    value={params.pico.comparison}
                    onChange={(e) => updateParams('pico', { comparison: e.target.value })}
                    placeholder="Ex: Soins standards, placebo..."
                    className="min-h-[80px]"
                  />
                </div>

                <div>
                  <Label className="text-base font-semibold flex items-center gap-2">
                    <Target className="h-4 w-4" />
                    Outcome (Résultat)
                  </Label>
                  <p className="text-sm text-gray-600 mb-2">Quel est le résultat mesuré ?</p>
                  <Textarea
                    value={params.pico.outcome}
                    onChange={(e) => updateParams('pico', { outcome: e.target.value })}
                    placeholder="Ex: Précision diagnostique, taux de guérison..."
                    className="min-h-[80px]"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Onglet Filtres */}
        <TabsContent value="filters" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Filtres temporels */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Période de publication
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Année de début</Label>
                    <Input
                      type="number"
                      min="1900"
                      max={new Date().getFullYear()}
                      value={params.temporal.startYear || ''}
                      onChange={(e) => updateParams('temporal', { 
                        startYear: e.target.value ? parseInt(e.target.value) : undefined 
                      })}
                      placeholder="2020"
                    />
                  </div>
                  <div>
                    <Label>Année de fin</Label>
                    <Input
                      type="number"
                      min="1900"
                      max={new Date().getFullYear()}
                      value={params.temporal.endYear || ''}
                      onChange={(e) => updateParams('temporal', { 
                        endYear: e.target.value ? parseInt(e.target.value) : undefined 
                      })}
                      placeholder="2024"
                    />
                  </div>
                </div>
                <div>
                  <Label>Ou dernières X années</Label>
                  <Select 
                    value={params.temporal.lastNYears?.toString() || ''}
                    onValueChange={(value) => updateParams('temporal', { 
                      lastNYears: value && value !== 'all' ? parseInt(value) : undefined,
                      startYear: undefined,
                      endYear: undefined
                    })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes les années</SelectItem>
                      <SelectItem value="1">1 an</SelectItem>
                      <SelectItem value="2">2 ans</SelectItem>
                      <SelectItem value="5">5 ans</SelectItem>
                      <SelectItem value="10">10 ans</SelectItem>
                      <SelectItem value="20">20 ans</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Types de publication */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Types de publication
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    'Article de recherche',
                    'Revue systématique',
                    'Méta-analyse',
                    'Essai clinique',
                    'Étude de cas',
                    'Article de revue',
                    'Éditorial',
                    'Lettre à l\'éditeur'
                  ].map(type => (
                    <div key={type} className="flex items-center space-x-2">
                      <Checkbox
                        checked={Array.isArray(params.publicationTypes) && params.publicationTypes.includes(type)}
                        onCheckedChange={(checked) => {
                          const currentTypes = Array.isArray(params.publicationTypes) ? params.publicationTypes : [];
                          let newTypes: string[];
                          if (checked) {
                            newTypes = [...currentTypes, type];
                          } else {
                            newTypes = currentTypes.filter(t => t !== type);
                          }
                          setParams(prev => ({
                            ...prev,
                            publicationTypes: newTypes
                          }));
                        }}
                      />
                      <Label className="text-sm">{type}</Label>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Onglet Sources */}
        <TabsContent value="sources" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Sources de données
              </CardTitle>
              <p className="text-sm text-gray-600">
                Sélectionnez les bases de données à interroger
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { key: 'openAlex', name: 'OpenAlex', description: 'Catalogue scientifique ouvert global', recommended: true },
                  { key: 'crossref', name: 'Crossref', description: 'Métadonnées bibliographiques', recommended: true },
                  { key: 'pubmed', name: 'PubMed', description: 'Base biomédicale MEDLINE', recommended: true },
                  { key: 'plos', name: 'PLOS', description: 'Publications en libre accès PLOS', recommended: false },
                  { key: 'doaj', name: 'DOAJ', description: 'Répertoire des revues ouvertes', recommended: false }
                ].map(source => (
                  <div key={source.key} className="flex items-start space-x-3 p-3 border rounded-lg">
                    <Checkbox
                      checked={params.sources[source.key as keyof typeof params.sources]}
                      onCheckedChange={(checked) => updateParams('sources', { 
                        [source.key]: !!checked 
                      })}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Label className="font-semibold">{source.name}</Label>
                        {source.recommended && (
                          <Badge variant="secondary" className="text-xs">Recommandé</Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">{source.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Onglet Avancé */}
        <TabsContent value="advanced" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Limites */}
            <Card>
              <CardHeader>
                <CardTitle>Limites de résultats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Maximum de résultats total</Label>
                  <Input
                    type="number"
                    min="10"
                    max="10000"
                    value={params.limits.maxResults}
                    onChange={(e) => updateParams('limits', { 
                      maxResults: parseInt(e.target.value) || 1000 
                    })}
                  />
                </div>
                <div>
                  <Label>Résultats par source</Label>
                  <Input
                    type="number"
                    min="10"
                    max="1000"
                    value={params.limits.resultsPerSource}
                    onChange={(e) => updateParams('limits', { 
                      resultsPerSource: parseInt(e.target.value) || 200 
                    })}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Options */}
            <Card>
              <CardHeader>
                <CardTitle>Options avancées</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { key: 'includeAbstracts', label: 'Inclure les résumés', description: 'Collecter les résumés des articles' },
                    { key: 'includeMetrics', label: 'Inclure les métriques', description: 'Citations, impact factor, etc.' },
                    { key: 'enableFuzzySearch', label: 'Recherche approximative', description: 'Tolérer les fautes de frappe' },
                    { key: 'enableAutoComplete', label: 'Auto-complétion', description: 'Suggestions de termes' }
                  ].map(option => (
                    <div key={option.key} className="flex items-start space-x-3">
                      <Checkbox
                        checked={params.options[option.key as keyof typeof params.options]}
                        onCheckedChange={(checked) => updateParams('options', { 
                          [option.key]: !!checked 
                        })}
                      />
                      <div>
                        <Label className="text-sm font-medium">{option.label}</Label>
                        <p className="text-xs text-gray-600">{option.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Prévisualisation de la requête */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-5 w-5" />
            Prévisualisation de la requête
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-gray-50 p-4 rounded-lg font-mono text-sm">
            {generateQueryPreview()}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Composant pour saisir des mots-clés
interface KeywordInputProps {
  placeholder: string;
  onAdd: (value: string) => void;
}

function KeywordInput({ placeholder, onAdd }: KeywordInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd(value);
    setValue('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="flex-1"
      />
      <Button type="submit" size="sm" disabled={!value.trim()}>
        <Plus className="h-4 w-4" />
      </Button>
    </form>
  );
}