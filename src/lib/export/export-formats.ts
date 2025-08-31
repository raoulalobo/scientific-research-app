import { ScientificArticle } from '@/lib/types/article-schema';

/**
 * Service de gestion des exports dans différents formats bibliographiques
 * Supporte CSV, JSONL, RIS et BibTeX pour une compatibilité maximale
 */

// Interface pour la configuration d'export
export interface ExportConfig {
  format: 'csv' | 'jsonl' | 'ris' | 'bibtex';
  includeAbstracts: boolean;
  includeMetrics: boolean;
  includeCitations: boolean;
  selectedFields?: string[];
}

// Interface pour le résultat d'export
export interface ExportResult {
  content: string;
  filename: string;
  mimeType: string;
  size: number;
}

export class ExportService {
  /**
   * Exporte les articles dans le format spécifié
   */
  static async exportArticles(
    articles: ScientificArticle[], 
    config: ExportConfig
  ): Promise<ExportResult> {
    switch (config.format) {
      case 'csv':
        return this.exportToCSV(articles, config);
      case 'jsonl':
        return this.exportToJSONL(articles, config);
      case 'ris':
        return this.exportToRIS(articles, config);
      case 'bibtex':
        return this.exportToBibTeX(articles, config);
      default:
        throw new Error(`Format d'export non supporté: ${config.format}`);
    }
  }

  /**
   * Export au format CSV pour l'analyse statistique
   */
  private static exportToCSV(articles: ScientificArticle[], config: ExportConfig): ExportResult {
    const headers = [
      'id', 'title', 'authors', 'journal', 'publication_date', 'doi', 'pmid',
      'source', 'publication_type', 'language', 'url'
    ];

    // Ajout conditionnel des champs selon la configuration
    if (config.includeAbstracts) headers.push('abstract');
    if (config.includeMetrics) headers.push('citation_count', 'altmetric_score');
    if (config.includeCitations) headers.push('references_count');

    const rows = [headers.join(',')];

    articles.forEach(article => {
      const row = [
        this.escapeCsvValue(article.id || ''),
        this.escapeCsvValue(article.title || ''),
        this.escapeCsvValue(article.authors?.map(a => a.name).join('; ') || ''),
        this.escapeCsvValue(article.journal?.name || ''),
        this.escapeCsvValue(article.publicationDate || ''),
        this.escapeCsvValue(article.doi || ''),
        this.escapeCsvValue(article.pmid?.toString() || ''),
        this.escapeCsvValue(article.source || ''),
        this.escapeCsvValue(article.publicationType || ''),
        this.escapeCsvValue(article.language || ''),
        this.escapeCsvValue(article.url || '')
      ];

      if (config.includeAbstracts) {
        row.push(this.escapeCsvValue(article.abstract || ''));
      }
      if (config.includeMetrics) {
        row.push(
          this.escapeCsvValue(article.citationCount?.toString() || '0'),
          this.escapeCsvValue(article.altmetricScore?.toString() || '0')
        );
      }
      if (config.includeCitations) {
        row.push(this.escapeCsvValue(article.references?.length?.toString() || '0'));
      }

      rows.push(row.join(','));
    });

    const content = rows.join('\n');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    
    return {
      content,
      filename: `scientific_articles_${timestamp}.csv`,
      mimeType: 'text/csv',
      size: content.length
    };
  }

  /**
   * Export au format JSONL pour le processing programmatique
   */
  private static exportToJSONL(articles: ScientificArticle[], config: ExportConfig): ExportResult {
    const lines = articles.map(article => {
      // Créer une copie de l'article avec les champs sélectionnés
      const exportArticle: any = { ...article };

      // Filtrer selon la configuration
      if (!config.includeAbstracts) delete exportArticle.abstract;
      if (!config.includeMetrics) {
        delete exportArticle.citationCount;
        delete exportArticle.altmetricScore;
      }
      if (!config.includeCitations) delete exportArticle.references;

      return JSON.stringify(exportArticle);
    });

    const content = lines.join('\n');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    
    return {
      content,
      filename: `scientific_articles_${timestamp}.jsonl`,
      mimeType: 'application/jsonl',
      size: content.length
    };
  }

