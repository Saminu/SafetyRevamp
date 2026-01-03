/**
 * SafetyMap Africa - Main Application
 */

import maplibregl from 'maplibre-gl';
import { gdeltService } from './services/gdelt-service';
import { safetyIndexService } from './services/safety-index-service';
import { Sidebar } from './components/sidebar';
import { SafetyAgentModal } from './components/safety-agent-modal';
import { ReportModal } from './components/report-modal';
import { SafetyIndexPanel } from './components/safety-index-panel';
import { reportService } from './services/report-service';
import type { Incident } from './types/incidents';

export default class SafetyMap {
    private map?: maplibregl.Map;
    private sidebar: Sidebar;
    private safetyAgentModal: SafetyAgentModal;
    private reportModal: ReportModal;
    private safetyIndexPanel: SafetyIndexPanel;
    private incidents: Incident[] = [];
    private markers: maplibregl.Marker[] = [];
    private popup?: maplibregl.Popup;
    private timelineMin: Date = new Date();
    private timelineMax: Date = new Date();
    private locationPickerCallback?: (lngLat: { lng: number; lat: number }) => void;
    private heatmapVisible: boolean = true;

    constructor() {
        this.sidebar = new Sidebar();
        this.safetyAgentModal = new SafetyAgentModal();
        this.reportModal = new ReportModal();
        this.safetyIndexPanel = new SafetyIndexPanel();

        // Setup location picker callback for report modal
        this.reportModal.setLocationPickerCallback((onPick) => {
            this.locationPickerCallback = onPick;
            // Change cursor to indicate location picking mode
            if (this.map) {
                this.map.getCanvas().style.cursor = 'crosshair';
            }
        });
    }

