import { NextRequest, NextResponse } from 'next/server';
import { apiOrchestrator } from '@/lib/api-orchestrator-instance';
import { SearchQuery } from '@/lib/api-services/types';
import { z } from 'zod';

// Schéma de validation pour les paramètres de recherche
const searchSchema = z.object({
  query: z.string().min(1, 'Query is required'),
  limit: z.number().int().min(1).max(1000).optional().default(20),
  offset: z.number().int().min(0).optional().default(0),
  services: z.array(z.string()).optional(),
  filters: z.object({
    year: z.object({
      min: z.number().int().min(1900).optional(),
      max: z.number().int().max(new Date().getFullYear()).optional(),
    }).optional(),
    journal: z.string().optional(),
    author: z.string().optional(),
    doi: z.string().optional(),
  }).optional(),
  enableDeduplication: z.boolean().optional().default(true),
  enableEnrichment: z.boolean().optional().default(true),
});

// Route GET pour les recherches
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Extraire et valider les paramètres
    const params = {
      query: searchParams.get('query') || '',
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 20,
      offset: searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : 0,
      services: searchParams.get('services')?.split(','),
      enableDeduplication: searchParams.get('dedup') !== 'false',
      enableEnrichment: searchParams.get('enrich') !== 'false',
      filters: {
        year: {
          min: searchParams.get('year_min') ? parseInt(searchParams.get('year_min')!) : undefined,
          max: searchParams.get('year_max') ? parseInt(searchParams.get('year_max')!) : undefined,
        },
        journal: searchParams.get('journal') || undefined,
        author: searchParams.get('author') || undefined,
        doi: searchParams.get('doi') || undefined,
      }
    };

    // Valider les paramètres
    const validatedParams = searchSchema.parse(params);
    
    console.log(`API Search request: "${validatedParams.query}" with filters:`, validatedParams.filters);
    if (validatedParams.filters?.year?.min || validatedParams.filters?.year?.max) {
      console.log(`Date filtering enabled: ${validatedParams.filters.year.min || 'no min'} to ${validatedParams.filters.year.max || 'no max'}`);
    }

    // Construire la query de recherche
    const searchQuery: SearchQuery = {
      query: validatedParams.query,
      limit: validatedParams.limit,
      offset: validatedParams.offset,
      filters: validatedParams.filters,
    };

    // Configuration de l'orchestrateur
    const config = {
      enabledServices: validatedParams.services || ['OpenAlex', 'Crossref', 'PubMed'],
      enableDeduplication: validatedParams.enableDeduplication,
      enableEnrichment: validatedParams.enableEnrichment,
      parallelExecution: true,
      maxConcurrentRequests: 3,
      timeoutMs: 30000,
    };

    // Exécuter la recherche orchestrée
    const result = await apiOrchestrator.searchAll(searchQuery, config);

    // Formater la réponse
    const response = {
      success: true,
      data: {
        articles: result.combinedArticles,
        summary: result.summary,
        serviceResults: result.results.map(r => ({
          service: r.service,
          success: r.success,
          articleCount: r.articles.length,
          totalResults: r.totalResults,
          executionTime: r.executionTime,
          error: r.error?.message,
        })),
      },
      meta: {
        query: validatedParams.query,
        totalArticles: result.summary.totalArticles,
        executionTime: result.summary.executionTime,
        servicesUsed: result.summary.servicesUsed,
        hasErrors: result.summary.errors.length > 0,
      },
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Search API error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid parameters',
          details: error.errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        details: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}

// Route POST pour les recherches complexes
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Valider le body
    const validatedParams = searchSchema.parse(body);
    
    console.log(`API POST Search request: "${validatedParams.query}"`);

    // Construire la query de recherche
    const searchQuery: SearchQuery = {
      query: validatedParams.query,
      limit: validatedParams.limit,
      offset: validatedParams.offset,
      filters: validatedParams.filters,
    };

    // Configuration de l'orchestrateur
    const config = {
      enabledServices: validatedParams.services || ['OpenAlex', 'Crossref', 'PubMed'],
      enableDeduplication: validatedParams.enableDeduplication,
      enableEnrichment: validatedParams.enableEnrichment,
      parallelExecution: true,
      maxConcurrentRequests: 3,
      timeoutMs: 45000, // Plus de temps pour les requêtes POST complexes
    };

    // Exécuter la recherche orchestrée
    const result = await apiOrchestrator.searchAll(searchQuery, config);

    // Formater la réponse détaillée
    const response = {
      success: true,
      data: {
        articles: result.combinedArticles,
        summary: result.summary,
        serviceResults: result.results,
        deduplicationDetails: result.summary.deduplicationStats,
      },
      meta: {
        query: validatedParams.query,
        totalArticles: result.summary.totalArticles,
        executionTime: result.summary.executionTime,
        servicesUsed: result.summary.servicesUsed,
        errors: result.summary.errors,
        config,
      },
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Search POST API error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request body',
          details: error.errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        details: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}