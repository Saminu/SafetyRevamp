/**
 * AI Service for Safety Agent
 * Provides intelligent responses to safety queries and threat analysis
 */

import type { Incident, IncidentLocation } from '../types/incidents';

export interface AIMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

export interface ThreatAnalysis {
    level: 'critical' | 'high' | 'moderate' | 'low';
    summary: string;
    recommendations: string[];
}

export interface SafetyTip {
    title: string;
    description: string;
    priority: 'high' | 'medium' | 'low';
}

// Mock AI responses for different query types
const SAFETY_RESPONSES: Record<string, string[]> = {
    avoid: [
        "Based on recent incident data, I recommend avoiding the **Kaduna-Abuja Highway** during evening hours (6PM-6AM). There have been 12 reported incidents in the past 30 days.\n\n**High-risk areas currently:**\n• Zamfara State - ongoing bandit activity\n• Borno State - conflict zones\n• Parts of Niger State - highway incidents\n\n**Safety tip:** Always travel with others and inform someone of your route.",
        "Current threat analysis shows elevated risk in:\n\n🔴 **Critical:** Zamfara, Katsina border regions\n🟠 **High:** Kaduna-Abuja corridor, parts of Plateau State\n🟡 **Moderate:** Lagos-Ibadan expressway during night\n\nI recommend checking real-time updates before any inter-state travel."
    ],
    safe: [
        "Based on our safety index, these areas currently show the **lowest incident rates:**\n\n✅ **Lagos Island** - Safety Score: 82/100\n✅ **Abuja Municipal** (CBD) - Safety Score: 78/100\n✅ **Port Harcourt GRA** - Safety Score: 75/100\n\nThese areas have strong security presence and low recent incident reports.",
        "The safest regions for travel currently are:\n\n• **Southern coastal areas** - minimal security incidents\n• **Major city centers** with established security infrastructure\n• **Well-patrolled federal highways** during daylight hours\n\nAlways stay updated with local news and our real-time feed."
    ],
    travel: [
        "**Travel Safety Advisory:**\n\nFor inter-state travel, I recommend:\n\n1. **Travel during daylight** (7AM - 5PM)\n2. **Use verified transport** - registered buses and vehicles\n3. **Share your itinerary** with trusted contacts\n4. **Monitor our live feed** for route-specific alerts\n5. **Keep emergency contacts** readily available\n\nWould you like specific route recommendations?",
        "Before traveling, check:\n\n📍 **Route Status:** Use our heatmap to identify incident hotspots\n📱 **Emergency Numbers:** Police (199), Army (174)\n🚗 **Vehicle Check:** Ensure your vehicle is in good condition\n\nOur AI continuously monitors 50+ news sources for real-time threats along major routes."
    ],
    incident: [
        "To report an incident effectively:\n\n1. Click **\"+ REPORT INCIDENCE\"** in the header\n2. Provide **exact location** (or click on map)\n3. Select **incident category**\n4. Add **detailed description**\n5. Upload **evidence** if available\n\nAll reports are verified through our ground-truth system before publication.\n\n**Verification Levels:**\n- 🔵 Unverified (new report)\n- 🟡 AI-Verified\n- 🟢 Human-Verified\n- ⭐ Official Source",
        "I can help you understand recent incidents:\n\n• Use the **sidebar feed** to browse all incidents\n• Click on **map markers** for details\n• Use the **timeline slider** to filter by date\n• Check the **Safety Index** for regional analysis\n\nWhat specific incident would you like more information about?"
    ],
    default: [
        "I'm your AI Safety Agent, here to help you stay informed and safe.\n\n**I can help with:**\n• 🗺️ Safe route planning\n• ⚠️ Threat analysis for regions\n• 📊 Safety index interpretation\n• 📝 Incident reporting guidance\n• 🆘 Emergency response tips\n\nTry asking:\n- \"What areas should I avoid?\"\n- \"Is it safe to travel to Kano?\"\n- \"How do I report an incident?\"\n- \"Show me the safest regions\"",
        "Hello! I'm analyzing real-time data from multiple sources to keep you informed.\n\n**Current Status:**\n• 📡 Monitoring active\n• 🔄 Last update: Just now\n• 📊 Tracking {incidentCount} incidents\n\nHow can I assist you today?"
    ]
};

export class AIService {
    private conversationHistory: AIMessage[] = [];

