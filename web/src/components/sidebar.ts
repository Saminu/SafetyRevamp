/**
 * Sidebar component for incident feed display
 */

import type { Incident } from '../types/incidents';

export class Sidebar {
    private feedContainer: HTMLElement;
    private tabCount: HTMLElement;
    private incidents: Incident[] = [];
    private selectedIncidentId: string | null = null;
    private onIncidentClick?: (incident: Incident) => void;

    constructor() {
        this.feedContainer = document.getElementById('incident-feed')!;
        this.tabCount = document.querySelector('.tab-count')!;

        // Setup collapse button
        const collapseBtn = document.querySelector('.sidebar-collapse');
        const sidebar = document.getElementById('sidebar');

        collapseBtn?.addEventListener('click', () => {
            sidebar?.classList.toggle('collapsed');
            const icon = collapseBtn.querySelector('svg');
            if (icon) {
                icon.style.transform = sidebar?.classList.contains('collapsed')
                    ? 'rotate(180deg)'
                    : 'rotate(0deg)';
            }
        });
    }

    /**
     * Set click handler for incidents
     */
    setOnIncidentClick(handler: (incident: Incident) => void): void {
        this.onIncidentClick = handler;
    }

    /**
     * Format timestamp for display
     */
    private formatTime(date: Date): string {
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const days = Math.floor(hours / 24);

        if (days > 0) {
            const month = date.toLocaleString('en', { month: 'short' }).toUpperCase();
            const day = date.getDate();
            const hour = date.getHours().toString().padStart(2, '0');
            const min = date.getMinutes().toString().padStart(2, '0');
            return `${day} ${month}, ${hour}:${min}`;
        }

        const hour = date.getHours().toString().padStart(2, '0');
        const min = date.getMinutes().toString().padStart(2, '0');
        return `TODAY, ${hour}:${min}`;
    }

    /**
     * Get category tag text
     */
    private getCategoryTag(category: string): string {
        const tags: Record<string, string> = {
            kidnapping: '⚠ SUSPECTED KIDNAPPING',
            attack: '⚠ ATTACK REPORTED',
            protest: '📢 PROTEST ACTIVITY',
            conflict: '⚔ ARMED CONFLICT',
            gathering: '📍 EVENT GATHERING',
            other: '📋 SECURITY UPDATE'
        };
        return tags[category] || tags.other;
    }

    /**
     * Create incident card element
     */
    private createIncidentCard(incident: Incident): HTMLElement {
        const card = document.createElement('div');
        card.className = `incident-card${this.selectedIncidentId === incident.id ? ' selected' : ''}`;
        card.dataset.id = incident.id;

        const showAlert = incident.severity === 'high';

        card.innerHTML = `
      <div class="incident-header">
        <span class="incident-time">${this.formatTime(incident.timestamp)}</span>
        ${showAlert ? '<span class="incident-alert">ALERT</span>' : ''}
      </div>
      <div class="incident-title">${incident.title}</div>
      <div class="incident-description">${incident.description}</div>
      <div class="incident-meta">
        <span class="incident-tag">${this.getCategoryTag(incident.category)}</span>
        ${incident.hasFootage ? '<a href="#" class="incident-footage">📹 Footage</a>' : ''}
      </div>
    `;

        card.addEventListener('click', (e) => {
            e.preventDefault();
            this.selectIncident(incident.id);
            this.onIncidentClick?.(incident);
        });

        return card;
    }

    /**
     * Select an incident
     */
    selectIncident(id: string): void {
        this.selectedIncidentId = id;

        // Update selected state visually
        const cards = this.feedContainer.querySelectorAll('.incident-card');
        cards.forEach(card => {
            card.classList.toggle('selected', (card as HTMLElement).dataset.id === id);
        });
    }

    /**
     * Update incidents display
     */
    update(incidents: Incident[]): void {
        this.incidents = incidents;
        this.tabCount.textContent = `(${incidents.length})`;

        // Clear and rebuild feed
        this.feedContainer.innerHTML = '';

        for (const incident of incidents) {
            const card = this.createIncidentCard(incident);
            this.feedContainer.appendChild(card);
        }
    }

    /**
     * Filter incidents by date range
     */
    filterByDateRange(startDate: Date, endDate: Date): void {
        const filtered = this.incidents.filter(incident => {
            const time = incident.timestamp.getTime();
            return time >= startDate.getTime() && time <= endDate.getTime();
        });

        // Re-render with filtered data
        this.feedContainer.innerHTML = '';
        for (const incident of filtered) {
            const card = this.createIncidentCard(incident);
            this.feedContainer.appendChild(card);
        }

        this.tabCount.textContent = `(${filtered.length})`;
    }
}
