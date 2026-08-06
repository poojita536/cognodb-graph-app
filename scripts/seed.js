import dotenv from 'dotenv';
import neo4j from 'neo4j-driver';

dotenv.config();

const driver = neo4j.driver(
  process.env.COGNODB_URI || 'bolt://localhost:7687',
  neo4j.auth.basic(process.env.COGNODB_USER || 'neo4j', process.env.COGNODB_PASSWORD || 'password')
);

const communities = [
  { name: 'Downtown', description: 'A dense hub with libraries, clinics, and youth programs.', region: 'Central' },
  { name: 'Riverside', description: 'A river-adjacent area focused on sustainability and food access.', region: 'North' },
  { name: 'North Park', description: 'A family-centered district with parks and education partnerships.', region: 'West' },
  { name: 'Old Town', description: 'A heritage neighborhood linked to local arts and tourism.', region: 'East' }
];

const services = [
  { name: 'Community Kitchen', type: 'Food' },
  { name: 'Mobile Clinic', type: 'Health' },
  { name: 'Youth Makers Lab', type: 'Education' },
  { name: 'Garden Collective', type: 'Environment' }
];

const relationships = [
  ['Downtown', 'Riverside', 'CONNECTED_TO'],
  ['Downtown', 'North Park', 'CONNECTED_TO'],
  ['Riverside', 'Old Town', 'CONNECTED_TO'],
  ['North Park', 'Old Town', 'CONNECTED_TO']
];

const serviceLinks = [
  ['Downtown', 'Community Kitchen'],
  ['Downtown', 'Mobile Clinic'],
  ['Riverside', 'Garden Collective'],
  ['North Park', 'Youth Makers Lab']
];

const session = driver.session();

try {
  await session.executeWrite(tx => tx.run('MATCH (n) DETACH DELETE n'));

  for (const community of communities) {
    await session.executeWrite(tx => tx.run(
      'CREATE (:Community {name: $name, description: $description, region: $region})',
      community
    ));
  }

  for (const service of services) {
    await session.executeWrite(tx => tx.run(
      'CREATE (:Service {name: $name, type: $type})',
      service
    ));
  }

  for (const [from, to] of relationships) {
    await session.executeWrite(tx => tx.run(`
      MATCH (a:Community {name: $from})
      MATCH (b:Community {name: $to})
      CREATE (a)-[:CONNECTED_TO]->(b)
    `, { from, to }));
  }

  for (const [community, service] of serviceLinks) {
    await session.executeWrite(tx => tx.run(`
      MATCH (c:Community {name: $community})
      MATCH (s:Service {name: $service})
      CREATE (s)-[:SERVES]->(c)
    `, { community, service }));
  }

  console.log('Seed data loaded.');
} catch (error) {
  console.error(error);
} finally {
  await session.close();
  await driver.close();
}
