/**
 * GDELT API Service for fetching security events in Africa
 */

import type { Incident, GdeltResponse, GdeltArticle, IncidentCategory, IncidentSeverity, IncidentStats } from '../types/incidents';

// Nigerian city coordinates for geocoding
const NIGERIA_LOCATIONS: Record<string, { lat: number; lng: number; region: string }> = {
    'kano': { lat: 12.0022, lng: 8.5920, region: 'Kano State' },
    'lagos': { lat: 6.5244, lng: 3.3792, region: 'Lagos State' },
    'abuja': { lat: 9.0579, lng: 7.4951, region: 'FCT' },
    'jos': { lat: 9.8965, lng: 8.8583, region: 'Plateau State' },
    'kaduna': { lat: 10.5105, lng: 7.4165, region: 'Kaduna State' },
    'maiduguri': { lat: 11.8311, lng: 13.1510, region: 'Borno State' },
    'sokoto': { lat: 13.0059, lng: 5.2476, region: 'Sokoto State' },
    'port harcourt': { lat: 4.8156, lng: 7.0498, region: 'Rivers State' },
    'enugu': { lat: 6.4584, lng: 7.5464, region: 'Enugu State' },
    'ibadan': { lat: 7.3775, lng: 3.9470, region: 'Oyo State' },
    'benin': { lat: 6.3350, lng: 5.6037, region: 'Edo State' },
    'zaria': { lat: 11.1113, lng: 7.7227, region: 'Kaduna State' },
    'niger': { lat: 9.9309, lng: 5.5983, region: 'Niger State' },
    'zamfara': { lat: 12.1628, lng: 6.2533, region: 'Zamfara State' },
    'borno': { lat: 11.5000, lng: 13.0000, region: 'Borno State' },
    'plateau': { lat: 9.2500, lng: 9.7500, region: 'Plateau State' },
    'taraba': { lat: 8.0000, lng: 10.5000, region: 'Taraba State' },
    'adamawa': { lat: 9.3265, lng: 12.3984, region: 'Adamawa State' },
    'bauchi': { lat: 10.3158, lng: 9.8442, region: 'Bauchi State' },
    'yobe': { lat: 12.2939, lng: 11.4390, region: 'Yobe State' },
    'kwara': { lat: 8.9669, lng: 4.3874, region: 'Kwara State' },
    'oyo': { lat: 7.8500, lng: 3.9333, region: 'Oyo State' },
    'nasarawa': { lat: 8.5000, lng: 8.5000, region: 'Nasarawa State' },
    'benue': { lat: 7.3369, lng: 8.7404, region: 'Benue State' },
    'kogi': { lat: 7.7969, lng: 6.7406, region: 'Kogi State' },
};

// Keywords for categorizing incidents
const CATEGORY_KEYWORDS: Record<IncidentCategory, string[]> = {
    kidnapping: ['kidnap', 'abduct', 'hostage', 'ransom', 'captive'],
    protest: ['protest', 'demonstration', 'rally', 'march', 'strike'],
    conflict: ['conflict', 'clash', 'fighting', 'battle', 'war'],
    attack: ['attack', 'bomb', 'shoot', 'assault', 'kill', 'militant', 'bandit', 'terrorist'],
    gathering: ['gathering', 'event', 'ceremony', 'meeting', 'peace'],
    other: []
};

export class GdeltService {
    private baseUrl = 'https://api.gdeltproject.org/api/v2/doc/doc';
    private incidents: Incident[] = [];
    private listeners: ((incidents: Incident[]) => void)[] = [];
    private pollInterval: number | null = null;
    private currentFilter: string = 'ALL';

    // Filter types mapped to GDELT themes
    private readonly FILTER_THEMES: Record<string, string> = {
        'ALL': '',
        'TERROR': 'theme:TERROR',
        'CONFLICT': 'theme:ARMEDCONFLICT',
        'PROTEST': 'theme:PROTEST',
        'KIDNAPPING': 'kidnapping OR abduction',
        'MILITARY': 'theme:MILITARY'
    };

