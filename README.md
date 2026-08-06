# Community Connections Explorer

A polished web app backed by a graph database that helps people explore how neighborhoods, public services, and local programs connect.

## Why a graph database?

A graph database is a better fit than a relational schema for this use case because the important questions are about relationships and multi-hop paths, not just isolated rows. The app can answer questions like “which communities are connected to this area?” and “which services support nearby neighborhoods?” far more naturally in a graph model than in a table-based design.

## Data model

The model uses two node labels and two relationship types:

- Community: a neighborhood or district
- Service: a program, facility, or initiative
- CONNECTED_TO: connects communities to neighboring communities
- SERVES: indicates that a service supports a community

```text
(:Community)-[:CONNECTED_TO]->(:Community)
(:Service)-[:SERVES]->(:Community)
```

## Seed data and queries

The seed script loads a small, realistic dataset of communities and services. It also creates the graph relationships required for traversal-based exploration.

The backend executes parameterized Cypher queries using the official Neo4j driver, including:

- an overview query that counts communities, services, and connections
- an exploration query that starts from a community and returns its neighbors and related services
- a two-hop traversal query that demonstrates a multi-hop path through the graph

## Setup

1. Create a CognoDB Cloud free instance.
2. Copy [.env.example](.env.example) to .env and fill in your connection details.
3. Install dependencies:

```bash
npm install
```

4. Seed the graph:

```bash
npm run seed
```

5. Start the app:

```bash
npm run dev
```

This launches the frontend and API together. Open the frontend at http://localhost:5173 and the API at http://localhost:3000.

## Screenshots

- Frontend dashboard with overview cards
- Search experience for exploring a community from a starting point

![Community Connections Explorer UI](public/screenshots/dashboard.svg)

## Demo

A hosted demo can be added by deploying the Vite frontend and Express backend to a free hosting platform such as Render or Railway.
