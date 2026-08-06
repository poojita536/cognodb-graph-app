import express from 'express';
import dotenv from 'dotenv';
import neo4j from 'neo4j-driver';

dotenv.config();

const app = express();
app.use(express.json());

const fallbackData = {
  communities: [
    { name: 'Downtown', description: 'A dense hub with libraries, clinics, and youth programs.', region: 'Central' },
    { name: 'Riverside', description: 'A river-adjacent area focused on sustainability and food access.', region: 'North' },
    { name: 'North Park', description: 'A family-centered district with parks and education partnerships.', region: 'West' },
    { name: 'Old Town', description: 'A heritage neighborhood linked to local arts and tourism.', region: 'East' }
  ],
  services: [
    { name: 'Community Kitchen', type: 'Food' },
    { name: 'Mobile Clinic', type: 'Health' },
    { name: 'Youth Makers Lab', type: 'Education' },
    { name: 'Garden Collective', type: 'Environment' }
  ],
  relationships: [
    ['Downtown', 'Riverside'],
    ['Downtown', 'North Park'],
    ['Riverside', 'Old Town'],
    ['North Park', 'Old Town']
  ],
  serviceLinks: [
    ['Downtown', 'Community Kitchen'],
    ['Downtown', 'Mobile Clinic'],
    ['Riverside', 'Garden Collective'],
    ['North Park', 'Youth Makers Lab']
  ]
};

const uri = process.env.COGNODB_URI?.trim();
const driver = uri
  ? neo4j.driver(uri, neo4j.auth.basic(process.env.COGNODB_USER || 'cognodb', process.env.COGNODB_PASSWORD || ''))
  : null;

function getFallbackOverview() {
  return {
    communityCount: fallbackData.communities.length,
    serviceCount: fallbackData.services.length,
    connectionCount: fallbackData.relationships.length,
    highlight: 'Neighborhoods connect services and nearby communities through shared programs.'
  };
}

function getFallbackExplore(name) {
  const community = fallbackData.communities.find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (!community) {
    return { name, summary: 'No matching community found.', related: [] };
  }

  const neighbors = fallbackData.relationships
    .filter(([from]) => from.toLowerCase() === community.name.toLowerCase())
    .map(([, to]) => to);
  const services = fallbackData.serviceLinks
    .filter(([communityName]) => communityName.toLowerCase() === community.name.toLowerCase())
    .map(([, serviceName]) => serviceName);

  return {
    name: community.name,
    summary: `${community.description} It connects to ${neighbors.length} neighboring communities and supports ${services.length} services.`,
    related: [...neighbors.slice(0, 4), ...services.slice(0, 4)]
  };
}

function getFallbackPath(name) {
  const queue = [{ name, hops: 0 }];
  const seen = new Set([name.toLowerCase()]);
  const results = [];

  while (queue.length > 0) {
    const current = queue.shift();
    fallbackData.relationships.forEach(([from, to]) => {
      if (from.toLowerCase() === current.name.toLowerCase()) {
        const nextName = to;
        const nextKey = `${current.name.toLowerCase()}->${nextName.toLowerCase()}`;
        if (!seen.has(nextName.toLowerCase()) && current.hops < 2) {
          seen.add(nextName.toLowerCase());
          results.push({ name: nextName, hops: current.hops + 1 });
          queue.push({ name: nextName, hops: current.hops + 1 });
        }
      }
    });
  }

  return {
    name,
    summary: results.length > 0 ? `Two-hop connections show how ${name} reaches nearby neighborhoods through shared links.` : 'No two-hop paths were found.',
    paths: results.slice(0, 8)
  };
}

async function runOverviewQuery() {
  if (!driver) {
    return getFallbackOverview();
  }

  const session = driver.session();
  try {
    const result = await session.executeRead((tx) => tx.run(`
      MATCH (c:Community)
      OPTIONAL MATCH (c)<-[:SERVES]-(s:Service)
      OPTIONAL MATCH (c)-[:CONNECTED_TO]->(other:Community)
      RETURN count(DISTINCT c) AS communityCount,
             count(DISTINCT s) AS serviceCount,
             count(DISTINCT other) AS connectionCount,
             'Neighborhoods connect services and nearby communities through shared programs.' AS highlight
    `));

    const record = result.records[0];
    return {
      communityCount: record.get('communityCount').toNumber ? record.get('communityCount').toNumber() : record.get('communityCount'),
      serviceCount: record.get('serviceCount').toNumber ? record.get('serviceCount').toNumber() : record.get('serviceCount'),
      connectionCount: record.get('connectionCount').toNumber ? record.get('connectionCount').toNumber() : record.get('connectionCount'),
      highlight: record.get('highlight')
    };
  } catch (error) {
    console.warn('CognoDB query failed, using fallback data:', error.message);
    return getFallbackOverview();
  } finally {
    await session.close();
  }
}

async function runExploreQuery(name) {
  if (!driver) {
    return getFallbackExplore(name);
  }

  const session = driver.session();
  try {
    const result = await session.executeRead((tx) => tx.run(`
      MATCH (c:Community {name: $name})
      OPTIONAL MATCH (c)-[:CONNECTED_TO]->(neighbor:Community)
      OPTIONAL MATCH (c)<-[:SERVES]-(service:Service)
      RETURN c.name AS name,
             c.description AS description,
             collect(DISTINCT neighbor.name) AS neighbors,
             collect(DISTINCT service.name) AS services
    `, { name }));

    if (result.records.length === 0) {
      return { name, summary: 'No matching community found.', related: [] };
    }

    const record = result.records[0];
    const neighbors = record.get('neighbors').filter(Boolean);
    const services = record.get('services').filter(Boolean);
    return {
      name: record.get('name'),
      summary: `${record.get('description')} It connects to ${neighbors.length} neighboring communities and supports ${services.length} services.`,
      related: [...neighbors.slice(0, 4), ...services.slice(0, 4)]
    };
  } catch (error) {
    console.warn('CognoDB query failed, using fallback data:', error.message);
    return getFallbackExplore(name);
  } finally {
    await session.close();
  }
}

async function runPathQuery(name) {
  if (!driver) {
    return getFallbackPath(name);
  }

  const session = driver.session();
  try {
    const result = await session.executeRead((tx) => tx.run(`
      MATCH (start:Community {name: $name})
      MATCH path = (start)-[:CONNECTED_TO*1..2]->(reachable:Community)
      WHERE reachable <> start
      RETURN reachable.name AS name, length(path) AS hops
      ORDER BY hops, name
      LIMIT 8
    `, { name }));

    const paths = result.records.map((record) => ({
      name: record.get('name'),
      hops: record.get('hops').toNumber ? record.get('hops').toNumber() : record.get('hops')
    }));

    return {
      name,
      summary: paths.length > 0 ? `Two-hop connections show how ${name} reaches nearby neighborhoods through shared links.` : 'No two-hop paths were found.',
      paths
    };
  } catch (error) {
    console.warn('CognoDB query failed, using fallback data:', error.message);
    return getFallbackPath(name);
  } finally {
    await session.close();
  }
}

app.get('/api/overview', async (_req, res) => {
  const data = await runOverviewQuery();
  res.json(data);
});

app.get('/api/explore', async (req, res) => {
  const name = req.query.name;
  const data = await runExploreQuery(name);
  res.json(data);
});

app.get('/api/path', async (req, res) => {
  const name = req.query.name;
  const data = await runPathQuery(name);
  res.json(data);
});

app.get('/health', (_req, res) => res.json({ status: 'ok', mode: driver ? 'cognodb' : 'fallback' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