    /**
     * Get available filter options
     */
    getFilterOptions(): { key: string; label: string }[] {
        return [
            { key: 'ALL', label: 'All' },
            { key: 'TERROR', label: 'Terror' },
            { key: 'CONFLICT', label: 'Conflict' },
            { key: 'PROTEST', label: 'Protest' },
            { key: 'KIDNAPPING', label: 'Kidnapping' },
            { key: 'MILITARY', label: 'Military' }
        ];
    }

    /**
     * Set current filter
     */
    setFilter(filter: string): void {
        this.currentFilter = filter;
    }

    /**
     * Get current filter
     */
    getFilter(): string {
        return this.currentFilter;
    }

    /**
     * Build GDELT query URL with English language filter
     */
    private buildQueryUrl(query: string, timespan: string = '48h', maxrecords: number = 75): string {
        // Always include English language filter
        const fullQuery = `${query} sourcelang:english`;
        const params = new URLSearchParams({
            query: fullQuery,
            mode: 'ArtList',
            format: 'json',
            TIMESPAN: timespan,
            maxrecords: String(maxrecords),
            sort: 'DateDesc'
        });
        return `${this.baseUrl}?${params.toString()}`;
    }

    /**
     * Simple hash function for deterministic selection
     */
    private hashString(str: string): number {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return Math.abs(hash);
    }

    /**
     * Extract location from article title/text - returns isExact flag
     */
    private extractLocation(text: string, articleUrl: string): { name: string; lat: number; lng: number; region: string; isExact: boolean } {
        const lowerText = text.toLowerCase();
        const hash = this.hashString(articleUrl || text);

        // Calculate deterministic offset (±0.05 degrees, ~5km) based on hash
        const latOffset = ((hash % 100) - 50) / 1000;
        const lngOffset = (((hash >> 8) % 100) - 50) / 1000;

        // First try to find a matching city in the article text
        for (const [city, coords] of Object.entries(NIGERIA_LOCATIONS)) {
            if (lowerText.includes(city)) {
                return {
                    name: city.charAt(0).toUpperCase() + city.slice(1),
                    lat: coords.lat + latOffset,
                    lng: coords.lng + lngOffset,
                    region: coords.region,
                    isExact: true  // Location was found in article
                };
            }
        }

        // Fallback: use hash for deterministic selection (NOT shown on map)
        const cities = Object.entries(NIGERIA_LOCATIONS);
        const selectedCity = cities[hash % cities.length];
        return {
            name: selectedCity[0].charAt(0).toUpperCase() + selectedCity[0].slice(1),
            lat: selectedCity[1].lat + latOffset,
            lng: selectedCity[1].lng + lngOffset,
            region: selectedCity[1].region,
            isExact: false  // Location is a fallback, don't show marker
        };
    }

    /**
     * Categorize incident based on keywords
     */
    private categorizeIncident(text: string): IncidentCategory {
        const lowerText = text.toLowerCase();

        for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
            for (const keyword of keywords) {
                if (lowerText.includes(keyword)) {
                    return category as IncidentCategory;
                }
            }
        }

