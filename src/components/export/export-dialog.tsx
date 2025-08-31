'use client';

import React, { useState } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  DownloadIcon, 
  FileTextIcon, 
  DatabaseIcon, 
  BookOpenIcon, 
  CodeIcon,
  BarChart3Icon,
  CheckCircleIcon,
  AlertCircleIcon
} from 'lucide-react';
import { ScientificArticle } from '@/lib/types/article-schema';
import { ExportService, ExportConfig, ExportResult, DEFAULT_EXPORT_CONFIGS } from '@/lib/export/export-formats';

/**
 * Composant de dialogue pour l'export d'articles scientifiques
 * Permet la sélection du format et des options d'export
 */

interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  articles: ScientificArticle[];
}

// Définition des formats disponibles avec leurs métadonnées
const EXPORT_FORMATS = [
  {
    key: 'csv',
    name: 'CSV',
    description: 'Tableur Excel/Google Sheets',
    icon: FileTextIcon,
    extension: '.csv',
    useCase: 'Analyse statistique, graphiques',
    color: 'bg-green-100 text-green-800 border-green-200'
  },
  {
    key: 'jsonl',
    name: 'JSONL',
    description: 'JSON Lines pour processing',
    icon: CodeIcon,
    extension: '.jsonl',
    useCase: 'Scripts Python, traitement automatique',
    color: 'bg-blue-100 text-blue-800 border-blue-200'
  },
  {
    key: 'ris',
    name: 'RIS',
    description: 'Zotero, EndNote, Mendeley',
    icon: BookOpenIcon,
    extension: '.ris',
    useCase: 'Gestionnaires de références',
    color: 'bg-purple-100 text-purple-800 border-purple-200'
  },
  {
    key: 'bibtex',
    name: 'BibTeX',
    description: 'LaTeX, documents académiques',
    icon: DatabaseIcon,
    extension: '.bib',
    useCase: 'Thèses, articles LaTeX',
    color: 'bg-orange-100 text-orange-800 border-orange-200'
  }
] as const;