    /**
     * Check WebGL support
     */
    private isWebglSupported(): boolean {
        if (window.WebGLRenderingContext) {
            const canvas = document.createElement('canvas');
            try {
                const context =
                    canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ||
                    canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true });
                if (context && typeof context.getParameter === 'function') {
                    return true;
                }
            } catch {
                // WebGL is supported, but disabled
            }
            return false;
        }
        return false;
    }

    /**
     * Create map style with dark basemap
     */
    private getMapStyle(): maplibregl.StyleSpecification {
        return {
            version: 8,
            name: 'SafetyMap Dark',
            sources: {
                'carto-dark': {
                    type: 'raster',
                    tiles: [
                        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
                        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
                        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'
                    ],
                    tileSize: 256,
                    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                }
            },
            layers: [
                {
                    id: 'carto-dark-layer',
                    type: 'raster',
                    source: 'carto-dark',
                    minzoom: 0,
                    maxzoom: 20
                }
            ]
        };
    }

    /**
     * Create marker element for an incident
     */
    private createMarkerElement(incident: Incident): HTMLElement {
        const el = document.createElement('div');
        el.className = 'incident-marker';

        // Size based on severity
        const sizes = { high: 40, medium: 28, low: 20 };
        const size = sizes[incident.severity] || 20;

        // Color based on category
        const colors: Record<string, string> = {
            kidnapping: '#ff4444',
            attack: '#ff6600',
            conflict: '#ff9900',
            protest: '#ffcc00',
            gathering: '#00cc66',
            other: '#4a90d9'
        };
        const color = colors[incident.category] || colors.other;

        el.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      background: radial-gradient(circle, ${color} 0%, ${color}88 40%, transparent 70%);
      border-radius: 50%;
      cursor: pointer;
      transition: transform 0.2s;
      ${incident.severity === 'high' ? 'animation: pulse-marker 2s infinite;' : ''}
    `;

        // Add inner circle for high severity
        if (incident.severity === 'high') {
            const inner = document.createElement('div');
            inner.style.cssText = `
        width: ${size * 0.4}px;
        height: ${size * 0.4}px;
        background: ${color};
        border-radius: 50%;
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        box-shadow: 0 0 ${size / 2}px ${color};
      `;
            el.style.position = 'relative';
            el.appendChild(inner);
        }

        // Subtle hover effect without moving the marker
        el.addEventListener('mouseenter', () => {
            el.style.opacity = '0.8';
            el.style.cursor = 'pointer';
        });

        el.addEventListener('mouseleave', () => {
            el.style.opacity = '1';
        });

        return el;
    }

    /**
     * Add markers to map - only for incidents with exact location
     */
    private updateMarkers(): void {
        // Remove existing markers
        for (const marker of this.markers) {
            marker.remove();
        }
        this.markers = [];

        if (!this.map) return;

        // Only add markers for incidents with exact location found in article
        const incidentsWithLocation = this.incidents.filter(inc => inc.hasExactLocation);

        for (const incident of incidentsWithLocation) {
            const el = this.createMarkerElement(incident);

            const marker = new maplibregl.Marker({ element: el })
                .setLngLat([incident.location.lng, incident.location.lat])
                .addTo(this.map);

            // Click handler
            el.addEventListener('click', () => {
                this.showPopup(incident);
                this.sidebar.selectIncident(incident.id);
            });

            this.markers.push(marker);
        }

        // Update heatmap (also only uses incidents with exact location)
        this.updateHeatmap();
    }

    /**
     * Add heatmap layer to map
     */
    private addHeatmapLayer(): void {
        if (!this.map) return;

        // Add GeoJSON source for heatmap
        this.map.addSource('incidents-heat', {
            type: 'geojson',
            data: this.getHeatmapGeoJSON()
        });

        // Add heatmap layer
        this.map.addLayer({
            id: 'incidents-heatmap',
            type: 'heatmap',
            source: 'incidents-heat',
            paint: {
                // Increase weight based on severity
                'heatmap-weight': [
                    'interpolate', ['linear'],
                    ['get', 'severity'],
                    1, 0.3,
                    2, 0.6,
                    3, 1
                ],
                // Increase intensity as zoom level increases
                'heatmap-intensity': [
                    'interpolate', ['linear'],
                    ['zoom'],
                    4, 0.5,
                    10, 2
                ],
                // Color ramp for heatmap
                'heatmap-color': [
                    'interpolate', ['linear'],
                    ['heatmap-density'],
                    0, 'rgba(0, 0, 0, 0)',
                    0.1, 'rgba(0, 168, 255, 0.2)',
                    0.3, 'rgba(255, 149, 0, 0.4)',
                    0.5, 'rgba(255, 68, 68, 0.6)',
                    0.7, 'rgba(255, 68, 68, 0.8)',
                    1, 'rgba(255, 0, 0, 1)'
                ],
                // Adjust radius by zoom
                'heatmap-radius': [
                    'interpolate', ['linear'],
                    ['zoom'],
                    4, 30,
                    10, 50
                ],
                // Transition opacity by zoom
                'heatmap-opacity': [
                    'interpolate', ['linear'],
                    ['zoom'],
                    7, 0.8,
                    12, 0.4
                ]
            }
        });
    }

    /**
     * Get GeoJSON for heatmap - only incidents with exact location
     */
    private getHeatmapGeoJSON(): GeoJSON.FeatureCollection {
        const severityWeight: Record<string, number> = {
            high: 3,
            medium: 2,
            low: 1
        };

        // Only include incidents with exact location
        const incidentsWithLocation = this.incidents.filter(inc => inc.hasExactLocation);

        return {
            type: 'FeatureCollection',
            features: incidentsWithLocation.map(incident => ({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [incident.location.lng, incident.location.lat]
                },
                properties: {
                    severity: severityWeight[incident.severity] || 1,
                    category: incident.category
                }
            }))
        };
    }

    /**
     * Update heatmap data
     */
    private updateHeatmap(): void {
        if (!this.map) return;

        const source = this.map.getSource('incidents-heat') as maplibregl.GeoJSONSource;
        if (source) {
            source.setData(this.getHeatmapGeoJSON());
        }
    }

    /**
     * Toggle heatmap visibility
     */
    private toggleHeatmap(): void {
        if (!this.map) return;

        this.heatmapVisible = !this.heatmapVisible;
        this.map.setLayoutProperty(
            'incidents-heatmap',
            'visibility',
            this.heatmapVisible ? 'visible' : 'none'
        );
    }

    /**
     * Create layer control buttons
     */
    private createLayerControls(): void {
        const controlsDiv = document.createElement('div');
        controlsDiv.className = 'layer-controls';
        controlsDiv.innerHTML = `
            <button class="layer-toggle active" data-layer="heatmap" title="Toggle Heatmap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <circle cx="12" cy="12" r="6" opacity="0.6"/>
                    <circle cx="12" cy="12" r="3" opacity="0.3"/>
                </svg>
                <span>Heatmap</span>
            </button>
            <button class="layer-toggle active" data-layer="markers" title="Toggle Markers">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                </svg>
                <span>Markers</span>
            </button>
        `;

        document.getElementById('map-container')?.appendChild(controlsDiv);

        // Event listeners
        const heatmapBtn = controlsDiv.querySelector('[data-layer="heatmap"]');
        const markersBtn = controlsDiv.querySelector('[data-layer="markers"]');

        heatmapBtn?.addEventListener('click', () => {
            heatmapBtn.classList.toggle('active');
            this.toggleHeatmap();
        });

        markersBtn?.addEventListener('click', () => {
            markersBtn.classList.toggle('active');
            const visible = markersBtn.classList.contains('active');
            this.markers.forEach(marker => {
                marker.getElement().style.display = visible ? '' : 'none';
            });
        });
    }

    /**
     * Show popup for incident
     */
    private showPopup(incident: Incident): void {
        if (!this.map) return;

        // Remove existing popup
        this.popup?.remove();

        const html = `
      <div class="incident-popup">
        <h3>${incident.title}</h3>
        <p>${incident.description}</p>
        <div class="popup-meta">
          <span class="popup-category">${incident.category.toUpperCase()}</span>
          <span class="popup-time">${incident.timestamp.toLocaleString()}</span>
        </div>
      </div>
    `;

        this.popup = new maplibregl.Popup({
            closeButton: true,
            closeOnClick: true,
            maxWidth: '300px',
            className: 'safetymap-popup'
        })
            .setLngLat([incident.location.lng, incident.location.lat])
            .setHTML(html)
            .addTo(this.map);
    }

    /**
     * Update stats display
     */
    private updateStats(): void {
        const stats = gdeltService.getStats();

        const abductionEl = document.getElementById('abduction-count');
        const zoneEl = document.getElementById('zone-count');

        if (abductionEl) abductionEl.textContent = stats.abductionCount.toString();
        if (zoneEl) zoneEl.textContent = stats.activeZones.toString();
    }

    /**
     * Update timeline display
     */
    private updateTimeline(): void {
        if (this.incidents.length === 0) return;

        // Get date range from incidents
        const dates = this.incidents.map(i => i.timestamp.getTime());
        this.timelineMin = new Date(Math.min(...dates));
        this.timelineMax = new Date(Math.max(...dates));

        const formatDate = (d: Date) => {
            return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}`;
        };

        const rangeEl = document.getElementById('timeline-range');
        if (rangeEl) {
            rangeEl.textContent = `${formatDate(this.timelineMin)} - ${formatDate(this.timelineMax)}`;
        }

        // Setup slider
        const slider = document.querySelector('.timeline-slider') as HTMLInputElement;
        if (slider) {
            slider.addEventListener('input', () => {
                const value = parseInt(slider.value);
                const range = this.timelineMax.getTime() - this.timelineMin.getTime();
                const endTime = this.timelineMin.getTime() + (range * value / 100);

                // Filter incidents
                const filtered = this.incidents.filter(i =>
                    i.timestamp.getTime() <= endTime
                );

                // Update markers
                this.markers.forEach((marker, i) => {
                    const incident = this.incidents[i];
                    if (incident) {
                        const visible = filtered.includes(incident);
                        marker.getElement().style.opacity = visible ? '1' : '0.2';
                    }
                });
            });
        }
    }

    /**
     * Fly to incident location
     */
    private flyToIncident(incident: Incident): void {
        this.map?.flyTo({
            center: [incident.location.lng, incident.location.lat],
            zoom: 10,
            duration: 1500
        });

        this.showPopup(incident);
    }

    /**
     * Initialize the application
     */
    async init(): Promise<void> {
        if (!this.isWebglSupported()) {
            alert('WebGL is required to display the map');
            return;
        }

        // Initialize map
        this.map = new maplibregl.Map({
            container: 'map',
            style: this.getMapStyle(),
            center: [8.6753, 9.0820], // Nigeria center
            zoom: 6,
            maxZoom: 18,
            minZoom: 4
        });

        // Add controls
        this.map.addControl(
            new maplibregl.NavigationControl({ showCompass: false }),
            'top-right'
        );

        this.map.addControl(
            new maplibregl.ScaleControl({}),
            'bottom-right'
        );

        // Setup sidebar click handler
        this.sidebar.setOnIncidentClick((incident) => {
            this.flyToIncident(incident);
        });

        // Inject marker animation styles
        const style = document.createElement('style');
        style.textContent = `
      @keyframes pulse-marker {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.7; transform: scale(1.1); }
      }
      
      .safetymap-popup .maplibregl-popup-content {
        background: rgba(13, 18, 32, 0.95);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 16px;
        color: white;
        font-family: 'Inter', sans-serif;
      }
      
      .safetymap-popup .maplibregl-popup-close-button {
        color: white;
        font-size: 20px;
        padding: 4px 8px;
      }
      
      .safetymap-popup .maplibregl-popup-tip {
        border-top-color: rgba(13, 18, 32, 0.95);
      }
      
      .incident-popup h3 {
        margin: 0 0 8px 0;
        font-size: 14px;
        color: #ff4444;
      }
      
      .incident-popup p {
        margin: 0 0 12px 0;
        font-size: 12px;
        color: rgba(255,255,255,0.8);
        line-height: 1.5;
      }
      
      .popup-meta {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        color: rgba(255,255,255,0.5);
      }
      
      .popup-category {
        color: #00a8ff;
      }
      
      #sidebar.collapsed {
        width: 0;
        padding: 0;
        overflow: hidden;
      }
      
      #sidebar.collapsed .sidebar-collapse {
        right: -28px;
      }
      
      .incident-card.selected {
        background: rgba(0, 168, 255, 0.1);
        border-left: 3px solid #00a8ff;
      }
    `;
        document.head.appendChild(style);

        // Wait for map to load
        await new Promise<void>(resolve => {
            this.map!.on('load', () => resolve());
        });

        // Load incidents
        try {
            this.incidents = await gdeltService.fetchIncidents();
        } catch (e) {
            console.warn('GDELT fetch failed, using mock data');
            this.incidents = gdeltService.getMockIncidents();
        }

        // Update UI
        this.sidebar.update(this.incidents);
        this.addHeatmapLayer();
        this.createLayerControls();
        this.updateMarkers();
        this.updateStats();
        this.updateTimeline();

        // Start polling for updates
        gdeltService.subscribe((incidents) => {
            this.incidents = incidents;
            this.sidebar.update(incidents);
            this.updateMarkers();
            this.updateStats();
        });

        // Setup Safety Agent button
        const safetyAgentBtn = document.getElementById('safety-agent');
        safetyAgentBtn?.addEventListener('click', () => {
            this.safetyAgentModal.toggle(this.incidents.length);
        });

        // Setup Report button
        const reportBtn = document.querySelector('.report-btn');
        reportBtn?.addEventListener('click', () => {
            this.reportModal.open();
        });

        // Setup map click for location picker
        this.map.on('click', (e) => {
            if (this.locationPickerCallback) {
                this.locationPickerCallback({ lng: e.lngLat.lng, lat: e.lngLat.lat });
                this.locationPickerCallback = undefined;
                this.map!.getCanvas().style.cursor = '';
            }
        });

        // Subscribe to report updates to add community reports to map
        reportService.subscribe(() => {
            const communityIncidents = reportService.getVerifiedIncidents();
            // Merge community reports with GDELT incidents
            const allIncidents = [...this.incidents, ...communityIncidents];
            this.sidebar.update(allIncidents);
        });

        // Setup INDEX nav button
        const navBtns = document.querySelectorAll('.nav-btn');
        navBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const text = btn.textContent?.trim();
                if (text === 'INDEX') {
                    navBtns.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.safetyIndexPanel.show();
                } else if (text === 'MAP') {
                    navBtns.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.safetyIndexPanel.hide();
                }
            });
        });

        // Update safety index service with incidents
        safetyIndexService.setIncidents(this.incidents);

        // Setup feed filter buttons
        const filterBtns = document.querySelectorAll('.filter-btn');
        filterBtns.forEach(btn => {
            btn.addEventListener('click', async () => {
                const filter = btn.getAttribute('data-filter') || 'ALL';

                // Update active state
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Set filter and refetch
                gdeltService.setFilter(filter);

                // Show loading state
                const feedContainer = document.getElementById('incident-feed');
                if (feedContainer) {
                    feedContainer.innerHTML = '<div class="feed-loading">Loading...</div>';
                }

                try {
                    this.incidents = await gdeltService.fetchIncidents(filter);
                    this.sidebar.update(this.incidents);
                    this.updateMarkers();
                    this.updateStats();
                    safetyIndexService.setIncidents(this.incidents);
                } catch (e) {
                    console.warn('Filter fetch failed, using mock data');
                    this.incidents = gdeltService.getMockIncidents();
                    this.sidebar.update(this.incidents);
                }
            });
        });

        // Setup refresh button
        const refreshBtn = document.getElementById('refresh-feed');
        refreshBtn?.addEventListener('click', async () => {
            refreshBtn.classList.add('spinning');
            const feedContainer = document.getElementById('incident-feed');
            if (feedContainer) {
                feedContainer.innerHTML = '<div class="feed-loading">Refreshing...</div>';
            }

            try {
                // Force refresh bypasses cache
                this.incidents = await gdeltService.fetchIncidents(gdeltService.getFilter(), true);
                this.sidebar.update(this.incidents);
                this.updateMarkers();
                this.updateStats();
                safetyIndexService.setIncidents(this.incidents);
            } catch (e) {
                console.warn('Refresh failed');
            }

            refreshBtn.classList.remove('spinning');
        });

        console.log('SafetyMap initialized with', this.incidents.length, 'incidents');
    }
}
