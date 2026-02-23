import { createClient, RedisClientType } from 'redis';

class CacheService {
    private client: RedisClientType;
    private isConnected: boolean = false;
    private isDisabled: boolean = false;
    private retryAfter: number = 0;

    constructor() {
        this.client = createClient({
            url: process.env.REDIS_URL || 'redis://localhost:6379',
            socket: {
                connectTimeout: 5000,
                reconnectStrategy: (retries) => {
                    if (retries > 2) {
                        console.log('[Redis] Max retries reached, disabling cache temporarily');
                        this.isDisabled = true;
                        this.retryAfter = Date.now() + 5 * 60 * 1000; // Retry after 5 mins
                        return false;
                    }
                    return 1000;
                }
            }
        });

        this.client.on('error', (err) => {
            console.error('[Redis] Cache Error', err.message);
            if (err.message.includes('ECONNREFUSED')) {
                this.isConnected = false;
                this.isDisabled = true;
                this.retryAfter = Date.now() + 5 * 60 * 1000;
            }
        });

        this.client.on('connect', () => {
            this.isConnected = true;
            this.isDisabled = false;
            console.log('[Redis] Cache Connected');
        });
    }

    async connect() {
        if (this.isDisabled && Date.now() < this.retryAfter) return;
        if (this.isDisabled) this.isDisabled = false; // Reset if timeout passed

        if (!this.isConnected) {
            try {
                await this.client.connect();
            } catch (error) {
                console.error('[Redis] Connection failed, continuing without cache');
                this.isConnected = false;
                this.isDisabled = true;
                this.retryAfter = Date.now() + 5 * 60 * 1000;
            }
        }
    }

    async get<T>(key: string): Promise<T | null> {
        if (this.isDisabled || !this.isConnected) return null;
        try {
            const value = await this.client.get(key);
            return value ? JSON.parse(value) : null;
        } catch (error) {
            console.error(`[Redis] Error getting key ${key}`);
            return null;
        }
    }

    async set(key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
        if (this.isDisabled || !this.isConnected) return;
        try {
            await this.client.set(key, JSON.stringify(value), {
                EX: ttlSeconds
            });
        } catch (error) {
            console.error(`[Redis] Error setting key ${key}`);
        }
    }

    async del(key: string): Promise<void> {
        if (this.isDisabled || !this.isConnected) return;
        try {
            await this.client.del(key);
        } catch (error) {
            console.error(`[Redis] Error deleting key ${key}`);
        }
    }

    async delByPrefix(prefix: string): Promise<void> {
        if (this.isDisabled || !this.isConnected) return;
        try {
            const keys = await this.client.keys(`${prefix}*`);
            if (keys.length > 0) {
                await this.client.del(keys);
                console.log(`[Redis] Invalidated ${keys.length} keys for prefix: ${prefix}`);
            }
        } catch (error) {
            console.error(`[Redis] Error deleting keys with prefix ${prefix}`);
        }
    }
}

export const cacheService = new CacheService();
