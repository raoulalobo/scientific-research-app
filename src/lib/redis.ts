import { createClient } from 'redis';

// Configuration du client Redis
const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error', err);
});

// Fonction pour s'assurer que Redis est connecté
export const connectRedis = async () => {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
  return redisClient;
};

// Utilitaires pour le cache
export const cacheService = {
  // Mettre en cache avec TTL
  async set(key: string, value: any, ttlSeconds: number = 3600) {
    const client = await connectRedis();
    await client.setEx(key, ttlSeconds, JSON.stringify(value));
  },

  // Récupérer du cache
  async get<T>(key: string): Promise<T | null> {
    const client = await connectRedis();
    const cached = await client.get(key);
    return cached ? JSON.parse(cached) : null;
  },

  // Supprimer du cache
  async del(key: string) {
    const client = await connectRedis();
    await client.del(key);
  },

  // Vérifier si une clé existe
  async exists(key: string): Promise<boolean> {
    const client = await connectRedis();
    return (await client.exists(key)) === 1;
  },

  // Incrémenter une valeur (utile pour les compteurs)
  async incr(key: string, ttlSeconds: number = 3600): Promise<number> {
    const client = await connectRedis();
    const value = await client.incr(key);
    if (value === 1) {
      await client.expire(key, ttlSeconds);
    }
    return value;
  }
};

// Utilitaires pour les queues (collecte de données en arrière-plan)
export const queueService = {
  // Ajouter une tâche à la queue
  async enqueue(queueName: string, task: any) {
    const client = await connectRedis();
    await client.lPush(`queue:${queueName}`, JSON.stringify(task));
  },

  // Récupérer une tâche de la queue (bloquant)
  async dequeue(queueName: string, timeoutSeconds: number = 10): Promise<any | null> {
    const client = await connectRedis();
    const result = await client.brPop({
      key: `queue:${queueName}`,
      timeout: timeoutSeconds
    });
    return result ? JSON.parse(result.element) : null;
  },

  // Obtenir la taille de la queue
  async size(queueName: string): Promise<number> {
    const client = await connectRedis();
    return await client.lLen(`queue:${queueName}`);
  }
};

export default redisClient;