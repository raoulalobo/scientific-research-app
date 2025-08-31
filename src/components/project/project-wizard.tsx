'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { 
  FolderPlus,
  Users,
  Target,
  Search,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Calendar,
  Database
} from 'lucide-react';

import { CriteriaBuilder } from '@/lib/screening/criteria-builder';
import { WORKFLOW_TEMPLATES } from '@/lib/screening';

// Interface pour les données du projet
export interface ProjectConfig {
  // Informations générales
  general: {
    name: string;
    description: string;
    domain: string;
    type: 'systematic_review' | 'scoping_review' | 'rapid_review' | 'meta_analysis';
    language: string;
  };
  
  // Équipe
  team: {
    leadResearcher: string;
    researchers: string[];
    reviewers: string[];
    institution: string;
  };
  
  // Question de recherche (PICO)
  research: {
    question: string;
    population: string;
    intervention: string;
    comparison: string;
    outcome: string;
    keywords: string[];
  };
  
  // Méthodologie
  methodology: {
    inclusionCriteria: string[];
    exclusionCriteria: string[];
    databases: string[];
    timeframe: {
      start?: number;
      end?: number;
    };
    studyTypes: string[];
  };
  
  // Workflow
  workflow: {
    template: string;
    phases: string[];
    duplicateReviewers: boolean;
    blindReviewing: boolean;
    consensusThreshold: number;
  };
}

const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  general: {
    name: '',
    description: '',
    domain: '',
    type: 'systematic_review',
    language: 'fr'
  },
  team: {
    leadResearcher: '',
    researchers: [],
    reviewers: [],
    institution: ''
  },
  research: {
    question: '',
    population: '',
    intervention: '',
    comparison: '',
    outcome: '',
    keywords: []
  },
  methodology: {
    inclusionCriteria: [],
    exclusionCriteria: [],
    databases: ['OpenAlex', 'Crossref', 'PubMed'],
    timeframe: {},
    studyTypes: []
  },
  workflow: {
    template: 'systematic_medical',
    phases: ['title', 'abstract', 'fulltext'],
    duplicateReviewers: true,
    blindReviewing: false,
    consensusThreshold: 80
  }
};

interface Props {
  onComplete: (config: ProjectConfig) => void;
  onCancel?: () => void;
}

