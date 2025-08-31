import { NextResponse } from 'next/server';
import { apiOrchestrator } from '@/lib/api-orchestrator-instance';
import { connectRedis } from '@/lib/redis';
import { db } from '@/lib/db';

// Route GET pour vérifier la santé de tous les services
export async function GET() {
  try {
    const startTime = Date.now();
    
    // Vérifier la santé des services d'APIs
    console.log('Checking API services health...');
    const apiHealth = await apiOrchestrator.healthCheck();
    
    // Vérifier Redis
    console.log('Checking Redis connection...');
    let redisHealth = false;
    try {
      const redisClient = await connectRedis();
      await redisClient.ping();
      redisHealth = true;
    } catch (error) {
      console.error('Redis health check failed:', error);
      redisHealth = false;
    }

    // Vérifier PostgreSQL
    console.log('Checking PostgreSQL connection...');
    let dbHealth = false;
    try {
      // Simple query pour vérifier la connexion
      await db.execute('SELECT 1 as test');
      dbHealth = true;
    } catch (error) {
      console.error('Database health check failed:', error);
      dbHealth = false;
    }

    const executionTime = Date.now() - startTime;

    // Calculer le statut global
    const allHealthy = Object.values(apiHealth).every(h => h) && redisHealth && dbHealth;

    const response = {
      status: allHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      executionTime,
      services: {
        apis: apiHealth,
        redis: redisHealth,
        database: dbHealth,
      },
      summary: {
        total: Object.keys(apiHealth).length + 2, // APIs + Redis + DB
        healthy: Object.values(apiHealth).filter(h => h).length + 
                (redisHealth ? 1 : 0) + (dbHealth ? 1 : 0),
      },
    };

    const statusCode = allHealthy ? 200 : 503;
    return NextResponse.json(response, { status: statusCode });

  } catch (error) {
    console.error('Health check error:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
        services: {
          apis: {},
          redis: false,
          database: false,
        },
      },
      { status: 500 }
    );
  }
}

// Route POST pour un health check détaillé avec tests
export async function POST() {
  try {
    const startTime = Date.now();
    const testResults: { [key: string]: any } = {};

    // Test des APIs avec une recherche simple
    console.log('Testing API services with sample search...');
    try {
      const searchStats = await apiOrchestrator.getSearchStatistics('cancer');
      testResults.apiSearch = {
        success: true,
        estimatedResults: searchStats.estimatedResults,
        executionTime: searchStats.executionTime,
      };
    } catch (error) {
      testResults.apiSearch = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test Redis avec set/get
    console.log('Testing Redis operations...');
    try {
      const redisClient = await connectRedis();
      const testKey = `health-check-${Date.now()}`;
      const testValue = 'test-value';
      
      await redisClient.set(testKey, testValue, { EX: 60 });
      const retrievedValue = await redisClient.get(testKey);
      await redisClient.del(testKey);
      
      testResults.redis = {
        success: retrievedValue === testValue,
        operations: ['set', 'get', 'del'],
      };
    } catch (error) {
      testResults.redis = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test PostgreSQL avec une requête sur la table users
    console.log('Testing PostgreSQL operations...');
    try {
      const result = await db.execute('SELECT COUNT(*) as user_count FROM users');
      testResults.database = {
        success: true,
        userCount: result.rows[0].user_count,
        operation: 'count_users',
      };
    } catch (error) {
      testResults.database = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    const executionTime = Date.now() - startTime;
    const allTestsPassed = Object.values(testResults).every((test: any) => test.success);

    const response = {
      status: allTestsPassed ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      executionTime,
      detailedTests: testResults,
      summary: {
        testsRun: Object.keys(testResults).length,
        testsPassed: Object.values(testResults).filter((test: any) => test.success).length,
      },
    };

    const statusCode = allTestsPassed ? 200 : 503;
    return NextResponse.json(response, { status: statusCode });

  } catch (error) {
    console.error('Detailed health check error:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}