    /**
     * Determine query intent
     */
    private getQueryIntent(query: string): string {
        const lowerQuery = query.toLowerCase();

        if (lowerQuery.includes('avoid') || lowerQuery.includes('dangerous') || lowerQuery.includes('risk')) {
            return 'avoid';
        }
        if (lowerQuery.includes('safe') || lowerQuery.includes('secure') || lowerQuery.includes('best')) {
            return 'safe';
        }
        if (lowerQuery.includes('travel') || lowerQuery.includes('route') || lowerQuery.includes('highway')) {
            return 'travel';
        }
        if (lowerQuery.includes('report') || lowerQuery.includes('incident') || lowerQuery.includes('submit')) {
            return 'incident';
        }
        return 'default';
    }

    /**
     * Send a query and get AI response
     */
    async sendQuery(query: string, incidentCount?: number): Promise<AIMessage> {
        // Add user message to history
        const userMessage: AIMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: query,
            timestamp: new Date()
        };
        this.conversationHistory.push(userMessage);

        // Simulate AI processing delay
        await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 700));

        // Get response based on intent
        const intent = this.getQueryIntent(query);
        const responses = SAFETY_RESPONSES[intent];
        let response = responses[Math.floor(Math.random() * responses.length)];

        // Replace placeholders
        if (incidentCount !== undefined) {
            response = response.replace('{incidentCount}', incidentCount.toString());
        }

        // Add assistant message to history
        const assistantMessage: AIMessage = {
            id: `assistant-${Date.now()}`,
            role: 'assistant',
            content: response,
            timestamp: new Date()
        };
        this.conversationHistory.push(assistantMessage);

        return assistantMessage;
    }

    /**
     * Analyze threat level for an incident
     */
    analyzeThreat(incident: Incident): ThreatAnalysis {
        const severityLevels: Record<string, 'critical' | 'high' | 'moderate' | 'low'> = {
            'kidnapping': 'critical',
            'attack': 'critical',
            'conflict': 'high',
            'protest': 'moderate',
            'gathering': 'low',
            'other': 'low'
        };

        const level = severityLevels[incident.category] || 'moderate';

        const recommendations = this.getRecommendations(incident);

        return {
            level,
            summary: `${incident.category.charAt(0).toUpperCase() + incident.category.slice(1)} incident detected in ${incident.location.name}. Severity: ${incident.severity}.`,
            recommendations
        };
    }

    /**
     * Get recommendations based on incident
     */
    private getRecommendations(incident: Incident): string[] {
        const baseRecommendations = [
            'Monitor official news sources for updates',
            'Share your location with trusted contacts'
        ];

        const categoryRecommendations: Record<string, string[]> = {
            kidnapping: [
                'Avoid traveling alone in this area',
                'Use only verified transport services',
                'Keep emergency contacts readily available'
            ],
            attack: [
                'Avoid the immediate vicinity',
                'Follow instructions from security forces',
                'Stay indoors if nearby'
            ],
            conflict: [
                'Avoid the conflict zone',
                'Plan alternative routes',
                'Stay updated on security developments'
            ],
            protest: [
                'Avoid large gatherings',
                'Take alternative routes if traveling',
                'Remain calm and avoid confrontation'
            ],
            gathering: [
                'Exercise normal caution',
                'Be aware of your surroundings'
            ],
            other: [
                'Stay vigilant',
                'Report any suspicious activity'
            ]
        };

        return [...(categoryRecommendations[incident.category] || []), ...baseRecommendations];
    }

    /**
     * Get safety recommendations for a location
     */
    getSafetyRecommendations(location: IncidentLocation): SafetyTip[] {
        return [
            {
                title: 'Travel Advisory',
                description: `Current conditions in ${location.name || 'this area'} require heightened awareness.`,
                priority: 'high'
            },
            {
                title: 'Emergency Contacts',
                description: 'Keep local emergency numbers saved: Police (199), Army (174), Fire (199)',
                priority: 'high'
            },
            {
                title: 'Stay Connected',
                description: 'Ensure your mobile device is charged and has network coverage.',
                priority: 'medium'
            },
            {
                title: 'Route Planning',
                description: 'Plan your routes in advance and share them with trusted contacts.',
                priority: 'medium'
            }
        ];
    }

    /**
     * Get conversation history
     */
    getHistory(): AIMessage[] {
        return [...this.conversationHistory];
    }

    /**
     * Clear conversation history
     */
    clearHistory(): void {
        this.conversationHistory = [];
    }

    /**
     * Get quick action suggestions
     */
    getQuickActions(): string[] {
        return [
            'What areas should I avoid?',
            'Show me safe regions',
            'Travel safety tips',
            'How to report an incident?'
        ];
    }
}

// Singleton instance
export const aiService = new AIService();