  /**
   * Export au format RIS pour Zotero/EndNote
   */
  private static exportToRIS(articles: ScientificArticle[], config: ExportConfig): ExportResult {
    const risEntries = articles.map(article => {
      const lines = [];
      
      // Type de publication
      const publicationType = this.getRISType(article.publicationType);
      lines.push(`TY  - ${publicationType}`);
      
      // Titre
      if (article.title) {
        lines.push(`TI  - ${article.title}`);
      }
      
      // Auteurs
      article.authors?.forEach(author => {
        lines.push(`AU  - ${author.name}`);
      });
      
      // Journal
      if (article.journal?.name) {
        lines.push(`JO  - ${article.journal.name}`);
      }
      
      // Date de publication
      if (article.publicationDate) {
        const year = new Date(article.publicationDate).getFullYear();
        lines.push(`PY  - ${year}`);
      }
      
      // DOI
      if (article.doi) {
        lines.push(`DO  - ${article.doi}`);
      }
      
      // PMID
      if (article.pmid) {
        lines.push(`AN  - ${article.pmid}`);
      }
      
      // Abstract
      if (config.includeAbstracts && article.abstract) {
        lines.push(`AB  - ${article.abstract}`);
      }
      
      // URL
      if (article.url) {
        lines.push(`UR  - ${article.url}`);
      }
      
      // Language
      if (article.language) {
        lines.push(`LA  - ${article.language}`);
      }
      
      // Fin d'entrée
      lines.push('ER  - ');
      
      return lines.join('\n');
    });

    const content = risEntries.join('\n\n');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    
    return {
      content,
      filename: `scientific_articles_${timestamp}.ris`,
      mimeType: 'application/x-research-info-systems',
      size: content.length
    };
  }

  /**
   * Export au format BibTeX pour LaTeX
   */
  private static exportToBibTeX(articles: ScientificArticle[], config: ExportConfig): ExportResult {
    const bibEntries = articles.map((article, index) => {
      // Générer une clé BibTeX unique
      const firstAuthor = article.authors?.[0]?.name?.split(' ').pop()?.toLowerCase() || 'unknown';
      const year = article.publicationDate ? new Date(article.publicationDate).getFullYear() : 'nodate';
      const key = `${firstAuthor}${year}_${index + 1}`;
      
      const fields = [];
      
      // Titre
      if (article.title) {
        fields.push(`  title={${this.escapeBibTeX(article.title)}}`);
      }
      
      // Auteurs
      if (article.authors && article.authors.length > 0) {
        const authors = article.authors.map(a => a.name).join(' and ');
        fields.push(`  author={${this.escapeBibTeX(authors)}}`);
      }
      
      // Journal
      if (article.journal?.name) {
        fields.push(`  journal={${this.escapeBibTeX(article.journal.name)}}`);
      }
      
      // Année
      if (article.publicationDate) {
        const year = new Date(article.publicationDate).getFullYear();
        fields.push(`  year={${year}}`);
      }
      
      // DOI
      if (article.doi) {
        fields.push(`  doi={${article.doi}}`);
      }
      
      // URL
      if (article.url) {
        fields.push(`  url={${article.url}}`);
      }
      
      // Abstract
      if (config.includeAbstracts && article.abstract) {
        fields.push(`  abstract={${this.escapeBibTeX(article.abstract)}}`);
      }
      
      // Language
      if (article.language) {
        fields.push(`  language={${article.language}}`);
      }
      
      // Note avec les métriques
      if (config.includeMetrics && (article.citationCount || article.altmetricScore)) {
        const metrics = [];
        if (article.citationCount) metrics.push(`Citations: ${article.citationCount}`);
        if (article.altmetricScore) metrics.push(`Altmetric: ${article.altmetricScore}`);
        fields.push(`  note={${metrics.join(', ')}}`);
      }
      
      const entryType = this.getBibTeXType(article.publicationType);
      return `@${entryType}{${key},\n${fields.join(',\n')}\n}`;
    });

    const content = bibEntries.join('\n\n');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    
    return {
      content,
      filename: `scientific_articles_${timestamp}.bib`,
      mimeType: 'application/x-bibtex',
      size: content.length
    };
  }

