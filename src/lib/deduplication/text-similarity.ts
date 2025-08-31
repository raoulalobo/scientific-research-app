// Utilitaires pour la similarité de texte et le matching fuzzy

export class TextSimilarity {
  // Distance de Levenshtein normalisée (0-1)
  static levenshteinSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;

    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1, // deletion
          matrix[j - 1][i] + 1, // insertion
          matrix[j - 1][i - 1] + indicator // substitution
        );
      }
    }

    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : 1 - (matrix[str2.length][str1.length] / maxLength);
  }

  // Similarité Jaccard basée sur les mots
  static jaccardSimilarity(str1: string, str2: string, minWordLength = 3): number {
    if (!str1 || !str2) return 0;

    const words1 = new Set(
      this.normalizeText(str1)
        .split(/\s+/)
        .filter(word => word.length >= minWordLength)
    );
    
    const words2 = new Set(
      this.normalizeText(str2)
        .split(/\s+/)
        .filter(word => word.length >= minWordLength)
    );

    const intersection = new Set([...words1].filter(word => words2.has(word)));
    const union = new Set([...words1, ...words2]);

    return union.size === 0 ? 0 : intersection.size / union.size;
  }

  // Similarité basée sur les n-grammes
  static ngramSimilarity(str1: string, str2: string, n = 3): number {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;

    const ngrams1 = this.getNgrams(this.normalizeText(str1), n);
    const ngrams2 = this.getNgrams(this.normalizeText(str2), n);

    const set1 = new Set(ngrams1);
    const set2 = new Set(ngrams2);

    const intersection = new Set([...set1].filter(ngram => set2.has(ngram)));
    const union = new Set([...set1, ...set2]);

    return union.size === 0 ? 0 : intersection.size / union.size;
  }

  // Similarity composite (combine plusieurs métriques)
  static compositeSimilarity(
    str1: string, 
    str2: string,
    weights = { levenshtein: 0.3, jaccard: 0.4, ngram: 0.3 }
  ): number {
    const levenshtein = this.levenshteinSimilarity(str1, str2);
    const jaccard = this.jaccardSimilarity(str1, str2);
    const ngram = this.ngramSimilarity(str1, str2);

    return (
      levenshtein * weights.levenshtein +
      jaccard * weights.jaccard +
      ngram * weights.ngram
    );
  }

  // Normalisation du texte pour comparaison
  static normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Supprimer la ponctuation
      .replace(/\s+/g, ' ') // Normaliser les espaces
      .trim();
  }

  // Génération de n-grammes
  private static getNgrams(text: string, n: number): string[] {
    const ngrams: string[] = [];
    const cleanText = text.replace(/\s+/g, '');
    
    for (let i = 0; i <= cleanText.length - n; i++) {
      ngrams.push(cleanText.substring(i, i + n));
    }
    
    return ngrams;
  }

  // Comparaison de listes d'auteurs
  static compareAuthorLists(authors1: string[], authors2: string[]): number {
    if (!authors1.length || !authors2.length) return 0;

    const normalizedAuthors1 = authors1.map(a => this.normalizeAuthorName(a));
    const normalizedAuthors2 = authors2.map(a => this.normalizeAuthorName(a));

    // Calculer les correspondances exactes
    const exactMatches = normalizedAuthors1.filter(a1 => 
      normalizedAuthors2.some(a2 => a1 === a2)
    ).length;

    // Calculer les correspondances partielles (nom de famille)
    const partialMatches = normalizedAuthors1.filter(a1 => {
      const lastName1 = a1.split(' ').pop() || '';
      return normalizedAuthors2.some(a2 => {
        const lastName2 = a2.split(' ').pop() || '';
        return lastName1 === lastName2 && lastName1.length > 2;
      });
    }).length;

    const totalAuthors = Math.max(authors1.length, authors2.length);
    
    // Pondérer les correspondances exactes plus fortement
    return (exactMatches * 1.0 + partialMatches * 0.5) / totalAuthors;
  }

  // Normalisation des noms d'auteurs
  private static normalizeAuthorName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .replace(/\b[a-z]\b/g, '') // Supprimer les initiales isolées
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Détection de similarité de titre avec pondération
  static titleSimilarity(title1: string, title2: string): {
    score: number;
    confidence: 'high' | 'medium' | 'low';
    reasons: string[];
  } {
    const reasons: string[] = [];
    
    // Vérification de similarité exacte (après normalisation)
    const normalized1 = this.normalizeText(title1);
    const normalized2 = this.normalizeText(title2);
    
    if (normalized1 === normalized2) {
      return {
        score: 1.0,
        confidence: 'high',
        reasons: ['Titres identiques après normalisation']
      };
    }

    // Calculer différentes métriques de similarité
    const levenshtein = this.levenshteinSimilarity(normalized1, normalized2);
    const jaccard = this.jaccardSimilarity(normalized1, normalized2);
    const ngram = this.ngramSimilarity(normalized1, normalized2);

    // Score composite
    const compositeScore = this.compositeSimilarity(title1, title2);

    // Analyser les raisons de similarité
    if (levenshtein > 0.9) reasons.push('Très faible distance d\'édition');
    if (jaccard > 0.7) reasons.push('Forte similarité de mots-clés');
    if (ngram > 0.8) reasons.push('Forte similarité de caractères');

    // Vérifications spéciales
    const words1 = normalized1.split(/\s+/).filter(w => w.length > 3);
    const words2 = normalized2.split(/\s+/).filter(w => w.length > 3);
    const commonWords = words1.filter(w => words2.includes(w));
    
    if (commonWords.length / Math.min(words1.length, words2.length) > 0.8) {
      reasons.push('Majorité des mots-clés en commun');
    }

    // Déterminer la confiance
    let confidence: 'high' | 'medium' | 'low';
    if (compositeScore > 0.9) {
      confidence = 'high';
    } else if (compositeScore > 0.7) {
      confidence = 'medium';
    } else {
      confidence = 'low';
    }

    return {
      score: compositeScore,
      confidence,
      reasons
    };
  }

  // Détection de dates similaires (tolérance pour les erreurs de saisie)
  static yearSimilarity(year1?: number, year2?: number): number {
    if (!year1 || !year2) return 0;
    if (year1 === year2) return 1;
    
    // Tolérance d'une année (erreurs de saisie courantes)
    const diff = Math.abs(year1 - year2);
    if (diff <= 1) return 0.9;
    if (diff <= 2) return 0.5;
    
    return 0;
  }

  // Détection de journaux similaires
  static journalSimilarity(journal1?: string, journal2?: string): number {
    if (!journal1 || !journal2) return 0;
    
    // Normaliser les noms de journaux (supprimer "The", abréviations communes)
    const normalize = (j: string) => j
      .toLowerCase()
      .replace(/^the\s+/, '')
      .replace(/\s+journal\s*$/, '')
      .replace(/\s+of\s+/, ' ')
      .replace(/[&]/g, 'and')
      .trim();

    const norm1 = normalize(journal1);
    const norm2 = normalize(journal2);

    if (norm1 === norm2) return 1;

    // Utiliser la similarité composite pour les noms de journaux
    return this.compositeSimilarity(norm1, norm2);
  }
}