export default function ProjectWizard({ onComplete, onCancel }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const [config, setConfig] = useState<ProjectConfig>(DEFAULT_PROJECT_CONFIG);

  const steps = [
    { 
      title: 'Informations générales', 
      icon: FolderPlus,
      description: 'Nom, type et domaine du projet' 
    },
    { 
      title: 'Équipe de recherche', 
      icon: Users,
      description: 'Chercheurs et reviewers' 
    },
    { 
      title: 'Question de recherche', 
      icon: Target,
      description: 'Critères PICO et mots-clés' 
    },
    { 
      title: 'Méthodologie', 
      icon: Search,
      description: 'Critères et sources' 
    },
    { 
      title: 'Workflow', 
      icon: CheckCircle,
      description: 'Configuration du processus' 
    }
  ];

  // Mise à jour de la configuration
  const updateConfig = <K extends keyof ProjectConfig>(
    section: K,
    updates: Partial<ProjectConfig[K]>
  ) => {
    setConfig(prev => ({
      ...prev,
      [section]: { ...prev[section], ...updates }
    }));
  };

  // Navigation
  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  // Validation du formulaire
  const isStepValid = (step: number): boolean => {
    switch (step) {
      case 0:
        return !!(config.general.name && config.general.domain && config.general.type);
      case 1:
        return !!(config.team.leadResearcher && config.team.reviewers.length > 0);
      case 2:
        return !!(config.research.question && config.research.keywords.length > 0);
      case 3:
        return config.methodology.databases.length > 0;
      case 4:
        return true; // Toujours valide
      default:
        return true;
    }
  };

  // Ajouter un élément à une liste
  const addToList = <K extends keyof ProjectConfig>(
    section: K, 
    field: string, 
    value: string
  ) => {
    if (!value.trim()) return;
    
    const currentList = (config[section] as any)[field] || [];
    if (!currentList.includes(value.trim())) {
      updateConfig(section, {
        [field]: [...currentList, value.trim()]
      });
    }
  };

  // Supprimer un élément d'une liste
  const removeFromList = <K extends keyof ProjectConfig>(
    section: K, 
    field: string, 
    index: number
  ) => {
    const currentList = (config[section] as any)[field] || [];
    updateConfig(section, {
      [field]: currentList.filter((_: any, i: number) => i !== index)
    });
  };

  // Finaliser le projet
  const handleComplete = () => {
    console.log('Configuration du projet:', config);
    onComplete(config);
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* En-tête avec progression */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Nouveau Projet de Recherche
        </h1>
        <p className="text-gray-600 mb-6">
          Configurez votre projet de revue systématique étape par étape
        </p>
        
        {/* Indicateur de progression */}
        <div className="flex items-center justify-between mb-6">
          {steps.map((step, index) => (
            <div
              key={index}
              className={`flex items-center ${
                index !== steps.length - 1 ? 'flex-1' : ''
              }`}
            >
              <div className="flex items-center">
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full ${
                    index <= currentStep
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {index < currentStep ? (
                    <CheckCircle className="h-5 w-5" />
                  ) : (
                    React.createElement(step.icon, { className: "h-5 w-5" })
                  )}
                </div>
                <div className="ml-3 hidden md:block">
                  <div
                    className={`text-sm font-medium ${
                      index <= currentStep ? 'text-orange-600' : 'text-gray-500'
                    }`}
                  >
                    {step.title}
                  </div>
                  <div className="text-xs text-gray-500">{step.description}</div>
                </div>
              </div>
              
              {index !== steps.length - 1 && (
                <div
                  className={`hidden md:block flex-1 h-0.5 mx-4 ${
                    index < currentStep ? 'bg-orange-500' : 'bg-gray-200'
                  }`}
                />
              )}
            </div>
          ))}
        </div>
        
        <Progress value={((currentStep + 1) / steps.length) * 100} className="h-2" />
      </div>

      {/* Contenu des étapes */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {React.createElement(steps[currentStep].icon, { className: "h-5 w-5" })}
            {steps[currentStep].title}
          </CardTitle>
          <p className="text-sm text-gray-600">{steps[currentStep].description}</p>
        </CardHeader>
        <CardContent className="space-y-6">
          
          {/* Étape 1: Informations générales */}
          {currentStep === 0 && (
            <div className="space-y-6">
              <div>
                <Label htmlFor="projectName">Nom du projet *</Label>
                <Input
                  id="projectName"
                  value={config.general.name}
                  onChange={(e) => updateConfig('general', { name: e.target.value })}
                  placeholder="Ex: Efficacité de l'IA en diagnostic médical"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={config.general.description}
                  onChange={(e) => updateConfig('general', { description: e.target.value })}
                  placeholder="Décrivez brièvement l'objectif de votre revue systématique..."
                  className="mt-1 min-h-[80px]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="domain">Domaine de recherche *</Label>
                  <Select
                    value={config.general.domain}
                    onValueChange={(value) => updateConfig('general', { domain: value })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Sélectionner un domaine..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="medicine">Médecine</SelectItem>
                      <SelectItem value="psychology">Psychologie</SelectItem>
                      <SelectItem value="education">Éducation</SelectItem>
                      <SelectItem value="engineering">Ingénierie</SelectItem>
                      <SelectItem value="computer_science">Informatique</SelectItem>
                      <SelectItem value="social_sciences">Sciences sociales</SelectItem>
                      <SelectItem value="environmental">Environnement</SelectItem>
                      <SelectItem value="other">Autre</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="type">Type de revue *</Label>
                  <Select
                    value={config.general.type}
                    onValueChange={(value) => updateConfig('general', { type: value as any })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Type de revue..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="systematic_review">Revue systématique</SelectItem>
                      <SelectItem value="scoping_review">Scoping review</SelectItem>
                      <SelectItem value="rapid_review">Revue rapide</SelectItem>
                      <SelectItem value="meta_analysis">Méta-analyse</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {/* Étape 2: Équipe */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <Label htmlFor="leadResearcher">Chercheur principal *</Label>
                <Input
                  id="leadResearcher"
                  value={config.team.leadResearcher}
                  onChange={(e) => updateConfig('team', { leadResearcher: e.target.value })}
                  placeholder="Nom du chercheur principal"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="institution">Institution</Label>
                <Input
                  id="institution"
                  value={config.team.institution}
                  onChange={(e) => updateConfig('team', { institution: e.target.value })}
                  placeholder="Université, laboratoire, hôpital..."
                  className="mt-1"
                />
              </div>

              <div>
                <Label>Reviewers *</Label>
                <p className="text-sm text-gray-600 mb-2">
                  Ajoutez les personnes qui participeront au screening
                </p>
                <div className="space-y-2">
                  <AddItemInput
                    placeholder="Nom du reviewer"
                    onAdd={(value) => addToList('team', 'reviewers', value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    {config.team.reviewers.map((reviewer, index) => (
                      <Badge key={index} variant="secondary" className="pr-1">
                        {reviewer}
                        <button
                          onClick={() => removeFromList('team', 'reviewers', index)}
                          className="ml-2 text-gray-500 hover:text-gray-700"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Étape 3: Question de recherche */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <Label htmlFor="researchQuestion">Question de recherche *</Label>
                <Textarea
                  id="researchQuestion"
                  value={config.research.question}
                  onChange={(e) => updateConfig('research', { question: e.target.value })}
                  placeholder="Formulez votre question de recherche principale..."
                  className="mt-1 min-h-[80px]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="population">Population (P)</Label>
                  <Textarea
                    id="population"
                    value={config.research.population}
                    onChange={(e) => updateConfig('research', { population: e.target.value })}
                    placeholder="Qui sont les sujets d'étude ?"
                    className="mt-1 min-h-[60px]"
                  />
                </div>

                <div>
                  <Label htmlFor="intervention">Intervention (I)</Label>
                  <Textarea
                    id="intervention"
                    value={config.research.intervention}
                    onChange={(e) => updateConfig('research', { intervention: e.target.value })}
                    placeholder="Quelle intervention ?"
                    className="mt-1 min-h-[60px]"
                  />
                </div>

                <div>
                  <Label htmlFor="comparison">Comparaison (C)</Label>
                  <Textarea
                    id="comparison"
                    value={config.research.comparison}
                    onChange={(e) => updateConfig('research', { comparison: e.target.value })}
                    placeholder="Comparé à quoi ?"
                    className="mt-1 min-h-[60px]"
                  />
                </div>

                <div>
                  <Label htmlFor="outcome">Outcome (O)</Label>
                  <Textarea
                    id="outcome"
                    value={config.research.outcome}
                    onChange={(e) => updateConfig('research', { outcome: e.target.value })}
                    placeholder="Quels résultats mesurés ?"
                    className="mt-1 min-h-[60px]"
                  />
                </div>
              </div>

              <div>
                <Label>Mots-clés principaux *</Label>
                <p className="text-sm text-gray-600 mb-2">
                  Ajoutez les termes clés pour votre recherche
                </p>
                <AddItemInput
                  placeholder="intelligence artificielle"
                  onAdd={(value) => addToList('research', 'keywords', value)}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {config.research.keywords.map((keyword, index) => (
                    <Badge key={index} variant="default" className="pr-1">
                      {keyword}
                      <button
                        onClick={() => removeFromList('research', 'keywords', index)}
                        className="ml-2 text-white hover:text-gray-200"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Étape 4: Méthodologie */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <Label>Sources de données *</Label>
                <p className="text-sm text-gray-600 mb-3">
                  Sélectionnez les bases de données à interroger
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { key: 'OpenAlex', label: 'OpenAlex', recommended: true },
                    { key: 'Crossref', label: 'Crossref', recommended: true },
                    { key: 'PubMed', label: 'PubMed', recommended: true },
                    { key: 'PLOS', label: 'PLOS', recommended: false },
                    { key: 'DOAJ', label: 'DOAJ', recommended: false }
                  ].map(db => (
                    <div key={db.key} className="flex items-center space-x-2 p-2 border rounded">
                      <Checkbox
                        checked={config.methodology.databases.includes(db.key)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            updateConfig('methodology', {
                              databases: [...config.methodology.databases, db.key]
                            });
                          } else {
                            updateConfig('methodology', {
                              databases: config.methodology.databases.filter(d => d !== db.key)
                            });
                          }
                        }}
                      />
                      <div>
                        <Label className="text-sm font-medium">{db.label}</Label>
                        {db.recommended && (
                          <Badge variant="secondary" className="ml-1 text-xs">Rec.</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label>Période temporelle</Label>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <Label className="text-sm">Année de début</Label>
                    <Input
                      type="number"
                      value={config.methodology.timeframe.start || ''}
                      onChange={(e) => updateConfig('methodology', {
                        timeframe: {
                          ...config.methodology.timeframe,
                          start: e.target.value ? parseInt(e.target.value) : undefined
                        }
                      })}
                      placeholder="2020"
                    />
                  </div>
                  <div>
                    <Label className="text-sm">Année de fin</Label>
                    <Input
                      type="number"
                      value={config.methodology.timeframe.end || ''}
                      onChange={(e) => updateConfig('methodology', {
                        timeframe: {
                          ...config.methodology.timeframe,
                          end: e.target.value ? parseInt(e.target.value) : undefined
                        }
                      })}
                      placeholder="2024"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Étape 5: Workflow */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div>
                <Label>Template de workflow</Label>
                <Select
                  value={config.workflow.template}
                  onValueChange={(value) => updateConfig('workflow', { template: value })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(WORKFLOW_TEMPLATES).map(([key, template]) => (
                      <SelectItem key={key} value={key}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-600 mt-1">
                  {WORKFLOW_TEMPLATES[config.workflow.template as keyof typeof WORKFLOW_TEMPLATES]?.description}
                </p>
              </div>

              <div>
                <Label>Options de reviewing</Label>
                <div className="space-y-3 mt-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={config.workflow.duplicateReviewers}
                      onCheckedChange={(checked) => 
                        updateConfig('workflow', { duplicateReviewers: !!checked })
                      }
                    />
                    <Label className="text-sm">Reviewing en double (recommandé)</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={config.workflow.blindReviewing}
                      onCheckedChange={(checked) => 
                        updateConfig('workflow', { blindReviewing: !!checked })
                      }
                    />
                    <Label className="text-sm">Reviewing aveugle</Label>
                  </div>
                </div>
              </div>

              <div>
                <Label>Récapitulatif du projet</Label>
                <div className="bg-gray-50 p-4 rounded-lg mt-2 space-y-2 text-sm">
                  <div><strong>Nom:</strong> {config.general.name}</div>
                  <div><strong>Type:</strong> {config.general.type.replace('_', ' ')}</div>
                  <div><strong>Domaine:</strong> {config.general.domain}</div>
                  <div><strong>Chercheur principal:</strong> {config.team.leadResearcher}</div>
                  <div><strong>Reviewers:</strong> {config.team.reviewers.length}</div>
                  <div><strong>Bases de données:</strong> {config.methodology.databases.join(', ')}</div>
                  <div><strong>Mots-clés:</strong> {config.research.keywords.join(', ')}</div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between">
        <div>
          {currentStep > 0 && (
            <Button variant="outline" onClick={prevStep}>
              <ChevronLeft className="h-4 w-4 mr-2" />
              Précédent
            </Button>
          )}
        </div>

        <div className="flex gap-2">
          {onCancel && (
            <Button variant="ghost" onClick={onCancel}>
              Annuler
            </Button>
          )}
          
          {currentStep < steps.length - 1 ? (
            <Button 
              onClick={nextStep}
              disabled={!isStepValid(currentStep)}
              className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
            >
              Suivant
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <Button 
              onClick={handleComplete}
              disabled={!isStepValid(currentStep)}
              className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Créer le projet
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// Composant pour ajouter des éléments à une liste
interface AddItemInputProps {
  placeholder: string;
  onAdd: (value: string) => void;
}

function AddItemInput({ placeholder, onAdd }: AddItemInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onAdd(value.trim());
      setValue('');
    }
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
        Ajouter
      </Button>
    </form>
  );
}