  /**
   * Fonctions utilitaires pour l'échappement et la conversion
   */

  private static escapeCsvValue(value: string): string {
    if (!value) return '';
    // Échapper les guillemets et entourer de guillemets si nécessaire
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private static escapeBibTeX(value: string): string {
    if (!value) return '';
    return value
      .replace(/\\/g, '\\\\')
      .replace(/{/g, '\\{')
      .replace(/}/g, '\\}')
      .replace(/\$/g, '\\$')
      .replace(/%/g, '\\%')
      .replace(/&/g, '\\&')
      .replace(/#/g, '\\#')
      .replace(/\^/g, '\\^')
      .replace(/_/g, '\\_')
      .replace(/~/g, '\\~');
  }

  private static getRISType(publicationType?: string): string {
    const typeMap: Record<string, string> = {
      'research-article': 'JOUR',
      'review-article': 'JOUR',
      'case-study': 'CASE',
      'editorial': 'EDTR',
      'letter': 'NEWS',
      'conference-paper': 'CONF',
      'book': 'BOOK',
      'book-chapter': 'CHAP',
      'thesis': 'THES',
      'report': 'RPRT'
    };
    
    return typeMap[publicationType || ''] || 'JOUR';
  }

  private static getBibTeXType(publicationType?: string): string {
    const typeMap: Record<string, string> = {
      'research-article': 'article',
      'review-article': 'article',
      'case-study': 'article',
      'editorial': 'misc',
      'letter': 'misc',
      'conference-paper': 'inproceedings',
      'book': 'book',
      'book-chapter': 'incollection',
      'thesis': 'phdthesis',
      'report': 'techreport'
    };
    
    return typeMap[publicationType || ''] || 'article';
  }

  /**
   * Génère un aperçu des statistiques d'export
   */
  static generateExportStats(articles: ScientificArticle[]): {
    totalArticles: number;
    bySource: Record<string, number>;
    byYear: Record<string, number>;
    byType: Record<string, number>;
    languages: Record<string, number>;
  } {
    const stats = {
      totalArticles: articles.length,
      bySource: {} as Record<string, number>,
      byYear: {} as Record<string, number>,
      byType: {} as Record<string, number>,
      languages: {} as Record<string, number>
    };

    articles.forEach(article => {
      // Par source
      const source = article.source || 'unknown';
      stats.bySource[source] = (stats.bySource[source] || 0) + 1;

      // Par année
      const year = article.publicationDate 
        ? new Date(article.publicationDate).getFullYear().toString()
        : 'unknown';
      stats.byYear[year] = (stats.byYear[year] || 0) + 1;

      // Par type
      const type = article.publicationType || 'unknown';
      stats.byType[type] = (stats.byType[type] || 0) + 1;

      // Par langue
      const lang = article.language || 'unknown';
      stats.languages[lang] = (stats.languages[lang] || 0) + 1;
    });

    return stats;
  }
}

// Export par défaut des configurations communes
export const DEFAULT_EXPORT_CONFIGS: Record<string, ExportConfig> = {
  csv_basic: {
    format: 'csv',
    includeAbstracts: false,
    includeMetrics: true,
    includeCitations: false
  },
  csv_complete: {
    format: 'csv',
    includeAbstracts: true,
    includeMetrics: true,
    includeCitations: true
  },
  jsonl_full: {
    format: 'jsonl',
    includeAbstracts: true,
    includeMetrics: true,
    includeCitations: true
  },
  ris_zotero: {
    format: 'ris',
    includeAbstracts: true,
    includeMetrics: false,
    includeCitations: false
  },
  bibtex_latex: {
    format: 'bibtex',
    includeAbstracts: false,
    includeMetrics: true,
    includeCitations: false
  }
};