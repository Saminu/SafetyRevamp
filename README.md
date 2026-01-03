# SafetyMap3

Real-time security incident monitoring across Africa using GDELT data.

## Features

- 🗺️ Interactive map with incident markers and heatmap visualization
- 📊 Live feed of security incidents (terror, conflict, protest, kidnapping)
- 🔍 Filter incidents by category
- 📈 Safety index scoring by region
- 🤖 AI-powered safety agent for contextual analysis
- 📝 Community incident reporting

## Tech Stack

- **MapLibre GL** - Interactive mapping
- **GDELT API** - Real-time news event data
- **Vite** - Build tooling
- **TypeScript** - Type safety

## Getting Started

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Project Structure

```
web/
├── src/
│   ├── safetymap.ts      # Main application
│   ├── components/       # UI components
│   │   ├── sidebar.ts
│   │   ├── safety-agent-modal.ts
│   │   ├── safety-index-panel.ts
│   │   └── report-modal.ts
│   ├── services/         # Data services
│   │   ├── gdelt-service.ts
│   │   ├── ai-service.ts
│   │   ├── safety-index-service.ts
│   │   └── report-service.ts
│   └── types/           # TypeScript types
├── index.html
└── package.json
```

## License

ISC