export default function ExportDialog({ isOpen, onClose, articles }: ExportDialogProps) {
  const [selectedFormat, setSelectedFormat] = useState<'csv' | 'jsonl' | 'ris' | 'bibtex'>('csv');
  const [includeAbstracts, setIncludeAbstracts] = useState(true);
  const [includeMetrics, setIncludeMetrics] = useState(true);
  const [includeCitations, setIncludeCitations] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Statistiques des articles à exporter
  const stats = ExportService.generateExportStats(articles);

  /**
   * Gère le processus d'export
   */
  const handleExport = async () => {
    if (articles.length === 0) return;

    setIsExporting(true);
    setExportProgress(0);
    setError(null);
    setExportResult(null);

    try {
      // Configuration d'export
      const config: ExportConfig = {
        format: selectedFormat,
        includeAbstracts,
        includeMetrics,
        includeCitations
      };

      // Simulation du progrès
      const progressInterval = setInterval(() => {
        setExportProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 15;
        });
      }, 200);

      // Export des données
      const result = await ExportService.exportArticles(articles, config);
      
      clearInterval(progressInterval);
      setExportProgress(100);
      setExportResult(result);

      // Déclenchement du téléchargement
      const blob = new Blob([result.content], { type: result.mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

    } catch (err) {
      console.error('Erreur lors de l\'export:', err);
      setError(err instanceof Error ? err.message : 'Erreur inconnue lors de l\'export');
    } finally {
      setIsExporting(false);
    }
  };

  /**
   * Gère la fermeture du dialogue
   */
  const handleClose = () => {
    if (!isExporting) {
      setExportResult(null);
      setError(null);
      setExportProgress(0);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <DownloadIcon className="h-5 w-5 text-orange-600" />
            <span>Exporter les articles</span>
          </DialogTitle>
          <DialogDescription>
            Sélectionnez le format d'export et les options pour télécharger vos {articles.length} articles
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Statistiques rapides */}
          <Card className="border-gray-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center space-x-2">
                <BarChart3Icon className="h-4 w-4" />
                <span>Aperçu de la collection</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Total articles</p>
                  <p className="font-semibold text-lg">{stats.totalArticles}</p>
                </div>
                <div>
                  <p className="text-gray-500">Sources</p>
                  <p className="font-semibold text-lg">{Object.keys(stats.bySource).length}</p>
                </div>
                <div>
                  <p className="text-gray-500">Années couvertes</p>
                  <p className="font-semibold text-lg">{Object.keys(stats.byYear).length}</p>
                </div>
                <div>
                  <p className="text-gray-500">Types d'articles</p>
                  <p className="font-semibold text-lg">{Object.keys(stats.byType).length}</p>
                </div>
              </div>

              {/* Top sources */}
              <div>
                <p className="text-sm text-gray-500 mb-2">Sources principales:</p>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(stats.bySource)
                    .sort(([,a], [,b]) => b - a)
                    .slice(0, 5)
                    .map(([source, count]) => (
                      <Badge key={source} variant="secondary" className="text-xs">
                        {source}: {count}
                      </Badge>
                    ))
                  }
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Sélection du format */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Format d'export</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {EXPORT_FORMATS.map((format) => {
                const Icon = format.icon;
                const isSelected = selectedFormat === format.key;
                
                return (
                  <Card
                    key={format.key}
                    className={`cursor-pointer transition-all hover:shadow-md ${
                      isSelected 
                        ? 'ring-2 ring-orange-500 border-orange-200' 
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => setSelectedFormat(format.key as any)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start space-x-3">
                        <div className={`p-2 rounded-lg ${format.color}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <h4 className="font-semibold">{format.name}</h4>
                            <Badge variant="outline" className="text-xs">
                              {format.extension}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mt-1">
                            {format.description}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {format.useCase}
                          </p>
                        </div>
                        {isSelected && (
                          <CheckCircleIcon className="h-5 w-5 text-orange-600" />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Options d'export */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Options d'export</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeAbstracts"
                  checked={includeAbstracts}
                  onCheckedChange={setIncludeAbstracts}
                />
                <label 
                  htmlFor="includeAbstracts" 
                  className="text-sm font-medium cursor-pointer"
                >
                  Inclure les résumés
                </label>
                <Badge variant="secondary" className="text-xs">
                  +{articles.filter(a => a.abstract).length} disponibles
                </Badge>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeMetrics"
                  checked={includeMetrics}
                  onCheckedChange={setIncludeMetrics}
                />
                <label 
                  htmlFor="includeMetrics" 
                  className="text-sm font-medium cursor-pointer"
                >
                  Inclure les métriques (citations, altmetric)
                </label>
                <Badge variant="secondary" className="text-xs">
                  +{articles.filter(a => a.citationCount || a.altmetricScore).length} avec métriques
                </Badge>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeCitations"
                  checked={includeCitations}
                  onCheckedChange={setIncludeCitations}
                />
                <label 
                  htmlFor="includeCitations" 
                  className="text-sm font-medium cursor-pointer"
                >
                  Inclure les références bibliographiques
                </label>
                <Badge variant="secondary" className="text-xs">
                  +{articles.filter(a => a.references?.length).length} avec références
                </Badge>
              </div>
            </div>
          </div>

          {/* État de l'export */}
          {isExporting && (
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-blue-900">
                      Export en cours...
                    </p>
                    <Progress value={exportProgress} className="mt-2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Résultat de l'export */}
          {exportResult && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <CheckCircleIcon className="h-6 w-6 text-green-600" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-green-900">
                      Export terminé avec succès !
                    </p>
                    <p className="text-xs text-green-700 mt-1">
                      Fichier: {exportResult.filename} ({Math.round(exportResult.size / 1024)} KB)
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Erreur */}
          {error && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <AlertCircleIcon className="h-6 w-6 text-red-600" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-900">
                      Erreur lors de l'export
                    </p>
                    <p className="text-xs text-red-700 mt-1">
                      {error}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isExporting}
            >
              {exportResult ? 'Fermer' : 'Annuler'}
            </Button>
            <Button
              onClick={handleExport}
              disabled={isExporting || articles.length === 0}
              className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600"
            >
              {isExporting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Export en cours...
                </>
              ) : (
                <>
                  <DownloadIcon className="h-4 w-4 mr-2" />
                  Exporter {articles.length} article{articles.length > 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}