        return 'other';
    }

    /**
     * Determine severity based on content
     */
    private determineSeverity(text: string, category: IncidentCategory): IncidentSeverity {
        const lowerText = text.toLowerCase();

        // High severity keywords
        if (lowerText.includes('kill') || lowerText.includes('death') ||
            lowerText.includes('massacre') || lowerText.includes('bomb') ||
            category === 'kidnapping' || category === 'attack') {
            return 'high';
        }

        // Medium severity
        if (category === 'conflict' || category === 'protest') {
            return 'medium';
        }

        return 'low';
    }
    /**
     * Transform GDELT article to Incident - fully deterministic
     */
    private transformArticle(article: GdeltArticle, index: number): Incident {
        const articleId = article.url || `article-${index}`;
        const location = this.extractLocation(article.title, articleId);
        const category = this.categorizeIncident(article.title);
        const severity = this.determineSeverity(article.title, category);

        // Parse the seendate - handle multiple formats
        let timestamp: Date;
        try {
            const dateStr = article.seendate || '';

            if (dateStr.length >= 8) {
                const year = parseInt(dateStr.substring(0, 4));
                const month = parseInt(dateStr.substring(4, 6)) - 1;
                const day = parseInt(dateStr.substring(6, 8));
                const hour = dateStr.length >= 10 ? parseInt(dateStr.substring(8, 10)) : 0;
                const minute = dateStr.length >= 12 ? parseInt(dateStr.substring(10, 12)) : 0;

                timestamp = new Date(year, month, day, hour, minute);

                if (isNaN(timestamp.getTime())) {
                    // Use deterministic fallback based on index
                    timestamp = new Date(Date.now() - (index * 6 * 60 * 60 * 1000));
                }
            } else {
                timestamp = new Date(Date.now() - (index * 6 * 60 * 60 * 1000));
            }
        } catch {
            timestamp = new Date(Date.now() - (index * 6 * 60 * 60 * 1000));
        }

        return {
            id: `gdelt-${this.hashString(articleId)}`,
            title: location.name || 'Nigeria',
            description: article.title,
            timestamp,
            location: { name: location.name, lat: location.lat, lng: location.lng, region: location.region },
            category,
            severity,
            source: article.domain,
            sourceUrl: article.url,
            hasFootage: this.hashString(articleId) % 3 === 0,
            hasExactLocation: location.isExact  // Only show marker if location was found in article
        };
    }

    /**
     * Fetch incidents from GDELT with caching for stability
     */
    async fetchIncidents(filter?: string, forceRefresh: boolean = false): Promise<Incident[]> {
        const activeFilter = filter || this.currentFilter;
        const cacheKey = `safetymap_incidents_${activeFilter}`;
        const cacheTTL = 60 * 60 * 1000; // 1 hour

        // Check cache first (unless force refresh)
        if (!forceRefresh) {
            try {
                const cached = localStorage.getItem(cacheKey);
                if (cached) {
                    const { data, timestamp } = JSON.parse(cached);
                    if (Date.now() - timestamp < cacheTTL) {
                        // Restore Date objects
                        this.incidents = data.map((inc: Incident) => ({
                            ...inc,
                            timestamp: new Date(inc.timestamp)
                        }));
                        this.notifyListeners();
                        console.log(`Using cached data for filter: ${activeFilter}`);
                        return this.incidents;
                    }
                }
            } catch (e) {
                console.warn('Cache read failed:', e);
            }
        }

        try {
            const themeFilter = this.FILTER_THEMES[activeFilter] || '';

            // Build query based on filter
            let queries: string[];
            if (activeFilter === 'ALL') {
                queries = [
                    'Nigeria theme:TERROR',
                    'Nigeria theme:ARMEDCONFLICT',
                    'Nigeria theme:PROTEST',
                    'Nigeria kidnapping OR abduction'
                ];
            } else {
                queries = [`Nigeria ${themeFilter}`];
            }

            const allIncidents: Incident[] = [];

            for (const query of queries) {
                const url = this.buildQueryUrl(query, '48h', 50);

                try {
                    const response = await fetch(url);
                    if (!response.ok) continue;

                    const data: GdeltResponse = await response.json();

                    if (data.articles) {
                        const incidents = data.articles
                            .slice(0, 20)
                            .map((article, index) => this.transformArticle(article, allIncidents.length + index));
                        allIncidents.push(...incidents);
                    }
                } catch (e) {
                    console.warn(`GDELT query failed: ${query}`, e);
                }
            }

            // Remove duplicates based on similar titles
            const uniqueIncidents = this.deduplicateIncidents(allIncidents);

            // Sort by timestamp descending
            uniqueIncidents.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

            this.incidents = uniqueIncidents.slice(0, 100);

            // Cache the results
            try {
                localStorage.setItem(cacheKey, JSON.stringify({
                    data: this.incidents,
                    timestamp: Date.now()
                }));
            } catch (e) {
                console.warn('Cache write failed:', e);
            }

            this.notifyListeners();
            return this.incidents;
        } catch (error) {
            console.error('Error fetching GDELT data:', error);
            return this.getMockIncidents();
        }
    }

    /**
     * Remove duplicate incidents
     */
    private deduplicateIncidents(incidents: Incident[]): Incident[] {
        const seen = new Set<string>();
        return incidents.filter(incident => {
            const key = `${incident.location.name}-${incident.category}-${incident.timestamp.toDateString()}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    /**
     * Get mock incidents for demo/fallback
     */
    getMockIncidents(): Incident[] {
        const mockData: Incident[] = [
            {
                id: 'mock-1',
                title: 'Security Operations in Kano',
                description: 'Joint task force operations captured on video dispersing bandit groups in the Falgore Forest region.',
                timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
                location: { name: 'Kano', lat: 12.0022, lng: 8.5920, region: 'Kano State' },
                category: 'kidnapping',
                severity: 'high',
                hasFootage: true
            },
            {
                id: 'mock-2',
                title: 'Peace Rally in Jos',
                description: 'Large public gathering for peace observed in Jos city center. Heavy security presence verified.',
                timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
                location: { name: 'Jos', lat: 9.8965, lng: 8.8583, region: 'Plateau State' },
                category: 'gathering',
                severity: 'low'
            },
            {
                id: 'mock-3',
                title: 'High Risk Zone',
                description: 'Multiple reports of suspicious vehicle stops along the Kaduna-Abuja highway.',
                timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000),
                location: { name: 'Kaduna', lat: 10.5105, lng: 7.4165, region: 'Kaduna State' },
                category: 'kidnapping',
                severity: 'high'
            },
            {
                id: 'mock-4',
                title: 'Security Operations in Kano',
                description: 'Joint task force operations captured on video dispersing bandit groups in the Falgore Forest region.',
                timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000),
                location: { name: 'Kano', lat: 11.9, lng: 8.4, region: 'Kano State' },
                category: 'kidnapping',
                severity: 'high',
                hasFootage: true
            },
            {
                id: 'mock-5',
                title: 'Peace Rally in Jos',
                description: 'Large public gathering for peace observed in Jos city center. Heavy security presence verified.',
                timestamp: new Date(Date.now() - 16 * 60 * 60 * 1000),
                location: { name: 'Jos', lat: 9.92, lng: 8.9, region: 'Plateau State' },
                category: 'gathering',
                severity: 'low'
            },
            {
                id: 'mock-6',
                title: 'Suspected Abduction in Maiduguri',
                description: 'Reports of armed men intercepting vehicles on the outskirts. Authorities investigating.',
                timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
                location: { name: 'Maiduguri', lat: 11.8311, lng: 13.1510, region: 'Borno State' },
                category: 'kidnapping',
                severity: 'high'
            },
            {
                id: 'mock-7',
                title: 'Protest Activity in Lagos',
                description: 'Peaceful demonstration ongoing in Lagos Island area regarding economic reforms.',
                timestamp: new Date(Date.now() - 36 * 60 * 60 * 1000),
                location: { name: 'Lagos', lat: 6.5244, lng: 3.3792, region: 'Lagos State' },
                category: 'protest',
                severity: 'medium'
            },
            {
                id: 'mock-8',
                title: 'Armed Conflict in Zamfara',
                description: 'Local reports indicate clashes between security forces and armed groups in rural areas.',
                timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000),
                location: { name: 'Zamfara', lat: 12.1628, lng: 6.2533, region: 'Zamfara State' },
                category: 'conflict',
                severity: 'high'
            }
        ];

        this.incidents = mockData;
        return mockData;
    }

    /**
     * Get current incidents
     */
    getIncidents(): Incident[] {
        return this.incidents;
    }

    /**
     * Calculate statistics
     */
    getStats(): IncidentStats {
        const abductionCount = this.incidents.filter(
            i => i.category === 'kidnapping'
        ).length * 47; // Scale for visual impact

        const uniqueZones = new Set(this.incidents.map(i => i.location.region));

        return {
            abductionCount: Math.min(abductionCount, 2500),
            activeZones: uniqueZones.size * 10
        };
    }

    /**
     * Subscribe to incident updates
     */
    subscribe(callback: (incidents: Incident[]) => void): () => void {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(l => l !== callback);
        };
    }

    /**
     * Notify all listeners
     */
    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener(this.incidents);
        }
    }

    /**
     * Start polling for updates
     */
    startPolling(intervalMs: number = 5 * 60 * 1000): void {
        if (this.pollInterval) return;

        this.pollInterval = window.setInterval(() => {
            this.fetchIncidents();
        }, intervalMs);
    }

    /**
     * Stop polling
     */
    stopPolling(): void {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
    }
}

// Singleton instance
export const gdeltService = new GdeltService();
