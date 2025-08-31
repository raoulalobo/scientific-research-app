'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import ProjectWizard, { ProjectConfig } from '@/components/project/project-wizard';
import { AdvancedSearchParams } from '@/components/search/advanced-search-form';

export default function NewProjectPage() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);

  // Conversion de la configuration du projet vers les paramètres de recherche
  const convertProjectToSearchParams = (config: ProjectConfig): AdvancedSearchParams => {
    // Construire les mots-clés à partir de la configuration du projet
    const allKeywords = [
      ...config.research.keywords,
      // Ajouter les termes PICO comme mots-clés supplémentaires
      ...(config.research.population ? config.research.population.split(' ').filter(w => w.length > 3) : []),
      ...(config.research.intervention ? config.research.intervention.split(' ').filter(w => w.length > 3) : []),
      ...(config.research.outcome ? config.research.outcome.split(' ').filter(w => w.length > 3) : [])
    ].filter(Boolean);

    return {
      keywords: {
        all: config.research.keywords.slice(0, 3), // Les premiers mots-clés principaux
        any: config.research.keywords.slice(3), // Les autres mots-clés
        exact: [], // Aucune phrase exacte par défaut
        exclude: [] // Aucun terme exclu par défaut
      },
      pico: {
        population: config.research.population,
        intervention: config.research.intervention,
        comparison: config.research.comparison,
        outcome: config.research.outcome
      },
      temporal: {
        startYear: config.methodology.timeframe.start,
        endYear: config.methodology.timeframe.end
      },
      sources: {
        openAlex: config.methodology.databases.includes('OpenAlex'),
        crossref: config.methodology.databases.includes('Crossref'),
        pubmed: config.methodology.databases.includes('PubMed'),
        plos: config.methodology.databases.includes('PLOS'),
        doaj: config.methodology.databases.includes('DOAJ')
      },
      publicationTypes: config.methodology.studyTypes,
      languages: ['en', 'fr'], // Par défaut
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
  };

  // Finaliser la création du projet
  const handleProjectComplete = async (config: ProjectConfig) => {
    setIsCreating(true);
    
    try {
      console.log('Configuration du projet créé:', config);
      
      // Dans une vraie application, on sauvegarderait le projet en base
      // Pour le moment, on stocke temporairement dans sessionStorage
      const projectData = {
        id: `project_${Date.now()}`,
        config,
        createdAt: new Date().toISOString(),
        status: 'created'
      };
      
      sessionStorage.setItem('currentProject', JSON.stringify(projectData));
      
      // Convertir vers les paramètres de recherche et les stocker aussi
      const searchParams = convertProjectToSearchParams(config);
      sessionStorage.setItem('projectSearchParams', JSON.stringify(searchParams));
      
      // Simuler un délai de création
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Rediriger vers la page de recherche avec les paramètres pré-remplis
      router.push('/search?from=project');
      
    } catch (error) {
      console.error('Erreur lors de la création du projet:', error);
      alert('Erreur lors de la création du projet. Veuillez réessayer.');
    } finally {
      setIsCreating(false);
    }
  };

  // Annuler la création
  const handleCancel = () => {
    router.push('/');
  };

  if (isCreating) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 to-rose-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Création du projet en cours...
          </h2>
          <p className="text-gray-600">
            Configuration de votre environnement de recherche
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 py-8">
      <ProjectWizard 
        onComplete={handleProjectComplete}
        onCancel={handleCancel}
      />
    </div>
  );
}