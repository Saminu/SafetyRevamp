/**
 * Safety Index Panel Component
 * Dashboard displaying dynamic safety scores and trends by region
 */

import { safetyIndexService, type SafetyScore } from '../services/safety-index-service';

export class SafetyIndexPanel {
    private container: HTMLElement;
    private isVisible: boolean = false;

    constructor() {
        this.container = this.createPanel();
        document.getElementById('app')?.appendChild(this.container);

        // Subscribe to updates
        safetyIndexService.subscribe(() => this.render());
    }

    /**
     * Create the panel HTML structure
     */
    private createPanel(): HTMLElement {
        const panel = document.createElement('div');
        panel.id = 'safety-index-panel';
        panel.className = 'safety-index-panel';
        panel.innerHTML = this.getEmptyState();
        return panel;
    }

    /**
     * Get empty state HTML
     */
    private getEmptyState(): string {
        return `
            <div class="index-loading">
                <div class="loading-spinner"></div>
                <span>Loading safety data...</span>
            </div>
        `;
    }

    /**
     * Render the panel content
     */
    render(): void {
        const stats = safetyIndexService.getOverallStats();
        const riskiest = safetyIndexService.getRiskiestRegions(6);
        const safest = safetyIndexService.getSafestRegions(3);
        const hotspots = safetyIndexService.getHotspots().slice(0, 5);

        this.container.innerHTML = `
            <div class="index-header">
                <h2>Live Safety Index</h2>
                <div class="index-controls">
                    <button class="time-filter active" data-period="24h">24H</button>
                    <button class="time-filter" data-period="7d">7D</button>
                    <button class="time-filter" data-period="30d">30D</button>
                </div>
                <button class="index-close-btn" title="Close">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>
            </div>

            <div class="index-content">
                <!-- Overall Stats -->
                <div class="index-stats-grid">
                    ${this.renderOverallScore(stats.overallScore)}
                    <div class="index-stat-card">
                        <div class="stat-icon">📊</div>
                        <div class="stat-info">
                            <span class="stat-value">${stats.totalIncidents}</span>
                            <span class="stat-label">Total Incidents</span>
                        </div>
                    </div>
                    <div class="index-stat-card">
                        <div class="stat-icon">🗺️</div>
                        <div class="stat-info">
                            <span class="stat-value">${stats.regionsMonitored}</span>
                            <span class="stat-label">Regions Monitored</span>
                        </div>
                    </div>
                    <div class="index-stat-card ${stats.criticalAlerts > 0 ? 'alert' : ''}">
                        <div class="stat-icon">🚨</div>
                        <div class="stat-info">
                            <span class="stat-value">${stats.criticalAlerts}</span>
                            <span class="stat-label">Critical Alerts</span>
                        </div>
                    </div>
                </div>

                <!-- Regional Scores -->
                <div class="index-section">
                    <h3>⚠️ High Risk Regions</h3>
                    <div class="region-list">
                        ${riskiest.map(s => this.renderRegionCard(s)).join('')}
                    </div>
                </div>

                <div class="index-section">
                    <h3>✅ Safest Regions</h3>
                    <div class="region-list safe">
                        ${safest.map(s => this.renderRegionCard(s)).join('')}
                    </div>
                </div>

                <!-- Hotspots -->
                ${hotspots.length > 0 ? `
                <div class="index-section">
                    <h3>🔥 Active Hotspots</h3>
                    <div class="hotspot-list">
                        ${hotspots.map(h => `
                            <div class="hotspot-item">
                                <div class="hotspot-indicator" style="opacity: ${0.3 + h.intensity * 0.7}"></div>
                                <div class="hotspot-info">
                                    <span class="hotspot-name">${h.location.name || 'Unknown'}</span>
                                    <span class="hotspot-detail">${h.incidentCount} incidents • ${h.primaryCategory}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                ` : ''}

                <!-- Legend -->
                <div class="index-legend">
                    <span class="legend-item"><span class="legend-dot critical"></span>Critical (0-20)</span>
                    <span class="legend-item"><span class="legend-dot high"></span>High (20-40)</span>
                    <span class="legend-item"><span class="legend-dot elevated"></span>Elevated (40-60)</span>
                    <span class="legend-item"><span class="legend-dot moderate"></span>Moderate (60-80)</span>
                    <span class="legend-item"><span class="legend-dot low"></span>Low (80-100)</span>
                </div>
            </div>
        `;

        this.setupEventListeners();
    }

    /**
     * Render overall score gauge
     */
    private renderOverallScore(score: number): string {
        const riskLevel = this.getRiskLevel(score);
        const circumference = 2 * Math.PI * 45;
        const offset = circumference - (score / 100) * circumference;

        return `
            <div class="index-overall-score">
                <svg viewBox="0 0 100 100" class="score-gauge">
                    <circle cx="50" cy="50" r="45" class="gauge-background"/>
                    <circle cx="50" cy="50" r="45" class="gauge-progress ${riskLevel}"
                        stroke-dasharray="${circumference}" 
                        stroke-dashoffset="${offset}"/>
                </svg>
                <div class="score-center">
                    <span class="score-number">${score}</span>
                    <span class="score-label">Safety Index</span>
                </div>
            </div>
        `;
    }

    /**
     * Render a region card
     */
    private renderRegionCard(score: SafetyScore): string {
        const trendIcon = score.trend === 'improving' ? '↑' : score.trend === 'declining' ? '↓' : '→';
        const trendClass = score.trend;

        return `
            <div class="region-card ${score.riskLevel}">
                <div class="region-score-bar">
                    <div class="score-fill" style="width: ${score.score}%"></div>
                </div>
                <div class="region-info">
                    <span class="region-name">${score.region.replace(' State', '')}</span>
                    <span class="region-score">${score.score}</span>
                </div>
                <div class="region-meta">
                    <span class="incident-count">${score.incidentCount} incidents</span>
                    <span class="trend ${trendClass}">${trendIcon} ${Math.abs(score.trendPercentage)}%</span>
                </div>
            </div>
        `;
    }

    /**
     * Get risk level class
     */
    private getRiskLevel(score: number): string {
        if (score >= 80) return 'low';
        if (score >= 60) return 'moderate';
        if (score >= 40) return 'elevated';
        if (score >= 20) return 'high';
        return 'critical';
    }

    /**
     * Setup event listeners
     */
    private setupEventListeners(): void {
        // Close button
        const closeBtn = this.container.querySelector('.index-close-btn');
        closeBtn?.addEventListener('click', () => this.hide());

        // Time filter buttons
        const timeFilters = this.container.querySelectorAll('.time-filter');
        timeFilters.forEach(btn => {
            btn.addEventListener('click', () => {
                timeFilters.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                // In a real app, this would filter the data
            });
        });
    }

    /**
     * Show the panel
     */
    show(): void {
        this.render();
        this.container.classList.add('visible');
        this.isVisible = true;
    }

    /**
     * Hide the panel
     */
    hide(): void {
        this.container.classList.remove('visible');
        this.isVisible = false;
    }

    /**
     * Toggle visibility
     */
    toggle(): void {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }

    /**
     * Check if visible
     */
    getIsVisible(): boolean {
        return this.isVisible;
    }
}
